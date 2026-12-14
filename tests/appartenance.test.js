import { describe, expect, it } from 'vitest';
import {
  appartenance,
  chevauchements,
  cidr,
  contient,
  MAX_CHEVAUCHEMENTS,
  MAX_RESEAUX,
  noteNormalisation,
  parseAdresseSeule,
  parseReseaux,
  rapportChevauchements,
  roleAdresse,
} from '../src/core/appartenance.js';
import { ErreurSaisie, formatIPv4, parseIPv4 } from '../src/core/ipv4/index.js';

/** Liste lue puis résumée en « nom cidr » pour des assertions lisibles. */
const lire = (/** @type {string} */ texte) => parseReseaux(texte).map((r) => `${r.nom} ${cidr(r)}`.trim());

/** Chevauchements résumés en « L<englobant> relation L<inclus> ». */
function paires(/** @type {string} */ texte) {
  const r = chevauchements(parseReseaux(texte));
  return {
    total: r.total,
    paires: r.paires.map((p) => `L${p.englobant.ligne} ${p.relation} L${p.inclus.ligne}`),
  };
}

describe('parseReseaux', () => {
  it('lit les écritures CIDR, masque pointé, « / » espacé et adresse seule', () => {
    expect(lire('10.0.0.0/8\n172.16.0.0 255.240.0.0\n192.168.0.0 / 16\n  192.168.1.1  \n10.0.0.0 /24')).toEqual([
      '10.0.0.0/8',
      '172.16.0.0/12',
      '192.168.0.0/16',
      '192.168.1.1/32',
      '10.0.0.0/24',
    ]);
  });

  it('lit un nom facultatif, suivi ou non de « : »', () => {
    expect(
      lire('LAN siège 10.0.0.0/16\nVPN : 10.8.0.0/24\nDMZ: 172.16.0.0 255.255.255.0\nRouteur 2 192.0.2.1'),
    ).toEqual(['LAN siège 10.0.0.0/16', 'VPN 10.8.0.0/24', 'DMZ 172.16.0.0/24', 'Routeur 2 192.0.2.1/32']);
  });

  it('ignore les lignes vides et les commentaires, et numérote les lignes', () => {
    const r = parseReseaux('# Plan du site\n\n10.0.0.0/8\n  # autre\n192.168.0.0/16');
    expect(r.map((x) => x.ligne)).toEqual([3, 5]);
  });

  it('normalise une adresse qui n’est pas l’adresse réseau et la retient', () => {
    const [r] = parseReseaux('192.168.1.42/24');
    expect(cidr(r)).toBe('192.168.1.0/24');
    expect(r.saisie).toBe(parseIPv4('192.168.1.42'));
    expect(parseReseaux('192.168.1.0/24')[0].saisie).toBeNull();
  });

  it('calcule début et fin, y compris aux extrémités de l’espace IPv4', () => {
    const [tout, haut, hote] = parseReseaux('0.0.0.0/0\n255.255.255.0/24\n255.255.255.255/32');
    expect([tout.debut, tout.fin]).toEqual([0, 2 ** 32 - 1]);
    expect([formatIPv4(haut.debut), formatIPv4(haut.fin)]).toEqual(['255.255.255.0', '255.255.255.255']);
    expect(hote.debut).toBe(hote.fin);
    expect(haut.fin).toBeGreaterThan(0); // pas de débordement en négatif au-delà de 128.0.0.0
  });

  it('accepte /0, /31 et /32', () => {
    expect(lire('0.0.0.0/0\n10.0.0.0/31\n10.0.0.5/32')).toEqual(['0.0.0.0/0', '10.0.0.0/31', '10.0.0.5/32']);
  });

  it('refuse une liste vide', () => {
    expect(() => parseReseaux('')).toThrow(ErreurSaisie);
    expect(() => parseReseaux('\n  \n# rien')).toThrow(/au moins un réseau/);
  });

  it('indique la ligne fautive', () => {
    expect(() => parseReseaux('10.0.0.0/8\n\n10.0.0.256/24')).toThrow(/^Ligne 3 : .*256/);
    expect(() => parseReseaux('10.0.0.0/33')).toThrow(/^Ligne 1 : /);
    expect(() => parseReseaux('LAN')).toThrow(/^Ligne 1 : « LAN » n'est pas un réseau/);
    expect(() => parseReseaux('10.0.0.0/')).toThrow(/^Ligne 1 : /);
    expect(() => parseReseaux('10.0.0.0/8/9')).toThrow(/^Ligne 1 : /);
    expect(() => parseReseaux('10.0.0.0 255.0.255.0')).toThrow(/contigus/);
    expect(() => parseReseaux('010.0.0.0/8')).toThrow(/zéro initial/);
  });

  it('lit un masque pointé après « / » et les masques extrêmes', () => {
    expect(lire('10.0.0.0/255.0.0.0\n10.0.0.0 / 255.255.0.0\n0.0.0.0 0.0.0.0\n10.0.0.1 255.255.255.255')).toEqual([
      '10.0.0.0/8',
      '10.0.0.0/16',
      '0.0.0.0/0',
      '10.0.0.1/32',
    ]);
  });

  it('garde intact un nom qui contient « / » (relecture Gemini)', () => {
    expect(lire('Prod / DMZ 10.0.0.0/24\nSite A / 10.1.0.0/16\nA/B : 10.2.0.0 / 16')).toEqual([
      'Prod / DMZ 10.0.0.0/24',
      'Site A / 10.1.0.0/16',
      'A/B 10.2.0.0/16',
    ]);
  });

  it('accepte les fins de ligne Windows', () => {
    expect(lire('LAN 10.0.0.0/8\r\n\r\nVPN 10.8.0.0/24\r\n')).toEqual(['LAN 10.0.0.0/8', 'VPN 10.8.0.0/24']);
  });

  it('refuse les écritures incomplètes ou mélangées', () => {
    expect(() => parseReseaux('10.0.0.0 24')).toThrow(/« 24 » n'est pas un réseau/);
    expect(() => parseReseaux('10.0.0.0 255.255.255.0/24')).toThrow('deux adresses : écrivez 10.0.0.0/24 ');
    expect(() => parseReseaux('10.0.0/24')).toThrow(/4 nombres/);
  });

  it('suggère /32 quand la seconde de deux adresses n’est pas un masque', () => {
    expect(() => parseReseaux('Relais 1.2.3.4 10.0.0.1')).toThrow(/Pour une adresse seule, écrivez 10\.0\.0\.1\/32\./);
    expect(lire('Relais 1.2.3.4 10.0.0.1/32')).toEqual(['Relais 1.2.3.4 10.0.0.1/32']);
  });

  it('refuse plus de MAX_RESEAUX réseaux', () => {
    const lignes = Array.from({ length: MAX_RESEAUX }, (_, i) => `10.${i >> 8}.${i & 255}.0/24`);
    expect(parseReseaux(lignes.join('\n'))).toHaveLength(MAX_RESEAUX);
    expect(() => parseReseaux([...lignes, '192.168.0.0/16'].join('\n'))).toThrow(/Trop de réseaux/);
  });

  it('ne compte pas les lignes vides et les commentaires dans la limite', () => {
    const lignes = Array.from({ length: MAX_RESEAUX }, (_, i) => `# réseau ${i}\n\n10.${i >> 8}.${i & 255}.0/24`);
    expect(parseReseaux(lignes.join('\n'))).toHaveLength(MAX_RESEAUX);
  });
});

describe('parseAdresseSeule', () => {
  it('lit une adresse, espaces de bord compris', () => {
    expect(parseAdresseSeule(' 10.0.20.130 ')).toBe(parseIPv4('10.0.20.130'));
  });

  it('refuse un masque, une adresse invalide ou une saisie vide', () => {
    expect(() => parseAdresseSeule('10.0.0.1/24')).toThrow(/sans masque/);
    expect(() => parseAdresseSeule('10.0.0.1 255.0.0.0')).toThrow(/sans masque/);
    expect(() => parseAdresseSeule('10.0.0')).toThrow(ErreurSaisie);
    expect(() => parseAdresseSeule('')).toThrow(ErreurSaisie);
  });
});

describe('contient et roleAdresse', () => {
  const [lan] = parseReseaux('192.168.1.0/24');

  it('teste les bornes du bloc', () => {
    expect(contient(parseIPv4('192.168.1.0'), lan)).toBe(true);
    expect(contient(parseIPv4('192.168.1.255'), lan)).toBe(true);
    expect(contient(parseIPv4('192.168.0.255'), lan)).toBe(false);
    expect(contient(parseIPv4('192.168.2.0'), lan)).toBe(false);
  });

  it('distingue adresse réseau, diffusion et hôte', () => {
    expect(roleAdresse(parseIPv4('192.168.1.0'), lan)).toBe('reseau');
    expect(roleAdresse(parseIPv4('192.168.1.255'), lan)).toBe('diffusion');
    expect(roleAdresse(parseIPv4('192.168.1.7'), lan)).toBe('hote');
  });

  it('considère toutes les adresses d’un /31 ou d’un /32 comme des hôtes', () => {
    const [p2p, hote] = parseReseaux('10.0.0.0/31\n10.0.0.9/32');
    expect(roleAdresse(parseIPv4('10.0.0.0'), p2p)).toBe('hote');
    expect(roleAdresse(parseIPv4('10.0.0.1'), p2p)).toBe('hote');
    expect(roleAdresse(parseIPv4('10.0.0.9'), hote)).toBe('hote');
  });

  it('gère /0 et les adresses hautes', () => {
    const [tout] = parseReseaux('0.0.0.0/0');
    expect(contient(parseIPv4('255.255.255.255'), tout)).toBe(true);
    expect(contient(0, tout)).toBe(true);
    expect(roleAdresse(0, tout)).toBe('reseau');
    expect(roleAdresse(parseIPv4('255.255.255.255'), tout)).toBe('diffusion');
    expect(roleAdresse(parseIPv4('128.0.0.0'), tout)).toBe('hote');
  });
});

describe('appartenance', () => {
  const liste = parseReseaux(
    'LAN 10.0.0.0/16\nServeurs 10.0.20.0/24\nInvités 192.168.10.0/24\nLabo 10.0.20.128/25\nDéfaut 0.0.0.0/0',
  );

  it('liste les réseaux contenants dans l’ordre de saisie et retient le plus spécifique', () => {
    const r = appartenance(parseIPv4('10.0.20.130'), liste);
    expect(r.contenants.map((x) => x.nom)).toEqual(['LAN', 'Serveurs', 'Labo', 'Défaut']);
    expect(r.plusSpecifique?.nom).toBe('Labo');
  });

  it('se rabat sur la route par défaut', () => {
    const r = appartenance(parseIPv4('8.8.8.8'), liste);
    expect(r.contenants.map((x) => x.nom)).toEqual(['Défaut']);
    expect(r.plusSpecifique?.nom).toBe('Défaut');
  });

  it('renvoie une liste vide si aucun réseau ne contient l’adresse', () => {
    const r = appartenance(parseIPv4('172.16.0.1'), parseReseaux('10.0.0.0/8\n192.168.0.0/16'));
    expect(r.contenants).toEqual([]);
    expect(r.plusSpecifique).toBeNull();
  });

  it('à préfixe égal, garde le premier saisi', () => {
    const r = appartenance(parseIPv4('10.1.1.1'), parseReseaux('A 10.1.1.0/24\nB 10.1.1.0/24'));
    expect(r.plusSpecifique?.nom).toBe('A');
  });
});

describe('chevauchements', () => {
  it('ne signale rien pour des réseaux disjoints, même adjacents', () => {
    expect(paires('10.0.0.0/24\n10.0.1.0/24\n10.0.2.0/23\n192.168.0.0/16')).toEqual({ total: 0, paires: [] });
  });

  it('détecte l’inclusion, quel que soit l’ordre de saisie', () => {
    expect(paires('10.0.1.0/24\n10.0.0.0/16')).toEqual({ total: 1, paires: ['L2 contient L1'] });
    expect(paires('10.0.0.0/16\n10.0.1.0/24')).toEqual({ total: 1, paires: ['L1 contient L2'] });
  });

  it('détecte les doublons, y compris écrits différemment', () => {
    expect(paires('10.0.0.0/24\n10.0.0.77 255.255.255.0')).toEqual({ total: 1, paires: ['L1 identique L2'] });
  });

  it('trouve toutes les paires d’une chaîne d’inclusions, du plus proche au plus large', () => {
    expect(paires('LAN 10.0.0.0/16\nServeurs 10.0.20.0/24\nInvités 192.168.10.0/24\nLabo 10.0.20.128/25')).toEqual({
      total: 3,
      paires: ['L1 contient L2', 'L2 contient L4', 'L1 contient L4'],
    });
  });

  it('referme les blocs terminés : des frères ne se chevauchent pas', () => {
    expect(paires('10.0.0.0/8\n10.0.0.0/9\n10.128.0.0/9\n10.128.0.0/10')).toEqual({
      total: 4,
      paires: ['L1 contient L2', 'L1 contient L3', 'L3 contient L4', 'L1 contient L4'],
    });
  });

  it('gère une liste vide et un réseau unique', () => {
    expect(chevauchements([])).toEqual({ paires: [], total: 0 });
    expect(paires('10.0.0.0/8')).toEqual({ total: 0, paires: [] });
  });

  it('dépile partiellement une chaîne d’inclusions suivie de frères', () => {
    // L1 /8 ⊃ L2 /16 ⊃ L3 /24 ; L4 est un second /24 dans L2 ; L5 un second /16 dans L1.
    expect(paires('10.0.0.0/8\n10.1.0.0/16\n10.1.1.0/24\n10.1.2.0/24\n10.2.0.0/16')).toEqual({
      total: 6,
      paires: [
        'L1 contient L2',
        'L2 contient L3',
        'L1 contient L3',
        'L2 contient L4',
        'L1 contient L4',
        'L1 contient L5',
      ],
    });
  });

  it('compte sans erreur 1 000 réseaux identiques', () => {
    const r = chevauchements(parseReseaux(Array(MAX_RESEAUX).fill('10.0.0.0/24').join('\n')));
    expect(r.total).toBe((MAX_RESEAUX * (MAX_RESEAUX - 1)) / 2);
    expect(r.paires).toHaveLength(MAX_CHEVAUCHEMENTS);
  });

  it('gère /0, /32 et les adresses hautes', () => {
    expect(paires('0.0.0.0/0\n255.255.255.255\n255.255.255.0/24\n128.0.0.0/1')).toEqual({
      total: 6,
      paires: [
        'L1 contient L4',
        'L4 contient L3',
        'L1 contient L3',
        'L3 contient L2',
        'L4 contient L2',
        'L1 contient L2',
      ],
    });
  });

  it('compte toutes les paires mais n’en détaille que MAX_CHEVAUCHEMENTS', () => {
    // 30 copies du même réseau : 30 × 29 / 2 = 435 paires.
    const r = chevauchements(parseReseaux(Array(30).fill('10.0.0.0/24').join('\n')));
    expect(r.total).toBe(435);
    expect(r.paires).toHaveLength(MAX_CHEVAUCHEMENTS);
    expect(r.paires.every((p) => p.relation === 'identique' && p.englobant.ligne < p.inclus.ligne)).toBe(true);
  });

  it('produit un rapport texte', () => {
    const texte = (/** @type {string} */ t) => rapportChevauchements(chevauchements(parseReseaux(t)));
    expect(texte('10.0.0.0/8\n192.168.0.0/16')).toBe('Aucun chevauchement.');
    expect(texte('LAN : 10.0.0.0/16\n10.0.1.0/24\nCopie 10.0.0.0 255.255.0.0')).toBe(
      [
        '10.0.0.0/16 (LAN, ligne 1) est identique à 10.0.0.0/16 (Copie, ligne 3)',
        '10.0.0.0/16 (Copie, ligne 3) contient 10.0.1.0/24 (ligne 2)',
        '10.0.0.0/16 (LAN, ligne 1) contient 10.0.1.0/24 (ligne 2)',
      ].join('\n'),
    );
    expect(texte(Array(30).fill('10.0.0.0/24').join('\n')).split('\n').at(-1)).toBe(
      `… et ${435 - MAX_CHEVAUCHEMENTS} autres chevauchements.`,
    );
  });

  it('reste rapide sur une liste de taille maximale', () => {
    const lignes = Array.from({ length: MAX_RESEAUX }, (_, i) => `10.${i >> 8}.${i & 255}.0/24`);
    const debut = performance.now();
    const r = chevauchements(parseReseaux(['10.0.0.0/8', ...lignes.slice(1)].join('\n')));
    expect(r.total).toBe(MAX_RESEAUX - 1);
    expect(performance.now() - debut).toBeLessThan(500);
  });
});

describe('noteNormalisation', () => {
  it('ne dit rien si toutes les adresses sont des adresses réseau', () => {
    expect(noteNormalisation(parseReseaux('10.0.0.0/8\n10.0.0.1'))).toBeNull();
  });

  it('cite une ligne ramenée à son bloc, au singulier', () => {
    expect(noteNormalisation(parseReseaux('10.0.0.0/8\nLAN 192.168.1.42/24'))).toBe(
      'Cette adresse n’est pas une adresse réseau et a été ramenée au bloc qui la contient : ligne 2 : 192.168.1.42/24 → 192.168.1.0/24.',
    );
  });

  it('cite les premières lignes et compte les autres, au pluriel', () => {
    const texte = Array.from({ length: 8 }, (_, i) => `10.0.${i}.1/24`).join('\n');
    const note = noteNormalisation(parseReseaux(texte), 2);
    expect(note).toMatch(
      /^Ces adresses ne sont pas des adresses réseau et ont été ramenées chacune au bloc qui la contient : /,
    );
    expect(note).toContain('ligne 1 : 10.0.0.1/24 → 10.0.0.0/24 ; ligne 2 : 10.0.1.1/24 → 10.0.1.0/24 ; et 6 autres.');
    expect(noteNormalisation(parseReseaux('10.0.0.1/24\n10.0.1.1/24'), 1)).toMatch(/ ; et 1 autre\.$/);
  });
});
