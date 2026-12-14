import { describe, expect, it } from 'vitest';
import {
  blocContenant,
  decouperPlage,
  listeBlocs,
  MAX_BLOCS_EN_TROP,
  masquePointe,
  pourcentage,
  resumeExact,
  superReseau,
  union,
} from '../src/core/agregation.js';
import { cidr, MAX_RESEAUX, parseReseaux } from '../src/core/appartenance.js';
import { ErreurSaisie, formatIPv4, parseIPv4 } from '../src/core/ipv4/index.js';

/** @typedef {import('../src/core/appartenance.js').Reseau} Reseau */

const ip = parseIPv4;

/** Résumé exact d'une liste, en notation CIDR. */
const exact = (/** @type {string} */ texte) => resumeExact(parseReseaux(texte)).blocs.map((b) => cidr(b.bloc));

/** Super-réseau d'une liste, résumé pour des assertions lisibles. */
function sup(/** @type {string} */ texte) {
  const r = superReseau(parseReseaux(texte));
  return { bloc: cidr(r.bloc), enTrop: r.enTrop, blocsEnTrop: r.blocsEnTrop.map(cidr), total: r.totalBlocsEnTrop };
}

/**
 * Réseau tel que parseReseaux le produirait, pour les tests générés.
 * @param {number} adresse
 * @param {number} prefixe
 * @param {number} ligne
 * @returns {Reseau}
 */
function reseau(adresse, prefixe, ligne) {
  const b = blocContenant(adresse, prefixe);
  return { ligne, nom: '', reseau: b.debut, prefixe, debut: b.debut, fin: b.fin, saisie: null };
}

/** Générateur pseudo-aléatoire déterministe (mulberry32) : les tests restent reproductibles. */
function aleatoire(/** @type {number} */ graine) {
  let a = graine;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

describe('blocContenant', () => {
  it('donne le bloc aligné du préfixe demandé', () => {
    expect(cidr(blocContenant(ip('192.168.1.42'), 24))).toBe('192.168.1.0/24');
    expect(cidr(blocContenant(ip('192.168.1.42'), 32))).toBe('192.168.1.42/32');
    expect(blocContenant(ip('255.255.255.255'), 0)).toEqual({ reseau: 0, prefixe: 0, debut: 0, fin: 2 ** 32 - 1 });
    expect(blocContenant(ip('200.1.2.3'), 1).debut).toBe(2 ** 31);
  });
});

describe('decouperPlage', () => {
  const decoupe = (/** @type {string} */ a, /** @type {string} */ b) => decouperPlage(ip(a), ip(b)).blocs.map(cidr);

  it('donne un seul bloc pour une plage alignée', () => {
    expect(decoupe('10.0.0.0', '10.0.3.255')).toEqual(['10.0.0.0/22']);
    expect(decoupe('10.0.0.5', '10.0.0.5')).toEqual(['10.0.0.5/32']);
  });

  it('découpe une plage non alignée en blocs maximaux', () => {
    expect(decoupe('10.0.0.1', '10.0.0.6')).toEqual(['10.0.0.1/32', '10.0.0.2/31', '10.0.0.4/31', '10.0.0.6/32']);
    expect(decoupe('192.168.0.0', '192.168.4.127')).toEqual(['192.168.0.0/22', '192.168.4.0/25']);
  });

  it('couvre tout l’espace IPv4 et ses extrémités', () => {
    expect(decoupe('0.0.0.0', '255.255.255.255')).toEqual(['0.0.0.0/0']);
    expect(decoupe('0.0.0.1', '255.255.255.255')).toHaveLength(32);
    expect(decoupe('0.0.0.0', '255.255.255.254')).toHaveLength(32);
    expect(decoupe('128.0.0.0', '255.255.255.255')).toEqual(['128.0.0.0/1']);
    expect(decoupe('255.255.255.255', '255.255.255.255')).toEqual(['255.255.255.255/32']);
    expect(decoupe('0.0.0.0', '0.0.0.0')).toEqual(['0.0.0.0/32']);
    expect(decoupe('127.255.255.255', '128.0.0.0')).toEqual(['127.255.255.255/32', '128.0.0.0/32']);
    expect(decoupe('128.0.0.1', '255.255.255.255')).toHaveLength(31);
  });

  it('limite les blocs renvoyés mais les compte tous', () => {
    const r = decouperPlage(ip('0.0.0.1'), ip('255.255.255.255'), 3);
    expect(r.blocs.map(cidr)).toEqual(['0.0.0.1/32', '0.0.0.2/31', '0.0.0.4/30']);
    expect(r.total).toBe(32);
    expect(decouperPlage(0, 10, 0)).toEqual({ blocs: [], total: 3 });
  });
});

describe('union', () => {
  it('fusionne les plages contiguës ou incluses, et garde les autres séparées', () => {
    const plages = union(parseReseaux('10.0.1.0/24\n10.0.0.0/24\n10.0.0.128/25\n10.0.3.0/24'));
    expect(plages.map((p) => `${formatIPv4(p.debut)}-${formatIPv4(p.fin)}`)).toEqual([
      '10.0.0.0-10.0.1.255',
      '10.0.3.0-10.0.3.255',
    ]);
  });
});

describe('resumeExact', () => {
  it('agrège quatre /24 contigus et alignés en un /22', () => {
    expect(exact('172.16.0.0/24\n172.16.1.0/24\n172.16.2.0/24\n172.16.3.0/24')).toEqual(['172.16.0.0/22']);
  });

  it('ne fusionne pas deux /24 contigus mais non alignés', () => {
    expect(exact('10.0.1.0/24\n10.0.2.0/24')).toEqual(['10.0.1.0/24', '10.0.2.0/24']);
  });

  it('agrège ce qui peut l’être et garde le reste (exemple de la page)', () => {
    const texte = 'A 172.16.0.0/24\nB 172.16.1.0/24\nC 172.16.2.0/24\nD 172.16.3.0/24\nServeurs 172.16.4.0/25';
    const r = resumeExact(parseReseaux(texte));
    expect(r.blocs.map((b) => cidr(b.bloc))).toEqual(['172.16.0.0/22', '172.16.4.0/25']);
    expect(r.blocs.map((b) => b.origines.map((o) => o.nom))).toEqual([['A', 'B', 'C', 'D'], ['Serveurs']]);
    expect(r.adresses).toBe(1024 + 128);
    expect(r.redondants).toEqual([]);
  });

  it('agrège quel que soit l’ordre de saisie et sur plusieurs niveaux', () => {
    expect(exact('10.0.0.192/26\n10.0.0.0/25\n10.0.0.128/26')).toEqual(['10.0.0.0/24']);
    expect(exact('10.0.0.3\n10.0.0.0\n10.0.0.2\n10.0.0.1')).toEqual(['10.0.0.0/30']);
  });

  it('retire doublons et préfixes inclus, et les signale', () => {
    const r = resumeExact(parseReseaux('LAN 10.0.0.0/16\nVoix 10.0.5.0/24\nCopie 10.0.0.0/16\nHôte 10.0.5.7'));
    expect(r.blocs.map((b) => cidr(b.bloc))).toEqual(['10.0.0.0/16']);
    expect(r.redondants.map((x) => x.nom)).toEqual(['Copie', 'Voix', 'Hôte']);
    expect(r.blocs[0].origines).toHaveLength(4);
    expect(r.adresses).toBe(65536);
  });

  it('garde comme non redondant le premier saisi de deux doublons', () => {
    const r = resumeExact(parseReseaux('B 10.0.0.0/24\nA 10.0.0.0/24'));
    expect(r.redondants.map((x) => x.ligne)).toEqual([2]);
  });

  it('accepte les adresses non alignées, ramenées à leur bloc', () => {
    expect(exact('192.168.1.42/24\n192.168.0.7/24')).toEqual(['192.168.0.0/23']);
  });

  it('traite les extrémités de l’espace IPv4', () => {
    expect(exact('0.0.0.0/1\n128.0.0.0/1')).toEqual(['0.0.0.0/0']);
    expect(exact('0.0.0.0/0\n10.0.0.0/8')).toEqual(['0.0.0.0/0']);
    expect(exact('255.255.255.254\n255.255.255.255')).toEqual(['255.255.255.254/31']);
    expect(exact('0.0.0.0\n0.0.0.1')).toEqual(['0.0.0.0/31']);
    expect(resumeExact(parseReseaux('0.0.0.0/0')).adresses).toBe(2 ** 32);
  });

  it('lit les masques pointés, /0 compris', () => {
    expect(exact('A 10.0.0.0 255.255.255.0\nB 10.0.1.0 255.255.255.0')).toEqual(['10.0.0.0/23']);
    expect(exact('Tout 10.0.0.0 0.0.0.0\n192.168.1.0/24')).toEqual(['0.0.0.0/0']);
  });

  it('refuse plus de MAX_RESEAUX préfixes', () => {
    const texte = Array.from({ length: MAX_RESEAUX + 1 }, (_, i) => formatIPv4(i * 256)).join('\n');
    expect(() => parseReseaux(texte)).toThrow(/Trop de réseaux/);
  });

  it('renvoie un résumé vide pour une liste vide', () => {
    expect(resumeExact([])).toEqual({ blocs: [], redondants: [], adresses: 0 });
  });

  it('garde un réseau unique tel quel', () => {
    const r = resumeExact(parseReseaux('10.1.2.0/24'));
    expect(r.blocs.map((b) => cidr(b.bloc))).toEqual(['10.1.2.0/24']);
    expect(r.blocs[0].origines).toHaveLength(1);
  });

  it('supporte 1 000 /32 consécutifs', () => {
    const texte = Array.from({ length: 1000 }, (_, i) => formatIPv4(ip('10.0.0.0') + i)).join('\n');
    // 1 000 = 512 + 256 + 128 + 64 + 32 + 8
    expect(exact(texte)).toEqual([
      '10.0.0.0/23',
      '10.0.2.0/24',
      '10.0.3.0/25',
      '10.0.3.128/26',
      '10.0.3.192/27',
      '10.0.3.224/29',
    ]);
  });
});

describe('superReseau', () => {
  it('donne le plus petit bloc commun et les adresses en trop (exemple de la page)', () => {
    expect(sup('172.16.0.0/24\n172.16.1.0/24\n172.16.2.0/24\n172.16.3.0/24\n172.16.4.0/25')).toEqual({
      bloc: '172.16.0.0/21',
      enTrop: 2048 - 1024 - 128,
      blocsEnTrop: ['172.16.4.128/25', '172.16.5.0/24', '172.16.6.0/23'],
      total: 3,
    });
  });

  it('couvre deux /24 contigus mais non alignés par un /22', () => {
    expect(sup('10.0.1.0/24\n10.0.2.0/24')).toEqual({
      bloc: '10.0.0.0/22',
      enTrop: 512,
      blocsEnTrop: ['10.0.0.0/24', '10.0.3.0/24'],
      total: 2,
    });
  });

  it('n’a aucune adresse en trop quand le résumé exact tient en un bloc', () => {
    expect(sup('10.0.0.0/25\n10.0.0.128/25')).toEqual({ bloc: '10.0.0.0/24', enTrop: 0, blocsEnTrop: [], total: 0 });
    expect(sup('10.9.8.7')).toEqual({ bloc: '10.9.8.7/32', enTrop: 0, blocsEnTrop: [], total: 0 });
  });

  it('remonte jusqu’à la route par défaut pour des réseaux de part et d’autre de 128.0.0.0', () => {
    const r = superReseau(parseReseaux('10.0.0.0/8\n192.168.0.0/16'));
    expect(cidr(r.bloc)).toBe('0.0.0.0/0');
    expect(r.adresses).toBe(2 ** 32);
    expect(r.enTrop).toBe(2 ** 32 - 2 ** 24 - 2 ** 16);
  });

  it('détaille les trous en début et en fin de la route par défaut', () => {
    expect(sup('0.0.0.1\n255.255.255.254')).toEqual({
      bloc: '0.0.0.0/0',
      enTrop: 2 ** 32 - 2,
      blocsEnTrop: ['0.0.0.0/32', ...decouperPlage(2, 2 ** 32 - 3).blocs.map(cidr), '255.255.255.255/32'],
      // Trou central : blocs croissants de /31 à /2 jusqu’à 128.0.0.0, puis décroissants de /2 à /31.
      total: 1 + 30 + 30 + 1,
    });
  });

  it('n’a rien en trop quand 0.0.0.0/0 est dans la liste', () => {
    expect(sup('10.0.0.0/8\n0.0.0.0/0\n255.255.255.255')).toEqual({
      bloc: '0.0.0.0/0',
      enTrop: 0,
      blocsEnTrop: [],
      total: 0,
    });
  });

  it('refuse une liste vide', () => {
    expect(() => superReseau([])).toThrow(RangeError);
  });

  it('traite 1 000 /32 dispersés sur tout l’espace en moins de 500 ms', () => {
    const hasard = aleatoire(1);
    const texte = Array.from({ length: MAX_RESEAUX }, () => formatIPv4(Math.floor(hasard() * 2 ** 32))).join('\n');
    const debut = performance.now();
    const reseaux = parseReseaux(texte);
    const exactes = resumeExact(reseaux);
    const r = superReseau(reseaux);
    const complet = superReseau(reseaux, Number.POSITIVE_INFINITY);
    expect(performance.now() - debut).toBeLessThan(500);
    expect(exactes.blocs.length).toBeLessThanOrEqual(MAX_RESEAUX);
    expect(r.blocsEnTrop).toHaveLength(MAX_BLOCS_EN_TROP);
    expect(complet.blocsEnTrop).toHaveLength(r.totalBlocsEnTrop);
    expect(r.enTrop).toBe(r.adresses - exactes.adresses);
  });

  it('trouve le super-réseau de deux adresses voisines de part et d’autre d’une frontière', () => {
    expect(sup('10.0.0.255\n10.0.1.0').bloc).toBe('10.0.0.0/23');
    expect(sup('127.255.255.255\n128.0.0.0').bloc).toBe('0.0.0.0/0');
    expect(sup('255.255.255.255\n255.255.255.254').bloc).toBe('255.255.255.254/31');
  });

  it('limite les blocs en trop affichés, mais en donne le nombre et le total exacts', () => {
    // Une adresse sur deux : 300 trous d'une adresse entre 301 /32.
    const texte = Array.from({ length: 301 }, (_, i) => formatIPv4(ip('10.0.0.0') + 2 * i)).join('\n');
    const r = superReseau(parseReseaux(texte));
    expect(cidr(r.bloc)).toBe('10.0.0.0/22');
    expect(r.blocsEnTrop).toHaveLength(MAX_BLOCS_EN_TROP);
    // 300 trous, puis 10.0.2.89 – 10.0.3.255 en /32, /31, /30, /27, /25 et /24.
    expect(r.totalBlocsEnTrop).toBe(300 + 6);
    expect(r.enTrop).toBe(1024 - 301);
    expect(superReseau(parseReseaux(texte), Number.POSITIVE_INFINITY).blocsEnTrop).toHaveLength(306);
  });
});

describe('propriétés sur des listes générées', () => {
  /**
   * Fenêtres de 4 096 adresses où tirer les réseaux : au milieu de l'espace, à ses deux extrémités,
   * et à cheval sur 128.0.0.0 (bit de poids fort, au-delà des entiers signés 32 bits).
   */
  const FENETRES = [ip('10.0.0.0'), 0, 2 ** 31 - 2048, 2 ** 32 - 4096];

  /**
   * Liste aléatoire dans une fenêtre de 4 096 adresses, assez dense pour produire inclusions,
   * doublons, blocs contigus et trous.
   * @param {() => number} hasard
   * @param {number} base début de la fenêtre
   */
  function listeAleatoire(hasard, base) {
    const n = 1 + Math.floor(hasard() * 12);
    return Array.from({ length: n }, (_, i) =>
      reseau(base + Math.floor(hasard() * 4096), 22 + Math.floor(hasard() * 11), i + 1),
    );
  }

  /** Ensemble des adresses couvertes par des blocs. */
  const couvertes = (/** @type {{ debut: number, fin: number }[]} */ blocs) => {
    const ensemble = new Set();
    for (const b of blocs) for (let a = b.debut; a <= b.fin; a++) ensemble.add(a);
    return ensemble;
  };

  it('le résumé exact couvre exactement les mêmes adresses avec des blocs maximaux', () => {
    const hasard = aleatoire(42);
    for (let essai = 0; essai < 400; essai++) {
      const reseaux = listeAleatoire(hasard, FENETRES[essai % FENETRES.length]);
      const attendu = couvertes(reseaux);
      const { blocs, adresses, redondants } = resumeExact(reseaux);
      const obtenus = blocs.map((b) => b.bloc);

      expect(couvertes(obtenus)).toEqual(attendu);
      expect(adresses).toBe(attendu.size);
      // Triés et disjoints.
      for (let i = 1; i < obtenus.length; i++) expect(obtenus[i].debut).toBeGreaterThan(obtenus[i - 1].fin);
      // Maximaux : le bloc parent de chacun n'est pas entièrement couvert (sinon on aurait pu fusionner).
      for (const b of obtenus) {
        const parent = blocContenant(b.debut, b.prefixe - 1);
        let complet = true;
        for (let a = parent.debut; a <= parent.fin && complet; a++) complet = attendu.has(a);
        expect(complet).toBe(false);
      }
      // Chaque réseau saisi est rattaché à un seul bloc, qui le contient.
      expect(blocs.flatMap((b) => b.origines)).toHaveLength(reseaux.length);
      for (const { bloc, origines } of blocs) {
        for (const o of origines) expect(o.debut >= bloc.debut && o.fin <= bloc.fin).toBe(true);
      }
      // Redondants : exactement ceux contenus dans un autre réseau (le premier saisi des doublons reste).
      const attendusRedondants = reseaux.filter((r) =>
        reseaux.some(
          (s) => s !== r && s.debut <= r.debut && s.fin >= r.fin && (s.prefixe < r.prefixe || s.ligne < r.ligne),
        ),
      );
      expect(new Set(redondants)).toEqual(new Set(attendusRedondants));
    }
  });

  it('le super-réseau est minimal et ses blocs en trop sont exactement le complément', () => {
    const hasard = aleatoire(7);
    for (let essai = 0; essai < 400; essai++) {
      const reseaux = listeAleatoire(hasard, FENETRES[essai % FENETRES.length]);
      const attendu = couvertes(reseaux);
      const r = superReseau(reseaux, Number.POSITIVE_INFINITY);
      const min = Math.min(...reseaux.map((x) => x.debut));
      const max = Math.max(...reseaux.map((x) => x.fin));

      expect(r.bloc.debut <= min && r.bloc.fin >= max).toBe(true);
      if (r.bloc.prefixe < 32) {
        // Aucun des deux sous-blocs ne contient toute la liste.
        const moitie = blocContenant(min, r.bloc.prefixe + 1);
        expect(moitie.fin < max).toBe(true);
      }
      expect(r.adresses).toBe(r.bloc.fin - r.bloc.debut + 1);
      expect(r.enTrop).toBe(r.adresses - attendu.size);
      expect(r.totalBlocsEnTrop).toBe(r.blocsEnTrop.length);
      const totalEnTrop = r.blocsEnTrop.reduce((t, b) => t + b.fin - b.debut + 1, 0);
      expect(totalEnTrop).toBe(r.enTrop);
      if (r.adresses <= 2 ** 16) {
        const enTrop = couvertes(r.blocsEnTrop);
        expect(enTrop.size).toBe(r.enTrop);
        for (const a of enTrop) expect(attendu.has(a)).toBe(false);
      } else {
        // Bloc trop grand pour être énuméré : le compte ci-dessus suffit, avec des blocs disjoints de la liste.
        for (const b of r.blocsEnTrop) {
          for (const x of reseaux) expect(b.fin < x.debut || b.debut > x.fin).toBe(true);
        }
      }
    }
    // Jusqu'à 65 536 adresses énumérées par essai : environ 7 s sur une machine lente (5 s par défaut).
  }, 30_000);
});

describe('masquePointe et listeBlocs', () => {
  const blocs = resumeExact(parseReseaux('172.16.0.0/22\n172.16.4.0/25\n0.0.0.0/0')).blocs.map((b) => b.bloc);

  it('écrit le masque pointé, y compris /0 et /32', () => {
    expect(masquePointe({ prefixe: 22 })).toBe('255.255.252.0');
    expect(masquePointe({ prefixe: 0 })).toBe('0.0.0.0');
    expect(masquePointe({ prefixe: 32 })).toBe('255.255.255.255');
  });

  it('liste les blocs en CIDR ou en adresse + masque, un par ligne', () => {
    const deux = resumeExact(parseReseaux('172.16.0.0/22\n172.16.4.0/25')).blocs.map((b) => b.bloc);
    expect(listeBlocs(deux)).toBe('172.16.0.0/22\n172.16.4.0/25');
    expect(listeBlocs(deux, 'masque')).toBe('172.16.0.0 255.255.252.0\n172.16.4.0 255.255.255.128');
    expect(listeBlocs(blocs, 'masque')).toBe('0.0.0.0 0.0.0.0');
    expect(listeBlocs([])).toBe('');
  });
});

describe('pourcentage', () => {
  it('arrondit au dixième, en français', () => {
    expect(pourcentage(896, 2048)).toBe('43,8 %');
    expect(pourcentage(512, 1024)).toBe('50 %');
    expect(pourcentage(0, 1024)).toBe('0 %');
    expect(pourcentage(1024, 1024)).toBe('100 %');
  });

  it('n’affiche jamais 0 % pour une part non nulle ni 100 % pour une part incomplète', () => {
    expect(pourcentage(1, 2 ** 32)).toBe('0,1 %');
    expect(pourcentage(2 ** 32 - 1, 2 ** 32)).toBe('99,9 %');
    expect(pourcentage(1, 2000)).toBe('0,1 %');
    expect(pourcentage(1999, 2000)).toBe('99,9 %');
    expect(pourcentage(0, 2 ** 32)).toBe('0 %');
    expect(pourcentage(2 ** 32, 2 ** 32)).toBe('100 %');
  });
});

describe('erreurs de saisie (lecture partagée avec l’outil d’appartenance)', () => {
  it('refuse une liste vide ou une ligne invalide en citant la ligne', () => {
    expect(() => parseReseaux('\n# rien\n')).toThrow(ErreurSaisie);
    expect(() => parseReseaux('10.0.0.0/24\n10.0.0.0/33')).toThrow(/^Ligne 2 :/);
    expect(() => parseReseaux('10.0.0.0/24\n10.0.256.0/24')).toThrow(/^Ligne 2 :/);
    expect(() => parseReseaux('Agence 10.0.0.0 255.0.255.0')).toThrow(ErreurSaisie);
    expect(() => parseReseaux('Agence')).toThrow(/n'est pas un réseau/);
  });
});
