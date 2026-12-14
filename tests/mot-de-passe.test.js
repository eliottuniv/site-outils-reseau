import { describe, expect, it } from 'vitest';
import { MOTS_ACCENTUES } from '../src/core/donnees/mots-accentues.js';
import { MOTS } from '../src/core/donnees/mots-francais.js';
import { ErreurSaisie } from '../src/core/ipv4/index.js';
import {
  AMBIGUS,
  analyserMotDePasse,
  ESSAIS_PAR_SECONDE,
  entierAleatoire,
  entropieMotDePasse,
  entropiePhrase,
  FAMILLES,
  formaterDuree,
  genererMotDePasse,
  genererPhrase,
  jeuxDeCaracteres,
  LONGUEUR_ANALYSE_MAX,
  LONGUEUR_MAX,
  LONGUEUR_MIN,
  log2Grand,
  NB_MOTS_MAX,
  NB_MOTS_MIN,
  niveauForce,
  nombreDeMotsDePasse,
  OPTIONS_DEFAUT,
  SEPARATEUR,
  sansAccent,
  tempsDeCassage,
} from '../src/core/mot-de-passe.js';

/** @typedef {import('../src/core/mot-de-passe.js').Options} Options */
/** @typedef {import('../src/core/mot-de-passe.js').Source} Source */

/**
 * Source pseudo-aléatoire reproductible (xorshift32) : mêmes tirages à chaque exécution.
 * @param {number} graine
 * @returns {Source}
 */
function sourceDeterministe(graine) {
  let etat = graine >>> 0 || 1;
  return (tableau) => {
    for (let i = 0; i < tableau.length; i++) {
      etat ^= etat << 13;
      etat >>>= 0;
      etat ^= etat >>> 17;
      etat ^= etat << 5;
      etat >>>= 0;
      tableau[i] = etat;
    }
    return tableau;
  };
}

/**
 * Source qui renvoie une suite fixe de valeurs, puis recommence.
 * @param {number[]} valeurs
 * @returns {Source}
 */
function sourceFixe(valeurs) {
  let i = 0;
  return (tableau) => {
    for (let j = 0; j < tableau.length; j++) tableau[j] = valeurs[i++ % valeurs.length];
    return tableau;
  };
}

const FAMILLES_NOMS = /** @type {(keyof typeof FAMILLES)[]} */ (Object.keys(FAMILLES));

/** Les 15 combinaisons non vides de familles, avec et sans exclusion des ambigus (30 options). */
const TOUTES_OPTIONS = /** @type {Options[]} */ (
  Array.from({ length: 15 }, (_, i) => i + 1).flatMap((masque) =>
    [false, true].map((exclureAmbigus) => ({
      majuscules: Boolean(masque & 1),
      minuscules: Boolean(masque & 2),
      chiffres: Boolean(masque & 4),
      symboles: Boolean(masque & 8),
      exclureAmbigus,
    })),
  )
);

describe('entierAleatoire', () => {
  it('reste dans [0, n[', () => {
    const source = sourceDeterministe(42);
    for (const n of [1, 2, 7, 10, 87, 1218, 2 ** 32]) {
      for (let i = 0; i < 200; i++) {
        const x = entierAleatoire(n, source);
        expect(Number.isInteger(x)).toBe(true);
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThan(n);
      }
    }
  });

  it('rejette les tirages de la tranche incomplète (pas de biais du modulo)', () => {
    // Pour n = 3, 2^32 = 3 × 1 431 655 765 + 1 : la limite est 4 294 967 295 (2^32 − 1).
    // Le tirage 4 294 967 295 ne doit pas donner 0 (il est rejeté), le suivant (5) donne 2.
    expect(entierAleatoire(3, sourceFixe([4_294_967_295, 5]))).toBe(2);
  });

  it('est uniforme : chaque valeur sort à peu près autant de fois que les autres', () => {
    const n = 10;
    const tirages = 100_000;
    const compte = new Array(n).fill(0);
    for (let i = 0; i < tirages; i++) compte[entierAleatoire(n)]++;
    // Khi-deux à 9 degrés de liberté : le seuil de 1 pour 100 000 est environ 37.
    const attendu = tirages / n;
    const khi2 = compte.reduce((s, c) => s + (c - attendu) ** 2 / attendu, 0);
    expect(khi2).toBeLessThan(37);
  });

  it('refuse une borne invalide', () => {
    for (const n of [0, -1, 1.5, Number.NaN, 2 ** 32 + 1]) {
      expect(() => entierAleatoire(n)).toThrow(RangeError);
    }
  });

  it('détecte une source défaillante au lieu de boucler sans fin', () => {
    expect(() => entierAleatoire(3, sourceFixe([4_294_967_295]))).toThrow('Source de hasard défaillante.');
  });
});

describe('jeuxDeCaracteres', () => {
  it('donne un jeu par famille cochée, dans l’ordre', () => {
    expect(jeuxDeCaracteres(OPTIONS_DEFAUT)).toEqual([
      FAMILLES.majuscules,
      FAMILLES.minuscules,
      FAMILLES.chiffres,
      FAMILLES.symboles,
    ]);
    expect(jeuxDeCaracteres({ ...OPTIONS_DEFAUT, majuscules: false, symboles: false })).toEqual([
      FAMILLES.minuscules,
      FAMILLES.chiffres,
    ]);
  });

  it('a des familles disjointes, sans doublon ni espace', () => {
    const tous = Object.values(FAMILLES).join('');
    expect(new Set(tous).size).toBe(tous.length);
    expect(tous).not.toMatch(/\s/);
    expect(FAMILLES.symboles).not.toMatch(/["'`\\<>]/);
  });

  it('retire 0, O, 1, l et I quand on exclut les caractères ambigus', () => {
    const jeux = jeuxDeCaracteres({ ...OPTIONS_DEFAUT, exclureAmbigus: true });
    const tous = jeux.join('');
    for (const c of AMBIGUS) expect(tous).not.toContain(c);
    expect(jeux.map((j) => j.length)).toEqual([24, 25, 8, FAMILLES.symboles.length]);
  });

  it('exige au moins une famille', () => {
    const aucune = { majuscules: false, minuscules: false, chiffres: false, symboles: false, exclureAmbigus: false };
    expect(() => jeuxDeCaracteres(aucune)).toThrow(ErreurSaisie);
    expect(() => genererMotDePasse(16, aucune)).toThrow('Cochez au moins une famille de caractères.');
  });
});

describe('genererMotDePasse', () => {
  it('respecte la longueur demandée, de 8 à 64', () => {
    for (const longueur of [LONGUEUR_MIN, 12, 16, 33, LONGUEUR_MAX]) {
      expect(genererMotDePasse(longueur, OPTIONS_DEFAUT)).toHaveLength(longueur);
    }
  });

  it('refuse une longueur hors limites ou non entière', () => {
    for (const longueur of [0, 7, 65, 16.5, Number.NaN]) {
      expect(() => genererMotDePasse(longueur, OPTIONS_DEFAUT)).toThrow(ErreurSaisie);
    }
  });

  it('n’utilise que les caractères autorisés et contient chaque famille cochée (30 combinaisons)', () => {
    const source = sourceDeterministe(2026);
    for (const options of TOUTES_OPTIONS) {
      const jeux = jeuxDeCaracteres(options);
      const alphabet = jeux.join('');
      for (let i = 0; i < 40; i++) {
        const mdp = genererMotDePasse(LONGUEUR_MIN, options, source);
        expect(mdp).toHaveLength(LONGUEUR_MIN);
        for (const c of mdp) expect(alphabet).toContain(c);
        for (const jeu of jeux) expect([...mdp].some((c) => jeu.includes(c))).toBe(true);
        if (options.exclureAmbigus) for (const c of AMBIGUS) expect(mdp).not.toContain(c);
        for (const famille of FAMILLES_NOMS) {
          if (!options[famille]) for (const c of FAMILLES[famille]) expect(mdp).not.toContain(c);
        }
      }
    }
  });

  it('utilise tout l’alphabet, à chaque position', () => {
    const source = sourceDeterministe(7);
    const vus = new Set();
    const premiers = new Set();
    for (let i = 0; i < 2000; i++) {
      const mdp = genererMotDePasse(16, OPTIONS_DEFAUT, source);
      for (const c of mdp) vus.add(c);
      premiers.add(mdp[0]);
    }
    const alphabet = jeuxDeCaracteres(OPTIONS_DEFAUT).join('');
    expect(vus.size).toBe(alphabet.length);
    // Aucune famille n'est imposée en première position : toutes y apparaissent.
    expect(premiers.size).toBe(alphabet.length);
  });

  it('est reproductible avec une même source, et varie avec crypto.getRandomValues', () => {
    expect(genererMotDePasse(20, OPTIONS_DEFAUT, sourceDeterministe(1))).toBe(
      genererMotDePasse(20, OPTIONS_DEFAUT, sourceDeterministe(1)),
    );
    const tirages = new Set(Array.from({ length: 50 }, () => genererMotDePasse(16, OPTIONS_DEFAUT)));
    expect(tirages.size).toBe(50);
  });
});

describe('entropie d’un mot de passe généré', () => {
  it('log2Grand est exact sur les puissances de 2, même au-delà de 2^53', () => {
    expect(log2Grand(1n)).toBe(0);
    expect(log2Grand(1024n)).toBe(10);
    expect(log2Grand(2n ** 200n)).toBe(200);
    expect(log2Grand(3n * 2n ** 300n)).toBeCloseTo(300 + Math.log2(3), 10);
    expect(() => log2Grand(0n)).toThrow(RangeError);
  });

  it('vaut N^L pour une seule famille', () => {
    const chiffres = { ...OPTIONS_DEFAUT, majuscules: false, minuscules: false, symboles: false };
    expect(nombreDeMotsDePasse(8, chiffres)).toBe(10n ** 8n);
    expect(entropieMotDePasse(12, chiffres)).toBeCloseTo(12 * Math.log2(10), 10);
  });

  it('retire les mots de passe auxquels manque une famille (inclusion-exclusion)', () => {
    // Chiffres (10) et symboles (S) : tous les mots, moins ceux sans chiffre, moins ceux sans symbole.
    const options = { ...OPTIONS_DEFAUT, majuscules: false, minuscules: false };
    const s = BigInt(FAMILLES.symboles.length);
    expect(nombreDeMotsDePasse(8, options)).toBe((10n + s) ** 8n - s ** 8n - 10n ** 8n);

    // Quatre familles de tailles a, b, c, d : formule complète développée à la main.
    const [a, b, c, d] = jeuxDeCaracteres(OPTIONS_DEFAUT).map((j) => BigInt(j.length));
    const n = a + b + c + d;
    const L = 9n;
    const attendu =
      n ** L -
      ((n - a) ** L + (n - b) ** L + (n - c) ** L + (n - d) ** L) +
      ((n - a - b) ** L +
        (n - a - c) ** L +
        (n - a - d) ** L +
        (n - b - c) ** L +
        (n - b - d) ** L +
        (n - c - d) ** L) -
      (a ** L + b ** L + c ** L + d ** L);
    expect(nombreDeMotsDePasse(9, OPTIONS_DEFAUT)).toBe(attendu);
  });

  it('donne environ 103 bits pour 16 caractères des quatre familles, un peu moins que 16 × log2(87)', () => {
    const entropie = entropieMotDePasse(16, OPTIONS_DEFAUT);
    const alphabet = jeuxDeCaracteres(OPTIONS_DEFAUT).join('').length;
    expect(entropie).toBeLessThan(16 * Math.log2(alphabet));
    expect(entropie).toBeGreaterThan(16 * Math.log2(alphabet) - 1);
    expect(entropie).toBeCloseTo(102.85, 1);
  });

  it('croît avec la longueur et baisse quand on exclut les ambigus', () => {
    for (let longueur = LONGUEUR_MIN; longueur < LONGUEUR_MAX; longueur++) {
      expect(entropieMotDePasse(longueur + 1, OPTIONS_DEFAUT)).toBeGreaterThan(
        entropieMotDePasse(longueur, OPTIONS_DEFAUT),
      );
    }
    expect(entropieMotDePasse(16, { ...OPTIONS_DEFAUT, exclureAmbigus: true })).toBeLessThan(
      entropieMotDePasse(16, OPTIONS_DEFAUT),
    );
  });

  it('est calculable pour toutes les options et toutes les longueurs', () => {
    for (const options of TOUTES_OPTIONS) {
      for (const longueur of [LONGUEUR_MIN, LONGUEUR_MAX]) {
        const entropie = entropieMotDePasse(longueur, options);
        expect(Number.isFinite(entropie)).toBe(true);
        expect(entropie).toBeLessThanOrEqual(longueur * Math.log2(jeuxDeCaracteres(options).join('').length) + 1e-9);
      }
    }
  });
});

describe('phrases secrètes', () => {
  it('s’appuient sur une liste de plus de 1 000 mots courants, sans accent ni doublon', () => {
    expect(MOTS.length).toBeGreaterThan(1000);
    expect(new Set(MOTS).size).toBe(MOTS.length);
    for (const mot of MOTS) expect(mot).toMatch(/^[a-z]{4,10}$/);
  });

  it('comptent le nombre de mots demandé, séparés par un tiret', () => {
    const source = sourceDeterministe(99);
    for (let nbMots = NB_MOTS_MIN; nbMots <= NB_MOTS_MAX; nbMots++) {
      const mots = genererPhrase(nbMots, source).split(SEPARATEUR);
      expect(mots).toHaveLength(nbMots);
      for (const mot of mots) expect(MOTS).toContain(mot);
    }
  });

  it('refusent un nombre de mots hors limites', () => {
    for (const nbMots of [3, 9, 5.5]) {
      expect(() => genererPhrase(nbMots)).toThrow(ErreurSaisie);
      expect(() => entropiePhrase(nbMots)).toThrow(ErreurSaisie);
    }
  });

  it('refusent une liste de moins de 2 mots, qui ne produirait aucun hasard', () => {
    for (const liste of [[], ['seul']]) {
      expect(() => genererPhrase(4, sourceDeterministe(1), liste)).toThrow(RangeError);
      expect(() => entropiePhrase(4, liste)).toThrow(RangeError);
    }
    // Deux mots suffisent : 1 bit par mot.
    expect(entropiePhrase(4, ['pile', 'face'])).toBe(4);
    expect(genererPhrase(4, sourceDeterministe(1), ['pile', 'face'])).toMatch(/^(pile|face)(-(pile|face)){3}$/);
  });

  it('ont une entropie de nbMots × log2(taille de la liste)', () => {
    expect(entropiePhrase(6)).toBeCloseTo(6 * Math.log2(MOTS.length), 10);
    expect(entropiePhrase(4, ['a', 'b', 'c', 'd'])).toBe(8);
    // 8 mots dépassent les 80 bits demandés par la CNIL.
    expect(entropiePhrase(8)).toBeGreaterThan(80);
  });

  it('tirent les mots dans toute la liste', () => {
    const vus = new Set();
    const source = sourceDeterministe(5);
    for (let i = 0; i < 3000; i++) for (const mot of genererPhrase(8, source).split(SEPARATEUR)) vus.add(mot);
    expect(vus.size).toBeGreaterThan(MOTS.length * 0.99);
  });
});

describe('force et temps de cassage', () => {
  it('classe l’entropie en quatre niveaux', () => {
    expect(niveauForce(0)).toEqual({ nom: 'Faible', rang: 0 });
    expect(niveauForce(49.9).nom).toBe('Faible');
    expect(niveauForce(50).nom).toBe('Moyen');
    expect(niveauForce(79.9).nom).toBe('Moyen');
    expect(niveauForce(80)).toEqual({ nom: 'Fort', rang: 2 });
    expect(niveauForce(99.9).nom).toBe('Fort');
    expect(niveauForce(100)).toEqual({ nom: 'Très fort', rang: 3 });
    expect(niveauForce(400).nom).toBe('Très fort');
  });

  it('estime le temps moyen : la moitié de l’espace, à la vitesse supposée', () => {
    expect(tempsDeCassage(1)).toBe(1 / ESSAIS_PAR_SECONDE);
    expect(tempsDeCassage(40, 2 ** 20)).toBe(2 ** 19);
  });

  it('formate les durées en français', () => {
    expect(formaterDuree(0)).toBe('moins d’une seconde');
    expect(formaterDuree(0.5)).toBe('moins d’une seconde');
    expect(formaterDuree(1)).toBe('1 seconde');
    expect(formaterDuree(59.9)).toBe('59 secondes');
    expect(formaterDuree(60)).toBe('1 minute');
    expect(formaterDuree(3 * 3600)).toBe('3 heures');
    expect(formaterDuree(2 * 86400)).toBe('2 jours');
    expect(formaterDuree(90 * 86400)).toBe('2 mois');
    expect(formaterDuree(365.25 * 86400)).toBe('1 an');
    expect(formaterDuree(21_718 * 365.25 * 86400)).toBe('21 718 ans');
    expect(formaterDuree(1.5e6 * 365.25 * 86400)).toBe('1,5 million d’années');
    expect(formaterDuree(4.24e6 * 365.25 * 86400)).toBe('4,2 millions d’années');
    expect(formaterDuree(3.7e10 * 365.25 * 86400)).toBe('37 milliards d’années');
    expect(formaterDuree(1e13 * 365.25 * 86400)).toBe('plus de mille milliards d’années');
    expect(formaterDuree(Number.POSITIVE_INFINITY)).toBe('plus de mille milliards d’années');
  });

  it('change d’unité quand l’arrondi atteint 1 000 (jamais « 1 000 millions » ni « 1 000 milliards »)', () => {
    const ans = (/** @type {number} */ n) => n * 365.25 * 86400;
    expect(formaterDuree(ans(994e6))).toBe('990 millions d’années');
    expect(formaterDuree(ans(995e6))).toBe('1 milliard d’années');
    expect(formaterDuree(ans(999.9e6))).toBe('1 milliard d’années');
    expect(formaterDuree(ans(1e9))).toBe('1 milliard d’années');
    expect(formaterDuree(ans(994e9))).toBe('990 milliards d’années');
    expect(formaterDuree(ans(995e9))).toBe('plus de mille milliards d’années');
    expect(formaterDuree(ans(999.9e9))).toBe('plus de mille milliards d’années');
    // Balayage : entre un million et mille milliards d'années, jamais « 1 000 millions », « 1 000 milliards »
    // ni « 0,99 milliard » : la valeur affichée reste dans [1, 1 000[ pour son unité.
    for (let n = 1e6; n < 1e12; n *= 1.001) expect(formaterDuree(ans(n))).not.toMatch(/^(1 000|0,)/);
  });

  it('donne des ordres de grandeur cohérents avec le guide de la page', () => {
    const duree = (/** @type {number} */ longueur) =>
      formaterDuree(tempsDeCassage(entropieMotDePasse(longueur, OPTIONS_DEFAUT)));
    expect(duree(8)).toBe('2 heures');
    // toLocaleString('fr-FR') sépare les milliers par une espace fine insécable (U+202F).
    expect(duree(12)).toMatch(/^2\d \d{3} ans$/);
    expect(duree(13)).toBe('2 millions d’années');
    expect(duree(16)).toBe('plus de mille milliards d’années');
  });
});

describe('analyserMotDePasse', () => {
  const types = (/** @type {string} */ mdp) => analyserMotDePasse(mdp).motifs.map((m) => m.type);

  it('renvoie une entropie nulle pour un champ vide', () => {
    expect(analyserMotDePasse('')).toEqual({
      longueur: 0,
      tronque: false,
      familles: [],
      alphabet: 0,
      entropieBrute: 0,
      entropie: 0,
      motifs: [],
    });
  });

  it('détecte les familles et calcule l’entropie de force brute', () => {
    const a = analyserMotDePasse('aB3$');
    expect(a.familles).toEqual(['minuscules', 'majuscules', 'chiffres', 'symboles']);
    expect(a.alphabet).toBe(26 + 26 + 10 + 33);
    expect(a.entropieBrute).toBeCloseTo(4 * Math.log2(95), 10);
    // Les lettres accentuées et les émojis forment une famille à part ; un émoji compte pour un caractère.
    const b = analyserMotDePasse('é😀');
    expect(b.longueur).toBe(2);
    expect(b.familles).toEqual(['autres']);
  });

  it('juge très faibles les mots de passe les plus courants, même déguisés', () => {
    for (const mdp of ['azerty', '123456', 'motdepasse', 'Password', 'P@ssw0rd', 'S0l3il']) {
      const a = analyserMotDePasse(mdp);
      expect(a.motifs[0]?.type, mdp).toBe('courant');
      expect(a.entropie, mdp).toBeLessThan(10);
      expect(niveauForce(a.entropie).nom).toBe('Faible');
    }
  });

  it('reconnaît les mots du dictionnaire, les années, les suites, les répétitions et les rangées de clavier', () => {
    expect(types('jardin1987')).toEqual(['mot', 'annee']);
    expect(types('Montagne!')).toContain('mot');
    expect(types('xyzaaaaaa')).toContain('repetition');
    expect(types('abcdef')).toEqual(['suite']);
    expect(types('987654')).toEqual(['suite']);
    expect(types('qsdfgh')).toEqual(['clavier']);
    expect(types('nbvcxw')).toEqual(['clavier']);
    expect(analyserMotDePasse('aaaaaaaaaaaaaaaa').entropie).toBeLessThan(15);
  });

  it('ne pénalise pas un mot de passe aléatoire', () => {
    const a = analyserMotDePasse('xK9#mQ2$vL7!pR4&');
    expect(a.motifs).toEqual([]);
    expect(a.entropie).toBe(a.entropieBrute);
    expect(niveauForce(a.entropie).nom).toBe('Très fort');
  });

  it('ne dépasse jamais l’entropie de force brute', () => {
    const source = sourceDeterministe(3);
    for (let i = 0; i < 300; i++) {
      const mdp = genererMotDePasse(8 + (i % 30), { ...OPTIONS_DEFAUT, symboles: i % 2 === 0 }, source);
      const a = analyserMotDePasse(mdp);
      expect(a.entropie).toBeLessThanOrEqual(a.entropieBrute);
      expect(a.entropie).toBeGreaterThan(0);
    }
  });

  it('estime une phrase secrète à peu près comme son entropie de génération', () => {
    const source = sourceDeterministe(11);
    for (let i = 0; i < 50; i++) {
      const phrase = genererPhrase(6, source);
      const a = analyserMotDePasse(phrase);
      // Chaque mot vaut log2(liste) ; le premier tiret coûte un caractère, les suivants un bit.
      expect(a.entropie).toBeLessThan(a.entropieBrute / 2);
      expect(a.entropie).toBeGreaterThanOrEqual(entropiePhrase(6) * 0.9);
      expect(a.entropie).toBeLessThan(entropiePhrase(6) + 15);
    }
  });

  it('est insensible à la casse pour le dictionnaire, avec un bit de plus pour les majuscules', () => {
    const minuscules = analyserMotDePasse('jardin').entropie;
    expect(analyserMotDePasse('JARDIN').entropie).toBeCloseTo(minuscules + 1, 10);
  });

  it('reconnaît un mot de la liste écrit avec des accents, comme une variante (+1 bit)', () => {
    const sansAccent = analyserMotDePasse('jardin');
    for (const mdp of ['jàrdin', 'jardîn', 'màïsön']) {
      const a = analyserMotDePasse(mdp);
      expect(a.motifs, mdp).toEqual([{ type: 'mot', texte: mdp }]);
    }
    expect(analyserMotDePasse('jàrdin').entropie).toBeCloseTo(sansAccent.entropie + 1, 10);
    // Majuscule accentuée et suite du mot de passe : positions toujours alignées sur le texte saisi.
    expect(analyserMotDePasse('ÉTOILEjardîn1987').motifs.slice(-2)).toEqual([
      { type: 'mot', texte: 'jardîn' },
      { type: 'annee', texte: '1987' },
    ]);
  });
});

describe('dictionnaire de mots accentués (testeur seulement)', () => {
  it('sansAccent retire les diacritiques et sépare les ligatures', () => {
    expect(sansAccent('château')).toBe('chateau');
    expect(sansAccent('Éléphant')).toBe('Elephant');
    expect(sansAccent('cœur')).toBe('coeur');
    expect(sansAccent('ex æquo')).toBe('ex aequo');
    expect(sansAccent('maïs, garçon, août')).toBe('mais, garcon, aout');
    expect(sansAccent('jardin')).toBe('jardin');
  });

  it('compte plus de 500 mots accentués, distincts entre eux et de la liste de génération', () => {
    expect(MOTS_ACCENTUES.length).toBeGreaterThan(500);
    const cles = MOTS_ACCENTUES.map(sansAccent);
    expect(new Set(cles).size).toBe(cles.length);
    const generation = new Set(MOTS);
    for (const [i, mot] of MOTS_ACCENTUES.entries()) {
      // Chaque mot porte au moins un accent ou une ligature, sinon il aurait sa place dans MOTS.
      expect(mot).toMatch(/^[a-zàâäçéèêëîïôöùûüÿœæ]+$/);
      expect(mot).toMatch(/[^a-z]/);
      expect(cles[i].length).toBeGreaterThanOrEqual(4);
      expect(generation.has(cles[i]), mot).toBe(false);
    }
  });

  it('ne sert jamais à générer une phrase secrète', () => {
    const accentues = new Set(MOTS_ACCENTUES);
    const source = sourceDeterministe(17);
    for (let i = 0; i < 500; i++) {
      for (const mot of genererPhrase(8, source).split(SEPARATEUR)) expect(accentues.has(mot)).toBe(false);
    }
  });

  it('reconnaît un mot accentué, avec ou sans ses accents, au même coût', () => {
    for (const [avec, sans] of [
      ['château', 'chateau'],
      ['éléphant', 'elephant'],
      ['cœur', 'coeur'],
      ['forêt', 'foret'],
    ]) {
      const a = analyserMotDePasse(avec);
      const b = analyserMotDePasse(sans);
      expect(a.motifs, avec).toEqual([{ type: 'mot', texte: avec }]);
      expect(b.motifs, sans).toEqual([{ type: 'mot', texte: sans }]);
      expect(a.entropie).toBeCloseTo(b.entropie, 10);
      expect(niveauForce(a.entropie).nom).toBe('Faible');
    }
  });

  it('compte un bit pour une majuscule accentuée et un pour une substitution', () => {
    const base = analyserMotDePasse('éléphant').entropie;
    expect(analyserMotDePasse('Éléphant').entropie).toBeCloseTo(base + 1, 10);
    expect(analyserMotDePasse('ch@teau').entropie).toBeCloseTo(analyserMotDePasse('chateau').entropie + 1, 10);
  });

  it('lit une ligature comme deux lettres sans décaler la suite du mot de passe', () => {
    expect(analyserMotDePasse('œuf2024').motifs).toEqual([
      { type: 'mot', texte: 'œuf' },
      { type: 'annee', texte: '2024' },
    ]);
    expect(analyserMotDePasse('Château-Forêt-1987').motifs.filter((m) => m.type !== 'separateur')).toEqual([
      { type: 'mot', texte: 'Château' },
      { type: 'mot', texte: 'Forêt' },
      { type: 'annee', texte: '1987' },
    ]);
  });
});

describe('analyserMotDePasse : séparateurs, longues saisies et formes Unicode', () => {
  const types = (/** @type {string} */ mdp) => analyserMotDePasse(mdp).motifs.map((m) => m.type);

  it('ne réduit un séparateur répété qu’entre des mots, pas dans un mot de passe aléatoire', () => {
    expect(types('aB3.xQ7.zR9.')).not.toContain('separateur');
    expect(types('k-9x-P2-m')).not.toContain('separateur');
    expect(types('soleil-jardin-piano').filter((t) => t === 'separateur')).toHaveLength(1);
    expect(types('maison-jardin-tigre-piano').filter((t) => t === 'separateur')).toHaveLength(2);
  });

  it('juge « Très fort » presque tous les mots de passe de 16 caractères sortis du générateur', () => {
    const source = sourceDeterministe(2024);
    let declasses = 0;
    for (let i = 0; i < 3000; i++) {
      const analyse = analyserMotDePasse(genererMotDePasse(16, OPTIONS_DEFAUT, source));
      expect(analyse.motifs.map((m) => m.type)).not.toContain('separateur');
      if (niveauForce(analyse.entropie).rang < 3) declasses++;
    }
    // Avant correction : 11 % ; il ne reste que de rares vraies suites ou répétitions (« abc », « 999 »).
    expect(declasses / 3000).toBeLessThan(0.01);
  });

  it('analyse au plus LONGUEUR_ANALYSE_MAX caractères, en un temps bref même sur une saisie énorme', () => {
    for (const texte of ['a'.repeat(100_000), '-'.repeat(100_000), 'ab'.repeat(50_000), 'jardin-'.repeat(20_000)]) {
      const debut = performance.now();
      const analyse = analyserMotDePasse(texte);
      expect(performance.now() - debut).toBeLessThan(500);
      expect(analyse.tronque).toBe(true);
      expect(analyse.longueur).toBe(LONGUEUR_ANALYSE_MAX);
    }
    const juste = analyserMotDePasse('x'.repeat(LONGUEUR_ANALYSE_MAX));
    expect(juste.tronque).toBe(false);
    expect(juste.longueur).toBe(LONGUEUR_ANALYSE_MAX);
  });

  it('traite une saisie décomposée (NFD) comme sa forme composée', () => {
    for (const mot of ['château', 'Éléphant', 'Qx7#kP2mé', 'forêt1987']) {
      const decompose = mot.normalize('NFD');
      expect(decompose).not.toBe(mot);
      expect(analyserMotDePasse(decompose)).toEqual(analyserMotDePasse(mot));
    }
    expect(analyserMotDePasse('château'.normalize('NFD')).longueur).toBe(7);
  });
});

describe('analyserMotDePasse : le chiffre 1 lu comme i ou comme l', () => {
  const coutMot = analyserMotDePasse('lion').entropie;

  it('reconnaît 1 à la place d’un l, avec un bit de variante', () => {
    for (const [saisie, mot] of [
      ['1ion', 'lion'],
      ['vi11e', 'ville'],
      ['1i1as', 'lilas'],
      ['1ampe', 'lampe'],
    ]) {
      const analyse = analyserMotDePasse(saisie);
      expect(analyse.motifs, saisie).toEqual([{ type: 'mot', texte: saisie }]);
      expect(analyse.entropie, saisie).toBeCloseTo(analyserMotDePasse(mot).entropie + 1, 10);
    }
    expect(analyserMotDePasse('1ion').entropie).toBeCloseTo(coutMot + 1, 10);
  });

  it('garde la lecture de 1 comme i', () => {
    expect(analyserMotDePasse('m1el').motifs).toEqual([{ type: 'mot', texte: 'm1el' }]);
    expect(analyserMotDePasse('P@ssw0rd').motifs[0].type).toBe('courant');
  });

  it('reconnaît un mot de passe courant écrit avec des 1 à la place des l', () => {
    expect(analyserMotDePasse('so1ei1').motifs).toEqual([{ type: 'courant', texte: 'so1ei1' }]);
  });

  it('se combine avec les autres motifs et laisse intacts les 1 qui ne forment pas de mot', () => {
    expect(analyserMotDePasse('1ampe2024').motifs).toEqual([
      { type: 'mot', texte: '1ampe' },
      { type: 'annee', texte: '2024' },
    ]);
    const aleatoire = analyserMotDePasse('x1q1z');
    expect(aleatoire.motifs).toEqual([]);
    expect(aleatoire.entropie).toBe(aleatoire.entropieBrute);
  });
});
