import { afterEach, describe, expect, it } from 'vitest';
import { ErreurSaisie } from '../src/core/ipv4/index.js';
import {
  adresseEUI64,
  calculerPrefixeIPv6,
  decouperPrefixeIPv6,
  formatCompresse,
  formatEtendu,
  formatIdentifiant,
  formatMac,
  identifiantVersMac,
  listerSousReseauxIPv6,
  MAX_IPV6,
  MAX_SOUS_RESEAUX_LISTES,
  macVersIdentifiant,
  masqueIPv6,
  nomInverse,
  parseIPv6,
  parseIPv6AvecPrefixe,
  parseLongueurPrefixe,
  parseMac,
  sousReseauIPv6,
  typeIPv6,
} from '../src/core/ipv6/index.js';
import { definirLangue } from '../src/i18n/index.js';

/** Forme canonique (RFC 5952) d'une saisie. */
const canonique = (/** @type {string} */ texte) => formatCompresse(parseIPv6(texte));

describe('parseIPv6 / formatCompresse (RFC 5952)', () => {
  it.each([
    ['::', '::'],
    ['::1', '::1'],
    ['0:0:0:0:0:0:0:0', '::'],
    ['0:0:0:0:0:0:0:1', '::1'],
    ['1:0:0:0:0:0:0:0', '1::'],
    ['2001:DB8::1', '2001:db8::1'], // sortie en minuscules
    ['2001:0db8:0000:0000:0000:0000:0000:0001', '2001:db8::1'], // zéros initiaux supprimés
    ['FE80::0001', 'fe80::1'],
    ['2001:db8:0:1:1:1:1:1', '2001:db8:0:1:1:1:1:1'], // un groupe nul isolé n'est jamais compressé
    ['2001:db8::1:1:1:1:1', '2001:db8:0:1:1:1:1:1'], // même si la saisie l'a compressé
    ['1:2:3:4:5:6:7::', '1:2:3:4:5:6:7:0'],
    ['2001:0:0:1:0:0:0:1', '2001:0:0:1::1'], // la plus longue suite
    ['2001:db8:0:0:1:0:0:1', '2001:db8::1:0:0:1'], // la première en cas d'égalité
    ['ff02::1', 'ff02::1'],
    ['ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff', 'ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff'],
  ])('%s → %s', (saisie, attendu) => {
    expect(canonique(saisie)).toBe(attendu);
  });

  it('lit les valeurs extrêmes', () => {
    expect(parseIPv6('::')).toBe(0n);
    expect(parseIPv6('::1')).toBe(1n);
    expect(parseIPv6('ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff')).toBe(MAX_IPV6);
  });

  it('écrit les adresses IPv4-mappées en notation pointée', () => {
    expect(canonique('::ffff:192.0.2.1')).toBe('::ffff:192.0.2.1');
    expect(canonique('::ffff:c000:201')).toBe('::ffff:192.0.2.1');
    expect(canonique('0:0:0:0:0:FFFF:255.255.255.255')).toBe('::ffff:255.255.255.255');
  });

  it('accepte une IPv4 en fin d’adresse, mais garde l’hexadécimal hors IPv4-mappée', () => {
    expect(canonique('64:ff9b::192.0.2.33')).toBe('64:ff9b::c000:221');
    expect(canonique('1:2:3:4:5:6:1.2.3.4')).toBe('1:2:3:4:5:6:102:304');
  });

  it.each([
    ['', 'vide'],
    ['1::2::3', 'deux « :: »'],
    [':::', 'trois « : »'],
    ['1:::2', 'trois « : »'],
    [':1:2:3:4:5:6:7', '« : » initial'],
    ['1:2:3:4:5:6:7:', '« : » final'],
    ['1:2:3:4:5:6:7', '7 groupes sans « :: »'],
    ['1:2:3:4:5:6:7:8:9', '9 groupes'],
    ['1:2:3:4:5:6:7::8', '8 groupes et « :: »'],
    ['12345::', 'groupe de 5 chiffres'],
    ['g::1', 'chiffre non hexadécimal'],
    ['fe80::1%eth0', 'identifiant de zone'],
    ['[::1]', 'crochets'],
    [' ::1', 'espace'],
    ['1.2.3.4::', 'IPv4 avant « :: »'],
    ['1.2.3.4:1::', 'IPv4 en début'],
    ['::1.2.3', 'IPv4 incomplète'],
    ['::256.0.0.1', 'octet > 255'],
    ['1:2:3:4:5:6:7:1.2.3.4', 'IPv4 en trop'],
  ])('rejette « %s » (%s)', (texte) => {
    expect(() => parseIPv6(texte)).toThrow(ErreurSaisie);
  });

  it('formatEtendu écrit 8 groupes de 4 chiffres', () => {
    expect(formatEtendu(parseIPv6('2001:db8::1'))).toBe('2001:0db8:0000:0000:0000:0000:0000:0001');
    expect(formatEtendu(0n)).toBe('0000:0000:0000:0000:0000:0000:0000:0000');
  });
});

describe('parseIPv6AvecPrefixe', () => {
  it('lit l’adresse et le préfixe', () => {
    expect(parseIPv6AvecPrefixe(' 2001:db8::1 / 48 ')).toEqual({
      adresse: parseIPv6('2001:db8::1'),
      prefixe: 48,
      prefixeSuppose: false,
    });
  });

  it('suppose /64 en l’absence de préfixe et le signale', () => {
    expect(parseIPv6AvecPrefixe('2001:db8::1')).toMatchObject({ prefixe: 64, prefixeSuppose: true });
  });

  it.each(['', '2001:db8::/129', '2001:db8::/-1', '2001:db8::/', '2001:db8::/064', '::/6a', 'x/64', '::/64/2'])(
    'rejette « %s »',
    (texte) => {
      expect(() => parseIPv6AvecPrefixe(texte)).toThrow(ErreurSaisie);
    },
  );
});

describe('masqueIPv6 / calculerPrefixeIPv6', () => {
  /** @param {string} saisie */
  function prefixe(saisie) {
    const { adresse, prefixe } = parseIPv6AvecPrefixe(saisie);
    const r = calculerPrefixeIPv6(adresse, prefixe);
    return {
      reseau: formatCompresse(r.reseau),
      derniere: formatCompresse(r.derniere),
      nbAdresses: r.nbAdresses,
      nbSousReseaux64: r.nbSousReseaux64,
    };
  }

  it('calcule les masques extrêmes sans effet de modulo', () => {
    expect(masqueIPv6(0)).toBe(0n);
    expect(masqueIPv6(128)).toBe(MAX_IPV6);
    expect(formatCompresse(masqueIPv6(64))).toBe('ffff:ffff:ffff:ffff::');
    expect(formatCompresse(masqueIPv6(127))).toBe('ffff:ffff:ffff:ffff:ffff:ffff:ffff:fffe');
    expect(() => masqueIPv6(129)).toThrow(ErreurSaisie);
  });

  it('/64', () => {
    expect(prefixe('2001:db8:abcd:12::1/64')).toEqual({
      reseau: '2001:db8:abcd:12::',
      derniere: '2001:db8:abcd:12:ffff:ffff:ffff:ffff',
      nbAdresses: 2n ** 64n,
      nbSousReseaux64: 1n,
    });
  });

  it('/48 contient 65 536 sous-réseaux /64', () => {
    expect(prefixe('2001:db8:1234:5678::/48')).toMatchObject({
      reseau: '2001:db8:1234::',
      derniere: '2001:db8:1234:ffff:ffff:ffff:ffff:ffff',
      nbSousReseaux64: 65536n,
    });
  });

  it('/0 couvre tout l’espace', () => {
    expect(prefixe('2001:db8::1/0')).toEqual({
      reseau: '::',
      derniere: 'ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff',
      nbAdresses: 2n ** 128n,
      nbSousReseaux64: 2n ** 64n,
    });
  });

  it('/127 (RFC 6164) contient 2 adresses', () => {
    expect(prefixe('2001:db8::1/127')).toEqual({
      reseau: '2001:db8::',
      derniere: '2001:db8::1',
      nbAdresses: 2n,
      nbSousReseaux64: null,
    });
  });

  it('/128 désigne une seule adresse', () => {
    expect(prefixe('2001:db8::5/128')).toEqual({
      reseau: '2001:db8::5',
      derniere: '2001:db8::5',
      nbAdresses: 1n,
      nbSousReseaux64: null,
    });
  });
});

describe('typeIPv6', () => {
  it.each([
    ['::', 'Non spécifiée'],
    ['::1', 'Bouclage (loopback)'],
    ['::2', 'Réservée (IETF)'],
    ['::ffff:192.0.2.1', 'IPv4-mappée'],
    ['64:ff9b::192.0.2.1', 'Traduction NAT64 (RFC 6052)'],
    ['2001::1', 'Teredo'],
    ['2001:db8::1', 'Documentation (RFC 3849)'],
    ['2002:c000:201::1', '6to4'],
    ['3fff:fff::1', 'Documentation (RFC 9637)'],
    ['fc00::1', 'Locale unique (ULA)'],
    ['fd12:3456:789a::1', 'Locale unique (ULA)'],
    ['fe80::1', 'Lien local'],
    ['febf:ffff::1', 'Lien local'],
    ['ff02::1', 'Multicast'],
    ['2a00:1450::1', 'Unicast global'],
    ['3fff:1000::1', 'Unicast global'], // juste après 3fff::/20
    ['4000::1', 'Réservée (IETF)'],
  ])('%s : %s', (texte, attendu) => {
    expect(typeIPv6(parseIPv6(texte))).toBe(attendu);
  });
});

describe('nomInverse', () => {
  it('suit l’exemple de la RFC 3596', () => {
    expect(nomInverse(parseIPv6('4321:0:1:2:3:4:567:89ab'))).toBe(
      'b.a.9.8.7.6.5.0.4.0.0.0.3.0.0.0.2.0.0.0.1.0.0.0.0.0.0.0.1.2.3.4.ip6.arpa',
    );
  });

  it('complète les zéros de tête', () => {
    expect(nomInverse(1n)).toBe(`1${'.0'.repeat(31)}.ip6.arpa`);
  });
});

describe('MAC ↔ EUI-64', () => {
  const mac = parseMac('00:1a:2b:3c:4d:5e');

  it.each(['00:1a:2b:3c:4d:5e', '00-1A-2B-3C-4D-5E', '001a.2b3c.4d5e', '001A2B3C4D5E', '  00:1a:2b:3c:4d:5e '])(
    'lit « %s »',
    (texte) => {
      expect(parseMac(texte)).toBe(mac);
      expect(formatMac(parseMac(texte))).toBe('00:1a:2b:3c:4d:5e');
    },
  );

  it.each(['', '00:1a:2b:3c:4d', '00:1a:2b:3c:4d:5e:6f', '00:1a-2b:3c:4d:5e', 'gg:1a:2b:3c:4d:5e', '001a.2b3c.4d5'])(
    'rejette « %s »',
    (texte) => {
      expect(() => parseMac(texte)).toThrow(ErreurSaisie);
    },
  );

  it('insère ff:fe et inverse le bit universel/local', () => {
    expect(formatIdentifiant(macVersIdentifiant(mac))).toBe('021a:2bff:fe3c:4d5e');
    // Bit U/L déjà à 1 (adresse administrée localement) : il repasse à 0.
    expect(formatIdentifiant(macVersIdentifiant(parseMac('02:00:00:00:00:01')))).toBe('0000:00ff:fe00:0001');
  });

  it('retrouve la MAC d’une adresse EUI-64, et seulement d’une adresse EUI-64', () => {
    expect(identifiantVersMac(parseIPv6('fe80::21a:2bff:fe3c:4d5e'))).toBe(mac);
    expect(identifiantVersMac(parseIPv6('fe80::1'))).toBeNull();
    expect(identifiantVersMac(parseIPv6('fe80::1234:5678:9abc:def0'))).toBeNull();
  });

  it('les deux conversions sont réciproques', () => {
    for (const texte of ['00:00:00:00:00:00', 'ff:ff:ff:ff:ff:ff', '02:42:ac:11:00:02', '00:1a:2b:3c:4d:5e']) {
      const m = parseMac(texte);
      expect(identifiantVersMac(macVersIdentifiant(m))).toBe(m);
    }
  });

  it('forme une adresse à partir d’un préfixe /64 ou plus court', () => {
    expect(formatCompresse(adresseEUI64(parseIPv6('2001:db8:1:2::'), 64, mac))).toBe('2001:db8:1:2:21a:2bff:fe3c:4d5e');
    // Les bits d'hôte de l'adresse fournie sont remplacés par l'identifiant.
    expect(formatCompresse(adresseEUI64(parseIPv6('2001:db8:1:2::99'), 48, mac))).toBe(
      '2001:db8:1:2:21a:2bff:fe3c:4d5e',
    );
    expect(() => adresseEUI64(parseIPv6('2001:db8::'), 80, mac)).toThrow(ErreurSaisie);
  });
});

describe('cas limites (relecture Gemini)', () => {
  it.each([
    ['1:2:3:4:5::1.2.3.4', '1:2:3:4:5:0:102:304'], // 7 groupes avec « :: » : valide
    ['::ffff:0.0.0.0', '::ffff:0.0.0.0'],
    ['::192.0.2.1', '::c000:201'], // IPv4-compatible (obsolète) : pas de notation pointée
    ['1::ffff:192.0.2.1', '1::ffff:c000:201'], // pas IPv4-mappée
    ['1:2:3:4:5:6::', '1:2:3:4:5:6::'], // deux zéros finaux compressés
    ['0:0:1:0:0:1:0:0', '::1:0:0:1:0:0'], // trois suites égales : la première
  ])('%s → %s', (saisie, attendu) => {
    expect(canonique(saisie)).toBe(attendu);
  });

  it.each([
    ['1:2:3:4:5:6::1.2.3.4', '8 groupes avec « :: »'],
    ['::1.2.3.4:5', 'IPv4 non finale'],
    ['::01.02.03.04', 'zéros initiaux dans l’IPv4'],
  ])('rejette « %s » (%s)', (texte) => {
    expect(() => parseIPv6(texte)).toThrow(ErreurSaisie);
  });

  it('lit les préfixes aux bornes', () => {
    expect(parseIPv6AvecPrefixe('::/0').prefixe).toBe(0);
    expect(parseIPv6AvecPrefixe('::1/128').prefixe).toBe(128);
    const { adresse, prefixe } = parseIPv6AvecPrefixe('2001:db8::/65');
    expect(calculerPrefixeIPv6(adresse, prefixe).nbSousReseaux64).toBeNull();
    expect(() => parseIPv6AvecPrefixe('/64')).toThrow(ErreurSaisie);
  });

  it.each([
    ['64:ff9b:1::1', 'Traduction NAT64 locale (RFC 8215)'],
    ['100::1', 'Poubelle (discard, RFC 6666)'],
    ['fec0::1', 'Site local (obsolète)'],
    ['fe7f::1', 'Réservée (IETF)'], // juste avant fe80::/10
    ['2001:2::1', 'Tests de performance (RFC 5180)'],
    ['2001:2:1::1', 'Unicast global'], // juste après 2001:2::/48
    ['2001:20::1', 'ORCHIDv2 (RFC 7343)'],
    ['2001:2f:ffff::1', 'ORCHIDv2 (RFC 7343)'],
    ['2001:30::1', 'Unicast global'],
  ])('%s : %s', (texte, attendu) => {
    expect(typeIPv6(parseIPv6(texte))).toBe(attendu);
  });

  it.each([-1, 32.5, Number.NaN])('adresseEUI64 rejette le préfixe %d', (prefixe) => {
    expect(() => adresseEUI64(parseIPv6('2001:db8::'), prefixe, parseMac('00:1a:2b:3c:4d:5e'))).toThrow(ErreurSaisie);
  });
});

describe('découpage d’un préfixe IPv6', () => {
  afterEach(() => definirLangue('fr'));

  /** Découpage d'une saisie « adresse/préfixe » en sous-réseaux de longueur donnée. */
  const decouper = (/** @type {string} */ saisie, /** @type {number} */ longueur) => {
    const { adresse, prefixe } = parseIPv6AvecPrefixe(saisie);
    return decouperPrefixeIPv6(adresse, prefixe, longueur);
  };
  /** Sous-réseau en notation CIDR compressée. */
  const cidr = (/** @type {{ reseau: bigint }} */ s, /** @type {number} */ longueur) =>
    `${formatCompresse(s.reseau)}/${longueur}`;

  it.each([
    ['64', 64],
    ['/56', 56],
    [' / 48 ', 48],
    ['0', 0],
    ['128', 128],
  ])('lit la longueur « %s »', (texte, attendu) => {
    expect(parseLongueurPrefixe(texte)).toBe(attendu);
  });

  it.each(['', '  ', '/', '64.5', '-1', '064', 'abc', '/129', '200'])('refuse la longueur « %s »', (texte) => {
    expect(() => parseLongueurPrefixe(texte)).toThrow(ErreurSaisie);
  });

  it('découpe un /48 de site en 256 sous-réseaux /56 de 2^72 adresses', () => {
    const d = decouper('2001:db8:abcd::/48', 56);
    expect(d.nombre).toBe(256n);
    expect(d.taille).toBe(1n << 72n);
    expect(d.normalise).toBe(false);
    expect(cidr(sousReseauIPv6(d, 0n), 56)).toBe('2001:db8:abcd::/56');
    expect(cidr(sousReseauIPv6(d, 1n), 56)).toBe('2001:db8:abcd:100::/56');
    expect(cidr(sousReseauIPv6(d, 255n), 56)).toBe('2001:db8:abcd:ff00::/56');
    expect(formatCompresse(sousReseauIPv6(d, 255n).derniere)).toBe('2001:db8:abcd:ffff:ffff:ffff:ffff:ffff');
  });

  it('découpe un /48 en 65 536 sous-réseaux /64, du premier au dernier', () => {
    const d = decouper('2001:db8:abcd::/48', 64);
    expect(d.nombre).toBe(65_536n);
    expect(cidr(sousReseauIPv6(d, 0n), 64)).toBe('2001:db8:abcd::/64');
    expect(cidr(sousReseauIPv6(d, 18n), 64)).toBe('2001:db8:abcd:12::/64');
    expect(cidr(sousReseauIPv6(d, 65_535n), 64)).toBe('2001:db8:abcd:ffff::/64');
    expect(formatCompresse(sousReseauIPv6(d, 0n).derniere)).toBe('2001:db8:abcd:0:ffff:ffff:ffff:ffff');
  });

  it('enchaîne les sous-réseaux sans trou ni chevauchement', () => {
    const d = decouper('fd12:3456:789a::/48', 52);
    const liste = listerSousReseauxIPv6(d);
    expect(liste).toHaveLength(16);
    for (let i = 1; i < liste.length; i++) expect(liste[i].reseau).toBe(liste[i - 1].derniere + 1n);
    expect(liste[0].reseau).toBe(d.reseau);
    expect(liste.at(-1)?.derniere).toBe(calculerPrefixeIPv6(d.reseau, 48).derniere);
  });

  it('part de l’adresse réseau quand la saisie désigne une autre adresse du préfixe', () => {
    const d = decouper('2001:db8:abcd:12::1/48', 56);
    expect(d.normalise).toBe(true);
    expect(formatCompresse(d.reseau)).toBe('2001:db8:abcd::');
  });

  it('limite la liste sans limiter le nombre de sous-réseaux', () => {
    const d = decouper('2001:db8::/32', 64);
    expect(d.nombre).toBe(1n << 32n);
    expect(listerSousReseauxIPv6(d)).toHaveLength(MAX_SOUS_RESEAUX_LISTES);
    const premiers = listerSousReseauxIPv6(d, 3);
    expect(premiers.map((s) => cidr(s, 64))).toEqual(['2001:db8::/64', '2001:db8:0:1::/64', '2001:db8:0:2::/64']);
    expect(cidr(sousReseauIPv6(d, d.nombre - 1n), 64)).toBe('2001:db8:ffff:ffff::/64');
  });

  it('gère les extrêmes : /0 en /1 et /127 en /128', () => {
    const tout = decouperPrefixeIPv6(0n, 0, 1);
    expect(listerSousReseauxIPv6(tout).map((s) => cidr(s, 1))).toEqual(['::/1', '8000::/1']);
    expect(sousReseauIPv6(tout, 1n).derniere).toBe(MAX_IPV6);
    const liaison = decouper('2001:db8::/127', 128);
    expect(listerSousReseauxIPv6(liaison).map((s) => cidr(s, 128))).toEqual(['2001:db8::/128', '2001:db8::1/128']);
  });

  it.each([
    [48, 48],
    [64, 56],
    [64, 129],
  ])('refuse de découper un /%d en /%d', (prefixe, longueur) => {
    expect(() => decouperPrefixeIPv6(parseIPv6('2001:db8::'), prefixe, longueur)).toThrow(ErreurSaisie);
  });

  it('explique l’erreur dans la langue de la page', () => {
    expect(() => decouper('2001:db8::/64', 56)).toThrow(/ne découpent pas un \/64/);
    definirLangue('en');
    expect(() => decouper('2001:db8::/64', 56)).toThrow(/cannot split a \/64/);
    expect(() => parseLongueurPrefixe('')).toThrow(/length of the subnets/);
  });
});
