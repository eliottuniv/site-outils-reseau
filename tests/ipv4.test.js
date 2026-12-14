import { describe, expect, it } from 'vitest';
import {
  calculerSousReseau,
  classeAdresse,
  ErreurSaisie,
  enBinairePointe,
  formatIPv4,
  masqueVersPrefixe,
  parseAdresseEtMasque,
  parseIPv4,
  parseMasque,
  prefixeVersMasque,
  typeAdresse,
} from '../src/core/ipv4/index.js';

/** Calcule et formate un sous-réseau pour des assertions lisibles. */
function sousReseau(/** @type {string} */ saisie) {
  const { adresse, prefixe } = parseAdresseEtMasque(saisie);
  const r = calculerSousReseau(adresse, prefixe);
  return {
    masque: formatIPv4(r.masque),
    wildcard: formatIPv4(r.wildcard),
    reseau: formatIPv4(r.reseau),
    broadcast: r.broadcast === null ? null : formatIPv4(r.broadcast),
    premierHote: formatIPv4(r.premierHote),
    dernierHote: formatIPv4(r.dernierHote),
    nbAdresses: r.nbAdresses,
    nbHotes: r.nbHotes,
  };
}

describe('parseIPv4 / formatIPv4', () => {
  it.each([
    ['0.0.0.0', 0],
    ['192.168.1.10', 3232235786],
    ['255.255.255.255', 4294967295],
  ])('%s ↔ %i', (texte, valeur) => {
    expect(parseIPv4(texte)).toBe(valeur);
    expect(formatIPv4(valeur)).toBe(texte);
  });

  it('renvoie des valeurs non signées pour les adresses ≥ 128.0.0.0', () => {
    expect(parseIPv4('128.0.0.0')).toBe(2 ** 31);
    expect(parseIPv4('255.255.255.255')).toBeGreaterThan(0);
  });

  it.each([
    ['256.0.0.1', 'octet > 255'],
    ['010.0.0.1', 'zéro initial'],
    ['1.2.3', '3 octets'],
    ['1.2.3.4.5', '5 octets'],
    ['1..2.3', 'octet vide'],
    [' 1.2.3.4', 'espace'],
    ['1.2.3.4 ', 'espace final'],
    ['1.2.3.-4', 'négatif'],
    ['a.b.c.d', 'lettres'],
    ['', 'vide'],
  ])('rejette « %s » (%s)', (texte) => {
    expect(() => parseIPv4(texte)).toThrow(ErreurSaisie);
  });
});

describe('masques', () => {
  it.each([
    [0, '0.0.0.0'],
    [1, '128.0.0.0'],
    [8, '255.0.0.0'],
    [24, '255.255.255.0'],
    [31, '255.255.255.254'],
    [32, '255.255.255.255'],
  ])('/%i ↔ %s', (prefixe, masque) => {
    expect(formatIPv4(prefixeVersMasque(prefixe))).toBe(masque);
    expect(masqueVersPrefixe(parseIPv4(masque))).toBe(prefixe);
  });

  it('gère /0 malgré le décalage modulo 32 de JavaScript', () => {
    expect(prefixeVersMasque(0)).toBe(0);
  });

  it.each(['255.0.255.0', '255.255.255.1', '0.255.255.255'])('rejette le masque non contigu %s', (masque) => {
    expect(() => masqueVersPrefixe(parseIPv4(masque))).toThrow(ErreurSaisie);
  });

  it.each([-1, 33, 1.5])('rejette le préfixe %s', (prefixe) => {
    expect(() => prefixeVersMasque(prefixe)).toThrow(ErreurSaisie);
  });

  it.each([
    ['/24', 24],
    ['24', 24],
    ['255.255.240.0', 20],
  ])('parseMasque(%s) = %i', (texte, prefixe) => {
    expect(parseMasque(texte)).toBe(prefixe);
  });

  it.each(['/33', 'abc', '/', '255.255.0'])('parseMasque rejette %s', (texte) => {
    expect(() => parseMasque(texte)).toThrow(ErreurSaisie);
  });
});

describe('parseAdresseEtMasque', () => {
  it.each(['192.168.1.10/24', '192.168.1.10 /24', '192.168.1.10 / 24', '  192.168.1.10 255.255.255.0  '])(
    'accepte « %s »',
    (saisie) => {
      expect(parseAdresseEtMasque(saisie)).toEqual({ adresse: parseIPv4('192.168.1.10'), prefixe: 24 });
    },
  );

  it.each(['', '192.168.1.10', '192.168.1.10/24/8', '192.168.1.10 24 8'])('rejette « %s »', (saisie) => {
    expect(() => parseAdresseEtMasque(saisie)).toThrow(ErreurSaisie);
  });
});

describe('calculerSousReseau', () => {
  it('cas courant /24', () => {
    expect(sousReseau('192.168.1.10/24')).toEqual({
      masque: '255.255.255.0',
      wildcard: '0.0.0.255',
      reseau: '192.168.1.0',
      broadcast: '192.168.1.255',
      premierHote: '192.168.1.1',
      dernierHote: '192.168.1.254',
      nbAdresses: 256,
      nbHotes: 254,
    });
  });

  it('préfixe non aligné sur un octet (/20)', () => {
    expect(sousReseau('172.16.77.5/20')).toMatchObject({
      reseau: '172.16.64.0',
      broadcast: '172.16.79.255',
      premierHote: '172.16.64.1',
      dernierHote: '172.16.79.254',
      nbHotes: 4094,
    });
  });

  it('/0 : tout l’espace IPv4', () => {
    expect(sousReseau('8.8.8.8/0')).toEqual({
      masque: '0.0.0.0',
      wildcard: '255.255.255.255',
      reseau: '0.0.0.0',
      broadcast: '255.255.255.255',
      premierHote: '0.0.0.1',
      dernierHote: '255.255.255.254',
      nbAdresses: 2 ** 32,
      nbHotes: 2 ** 32 - 2,
    });
  });

  it('/30 : 2 hôtes avec réseau et diffusion', () => {
    expect(sousReseau('10.0.0.5/30')).toMatchObject({
      reseau: '10.0.0.4',
      broadcast: '10.0.0.7',
      premierHote: '10.0.0.5',
      dernierHote: '10.0.0.6',
      nbHotes: 2,
    });
  });

  it('/31 : point à point (RFC 3021), 2 hôtes, pas de diffusion', () => {
    expect(sousReseau('10.0.0.5/31')).toMatchObject({
      reseau: '10.0.0.4',
      broadcast: null,
      premierHote: '10.0.0.4',
      dernierHote: '10.0.0.5',
      nbAdresses: 2,
      nbHotes: 2,
    });
  });

  it('/32 : hôte unique', () => {
    expect(sousReseau('10.0.0.5/32')).toMatchObject({
      reseau: '10.0.0.5',
      broadcast: null,
      premierHote: '10.0.0.5',
      dernierHote: '10.0.0.5',
      nbHotes: 1,
    });
  });

  it('haut de l’espace d’adressage (bit de poids fort à 1)', () => {
    expect(sousReseau('255.255.255.200/26')).toMatchObject({
      reseau: '255.255.255.192',
      broadcast: '255.255.255.255',
      premierHote: '255.255.255.193',
      dernierHote: '255.255.255.254',
    });
  });

  it('renvoie uniquement des valeurs non signées et ordonnées', () => {
    const r = calculerSousReseau(parseIPv4('200.1.2.3'), 8);
    for (const v of [r.reseau, r.premierHote, r.dernierHote, r.broadcast ?? 0]) {
      expect(v).toBeGreaterThanOrEqual(0);
    }
    expect(r.reseau).toBeLessThan(r.premierHote);
    expect(r.premierHote).toBeLessThan(r.dernierHote);
    expect(r.dernierHote).toBeLessThan(r.broadcast ?? 0);
  });
});

describe('typeAdresse', () => {
  it.each([
    ['10.1.2.3', 'Privée (RFC 1918)'],
    ['172.16.0.1', 'Privée (RFC 1918)'],
    ['172.31.255.255', 'Privée (RFC 1918)'],
    ['172.32.0.1', 'Publique'],
    ['192.168.0.1', 'Privée (RFC 1918)'],
    ['100.64.0.1', 'Partagée CGNAT (RFC 6598)'],
    ['100.128.0.1', 'Publique'],
    ['127.0.0.1', 'Bouclage (loopback)'],
    ['169.254.1.1', 'Lien local (APIPA)'],
    ['192.0.2.1', 'Documentation (TEST-NET-1)'],
    ['198.51.100.1', 'Documentation (TEST-NET-2)'],
    ['203.0.113.1', 'Documentation (TEST-NET-3)'],
    ['224.0.0.1', 'Multicast'],
    ['240.0.0.1', 'Réservée (usage futur)'],
    ['255.255.255.255', 'Diffusion limitée'],
    ['0.0.0.0', 'Réseau courant (« ce réseau »)'],
    ['8.8.8.8', 'Publique'],
  ])('%s → %s', (adresse, type) => {
    expect(typeAdresse(parseIPv4(adresse))).toBe(type);
  });
});

describe('classeAdresse', () => {
  it.each([
    ['0.0.0.0', 'A'],
    ['127.255.255.255', 'A'],
    ['128.0.0.0', 'B'],
    ['191.255.255.255', 'B'],
    ['192.0.0.0', 'C'],
    ['224.0.0.0', 'D'],
    ['240.0.0.0', 'E'],
  ])('%s → classe %s', (adresse, classe) => {
    expect(classeAdresse(parseIPv4(adresse))).toBe(classe);
  });
});

describe('enBinairePointe', () => {
  it('groupe les 32 bits par octet', () => {
    expect(enBinairePointe(parseIPv4('192.168.1.10'))).toBe('11000000.10101000.00000001.00001010');
    expect(enBinairePointe(0)).toBe('00000000.00000000.00000000.00000000');
  });
});
