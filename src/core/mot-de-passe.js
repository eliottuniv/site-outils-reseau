/**
 * Mots de passe : génération cryptographique, entropie, estimation de robustesse.
 * Logique pure, sans DOM. Le hasard vient d'une « source » injectable (crypto.getRandomValues par
 * défaut), ce qui rend les tirages reproductibles dans les tests.
 *
 * Deux mesures distinctes :
 * - l'entropie d'un mot de passe GÉNÉRÉ est exacte : c'est le logarithme du nombre de résultats
 *   possibles, tous équiprobables ;
 * - l'entropie d'un mot de passe SAISI est une estimation : on ne sait pas comment il a été choisi,
 *   on cherche donc le découpage le moins coûteux pour un attaquant (mots courants, suites,
 *   répétitions, années…), et l'on retient le minimum avec la force brute.
 */

import { langue, nombre, tr } from '../i18n/index.js';
import { MOTS_ACCENTUES } from './donnees/mots-accentues.js';
import { MOTS_ANGLAIS } from './donnees/mots-anglais.js';
import { MOTS } from './donnees/mots-francais.js';
import { ErreurSaisie } from './ipv4/index.js';

// --- Paramètres ---------------------------------------------------------------------------------

export const LONGUEUR_MIN = 8;
export const LONGUEUR_MAX = 64;
export const LONGUEUR_DEFAUT = 16;

export const NB_MOTS_MIN = 4;
export const NB_MOTS_MAX = 8;
export const NB_MOTS_DEFAUT = 6;

/** Séparateur des mots d'une phrase secrète. */
export const SEPARATEUR = '-';

/** Les quatre familles de caractères, dans l'ordre d'affichage. */
export const FAMILLES = Object.freeze({
  majuscules: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  minuscules: 'abcdefghijklmnopqrstuvwxyz',
  chiffres: '0123456789',
  // Ni guillemets, ni barre oblique inverse, ni espace, ni < > : ces caractères posent problème
  // dans certains formulaires, fichiers de configuration ou lignes de commande.
  symboles: '!@#$%^&*()-_=+[]{};:,.?/~',
});

/** @typedef {keyof typeof FAMILLES} Famille */

/** Caractères qui se confondent à l'écrit selon la police : zéro et O, un, l minuscule et I majuscule. */
export const AMBIGUS = '0O1lI';

/**
 * @typedef {object} Options
 * @property {boolean} majuscules
 * @property {boolean} minuscules
 * @property {boolean} chiffres
 * @property {boolean} symboles
 * @property {boolean} exclureAmbigus
 */

/** @type {Readonly<Options>} */
export const OPTIONS_DEFAUT = Object.freeze({
  majuscules: true,
  minuscules: true,
  chiffres: true,
  symboles: true,
  exclureAmbigus: false,
});

/**
 * Source de hasard : remplit un tableau d'entiers 32 bits non signés, comme crypto.getRandomValues.
 * @typedef {(tableau: Uint32Array<ArrayBuffer>) => Uint32Array} Source
 */

/** @type {Source} */
export const sourceCrypto = (tableau) => globalThis.crypto.getRandomValues(tableau);

/** Nombre maximal de tirages rejetés avant de conclure à une source défaillante. */
const TIRAGES_MAX = 10_000;

// --- Tirages uniformes --------------------------------------------------------------------------

/**
 * Entier uniforme dans [0, n[. Le modulo seul favoriserait les petites valeurs (2^32 n'est en général
 * pas un multiple de n) : les tirages de la dernière tranche incomplète sont rejetés.
 * @param {number} n entier de 1 à 2^32
 * @param {Source} [source]
 * @returns {number}
 */
export function entierAleatoire(n, source = sourceCrypto) {
  if (!Number.isInteger(n) || n < 1 || n > 2 ** 32) throw new RangeError(`Borne invalide : ${n}`);
  const limite = 2 ** 32 - (2 ** 32 % n);
  const tableau = new Uint32Array(1);
  for (let i = 0; i < TIRAGES_MAX; i++) {
    const tirage = source(tableau)[0];
    if (tirage < limite) return tirage % n;
  }
  throw new Error('Source de hasard défaillante.');
}

// --- Mots de passe ------------------------------------------------------------------------------

/**
 * Caractères de chaque famille cochée, sans les caractères ambigus si demandé.
 * @param {Options} options
 * @returns {string[]} une chaîne par famille cochée (dans l'ordre de FAMILLES)
 * @throws {ErreurSaisie} si aucune famille n'est cochée
 */
export function jeuxDeCaracteres(options) {
  const jeux = /** @type {Famille[]} */ (Object.keys(FAMILLES))
    .filter((famille) => options[famille])
    .map((famille) =>
      options.exclureAmbigus ? [...FAMILLES[famille]].filter((c) => !AMBIGUS.includes(c)).join('') : FAMILLES[famille],
    );
  if (jeux.length === 0)
    throw new ErreurSaisie(tr('Cochez au moins une famille de caractères.', 'Tick at least one character set.'));
  return jeux;
}

/**
 * @param {number} longueur
 * @throws {ErreurSaisie} hors de [LONGUEUR_MIN, LONGUEUR_MAX]
 */
function verifierLongueur(longueur) {
  if (!Number.isInteger(longueur) || longueur < LONGUEUR_MIN || longueur > LONGUEUR_MAX) {
    throw new ErreurSaisie(
      tr(
        `La longueur doit être un nombre entier de ${LONGUEUR_MIN} à ${LONGUEUR_MAX} caractères.`,
        `The length must be a whole number from ${LONGUEUR_MIN} to ${LONGUEUR_MAX} characters.`,
      ),
    );
  }
}

/**
 * Génère un mot de passe contenant au moins un caractère de chaque famille cochée.
 *
 * Méthode : tirage uniforme de chaque caractère dans l'alphabet complet, recommencé tant qu'une
 * famille manque. Le résultat est uniforme parmi tous les mots de passe valides (pas de caractère
 * imposé à une position, ni de mélange biaisé), et son entropie se calcule exactement
 * (voir entropieMotDePasse). Avec 8 caractères au moins, un tirage sur deux environ est retenu.
 * @param {number} longueur de LONGUEUR_MIN à LONGUEUR_MAX
 * @param {Options} options
 * @param {Source} [source]
 * @returns {string}
 */
export function genererMotDePasse(longueur, options, source = sourceCrypto) {
  verifierLongueur(longueur);
  const jeux = jeuxDeCaracteres(options);
  const alphabet = jeux.join('');
  for (let essai = 0; essai < TIRAGES_MAX; essai++) {
    let resultat = '';
    for (let i = 0; i < longueur; i++) resultat += alphabet[entierAleatoire(alphabet.length, source)];
    if (jeux.every((jeu) => [...resultat].some((c) => jeu.includes(c)))) return resultat;
  }
  throw new Error('Source de hasard défaillante.');
}

/**
 * Logarithme en base 2 d'un grand entier positif, précis au-delà de 2^53.
 * @param {bigint} n
 */
export function log2Grand(n) {
  if (n <= 0n) throw new RangeError('log2 d’un nombre non positif.');
  const bits = n.toString(2).length;
  if (bits <= 53) return Math.log2(Number(n));
  const decalage = bits - 53;
  return Math.log2(Number(n >> BigInt(decalage))) + decalage;
}

/**
 * Nombre de mots de passe que peut produire genererMotDePasse : mots de `longueur` caractères de
 * l'alphabet contenant au moins un caractère de chaque famille. Par inclusion-exclusion :
 * somme, sur chaque sous-ensemble S des familles, de (−1)^|S| × (N − taille de S)^longueur.
 * @param {number} longueur
 * @param {Options} options
 * @returns {bigint}
 */
export function nombreDeMotsDePasse(longueur, options) {
  verifierLongueur(longueur);
  const tailles = jeuxDeCaracteres(options).map((jeu) => jeu.length);
  const total = tailles.reduce((a, b) => a + b, 0);
  let somme = 0n;
  for (let masque = 0; masque < 1 << tailles.length; masque++) {
    let retires = 0;
    let signe = 1n;
    for (let i = 0; i < tailles.length; i++) {
      if (masque & (1 << i)) {
        retires += tailles[i];
        signe = -signe;
      }
    }
    somme += signe * BigInt(total - retires) ** BigInt(longueur);
  }
  return somme;
}

/**
 * Entropie exacte, en bits, d'un mot de passe produit par genererMotDePasse.
 * Légèrement inférieure à longueur × log2(N) : l'obligation d'utiliser chaque famille retire
 * quelques combinaisons.
 * @param {number} longueur
 * @param {Options} options
 */
export function entropieMotDePasse(longueur, options) {
  return log2Grand(nombreDeMotsDePasse(longueur, options));
}

// --- Phrases secrètes ---------------------------------------------------------------------------

/**
 * @param {number} nbMots
 * @throws {ErreurSaisie} hors de [NB_MOTS_MIN, NB_MOTS_MAX]
 */
function verifierNbMots(nbMots) {
  if (!Number.isInteger(nbMots) || nbMots < NB_MOTS_MIN || nbMots > NB_MOTS_MAX) {
    throw new ErreurSaisie(
      tr(
        `Le nombre de mots doit être un entier de ${NB_MOTS_MIN} à ${NB_MOTS_MAX}.`,
        `The number of words must be a whole number from ${NB_MOTS_MIN} to ${NB_MOTS_MAX}.`,
      ),
    );
  }
}

/**
 * Liste de génération des phrases secrètes : mots français sur les pages françaises, mots anglais sur les
 * pages anglaises.
 */
export const motsPhrase = () => (langue() === 'en' ? MOTS_ANGLAIS : MOTS);

/**
 * Une liste d'un seul mot (ou vide) ne produit aucun hasard : entropie nulle, ou tirage impossible.
 * @param {readonly string[]} mots
 * @throws {RangeError} si la liste compte moins de 2 mots
 */
function verifierListe(mots) {
  if (mots.length < 2) throw new RangeError(`Liste de mots trop courte : ${mots.length} mot(s), 2 au moins.`);
}

/**
 * Phrase secrète : mots tirés indépendamment et uniformément dans la liste (un mot peut revenir),
 * séparés par un tiret.
 * @param {number} nbMots de NB_MOTS_MIN à NB_MOTS_MAX
 * @param {Source} [source]
 * @param {readonly string[]} [mots]
 */
export function genererPhrase(nbMots, source = sourceCrypto, mots = motsPhrase()) {
  verifierListe(mots);
  verifierNbMots(nbMots);
  return Array.from({ length: nbMots }, () => mots[entierAleatoire(mots.length, source)]).join(SEPARATEUR);
}

/**
 * Entropie exacte d'une phrase secrète : nbMots × log2(taille de la liste).
 * @param {number} nbMots
 * @param {readonly string[]} [mots]
 */
export function entropiePhrase(nbMots, mots = motsPhrase()) {
  verifierListe(mots);
  verifierNbMots(nbMots);
  return nbMots * Math.log2(mots.length);
}

// --- Force et temps de cassage ------------------------------------------------------------------

/**
 * Niveaux de force. Le seuil « Fort » est fixé à 80 bits, le minimum que la CNIL demande pour un
 * mot de passe seul (délibération 2022-100) ; « Faible » en dessous de 50 bits, le minimum qu'elle
 * admet avec des mesures complémentaires (blocage après plusieurs échecs, par exemple).
 */
export const NIVEAUX = Object.freeze([
  { nom: 'Faible', en: 'Weak', min: 0 },
  { nom: 'Moyen', en: 'Fair', min: 50 },
  { nom: 'Fort', en: 'Strong', min: 80 },
  { nom: 'Très fort', en: 'Very strong', min: 100 },
]);

/**
 * Niveau de force correspondant à une entropie, nommé dans la langue de la page.
 * @param {number} bits
 * @returns {{ nom: string, rang: number }} rang de 0 (Faible) à 3 (Très fort)
 */
export function niveauForce(bits) {
  let rang = 0;
  for (let i = 0; i < NIVEAUX.length; i++) if (bits >= NIVEAUX[i].min) rang = i;
  return { nom: tr(NIVEAUX[rang].nom, NIVEAUX[rang].en), rang };
}

/**
 * Vitesse d'attaque supposée : cent milliards d'essais par seconde, l'ordre de grandeur d'une seule
 * carte graphique récente face à une empreinte rapide (MD5, NTLM) volée.
 */
export const ESSAIS_PAR_SECONDE = 1e11;

/**
 * Temps moyen d'une attaque par force brute : en moyenne, la moitié des 2^bits possibilités est
 * essayée avant de trouver la bonne.
 * @param {number} bits
 * @param {number} [essaisParSeconde]
 * @returns {number} secondes
 */
export function tempsDeCassage(bits, essaisParSeconde = ESSAIS_PAR_SECONDE) {
  return 2 ** (bits - 1) / essaisParSeconde;
}

const MINUTE = 60;
const HEURE = 60 * MINUTE;
const JOUR = 24 * HEURE;
const AN = 365.25 * JOUR;
const MOIS = AN / 12;

/**
 * Nombre entier suivi de son unité accordée, dans la langue de la page.
 * @param {number} n
 * @param {[string, string]} fr singulier et pluriel français
 * @param {[string, string]} en singulier et pluriel anglais
 */
const accorder = (n, fr, en) => `${nombre(n)} ${(langue() === 'en' ? en : fr)[n > 1 ? 1 : 0]}`;

/**
 * Durée lisible : « moins d'une seconde », « 3 minutes », « 12 ans », « 4,2 millions d'années » (ou, en
 * anglais, « less than a second », « 12 years », « 4.2 million years »). Au-delà de mille milliards d'années,
 * la durée n'a plus de sens concret.
 * @param {number} secondes
 */
export function formaterDuree(secondes) {
  if (!(secondes >= 1)) return tr('moins d’une seconde', 'less than a second');
  if (secondes < MINUTE) return accorder(Math.floor(secondes), ['seconde', 'secondes'], ['second', 'seconds']);
  if (secondes < HEURE) return accorder(Math.floor(secondes / MINUTE), ['minute', 'minutes'], ['minute', 'minutes']);
  if (secondes < JOUR) return accorder(Math.floor(secondes / HEURE), ['heure', 'heures'], ['hour', 'hours']);
  if (secondes < MOIS) return accorder(Math.floor(secondes / JOUR), ['jour', 'jours'], ['day', 'days']);
  if (secondes < AN) return accorder(Math.floor(secondes / MOIS), ['mois', 'mois'], ['month', 'months']);
  const ans = secondes / AN;
  if (ans < 1e6) return accorder(Math.floor(ans), ['an', 'ans'], ['year', 'years']);
  // Deux chiffres significatifs : « 4,2 millions », « 37 millions », « 120 millions ». L'unité est choisie
  // après l'arrondi : 999,6 millions s'arrondit à 1 000 et s'écrit donc « 1 milliard », pas « 1 000 millions ».
  const millions = Number((ans / 1e6).toPrecision(2));
  if (millions < 1000)
    return tr(
      `${nombre(millions)} ${millions >= 2 ? 'millions' : 'million'} d’années`,
      `${nombre(millions)} million years`,
    );
  // Au moins 1 : de 995 à 999 millions, ans / 1e9 vaut 0,995… et s'arrondirait à « 0,99 milliard ».
  const milliards = Math.max(1, Number((ans / 1e9).toPrecision(2)));
  if (milliards >= 1000) return tr('plus de mille milliards d’années', 'more than a trillion years');
  return tr(
    `${nombre(milliards)} ${milliards >= 2 ? 'milliards' : 'milliard'} d’années`,
    `${nombre(milliards)} billion years`,
  );
}

// --- Analyse d'un mot de passe saisi -----------------------------------------------------------

/**
 * Mots de passe parmi les plus répandus dans les fuites de données (en minuscules).
 * Un attaquant les essaie en premier : leur coût est minime.
 */
export const COURANTS = Object.freeze([
  '123456',
  '123456789',
  '12345678',
  '1234567',
  '12345',
  '1234567890',
  '111111',
  '000000',
  '123123',
  '654321',
  'password',
  'motdepasse',
  'azerty',
  'azertyuiop',
  'qwerty',
  'qwertyuiop',
  'abc123',
  'iloveyou',
  'jetaime',
  'soleil',
  'bonjour',
  'doudou',
  'loulou',
  'chouchou',
  'coucou',
  'marseille',
  'paris',
  'football',
  'admin',
  'welcome',
  'letmein',
  'dragon',
  'monkey',
  'sunshine',
  'princesse',
  'chocolat',
  'superman',
  'batman',
  'pokemon',
  'master',
  'secret',
  'toto',
  'azerty123',
  'password1',
  'qwerty123',
  'motdepasse1',
  'nicolas',
  'julien',
  'camille',
  'thomas',
  'alexandre',
  'olivier',
]);

/** Rangées de clavier AZERTY et QWERTY : « azerty », « qsdfgh » ou « asdf » se tapent sans réfléchir. */
const RANGEES = ['azertyuiop', 'qsdfghjklm', 'wxcvbn', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

/**
 * Substitutions « leet » courantes : p@ssw0rd, s0l3il… Le chiffre 1 remplace aussi bien un i qu'un l
 * (« 1ion », « he11o ») : il est lu ici comme un i, et analyserMotDePasse essaie aussi la lecture en l.
 */
const LEET = /** @type {Record<string, string>} */ ({
  0: 'o',
  1: 'i',
  3: 'e',
  4: 'a',
  5: 's',
  7: 't',
  '@': 'a',
  $: 's',
  '!': 'i',
});

/** Coût (en bits) d'un mot de passe courant : log2 de la taille de la liste. */
const COUT_COURANT = Math.log2(COURANTS.length);

/** Coût d'une rangée de clavier : choix de la rangée, du sens et du point de départ. */
const COUT_RANGEE = Math.log2(RANGEES.length * 2 * 10);
/** Coût d'une année de 1900 à 2099. */
const COUT_ANNEE = Math.log2(200);
/** Séparateurs usuels entre les mots d'une phrase secrète. */
const SEPARATEURS = ' -_.,;:+/';
/** Longueur minimale d'un mot du dictionnaire reconnu dans un mot de passe. */
const MOT_MIN = 4;

/**
 * Forme sans accent : « château » → « chateau », « cœur » → « coeur » (les ligatures œ et æ, que la
 * décomposition NFD ne sépare pas, sont écrites en deux lettres).
 * @param {string} texte
 */
export function sansAccent(texte) {
  return texte
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae');
}

/**
 * @typedef {object} Entree mot du dictionnaire de détection
 * @property {number} cout en bits
 * @property {string} forme orthographe correcte (« château ») ; la clé est sa forme sans accent
 */

const ENSEMBLE_COURANTS = new Set(COURANTS);

/**
 * Dictionnaire de détection d'une langue : forme sans accent → entrée. Les mots coûtent log2 de la taille du
 * dictionnaire (en français : liste de génération et mots accentués ; en anglais : la liste anglaise). Un mot
 * présent dans plusieurs listes prend le coût, plus faible, d'un mot de passe courant.
 * @param {readonly string[]} liste
 */
function construireDictionnaire(liste) {
  const coutMot = Math.log2(liste.length);
  /** @type {Map<string, Entree>} */
  const dictionnaire = new Map([
    ...liste
      .filter((m) => sansAccent(m).length >= MOT_MIN)
      .map((m) => /** @type {[string, Entree]} */ ([sansAccent(m), { cout: coutMot, forme: m }])),
    ...COURANTS.map((m) => /** @type {[string, Entree]} */ ([m, { cout: COUT_COURANT, forme: m }])),
  ]);
  return { dictionnaire, motMax: Math.max(...[...dictionnaire.keys()].map((m) => m.length)) };
}

/** Dictionnaires construits à la première analyse, un par langue. */
const DICTIONNAIRES = {
  /** @type {ReturnType<typeof construireDictionnaire> | undefined} */
  fr: undefined,
  /** @type {ReturnType<typeof construireDictionnaire> | undefined} */
  en: undefined,
};

/** Dictionnaire de détection de la langue de la page. */
function dictionnaireCourant() {
  const l = langue();
  DICTIONNAIRES[l] ??= construireDictionnaire(l === 'en' ? MOTS_ANGLAIS : [...MOTS, ...MOTS_ACCENTUES]);
  return DICTIONNAIRES[l];
}

/** Familles reconnues dans un mot de passe saisi, avec la taille de chacune. */
const TAILLES = Object.freeze({
  minuscules: 26,
  majuscules: 26,
  chiffres: 10,
  // Caractères ASCII imprimables qui ne sont ni lettres ni chiffres, espace compris.
  symboles: 33,
  // Lettres accentuées, émojis… : un alphabet plus vaste, estimé à 100 caractères.
  autres: 100,
});

/** @typedef {keyof typeof TAILLES} FamilleSaisie */

/** @param {string} c un caractère (point de code) */
function familleDe(c) {
  if (c >= 'a' && c <= 'z') return 'minuscules';
  if (c >= 'A' && c <= 'Z') return 'majuscules';
  if (c >= '0' && c <= '9') return 'chiffres';
  const code = /** @type {number} */ (c.codePointAt(0));
  return code >= 0x20 && code <= 0x7e ? 'symboles' : 'autres';
}

/**
 * @typedef {'courant' | 'mot' | 'repetition' | 'suite' | 'clavier' | 'annee' | 'separateur'} TypeMotif
 */

/**
 * @typedef {object} Motif motif reconnu dans le mot de passe
 * @property {TypeMotif} type
 * @property {string} texte
 */

/**
 * Nombre maximal de caractères analysés. Au-delà, l'analyse porte sur le début du mot de passe
 * (Analyse.tronque) : le calcul reste instantané même si l'on colle un texte entier dans le champ.
 */
export const LONGUEUR_ANALYSE_MAX = 256;

/**
 * @typedef {object} Analyse
 * @property {number} longueur nombre de caractères analysés (un émoji ou une lettre accentuée compte pour un)
 * @property {boolean} tronque vrai si le mot de passe dépassait LONGUEUR_ANALYSE_MAX caractères
 * @property {FamilleSaisie[]} familles familles présentes
 * @property {number} alphabet taille de l'alphabet supposé (somme des familles présentes)
 * @property {number} entropieBrute longueur × log2(alphabet) : entropie si tout était tiré au hasard
 * @property {number} entropie estimation retenue, en bits
 * @property {Motif[]} motifs motifs qui affaiblissent le mot de passe
 */

/**
 * Estime la robustesse d'un mot de passe saisi.
 *
 * Le mot de passe est découpé en morceaux (programmation dynamique) de façon à minimiser le coût
 * total pour un attaquant. Un morceau est soit un caractère isolé (log2 de l'alphabet), soit un
 * motif : mot de passe courant, mot du dictionnaire (majuscules, accents et substitutions « leet »
 * comprises), répétition (« aaaa »), suite (« abcd », « 4321 »), rangée de clavier (« azerty »), année
 * (« 1987 »), ou séparateur répété entre deux mots (le second « - » de « soleil-jardin-piano »).
 * @param {string} texte
 * @returns {Analyse}
 */
export function analyserMotDePasse(texte) {
  // Forme composée (NFC) : un « â » saisi en deux points de code (a + accent, fréquent sous macOS ou
  // dans un texte collé) compte pour un seul caractère, comme à l'écran.
  const tout = Array.from(texte.normalize('NFC'));
  const tronque = tout.length > LONGUEUR_ANALYSE_MAX;
  const car = tronque ? tout.slice(0, LONGUEUR_ANALYSE_MAX) : tout;
  const n = car.length;
  const familles = /** @type {FamilleSaisie[]} */ (Object.keys(TAILLES)).filter((f) =>
    car.some((c) => familleDe(c) === f),
  );
  const alphabet = familles.reduce((somme, f) => somme + TAILLES[f], 0);
  if (n === 0) return { longueur: 0, tronque, familles, alphabet, entropieBrute: 0, entropie: 0, motifs: [] };

  const coutCaractere = Math.log2(alphabet);
  const minuscule = car.map((c) => c.toLowerCase());
  // Substitutions « leet » et accents retirés, caractère par caractère pour garder les positions alignées
  // sur `car` : « Jàrdin » et « j@rdin » se lisent « jardin », « cœur » se lit « coeur ».
  const normalise = minuscule.map((c) => sansAccent(LEET[c] ?? c));
  // Seconde lecture, où chaque 1 est un l : « 1ion » se lit « lion », « so1ei1 » se lit « soleil ».
  // Un même mot mélangeant les deux lectures (« 1i1as ») n'est pas reconnu.
  const normaliseL = car.includes('1') ? normalise.map((c, i) => (car[i] === '1' ? 'l' : c)) : null;
  const { dictionnaire, motMax } = dictionnaireCourant();

  // --- Mots du dictionnaire, repérés avant le découpage ---
  /** @type {{ debut: number, fin: number, cout: number, type: TypeMotif }[]} */
  const mots = [];
  /** finDeMot[j] : un mot du dictionnaire se termine juste avant la position j. */
  const finDeMot = new Array(n + 1).fill(false);
  for (let i = 0; i < n; i++) {
    // Un morceau de 3 caractères peut suffire : « œuf » se lit « oeuf ».
    for (let fin = i + MOT_MIN - 1; fin <= Math.min(n, i + motMax); fin++) {
      const brut = minuscule.slice(i, fin).join('');
      // Première lecture reconnue : texte saisi, puis 1 lu comme i, puis 1 lu comme l.
      const cle = [brut, normalise.slice(i, fin).join(''), normaliseL?.slice(i, fin).join('')].find(
        (lecture) => lecture !== undefined && dictionnaire.has(lecture),
      );
      if (cle === undefined) continue;
      const entree = /** @type {Entree} */ (dictionnaire.get(cle));
      // Orthographe correcte (« château ») ou sans ses accents (« chateau ») : aucune variante. Un bit pour
      // les majuscules, un pour les autres altérations (« leet », accent mal placé) : l'attaquant les essaie.
      const exact = brut === cle || brut === entree.forme;
      // Toute lettre qui a une minuscule distincte, accentuée comprise (« É »).
      const majuscules = car.slice(i, fin).some((c) => c !== c.toLowerCase());
      const variantes = (majuscules ? 1 : 0) + (exact ? 0 : 1);
      mots.push({ debut: i, fin, cout: entree.cout + variantes, type: ENSEMBLE_COURANTS.has(cle) ? 'courant' : 'mot' });
      finDeMot[fin] = true;
    }
  }

  // --- Longueur des répétitions (pas 0) et des suites (pas ±1) qui commencent à chaque position ---
  const code = car.map((c) => /** @type {number} */ (c.codePointAt(0)));
  const famille = car.map(familleDe);
  /** @type {Map<number, number[]>} pas → longueur du motif commençant en i (1 s'il n'y en a pas) */
  const series = new Map(
    [0, 1, -1].map((pas) => {
      const longueurs = new Array(n).fill(1);
      for (let i = n - 2; i >= 0; i--) {
        if (famille[i + 1] === famille[i] && code[i + 1] - code[i] === pas) longueurs[i] = longueurs[i + 1] + 1;
      }
      return [pas, longueurs];
    }),
  );

  // --- Découpage au moindre coût ---
  /**
   * Meilleur découpage de car[0..i[ : coût, début du dernier morceau et type de ce morceau.
   * @type {{ cout: number, debut: number, type: TypeMotif | null }[]}
   */
  const meilleur = [{ cout: 0, debut: 0, type: null }];
  for (let i = 1; i <= n; i++) meilleur.push({ cout: Number.POSITIVE_INFINITY, debut: 0, type: null });

  /**
   * Propose le morceau car[debut..fin[ au coût donné.
   * @param {number} debut @param {number} fin @param {number} cout @param {TypeMotif | null} type
   */
  const proposer = (debut, fin, cout, type) => {
    const total = meilleur[debut].cout + cout;
    if (total < meilleur[fin].cout) meilleur[fin] = { cout: total, debut, type };
  };

  /** Séparateurs déjà rencontrés avant la position courante. */
  const vus = new Set();
  let prochainMot = 0;
  for (let i = 0; i < n; i++) {
    // Caractère isolé. Un séparateur déjà utilisé, placé juste après un mot (« soleil-jardin-… »), ne
    // coûte qu'un bit ; ailleurs (« k.9x.P »), c'est un caractère comme un autre.
    const separateur = SEPARATEURS.includes(car[i]);
    const repete = separateur && vus.has(car[i]) && finDeMot[i];
    proposer(i, i + 1, repete ? 1 : coutCaractere, repete ? 'separateur' : null);
    if (separateur) vus.add(car[i]);

    // Mots courants et mots du dictionnaire qui commencent ici (liste triée par début).
    for (; prochainMot < mots.length && mots[prochainMot].debut === i; prochainMot++) {
      const { fin, cout, type } = mots[prochainMot];
      proposer(i, fin, cout, type);
    }

    // Répétitions (« aaa ») et suites (« abc », « 987 ») d'au moins 3 caractères.
    for (const [pas, longueurs] of series) {
      for (let fin = i + 3; fin <= i + longueurs[i]; fin++) {
        proposer(i, fin, coutCaractere + Math.log2(fin - i) + (pas === 0 ? 0 : 1), pas === 0 ? 'repetition' : 'suite');
      }
    }

    // Rangées de clavier d'au moins 4 touches, dans un sens ou dans l'autre.
    for (let fin = i + 4; fin <= n; fin++) {
      const morceau = minuscule.slice(i, fin).join('');
      const inverse = [...morceau].reverse().join('');
      if (!RANGEES.some((r) => r.includes(morceau) || r.includes(inverse))) break;
      proposer(i, fin, COUT_RANGEE + Math.log2(fin - i), 'clavier');
    }

    // Années de 1900 à 2099.
    if (i + 4 <= n && /^(19|20)\d\d$/.test(car.slice(i, i + 4).join(''))) proposer(i, i + 4, COUT_ANNEE, 'annee');
  }

  /** @type {Motif[]} */
  const motifs = [];
  for (let fin = n; fin > 0; fin = meilleur[fin].debut) {
    const { debut, type } = meilleur[fin];
    if (type) motifs.unshift({ type, texte: car.slice(debut, fin).join('') });
  }

  const entropieBrute = n * coutCaractere;
  const entropie = Math.min(meilleur[n].cout, entropieBrute);
  // Si la force brute est plus rapide que le découpage, les motifs n'y changent rien.
  return {
    longueur: n,
    tronque,
    familles,
    alphabet,
    entropieBrute,
    entropie,
    motifs: entropie < entropieBrute ? motifs : [],
  };
}
