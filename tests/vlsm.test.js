import { describe, expect, it } from 'vitest';
import { ErreurSaisie, formatIPv4, parseAdresseEtMasque } from '../src/core/ipv4/index.js';
import {
  calculerVLSM,
  decouperEnBlocs,
  MAX_BESOINS,
  parseBesoins,
  prefixePourHotes,
  versCSV,
  versMarkdown,
} from '../src/core/vlsm.js';

/**
 * Lance un découpage depuis des saisies texte et formate le résultat pour des assertions lisibles.
 * @param {string} reseau
 * @param {string} besoins
 * @param {{ autoriser31?: boolean }} [options]
 */
function vlsm(reseau, besoins, options) {
  const { adresse, prefixe } = parseAdresseEtMasque(reseau);
  const r = calculerVLSM(adresse, prefixe, parseBesoins(besoins), options);
  return {
    brut: r,
    normalise: r.normalise,
    reseau: `${formatIPv4(r.reseau)}/${r.prefixe}`,
    sousReseaux: r.sousReseaux.map((s) => `${s.nom} ${formatIPv4(s.reseau)}/${s.prefixe}`),
    libre: r.espaceLibre.map((b) => `${formatIPv4(b.reseau)}/${b.prefixe}`),
  };
}

describe('parseBesoins', () => {
  it('lit les écritures « Nom N », « Nom : N » et « N »', () => {
    expect(parseBesoins('LAN Paris 120\nWiFi : 50\n\n  30  \nServeurs;10\nDMZ\t6')).toEqual([
      { nom: 'LAN Paris', hotes: 120 },
      { nom: 'WiFi', hotes: 50 },
      { nom: 'Sous-réseau 3', hotes: 30 },
      { nom: 'Serveurs', hotes: 10 },
      { nom: 'DMZ', hotes: 6 },
    ]);
  });

  it('garde les chiffres du nom (« VLAN 10 50 ») et accepte les fins de ligne Windows', () => {
    expect(parseBesoins('VLAN 10 50\r\nVLAN 20 : 25\r\n')).toEqual([
      { nom: 'VLAN 10', hotes: 50 },
      { nom: 'VLAN 20', hotes: 25 },
    ]);
  });

  it('autorise les noms en double', () => {
    expect(parseBesoins('LAN 10\nLAN 10')).toHaveLength(2);
  });

  it.each([
    ['LAN 0', 'au moins 1 hôte'],
    ['LAN -5', 'pas un nombre'],
    ['LAN 12.5', 'pas un nombre'],
    ['LAN 1e3', 'pas un nombre'],
    ['LAN', 'pas un nombre'],
    ['VLAN10', 'pas un nombre'],
    ['LAN 4294967295', 'plus que l’espace IPv4'],
    ['', 'au moins un besoin'],
    [' \n \n', 'au moins un besoin'],
  ])('rejette « %s »', (texte) => {
    expect(() => parseBesoins(texte)).toThrow(ErreurSaisie);
  });

  it('indique le numéro de la ligne fautive', () => {
    expect(() => parseBesoins('A 10\n\nB abc')).toThrow(/Ligne 3/);
  });

  it(`refuse plus de ${MAX_BESOINS} besoins`, () => {
    expect(() => parseBesoins('2\n'.repeat(MAX_BESOINS))).not.toThrow();
    expect(() => parseBesoins('2\n'.repeat(MAX_BESOINS + 1))).toThrow(ErreurSaisie);
  });
});

describe('prefixePourHotes', () => {
  it.each([
    [1, 30],
    [2, 30],
    [3, 29],
    [6, 29],
    [7, 28],
    [62, 26], // exactement 2^6 - 2 : le bloc est plein
    [63, 25], // un hôte de plus : bloc suivant
    [254, 24],
    [255, 23],
    [2 ** 31 - 2, 1],
    [2 ** 32 - 2, 0],
  ])('%i hôtes → /%i', (hotes, prefixe) => {
    expect(prefixePourHotes(hotes)).toBe(prefixe);
  });

  it('donne un /31 pour 1 ou 2 hôtes quand l’option est activée', () => {
    expect(prefixePourHotes(1, { autoriser31: true })).toBe(31);
    expect(prefixePourHotes(2, { autoriser31: true })).toBe(31);
    expect(prefixePourHotes(3, { autoriser31: true })).toBe(29);
  });

  it.each([0, -1, 1.5, Number.NaN, 2 ** 32 - 1])('rejette %d', (hotes) => {
    expect(() => prefixePourHotes(hotes)).toThrow(ErreurSaisie);
  });
});

describe('calculerVLSM', () => {
  it('trie les besoins du plus grand au plus petit et les place bout à bout', () => {
    const r = vlsm('192.168.1.0/24', 'D 2\nC 20\nA 100\nB 50');
    expect(r.sousReseaux).toEqual([
      'A 192.168.1.0/25',
      'B 192.168.1.128/26',
      'C 192.168.1.192/27',
      'D 192.168.1.224/30',
    ]);
    expect(r.libre).toEqual(['192.168.1.228/30', '192.168.1.232/29', '192.168.1.240/28']);
    expect(r.brut.adressesAllouees).toBe(228);
    expect(r.brut.adressesTotales).toBe(256);
    expect(r.normalise).toBe(false);
  });

  it('détaille chaque sous-réseau', () => {
    const [a] = vlsm('192.168.1.0/24', 'A 100').brut.sousReseaux;
    expect(a).toMatchObject({ nom: 'A', hotesDemandes: 100, hotesDisponibles: 126, prefixe: 25, taille: 128 });
    expect(formatIPv4(a.masque)).toBe('255.255.255.128');
    expect(formatIPv4(a.premierHote)).toBe('192.168.1.1');
    expect(formatIPv4(a.dernierHote)).toBe('192.168.1.126');
    expect(a.broadcast === null ? null : formatIPv4(a.broadcast)).toBe('192.168.1.127');
  });

  it('conserve l’ordre de saisie à taille égale (tri stable)', () => {
    expect(vlsm('10.0.0.0/24', 'Z 10\nA 12\nM 9').sousReseaux).toEqual([
      'Z 10.0.0.0/28',
      'A 10.0.0.16/28',
      'M 10.0.0.32/28',
    ]);
  });

  it('normalise un réseau de départ non aligné et le signale', () => {
    const r = vlsm('192.168.1.42/24', 'A 10');
    expect(r.normalise).toBe(true);
    expect(r.reseau).toBe('192.168.1.0/24');
    expect(r.sousReseaux).toEqual(['A 192.168.1.0/28']);
  });

  it('accepte un réseau exactement rempli', () => {
    const r = vlsm('192.168.1.0/24', 'A 126\nB 62\nC 30\nD 14\nE 6\nF 2\nG 2');
    expect(r.brut.adressesAllouees).toBe(256);
    expect(r.libre).toEqual([]);
  });

  it('refuse un dépassement d’un seul hôte', () => {
    expect(() => vlsm('192.168.1.0/24', 'A 126\nB 127')).toThrow(/ne tiennent pas/);
    expect(() => vlsm('192.168.1.0/24', 'A 254')).not.toThrow();
    expect(() => vlsm('192.168.1.0/24', 'A 255')).toThrow(/plus grand que le réseau/);
  });

  it('utilise des /31 quand l’option est activée', () => {
    const r = vlsm('10.0.0.0/29', 'a 2\nb 2\nc 1', { autoriser31: true });
    expect(r.sousReseaux).toEqual(['a 10.0.0.0/31', 'b 10.0.0.2/31', 'c 10.0.0.4/31']);
    expect(r.libre).toEqual(['10.0.0.6/31']);
    const [a] = r.brut.sousReseaux;
    expect(a.broadcast).toBeNull();
    expect(a.hotesDisponibles).toBe(2);
    expect(formatIPv4(a.premierHote)).toBe('10.0.0.0');
    expect(formatIPv4(a.dernierHote)).toBe('10.0.0.1');
  });

  it('sans l’option, les mêmes besoins demandent des /30 et ne tiennent pas', () => {
    expect(() => vlsm('10.0.0.0/29', 'a 2\nb 2\nc 1')).toThrow(ErreurSaisie);
  });

  it('gère les adresses ≥ 128.0.0.0 sans valeur négative', () => {
    const r = vlsm('255.255.255.248/29', 'A 2\nB 2');
    expect(r.sousReseaux).toEqual(['A 255.255.255.248/30', 'B 255.255.255.252/30']);
    const b = r.brut.sousReseaux[1];
    expect(b.broadcast).toBe(2 ** 32 - 1);
    expect(b.reseau).toBeGreaterThan(0);
  });

  it('gère le réseau /0 entier', () => {
    const r = vlsm('0.0.0.0/0', `A ${2 ** 31 - 2}\nB 2`);
    expect(r.sousReseaux).toEqual(['A 0.0.0.0/1', 'B 128.0.0.0/30']);
    expect(r.libre[r.libre.length - 1]).toBe('192.0.0.0/2');
  });

  it('gère un réseau /30', () => {
    expect(vlsm('10.0.0.4/30', 'lien 2').sousReseaux).toEqual(['lien 10.0.0.4/30']);
  });
});

describe('decouperEnBlocs', () => {
  it('découpe une plage en blocs CIDR alignés', () => {
    expect(decouperEnBlocs(10, 13)).toEqual([
      { reseau: 10, prefixe: 31 },
      { reseau: 12, prefixe: 31 },
    ]);
  });

  it('renvoie un seul /0 pour tout l’espace', () => {
    expect(decouperEnBlocs(0, 2 ** 32 - 1)).toEqual([{ reseau: 0, prefixe: 0 }]);
  });

  it('renvoie une liste vide pour une plage vide', () => {
    expect(decouperEnBlocs(5, 4)).toEqual([]);
  });
});

describe('exports', () => {
  const resultat = (/** @type {string} */ besoins, /** @type {string} */ reseau = '192.168.1.0/24') =>
    vlsm(reseau, besoins, { autoriser31: true }).brut;

  it('produit un CSV séparé par des points-virgules', () => {
    expect(versCSV(resultat('LAN 100')).split('\r\n')).toEqual([
      'Nom;Hôtes demandés;Hôtes disponibles;Réseau;Masque;Premier hôte;Dernier hôte;Diffusion',
      'LAN;100;126;192.168.1.0/25;255.255.255.128;192.168.1.1;192.168.1.126;192.168.1.127',
    ]);
  });

  it('laisse la diffusion vide pour un /31', () => {
    expect(versCSV(resultat('lien 2')).split('\r\n')[1]).toMatch(/;192\.168\.1\.1;$/);
  });

  it('échappe les guillemets et points-virgules, et neutralise les formules', () => {
    const lignes = versCSV(resultat('=HYPERLINK("x") 10\na;b 10\n@cmd 10\n-2 10\nLe "grand" 10'))
      .split('\r\n')
      .map((l) => l.split(';')[0]);
    expect(lignes.slice(1)).toEqual(['"\'=HYPERLINK(""x"")"', '"a', "'@cmd", "'-2", '"Le ""grand"""']);
  });

  it('produit un tableau Markdown et échappe les barres verticales', () => {
    const md = versMarkdown(resultat('A|B 100\nlien 2')).split('\n');
    expect(md[0]).toBe(
      '| Nom | Hôtes demandés | Hôtes disponibles | Réseau | Masque | Premier hôte | Dernier hôte | Diffusion |',
    );
    expect(md[1]).toBe('| --- | --- | --- | --- | --- | --- | --- | --- |');
    expect(md[2]).toBe(
      '| A\\|B | 100 | 126 | 192.168.1.0/25 | 255.255.255.128 | 192.168.1.1 | 192.168.1.126 | 192.168.1.127 |',
    );
    expect(md[3]).toMatch(/\| — \|$/);
  });
});

describe('cas limites (relecture Gemini)', () => {
  it('accepte tous les séparateurs, avec ou sans espace', () => {
    expect(parseBesoins('LAN:50\nWiFi=20\nDMZ,6\nSrv;3')).toEqual([
      { nom: 'LAN', hotes: 50 },
      { nom: 'WiFi', hotes: 20 },
      { nom: 'DMZ', hotes: 6 },
      { nom: 'Srv', hotes: 3 },
    ]);
  });

  it('traite un séparateur sans nom (« : 50 ») comme un besoin anonyme, comme « 50 »', () => {
    expect(parseBesoins(': 50')).toEqual([{ nom: 'Sous-réseau 1', hotes: 50 }]);
  });

  it('accepte exactement le maximum d’hôtes (2^32 - 2) et remplit tout le /0', () => {
    expect(parseBesoins('Tout 4294967294')).toEqual([{ nom: 'Tout', hotes: 2 ** 32 - 2 }]);
    const r = vlsm('0.0.0.0/0', 'Tout 4294967294');
    expect(r.sousReseaux).toEqual(['Tout 0.0.0.0/0']);
    expect(r.libre).toEqual([]);
    expect(vlsm('0.0.0.0/0', 'A 2147483646\nB 2147483646').libre).toEqual([]);
  });

  it('découpe un /31 seulement si l’option est activée', () => {
    expect(vlsm('10.0.0.0/31', 'lien 2', { autoriser31: true }).sousReseaux).toEqual(['lien 10.0.0.0/31']);
    expect(() => vlsm('10.0.0.0/31', 'lien 2')).toThrow(/plus grand que le réseau/);
    const fin = vlsm('255.255.255.254/31', 'lien 2', { autoriser31: true }).brut.sousReseaux[0];
    expect(fin.dernierHote).toBe(2 ** 32 - 1);
  });

  it('neutralise toute cellule CSV commençant par un caractère dangereux, même hors saisie texte', () => {
    const { adresse, prefixe } = parseAdresseEtMasque('192.168.1.0/24');
    const noms = ['+1', '\tX', '\rX', '\n=1+1'];
    const r = calculerVLSM(
      adresse,
      prefixe,
      noms.map((nom) => ({ nom, hotes: 10 })),
    );
    for (const s of r.sousReseaux) {
      const csv = versCSV({ ...r, sousReseaux: [s] })
        .split('\r\n')
        .slice(1)
        .join('\r\n');
      expect(csv.replace(/^"/, '').startsWith("'")).toBe(true);
    }
  });

  it('échappe la barre oblique inverse en Markdown', () => {
    const { adresse, prefixe } = parseAdresseEtMasque('192.168.1.0/24');
    const r = calculerVLSM(adresse, prefixe, [{ nom: 'a|b', hotes: 10 }]);
    expect(versMarkdown(r).split('\n')[2]).toMatch(/^\| a\\\\|b \|/);
  });
});
