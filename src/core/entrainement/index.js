/**
 * Entraînement : exercices de sous-réseaux IPv4 et IPv6 générés à l'infini, corrigés pas à pas et bit
 * à bit. Logique pure, sans DOM.
 *
 * Une série est entièrement déterminée par son niveau et son code (la graine du générateur) : le même
 * lien redonne les mêmes questions, pour défier quelqu'un sur la même série.
 */

import { langue, nombre, tr } from '../../i18n/index.js';
import {
  calculerSousReseau,
  classeAdresse,
  enBinaire,
  formatIPv4,
  masqueVersPrefixe,
  parseIPv4,
  prefixeVersMasque,
} from '../ipv4/index.js';
import { formatCompresse, formatEtendu, masqueIPv6, parseIPv6, typeIPv6 } from '../ipv6/index.js';

/** Nombre de questions d'une série. */
export const NB_QUESTIONS = 10;

/** @typedef {'debutant' | 'intermediaire' | 'examen'} Niveau */

/**
 * Niveaux proposés, nommés en français et en anglais. Débutant : classes, masques /8, /16, /24 et du
 * dernier octet, conversions binaires. Intermédiaire : masques de /17 à /30. Examen : pièges (/31, /32,
 * masques non contigus, adresses limites) et IPv6.
 * @type {Readonly<Record<Niveau, { fr: string, en: string }>>}
 */
export const NIVEAUX = {
  debutant: { fr: 'Débutant', en: 'Beginner' },
  intermediaire: { fr: 'Intermédiaire', en: 'Intermediate' },
  examen: { fr: 'Examen R&T', en: 'Exam' },
};

/** Nom d'un niveau dans la langue de la page. @param {Niveau} niveau */
export const nomNiveau = (niveau) => tr(NIVEAUX[niveau].fr, NIVEAUX[niveau].en);

/** @param {string} texte @returns {texte is Niveau} */
export const estNiveau = (texte) => Object.hasOwn(NIVEAUX, texte);

/** Code d'une série, tel qu'il apparaît dans un lien de défi : lettres minuscules et chiffres. */
export const estCode = (/** @type {string} */ texte) => /^[a-z0-9]{4,16}$/.test(texte);

/**
 * @typedef {object} Attendu réponse attendue et manière de la comparer
 * @property {'ipv4' | 'masque' | 'prefixe' | 'nombre' | 'choix' | 'binaire' | 'ipv6-canonique' | 'ipv6-etendue' | 'ipv6-prefixe'} genre
 * @property {string} valeur réponse de référence, telle qu'affichée dans la correction
 */

/**
 * @typedef {object} LigneCorrection ligne de chiffres de la correction (bits ou hexadécimal)
 * @property {string} libelle
 * @property {string} chiffres
 * @property {number | null} coupure chiffres de la partie réseau ; null : pas de partie réseau à montrer
 * @property {'binaire' | 'hexadecimal'} base
 */

/**
 * @typedef {object} Question
 * @property {string} type
 * @property {string} consigne
 * @property {string} donnee valeur mise en avant (adresse, masque…)
 * @property {Attendu} attendu
 * @property {string[]} choix réponses proposées ; vide pour une réponse à écrire
 * @property {string} format exemple de format, affiché dans le champ vide
 * @property {string[]} etapes correction pas à pas
 * @property {LigneCorrection[]} lignes correction bit à bit
 */

// ---------------------------------------------------------------------------------------------
// Hasard reproductible
// ---------------------------------------------------------------------------------------------

/** @typedef {() => number} Hasard nombre pseudo-aléatoire dans [0, 1[ */

/** Graine tirée d'un texte (FNV-1a sur 32 bits). @param {string} texte */
function graine(texte) {
  let h = 0x811c9dc5;
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/**
 * Générateur mulberry32 : déterministe, identique dans tous les navigateurs (arithmétique entière).
 * @param {number} germe
 * @returns {Hasard}
 */
function hasard(germe) {
  let a = germe >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Entier entre min et max inclus. @param {Hasard} h @param {number} min @param {number} max */
const entier = (h, min, max) => min + Math.floor(h() * (max - min + 1));

/** @template T @param {Hasard} h @param {readonly T[]} liste @returns {T} */
const parmi = (h, liste) => liste[Math.floor(h() * liste.length)];

/** @template T @param {Hasard} h @param {readonly T[]} liste @returns {T[]} */
function melanger(h, liste) {
  const copie = [...liste];
  for (let i = copie.length - 1; i > 0; i--) {
    const j = Math.floor(h() * (i + 1));
    [copie[i], copie[j]] = [copie[j], copie[i]];
  }
  return copie;
}

// ---------------------------------------------------------------------------------------------
// Outils de rédaction
// ---------------------------------------------------------------------------------------------

/** @param {number} a @param {number} b @param {number} c @param {number} d */
const ip = (a, b, c, d) => a * 16777216 + b * 65536 + c * 256 + d;
const ORDINAUX = ['premier', 'deuxième', 'troisième', 'quatrième', 'cinquième', 'sixième', 'septième', 'huitième'];
const ORDINAUX_EN = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'];
/** Adjectif ordinal : « troisième », « third ». @param {number} rang à partir de 0 */
const ordinal = (rang) => (langue() === 'en' ? ORDINAUX_EN : ORDINAUX)[rang];
const POIDS = [128, 64, 32, 16, 8, 4, 2, 1];

/** Octet de rang `rang` (0 à 3) d'une adresse. @param {number} valeur @param {number} rang */
const octet = (valeur, rang) => Math.floor(valeur / 2 ** (24 - 8 * rang)) % 256;

/** Libellés des lignes de la correction bit à bit, dans la langue de la page. */
const LIBELLES = {
  adresse: () => tr('Adresse', 'Address'),
  masque: () => tr('Masque', 'Mask'),
  reseau: () => tr('Réseau', 'Network'),
  diffusion: () => tr('Diffusion', 'Broadcast'),
  wildcard: () => tr('Masque inversé', 'Wildcard mask'),
  prefixe: () => tr('Préfixe', 'Prefix'),
};

/** @param {string} libelle @param {number} valeur @param {number | null} coupure @returns {LigneCorrection} */
const bits = (libelle, valeur, coupure) => ({ libelle, chiffres: enBinaire(valeur), coupure, base: 'binaire' });

/** @param {string} libelle @param {bigint} valeur @param {number | null} coupure @returns {LigneCorrection} */
const hexa = (libelle, valeur, coupure) => ({
  libelle,
  chiffres: valeur.toString(16).padStart(32, '0'),
  coupure,
  base: 'hexadecimal',
});

/**
 * @param {string} type
 * @param {string} consigne
 * @param {string} donnee
 * @param {Attendu} attendu
 * @param {{ choix?: string[], format?: string, etapes?: string[], lignes?: LigneCorrection[] }} [reste]
 * @returns {Question}
 */
const question = (type, consigne, donnee, attendu, { choix = [], format = '', etapes = [], lignes = [] } = {}) => ({
  type,
  consigne,
  donnee,
  attendu,
  choix,
  format,
  etapes,
  lignes,
});

/** Réponses d'une question fermée, dans la langue de la page. */
const reponsesOuiNon = () => [tr('Oui', 'Yes'), tr('Non', 'No')];

/** @param {boolean} oui */
const ouiNon = (oui) => ({ genre: /** @type {const} */ ('choix'), valeur: reponsesOuiNon()[oui ? 0 : 1] });

/** Somme des poids d'un octet : « 128 + 64 + 32 ». @param {number} valeur */
const decomposition = (valeur) =>
  POIDS.filter((p) => valeur & p)
    .map(String)
    .join(' + ') || '0';

/** Adresse IPv4 d'exercice : privée le plus souvent, parfois publique (ni 0, ni 127, ni multicast). @param {Hasard} h */
function adresseIPv4(h) {
  const r = h();
  if (r < 0.3) return ip(10, entier(h, 0, 255), entier(h, 0, 255), entier(h, 0, 255));
  if (r < 0.55) return ip(172, entier(h, 16, 31), entier(h, 0, 255), entier(h, 0, 255));
  if (r < 0.8) return ip(192, 168, entier(h, 0, 255), entier(h, 0, 255));
  let premier = entier(h, 1, 223);
  while (premier === 10 || premier === 127) premier = entier(h, 1, 223);
  return ip(premier, entier(h, 0, 255), entier(h, 0, 255), entier(h, 0, 255));
}

/** Adresse d'hôte d'un /prefixe : ni l'adresse du réseau, ni celle de diffusion. @param {Hasard} h @param {number} prefixe */
function adresseHote(h, prefixe) {
  for (;;) {
    const a = adresseIPv4(h);
    const s = calculerSousReseau(a, prefixe);
    if (a !== s.reseau && a !== s.broadcast) return a;
  }
}

/**
 * Méthode du bloc pour l'octet où le masque se coupe : taille du bloc et bornes du bloc de l'adresse.
 * null si le préfixe tombe sur une frontière d'octet.
 * @param {number} adresse
 * @param {number} prefixe
 */
function bloc(adresse, prefixe) {
  if (prefixe % 8 === 0) return null;
  const rang = Math.floor(prefixe / 8);
  const octetMasque = octet(prefixeVersMasque(prefixe), rang);
  const taille = 256 - octetMasque;
  const valeur = octet(adresse, rang);
  const debut = valeur - (valeur % taille);
  return { rang, octetMasque, taille, valeur, debut, fin: debut + taille - 1 };
}

/** Étapes du calcul de l'adresse réseau. @param {number} adresse @param {number} prefixe */
function etapesReseau(adresse, prefixe) {
  const masque = prefixeVersMasque(prefixe);
  const b = bloc(adresse, prefixe);
  const etapes = [
    tr(
      `/${prefixe} : ${prefixe} bits à 1, soit le masque ${formatIPv4(masque)}.`,
      `/${prefixe}: ${prefixe} bits set to 1, that is the mask ${formatIPv4(masque)}.`,
    ),
  ];
  if (!b) {
    etapes.push(
      tr(
        `Le masque s’arrête à la frontière d’un octet : on garde les ${prefixe / 8} premiers octets de l’adresse, les suivants passent à 0.`,
        `The mask stops on an octet boundary: keep the first ${prefixe / 8} octets of the address, the next ones become 0.`,
      ),
    );
  } else {
    const rang = ordinal(b.rang);
    etapes.push(
      tr(
        `Le ${rang} octet du masque vaut ${b.octetMasque} : les blocs y font 256 − ${b.octetMasque} = ${b.taille} adresses.`,
        `The ${rang} octet of the mask is ${b.octetMasque}: blocks there are 256 − ${b.octetMasque} = ${b.taille} addresses.`,
      ),
      tr(
        `${b.valeur} est dans le bloc ${b.debut} à ${b.fin} : le ${rang} octet du réseau vaut ${b.debut}` +
          `${b.rang < 3 ? ', les octets suivants passent à 0' : ''}.`,
        `${b.valeur} is in the block ${b.debut} to ${b.fin}: the ${rang} octet of the network is ${b.debut}` +
          `${b.rang < 3 ? ', the next octets become 0' : ''}.`,
      ),
    );
  }
  const reseau = formatIPv4((adresse & masque) >>> 0);
  etapes.push(
    tr(
      `ET logique bit à bit entre l’adresse et le masque : ${reseau}.`,
      `Bitwise logical AND between the address and the mask: ${reseau}.`,
    ),
  );
  return etapes;
}

/** Étapes du calcul de l'adresse de diffusion. @param {number} adresse @param {number} prefixe */
function etapesDiffusion(adresse, prefixe) {
  const s = calculerSousReseau(adresse, prefixe);
  const b = bloc(adresse, prefixe);
  const etapes = [
    tr(
      `/${prefixe} laisse ${32 - prefixe} bits d’hôte : la diffusion les met tous à 1.`,
      `/${prefixe} leaves ${32 - prefixe} host bits: the broadcast address sets them all to 1.`,
    ),
  ];
  if (!b) {
    etapes.push(
      tr(
        `Le masque tombe sur une frontière d’octet : les ${4 - prefixe / 8} derniers octets passent à 255.`,
        `The mask falls on an octet boundary: the last ${4 - prefixe / 8} octets become 255.`,
      ),
    );
  } else {
    const rang = ordinal(b.rang);
    etapes.push(
      tr(
        `Blocs de ${b.taille} dans le ${rang} octet : ${b.valeur} est dans le bloc ${b.debut} à ${b.fin}, ` +
          `donc cet octet vaut ${b.fin}${b.rang < 3 ? ' et les suivants 255' : ''}.`,
        `Blocks of ${b.taille} in the ${rang} octet: ${b.valeur} is in the block ${b.debut} to ${b.fin}, ` +
          `so this octet is ${b.fin}${b.rang < 3 ? ' and the next ones 255' : ''}.`,
      ),
    );
  }
  const wildcard = formatIPv4(s.wildcard);
  const diffusion = formatIPv4(/** @type {number} */ (s.broadcast));
  etapes.push(
    tr(
      `OU logique avec le masque inversé ${wildcard} : ${diffusion}.`,
      `Logical OR with the wildcard mask ${wildcard}: ${diffusion}.`,
    ),
  );
  return etapes;
}

/** Préfixe des calculs de réseau, selon le niveau. @param {Hasard} h @param {Niveau} niveau */
function prefixeCalcul(h, niveau) {
  if (niveau === 'debutant') return parmi(h, [8, 16, 24]);
  if (niveau === 'intermediaire') return entier(h, 17, 30);
  // Examen : coupures en milieu d'octet, loin du dernier octet.
  return parmi(h, [9, 10, 11, 12, 13, 14, 15, 20, 21, 22, 23]);
}

/** Préfixe des questions de masque, selon le niveau. @param {Hasard} h @param {Niveau} niveau */
const prefixeMasque = (h, niveau) =>
  niveau === 'debutant' ? parmi(h, [8, 16, 24, 25, 26, 27, 28, 29, 30]) : entier(h, niveau === 'examen' ? 9 : 17, 30);

/** Les 8 groupes de 16 bits d'une adresse IPv6. @param {bigint} valeur */
const groupesIPv6 = (valeur) => Array.from({ length: 8 }, (_, i) => Number((valeur >> BigInt(112 - 16 * i)) & 0xffffn));

/** @param {number[]} groupes */
const depuisGroupes = (groupes) => groupes.reduce((v, g) => (v << 16n) | BigInt(g), 0n);

/** Suites de groupes nuls : [début, longueur]. @param {number[]} groupes */
function suitesNulles(groupes) {
  /** @type {[number, number][]} */
  const suites = [];
  for (let i = 0; i < groupes.length; ) {
    if (groupes[i] !== 0) {
      i++;
      continue;
    }
    let j = i;
    while (j < groupes.length && groupes[j] === 0) j++;
    suites.push([i, j - i]);
    i = j;
  }
  return suites;
}

/**
 * Adresse IPv6 à compresser : préfixe de documentation ou ULA, zéros en tête dans certains groupes, et
 * une disposition de groupes nuls qui fait travailler une règle de la RFC 5952.
 * @param {Hasard} h
 * @returns {{ valeur: bigint, cas: 'une' | 'longue' | 'egales' | 'isole' }}
 */
function ipv6ACompresser(h) {
  const g = Array.from({ length: 8 }, () => (h() < 0.5 ? entier(h, 1, 0xfff) : entier(h, 0x1000, 0xffff)));
  [g[0], g[1]] = h() < 0.6 ? [0x2001, 0x0db8] : [0xfd00 + entier(h, 1, 0xff), entier(h, 1, 0xffff)];
  const cas = parmi(h, /** @type {const} */ (['une', 'longue', 'egales', 'isole']));
  /** @type {[number, number][]} */
  let suites;
  if (cas === 'une') {
    const longueur = entier(h, 2, 4);
    suites = [[entier(h, 2, 8 - longueur), longueur]];
  } else if (cas === 'longue') {
    suites = parmi(h, [
      [
        [2, 2],
        [5, 3],
      ],
      [
        [2, 3],
        [6, 2],
      ],
    ]);
  } else if (cas === 'egales') {
    suites = parmi(h, [
      [
        [2, 2],
        [5, 2],
      ],
      [
        [3, 2],
        [6, 2],
      ],
    ]);
  } else {
    suites = [[entier(h, 2, 6), 1]];
  }
  for (const [debut, longueur] of suites) g.fill(0, debut, debut + longueur);
  return { valeur: depuisGroupes(g), cas };
}

// ---------------------------------------------------------------------------------------------
// Générateurs de questions
// ---------------------------------------------------------------------------------------------

/** @typedef {(h: Hasard, niveau: Niveau) => Question} Generateur */

/** @type {Record<string, Generateur>} */
const GENERATEURS = {
  reseau(h, niveau) {
    const p = prefixeCalcul(h, niveau);
    const a = adresseHote(h, p);
    const s = calculerSousReseau(a, p);
    return question(
      'reseau',
      tr('Quelle est l’adresse du réseau ?', 'What is the network address?'),
      `${formatIPv4(a)}/${p}`,
      { genre: 'ipv4', valeur: formatIPv4(s.reseau) },
      {
        format: 'a.b.c.d',
        etapes: etapesReseau(a, p),
        lignes: [
          bits(LIBELLES.adresse(), a, p),
          bits(LIBELLES.masque(), s.masque, p),
          bits(LIBELLES.reseau(), s.reseau, p),
        ],
      },
    );
  },

  diffusion(h, niveau) {
    const p = prefixeCalcul(h, niveau);
    const a = adresseHote(h, p);
    const s = calculerSousReseau(a, p);
    const diffusion = /** @type {number} */ (s.broadcast);
    return question(
      'diffusion',
      tr('Quelle est l’adresse de diffusion (broadcast) ?', 'What is the broadcast address?'),
      `${formatIPv4(a)}/${p}`,
      { genre: 'ipv4', valeur: formatIPv4(diffusion) },
      {
        format: 'a.b.c.d',
        etapes: etapesDiffusion(a, p),
        lignes: [
          bits(LIBELLES.adresse(), a, p),
          bits(LIBELLES.wildcard(), s.wildcard, p),
          bits(LIBELLES.diffusion(), diffusion, p),
        ],
      },
    );
  },

  premier(h, niveau) {
    const p = prefixeCalcul(h, niveau);
    const a = adresseHote(h, p);
    const s = calculerSousReseau(a, p);
    return question(
      'premier',
      tr('Quelle est la première adresse d’hôte utilisable ?', 'What is the first usable host address?'),
      `${formatIPv4(a)}/${p}`,
      { genre: 'ipv4', valeur: formatIPv4(s.premierHote) },
      {
        format: 'a.b.c.d',
        etapes: [
          ...etapesReseau(a, p),
          tr(
            `Le premier hôte suit l’adresse du réseau : ${formatIPv4(s.reseau)} + 1 = ${formatIPv4(s.premierHote)}.`,
            `The first host follows the network address: ${formatIPv4(s.reseau)} + 1 = ${formatIPv4(s.premierHote)}.`,
          ),
        ],
        lignes: [
          bits(LIBELLES.adresse(), a, p),
          bits(LIBELLES.reseau(), s.reseau, p),
          bits(tr('Premier hôte', 'First host'), s.premierHote, p),
        ],
      },
    );
  },

  dernier(h, niveau) {
    const p = prefixeCalcul(h, niveau);
    const a = adresseHote(h, p);
    const s = calculerSousReseau(a, p);
    const diffusion = /** @type {number} */ (s.broadcast);
    return question(
      'dernier',
      tr('Quelle est la dernière adresse d’hôte utilisable ?', 'What is the last usable host address?'),
      `${formatIPv4(a)}/${p}`,
      { genre: 'ipv4', valeur: formatIPv4(s.dernierHote) },
      {
        format: 'a.b.c.d',
        etapes: [
          ...etapesDiffusion(a, p),
          tr(
            `Le dernier hôte précède la diffusion : ${formatIPv4(diffusion)} − 1 = ${formatIPv4(s.dernierHote)}.`,
            `The last host comes just before the broadcast address: ${formatIPv4(diffusion)} − 1 = ${formatIPv4(s.dernierHote)}.`,
          ),
        ],
        lignes: [
          bits(LIBELLES.adresse(), a, p),
          bits(LIBELLES.diffusion(), diffusion, p),
          bits(tr('Dernier hôte', 'Last host'), s.dernierHote, p),
        ],
      },
    );
  },

  masque(h, niveau) {
    const p = prefixeMasque(h, niveau);
    const m = prefixeVersMasque(p);
    const pleins = Math.floor(p / 8);
    const reste = p % 8;
    const etapes = [
      tr(`/${p} : ${p} bits à 1, puis ${32 - p} bits à 0.`, `/${p}: ${p} bits set to 1, then ${32 - p} bits set to 0.`),
    ];
    if (pleins === 1)
      etapes.push(tr('Le premier octet est entièrement à 1 : il vaut 255.', 'The first octet is all ones: it is 255.'));
    if (pleins > 1)
      etapes.push(
        tr(
          `Les ${pleins} premiers octets sont entièrement à 1 : ils valent 255.`,
          `The first ${pleins} octets are all ones: they are 255.`,
        ),
      );
    if (reste > 0) {
      const valeur = `${decomposition(octet(m, pleins))} = ${octet(m, pleins)}`;
      etapes.push(
        reste === 1
          ? tr(
              'Puis 1 bit à 1 dans l’octet suivant : il vaut 128.',
              'Then 1 bit set to 1 in the next octet: it is 128.',
            )
          : tr(
              `Puis ${reste} bits à 1 dans l’octet suivant : ${valeur}.`,
              `Then ${reste} bits set to 1 in the next octet: ${valeur}.`,
            ),
      );
    }
    etapes.push(tr(`Masque : ${formatIPv4(m)}.`, `Mask: ${formatIPv4(m)}.`));
    return question(
      'masque',
      tr('Quel est le masque, en décimal pointé ?', 'What is the subnet mask, in dotted decimal?'),
      `/${p}`,
      { genre: 'masque', valeur: formatIPv4(m) },
      { format: '255.255.255.0', etapes, lignes: [bits(LIBELLES.masque(), m, p)] },
    );
  },

  prefixe(h, niveau) {
    const p = prefixeMasque(h, niveau);
    const m = prefixeVersMasque(p);
    const comptes = [0, 1, 2, 3]
      .map((rang) => {
        const v = octet(m, rang);
        return `${v} → ${POIDS.filter((poids) => v & poids).length}`;
      })
      .join(', ');
    const etapes = [
      tr(
        `On compte les bits à 1 du masque, octet par octet : ${comptes}.`,
        `Count the bits set to 1 in the mask, octet by octet: ${comptes}.`,
      ),
      tr(`Total : ${p} bits à 1, soit /${p}.`, `Total: ${p} bits set to 1, that is /${p}.`),
    ];
    return question(
      'prefixe',
      tr('Quel est le préfixe CIDR de ce masque ?', 'What is the CIDR prefix of this mask?'),
      formatIPv4(m),
      { genre: 'prefixe', valeur: `/${p}` },
      { format: '/24', etapes, lignes: [bits(LIBELLES.masque(), m, p)] },
    );
  },

  hotes(h, niveau) {
    const p =
      niveau === 'debutant'
        ? parmi(h, [16, 24, 25, 26, 27, 28, 29, 30])
        : niveau === 'intermediaire'
          ? entier(h, 17, 30)
          : parmi(h, [31, 32, 31, 30, 22, 20]);
    const m = prefixeVersMasque(p);
    const total = 2 ** (32 - p);
    /** @type {number} */
    let nb;
    /** @type {string[]} */
    let etapes;
    if (p === 32) {
      nb = 1;
      etapes = [
        tr(
          '/32 : une seule adresse, qui désigne un hôte unique (route hôte, interface de bouclage).',
          '/32: a single address, which identifies one host (host route, loopback interface).',
        ),
      ];
    } else if (p === 31) {
      nb = 2;
      etapes = [
        tr('/31 : 2 adresses, toutes deux utilisables (RFC 3021).', '/31: 2 addresses, both usable (RFC 3021).'),
        tr(
          'Sur une liaison point à point, ni adresse réseau ni diffusion : on ne retire rien.',
          'On a point-to-point link there is no network or broadcast address: nothing is subtracted.',
        ),
      ];
    } else {
      nb = total - 2;
      etapes = [
        tr(
          `32 − ${p} = ${32 - p} bits d’hôte, soit 2^${32 - p} = ${nombre(total)} adresses.`,
          `32 − ${p} = ${32 - p} host bits, that is 2^${32 - p} = ${nombre(total)} addresses.`,
        ),
        tr(
          `On retire l’adresse du réseau et celle de diffusion : ${nombre(total)} − 2 = ${nombre(nb)}.`,
          `Subtract the network and broadcast addresses: ${nombre(total)} − 2 = ${nombre(nb)}.`,
        ),
      ];
    }
    return question(
      'hotes',
      tr(
        'Combien d’adresses d’hôtes utilisables contient ce réseau ?',
        'How many usable host addresses does this network contain?',
      ),
      `/${p} (${formatIPv4(m)})`,
      { genre: 'nombre', valeur: String(nb) },
      { format: tr('nombre', 'number'), etapes, lignes: [bits(LIBELLES.masque(), m, p)] },
    );
  },

  wildcard(h, niveau) {
    const p = prefixeMasque(h, niveau);
    const m = prefixeVersMasque(p);
    const w = ~m >>> 0;
    return question(
      'wildcard',
      tr('Quel est le masque inversé (wildcard) ?', 'What is the wildcard mask?'),
      `${formatIPv4(m)} (/${p})`,
      { genre: 'ipv4', valeur: formatIPv4(w) },
      {
        format: '0.0.0.255',
        etapes: [
          tr(
            'Chaque octet du masque inversé vaut 255 moins l’octet du masque :',
            'Each octet of the wildcard mask is 255 minus the octet of the subnet mask:',
          ),
          [0, 1, 2, 3].map((rang) => `255 − ${octet(m, rang)} = ${octet(w, rang)}`).join(tr(' ; ', '; ')),
          tr(
            `Masque inversé : ${formatIPv4(w)}, utilisé par les ACL et OSPF sur les équipements Cisco.`,
            `Wildcard mask: ${formatIPv4(w)}, used by ACLs and OSPF on Cisco devices.`,
          ),
        ],
        lignes: [bits(LIBELLES.masque(), m, p), bits(LIBELLES.wildcard(), w, p)],
      },
    );
  },

  appartenance(h, niveau) {
    const p = niveau === 'examen' ? entier(h, 20, 29) : entier(h, 17, 28);
    const reseau = calculerSousReseau(adresseIPv4(h), p);
    const taille = 2 ** (32 - p);
    const dedans = h() < 0.5;
    // Une adresse dehors est prise juste avant ou juste après le bloc : le piège classique.
    const ecart = entier(h, 0, Math.min(taille - 1, 40));
    let x;
    if (dedans) x = reseau.reseau + entier(h, 1, taille - 2);
    else x = h() < 0.5 ? reseau.reseau + taille + ecart : reseau.reseau - 1 - ecart;
    const et = (x & reseau.masque) >>> 0;
    const cible = `${formatIPv4(reseau.reseau)}/${p}`;
    return question(
      'appartenance',
      tr(`Cette adresse appartient-elle au réseau ${cible} ?`, `Does this address belong to the network ${cible}?`),
      formatIPv4(x),
      ouiNon(dedans),
      {
        choix: reponsesOuiNon(),
        etapes: [
          tr(
            `On applique le masque /${p} à l’adresse : ${formatIPv4(x)} ET ${formatIPv4(reseau.masque)} = ${formatIPv4(et)}.`,
            `Apply the /${p} mask to the address: ${formatIPv4(x)} AND ${formatIPv4(reseau.masque)} = ${formatIPv4(et)}.`,
          ),
          dedans
            ? tr(
                `Le résultat est l’adresse du réseau ${cible} : l’adresse lui appartient.`,
                `The result is the network address of ${cible}: the address belongs to it.`,
              )
            : tr(
                `Le résultat diffère de ${formatIPv4(reseau.reseau)} : l’adresse est dans le réseau voisin ${formatIPv4(et)}/${p}.`,
                `The result differs from ${formatIPv4(reseau.reseau)}: the address is in the neighbouring network ${formatIPv4(et)}/${p}.`,
              ),
          tr(
            `Plage de ${cible} : ${formatIPv4(reseau.reseau)} à ${formatIPv4(reseau.reseau + taille - 1)}.`,
            `Range of ${cible}: ${formatIPv4(reseau.reseau)} to ${formatIPv4(reseau.reseau + taille - 1)}.`,
          ),
        ],
        lignes: [
          bits(LIBELLES.adresse(), x, p),
          bits(LIBELLES.masque(), reseau.masque, p),
          bits(tr('ET logique', 'Logical AND'), et, p),
          bits(LIBELLES.reseau(), reseau.reseau, p),
        ],
      },
    );
  },

  'binaire-octet'(h) {
    const v = h() < 0.4 ? parmi(h, [128, 192, 224, 240, 248, 252, 254, 255]) : entier(h, 1, 254);
    const chiffres = v.toString(2).padStart(8, '0');
    return question(
      'binaire-octet',
      tr('Écrivez cet octet en binaire, sur 8 bits.', 'Write this octet in binary, on 8 bits.'),
      String(v),
      { genre: 'binaire', valeur: chiffres },
      {
        format: '8 bits',
        etapes: [
          tr(
            `On décompose ${v} en puissances de 2, de 128 à 1 : ${decomposition(v)}.`,
            `Break ${v} down into powers of 2, from 128 to 1: ${decomposition(v)}.`,
          ),
          tr(
            `Chaque poids présent donne un 1, les autres un 0 : ${chiffres}.`,
            `Each weight used gives a 1, the others a 0: ${chiffres}.`,
          ),
        ],
        lignes: [{ libelle: 'Octet', chiffres, coupure: null, base: 'binaire' }],
      },
    );
  },

  'decimal-octet'(h) {
    const v = h() < 0.4 ? parmi(h, [128, 192, 224, 240, 248, 252, 254]) : entier(h, 1, 254);
    const chiffres = v.toString(2).padStart(8, '0');
    return question(
      'decimal-octet',
      tr('Que vaut cet octet en décimal ?', 'What is this octet in decimal?'),
      chiffres,
      { genre: 'nombre', valeur: String(v) },
      {
        format: tr('nombre', 'number'),
        etapes: [
          tr(
            `Poids des 8 bits, de gauche à droite : ${POIDS.join(', ')}.`,
            `Weights of the 8 bits, from left to right: ${POIDS.join(', ')}.`,
          ),
          tr(
            `On additionne les poids des bits à 1 : ${decomposition(v)} = ${v}.`,
            `Add up the weights of the bits set to 1: ${decomposition(v)} = ${v}.`,
          ),
        ],
        lignes: [{ libelle: 'Octet', chiffres, coupure: null, base: 'binaire' }],
      },
    );
  },

  classe(h) {
    const [min, max] = parmi(h, [
      [1, 126],
      [128, 191],
      [192, 223],
      [224, 239],
      [240, 254],
    ]);
    const premier = entier(h, min, max);
    const a = ip(premier, entier(h, 0, 255), entier(h, 0, 255), entier(h, 1, 254));
    const binaire = premier.toString(2).padStart(8, '0');
    return question(
      'classe',
      tr('À quelle classe appartient cette adresse ?', 'Which class does this address belong to?'),
      formatIPv4(a),
      { genre: 'choix', valeur: classeAdresse(a) },
      {
        choix: ['A', 'B', 'C', 'D', 'E'],
        etapes: [
          tr(
            `Le premier octet vaut ${premier}, soit ${binaire} en binaire.`,
            `The first octet is ${premier}, that is ${binaire} in binary.`,
          ),
          tr(
            'Classe A : premier bit 0 (1 à 126). B : bits 10 (128 à 191). C : bits 110 (192 à 223). ' +
              'D : bits 1110, multicast (224 à 239). E : bits 1111, réservée (240 à 255).',
            'Class A: first bit 0 (1 to 126). B: bits 10 (128 to 191). C: bits 110 (192 to 223). ' +
              'D: bits 1110, multicast (224 to 239). E: bits 1111, reserved (240 to 255).',
          ),
          tr(
            'Les classes ne servent plus au routage depuis CIDR (1993), mais restent au programme.',
            'Classes have not been used for routing since CIDR (1993), but they are still taught.',
          ),
        ],
        lignes: [{ libelle: tr('Premier octet', 'First octet'), chiffres: binaire, coupure: null, base: 'binaire' }],
      },
    );
  },

  privee(h) {
    const cas = parmi(h, ['10', '172', '192', 'hors-172', 'hors-192', 'cgnat', 'apipa', 'publique']);
    /** @type {Record<string, () => number>} */
    const tirages = {
      10: () => ip(10, entier(h, 0, 255), entier(h, 0, 255), entier(h, 1, 254)),
      172: () => ip(172, entier(h, 16, 31), entier(h, 0, 255), entier(h, 1, 254)),
      192: () => ip(192, 168, entier(h, 0, 255), entier(h, 1, 254)),
      'hors-172': () => ip(172, parmi(h, [12, 13, 14, 15, 32, 33, 34]), entier(h, 0, 255), entier(h, 1, 254)),
      'hors-192': () => ip(192, parmi(h, [167, 169]), entier(h, 0, 255), entier(h, 1, 254)),
      cgnat: () => ip(100, entier(h, 64, 127), entier(h, 0, 255), entier(h, 1, 254)),
      apipa: () => ip(169, 254, entier(h, 1, 254), entier(h, 1, 254)),
      publique: () =>
        ip(parmi(h, [8, 9, 51, 80, 91, 151, 185, 212]), entier(h, 0, 255), entier(h, 0, 255), entier(h, 1, 254)),
    };
    const a = tirages[cas]();
    const privee = cas === '10' || cas === '172' || cas === '192';
    /** @type {Record<string, [string, string]>} */
    const precisions = {
      'hors-172': [
        '172.16.0.0/12 va de 172.16.0.0 à 172.31.255.255 : cette adresse est juste à côté, donc publique.',
        '172.16.0.0/12 runs from 172.16.0.0 to 172.31.255.255: this address is just outside, so it is public.',
      ],
      'hors-192': [
        '192.168.0.0/16 ne couvre que les adresses qui commencent par 192.168 : celle-ci est publique.',
        '192.168.0.0/16 only covers addresses that start with 192.168: this one is public.',
      ],
      cgnat: [
        '100.64.0.0/10 est l’espace partagé des opérateurs (CGNAT, RFC 6598) : non routé sur Internet, mais pas privé au sens de la RFC 1918.',
        '100.64.0.0/10 is the carriers’ shared address space (CGNAT, RFC 6598): not routed on the Internet, but not private in the RFC 1918 sense.',
      ],
      apipa: [
        '169.254.0.0/16 est le lien local (APIPA), attribué faute de DHCP : ce n’est pas une plage de la RFC 1918.',
        '169.254.0.0/16 is link-local (APIPA), assigned when there is no DHCP: it is not an RFC 1918 range.',
      ],
      publique: [
        'Elle n’entre dans aucune des trois plages : c’est une adresse publique.',
        'It falls in none of the three ranges: it is a public address.',
      ],
    };
    const precision = precisions[cas] ?? [
      'L’adresse est dans l’une de ces plages : elle est privée.',
      'The address is in one of these ranges: it is private.',
    ];
    return question(
      'privee',
      tr('Cette adresse est-elle privée au sens de la RFC 1918 ?', 'Is this address private in the RFC 1918 sense?'),
      formatIPv4(a),
      ouiNon(privee),
      {
        choix: reponsesOuiNon(),
        etapes: [
          tr(
            'La RFC 1918 réserve trois plages privées : 10.0.0.0/8, 172.16.0.0/12 (172.16.0.0 à 172.31.255.255) et 192.168.0.0/16.',
            'RFC 1918 reserves three private ranges: 10.0.0.0/8, 172.16.0.0/12 (172.16.0.0 to 172.31.255.255) and 192.168.0.0/16.',
          ),
          tr(...precision),
        ],
      },
    );
  },

  'masque-defaut'(h) {
    const [min, max, p, nom] = parmi(h, [
      [1, 126, 8, 'A'],
      [128, 191, 16, 'B'],
      [192, 223, 24, 'C'],
    ]);
    const premier = entier(h, min, max);
    const a = ip(premier, entier(h, 0, 255), entier(h, 0, 255), entier(h, 1, 254));
    const m = prefixeVersMasque(p);
    return question(
      'masque-defaut',
      tr(
        'Quel est le masque par défaut (masque de classe) de cette adresse ?',
        'What is the default (classful) mask of this address?',
      ),
      formatIPv4(a),
      { genre: 'masque', valeur: formatIPv4(m) },
      {
        format: '255.0.0.0',
        etapes: [
          tr(`Premier octet ${premier} : classe ${nom}.`, `First octet ${premier}: class ${nom}.`),
          tr(
            `Masque par défaut de la classe ${nom} : /${p}, soit ${formatIPv4(m)}.`,
            `Default mask of class ${nom}: /${p}, that is ${formatIPv4(m)}.`,
          ),
        ],
        lignes: [bits(LIBELLES.masque(), m, p)],
      },
    );
  },

  'hote-valide'(h) {
    const p = entier(h, 18, 30);
    const s = calculerSousReseau(adresseIPv4(h), p);
    const diffusion = /** @type {number} */ (s.broadcast);
    const r = h();
    let a;
    if (r < 0.3) a = s.reseau;
    else if (r < 0.6) a = diffusion;
    else if (p <= 23 && r < 0.85) {
      // Piège : une adresse qui finit par 0 ou 255 peut être un hôte valide avec un masque court.
      const blocs = 2 ** (24 - p);
      a = h() < 0.5 ? s.reseau + 256 * entier(h, 1, blocs - 1) : s.reseau + 256 * entier(h, 0, blocs - 2) + 255;
    } else a = h() < 0.5 ? s.premierHote : s.dernierHote;
    const valide = a !== s.reseau && a !== diffusion;
    const role =
      a === s.reseau
        ? tr('l’adresse du réseau', 'the network address')
        : tr('l’adresse de diffusion', 'the broadcast address');
    const [premier, dernier] = [formatIPv4(s.premierHote), formatIPv4(s.dernierHote)];
    const limite = a % 256 === 0 || a % 256 === 255;
    return question(
      'hote-valide',
      tr('Peut-on attribuer cette adresse à un poste ?', 'Can this address be assigned to a host?'),
      `${formatIPv4(a)}/${p}`,
      ouiNon(valide),
      {
        choix: reponsesOuiNon(),
        etapes: [
          tr(
            `Réseau ${formatIPv4(s.reseau)}/${p}, diffusion ${formatIPv4(diffusion)}.`,
            `Network ${formatIPv4(s.reseau)}/${p}, broadcast ${formatIPv4(diffusion)}.`,
          ),
          valide
            ? tr(
                `L’adresse est entre ${premier} et ${dernier} : c’est un hôte utilisable${limite ? `, même si son dernier octet vaut ${a % 256}` : ''}.`,
                `The address is between ${premier} and ${dernier}: it is a usable host${limite ? `, even though its last octet is ${a % 256}` : ''}.`,
              )
            : tr(
                `C’est ${role} : elle ne peut pas être attribuée à un poste.`,
                `It is ${role}: it cannot be assigned to a host.`,
              ),
        ],
        lignes: [
          bits(LIBELLES.adresse(), a, p),
          bits(LIBELLES.reseau(), s.reseau, p),
          bits(LIBELLES.diffusion(), diffusion, p),
        ],
      },
    );
  },

  'masque-valide'(h) {
    const valide = h() < 0.45;
    let m = prefixeVersMasque(entier(h, 8, 30));
    if (!valide) {
      for (;;) {
        const p = entier(h, 9, 29);
        const base = prefixeVersMasque(p);
        // Un 1 isolé dans la partie hôte, ou un 0 dans la partie réseau : des bits non contigus.
        const candidat =
          h() < 0.5 ? (base | (2 ** entier(h, 0, 30 - p))) >>> 0 : (base & ~(2 ** entier(h, 33 - p, 30))) >>> 0;
        try {
          masqueVersPrefixe(candidat);
        } catch {
          m = candidat;
          break;
        }
      }
    }
    const binaire = enBinaire(m);
    const uns = binaire.indexOf('0') === -1 ? 32 : binaire.indexOf('0');
    const debut =
      uns === 1
        ? tr('le premier bit à 1', 'the first bit set to 1')
        : tr(`les ${uns} premiers bits à 1`, `the first ${uns} bits set to 1`);
    return question(
      'masque-valide',
      tr('Est-ce un masque de sous-réseau valide ?', 'Is this a valid subnet mask?'),
      formatIPv4(m),
      ouiNon(valide),
      {
        choix: reponsesOuiNon(),
        etapes: valide
          ? [
              tr(
                `Les bits à 1 sont tous à gauche, sans trou : c’est le masque /${uns}.`,
                `The bits set to 1 are all on the left, with no gap: it is the /${uns} mask.`,
              ),
            ]
          : [
              tr(
                'Un masque est une suite de 1 suivie d’une suite de 0, sans trou.',
                'A mask is a run of 1s followed by a run of 0s, with no gap.',
              ),
              tr(
                `Ici, après ${debut}, un 0 puis de nouveau un 1 : ce n’est pas un masque.`,
                `Here, after ${debut}, a 0 and then a 1 again: it is not a mask.`,
              ),
            ],
        lignes: [bits(LIBELLES.masque(), m, uns)],
      },
    );
  },

  'diffusion-31'(h) {
    const p = h() < 0.6 ? 31 : 30;
    const s = calculerSousReseau(adresseIPv4(h), p);
    const aucune = tr('Aucune (RFC 3021)', 'None (RFC 3021)');
    const attendue = p === 31 ? aucune : formatIPv4(/** @type {number} */ (s.broadcast));
    const [premier, dernier] = [formatIPv4(s.premierHote), formatIPv4(s.dernierHote)];
    return question(
      'diffusion-31',
      tr(
        'Quelle est l’adresse de diffusion de cette liaison point à point ?',
        'What is the broadcast address of this point-to-point link?',
      ),
      `${formatIPv4(s.reseau)}/${p}`,
      { genre: 'choix', valeur: attendue },
      {
        choix: melanger(h, [formatIPv4(s.reseau + 1), formatIPv4(s.reseau + 3), aucune]),
        etapes:
          p === 31
            ? [
                tr(
                  '/31 : 2 adresses, toutes deux attribuées aux extrémités de la liaison (RFC 3021).',
                  '/31: 2 addresses, both assigned to the ends of the link (RFC 3021).',
                ),
                tr(
                  'Il n’y a ni adresse réseau ni adresse de diffusion.',
                  'There is neither a network nor a broadcast address.',
                ),
              ]
            : [
                tr(
                  `/30 : blocs de 4 adresses, ${formatIPv4(s.reseau)} à ${formatIPv4(s.reseau + 3)}.`,
                  `/30: blocks of 4 addresses, ${formatIPv4(s.reseau)} to ${formatIPv4(s.reseau + 3)}.`,
                ),
                tr(
                  `La diffusion est la dernière : ${attendue} ; les hôtes sont ${premier} et ${dernier}.`,
                  `The broadcast address is the last one: ${attendue}; the hosts are ${premier} and ${dernier}.`,
                ),
              ],
        lignes: [bits(LIBELLES.reseau(), s.reseau, p)],
      },
    );
  },

  'ipv6-compresser'(h) {
    const { valeur, cas } = ipv6ACompresser(h);
    const canonique = formatCompresse(valeur);
    const exemple = formatEtendu(valeur)
      .split(':')
      .find((g) => g.startsWith('0') && g !== '0000');
    /** @type {Record<typeof cas, [string, string]>} */
    const regle = {
      une: [
        'La suite de groupes nuls est remplacée par « :: », une seule fois par adresse.',
        'The run of zero groups is replaced by “::”, only once per address.',
      ],
      longue: [
        'Deux suites de groupes nuls : « :: » remplace la plus longue, l’autre s’écrit 0:0.',
        'Two runs of zero groups: “::” replaces the longest one, the other is written 0:0.',
      ],
      egales: [
        'Deux suites de même longueur : « :: » remplace la première (RFC 5952), l’autre s’écrit 0:0.',
        'Two runs of the same length: “::” replaces the first one (RFC 5952), the other is written 0:0.',
      ],
      isole: [
        'Un groupe nul isolé ne se remplace pas par « :: » : il s’écrit simplement 0.',
        'A single zero group is not replaced by “::”: it is simply written 0.',
      ],
    };
    const sansZeros = exemple ? exemple.replace(/^0+/, '') : '';
    return question(
      'ipv6-compresser',
      tr(
        'Écrivez cette adresse sous sa forme compressée canonique (RFC 5952).',
        'Write this address in its canonical compressed form (RFC 5952).',
      ),
      formatEtendu(valeur),
      { genre: 'ipv6-canonique', valeur: canonique },
      {
        format: tr('forme compressée', 'compressed form'),
        etapes: [
          tr(
            `On supprime les zéros en tête de chaque groupe${exemple ? ` : ${exemple} devient ${sansZeros}` : ''}, 0000 devient 0.`,
            `Remove the leading zeros of each group${exemple ? `: ${exemple} becomes ${sansZeros}` : ''}, 0000 becomes 0.`,
          ),
          tr(...regle[cas]),
          tr(`Forme canonique, en minuscules : ${canonique}.`, `Canonical form, in lowercase: ${canonique}.`),
        ],
        lignes: [hexa(LIBELLES.adresse(), valeur, null)],
      },
    );
  },

  'ipv6-etendre'(h) {
    const { valeur } = ipv6ACompresser(h);
    const compressee = formatCompresse(valeur);
    const visibles = compressee.includes('::') ? compressee.split(/::|:/).filter((g) => g !== '').length : 8;
    return question(
      'ipv6-etendre',
      tr(
        'Écrivez cette adresse sous sa forme complète : 8 groupes de 4 chiffres.',
        'Write this address in its full form: 8 groups of 4 digits.',
      ),
      compressee,
      { genre: 'ipv6-etendue', valeur: formatEtendu(valeur) },
      {
        format: tr('8 groupes de 4 chiffres', '8 groups of 4 digits'),
        etapes: [
          compressee.includes('::')
            ? tr(
                `L’adresse montre ${visibles} groupes : « :: » en remplace ${8 - visibles}, tous nuls (0000).`,
                `The address shows ${visibles} groups: “::” stands for ${8 - visibles}, all zero (0000).`,
              )
            : tr('L’adresse montre déjà ses 8 groupes.', 'The address already shows its 8 groups.'),
          tr(
            'Chaque groupe est complété à 4 chiffres par des zéros en tête.',
            'Each group is padded to 4 digits with leading zeros.',
          ),
          tr(`Forme complète : ${formatEtendu(valeur)}.`, `Full form: ${formatEtendu(valeur)}.`),
        ],
        lignes: [hexa(LIBELLES.adresse(), valeur, null)],
      },
    );
  },

  'ipv6-reseau'(h) {
    const p = parmi(h, [48, 52, 56, 60, 64]);
    const g = Array.from({ length: 8 }, () => entier(h, 1, 0xffff));
    [g[0], g[1]] = [0x2001, 0x0db8];
    const valeur = depuisGroupes(g);
    const reseau = valeur & masqueIPv6(p);
    const attendu = `${formatCompresse(reseau)}/${p}`;
    const groupesEntiers = Math.floor(p / 16);
    return question(
      'ipv6-reseau',
      tr('Quel est le préfixe réseau de cette adresse ?', 'What is the network prefix of this address?'),
      `${formatCompresse(valeur)}/${p}`,
      { genre: 'ipv6-prefixe', valeur: attendu },
      {
        format: tr('adresse/longueur', 'address/length'),
        etapes: [
          tr(
            `/${p} : ${p} bits, soit ${p / 4} chiffres hexadécimaux (un chiffre = 4 bits) à garder ; les suivants passent à 0.`,
            `/${p}: ${p} bits, that is ${p / 4} hexadecimal digits (one digit = 4 bits) to keep; the next ones become 0.`,
          ),
          p % 16 === 0
            ? tr(
                `${p} est un multiple de 16 : on garde exactement ${groupesEntiers} groupes.`,
                `${p} is a multiple of 16: keep exactly ${groupesEntiers} groups.`,
              )
            : tr(
                `On garde ${groupesEntiers} groupes entiers, puis ${(p % 16) / 4} chiffre${p % 16 > 4 ? 's' : ''} du ${ordinal(groupesEntiers)} groupe.`,
                `Keep ${groupesEntiers} whole groups, then ${(p % 16) / 4} digit${p % 16 > 4 ? 's' : ''} of the ${ordinal(groupesEntiers)} group.`,
              ),
          tr(`Préfixe : ${attendu}.`, `Prefix: ${attendu}.`),
        ],
        lignes: [hexa(LIBELLES.adresse(), valeur, p / 4), hexa(LIBELLES.reseau(), reseau, p / 4)],
      },
    );
  },

  'ipv6-nb64'(h) {
    const p = parmi(h, [48, 52, 56, 60]);
    const g = Array.from({ length: 8 }, () => entier(h, 1, 0xffff));
    [g[0], g[1]] = [0x2001, 0x0db8];
    const prefixe = depuisGroupes(g) & masqueIPv6(p);
    const nb = 2n ** BigInt(64 - p);
    /** @type {Record<number, [string, string]>} */
    const usages = {
      48: [
        'Un /48 est l’attribution classique d’un site d’entreprise.',
        'A /48 is the typical assignment for a company site.',
      ],
      56: ['Un /56 est souvent attribué à un abonné particulier.', 'A /56 is often assigned to a home customer.'],
    };
    const usage = usages[p] ?? [
      'Chaque /64 contient lui-même 2^64 adresses.',
      'Each /64 itself contains 2^64 addresses.',
    ];
    return question(
      'ipv6-nb64',
      tr(
        'Combien de sous-réseaux /64 peut-on créer dans ce préfixe ?',
        'How many /64 subnets can be created in this prefix?',
      ),
      `${formatCompresse(prefixe)}/${p}`,
      { genre: 'nombre', valeur: String(nb) },
      {
        format: tr('nombre ou 2^n', 'number or 2^n'),
        etapes: [
          tr(
            `64 − ${p} = ${64 - p} bits servent à numéroter les sous-réseaux /64.`,
            `64 − ${p} = ${64 - p} bits are used to number the /64 subnets.`,
          ),
          tr(`2^${64 - p} = ${nombre(nb)} sous-réseaux.`, `2^${64 - p} = ${nombre(nb)} subnets.`),
          tr(...usage),
        ],
        lignes: [hexa(LIBELLES.prefixe(), prefixe, p / 4)],
      },
    );
  },

  'ipv6-type'(h) {
    const cas = parmi(h, ['lien', 'ula', 'multicast', 'global', 'bouclage', 'documentation']);
    const hasards = () => Array.from({ length: 4 }, () => entier(h, 1, 0xffff));
    /** @type {Record<string, () => number[]>} */
    const tirages = {
      lien: () => [0xfe80, 0, 0, 0, ...hasards()],
      ula: () => [
        0xfd00 + entier(h, 1, 0xff),
        entier(h, 1, 0xffff),
        entier(h, 1, 0xffff),
        entier(h, 0, 0xff),
        ...hasards(),
      ],
      multicast: () =>
        parmi(h, [
          [0xff02, 0, 0, 0, 0, 0, 0, 1],
          [0xff02, 0, 0, 0, 0, 0, 0, 2],
          [0xff02, 0, 0, 0, 0, 1, 0xff00 + entier(h, 0, 0xff), entier(h, 1, 0xffff)],
          [0xff05, 0, 0, 0, 0, 0, 1, 3],
        ]),
      global: () => [
        parmi(h, [0x2a01, 0x2a02, 0x2600, 0x2604, 0x2c0f, 0x2400, 0x2800]),
        entier(h, 1, 0xffff),
        entier(h, 1, 0xffff),
        entier(h, 0, 0xff),
        ...hasards(),
      ],
      bouclage: () => [0, 0, 0, 0, 0, 0, 0, 1],
      documentation: () => [0x2001, 0x0db8, entier(h, 0, 0xffff), entier(h, 0, 0xff), 0, 0, 0, entier(h, 1, 0xff)],
    };
    const valeur = depuisGroupes(tirages[cas]());
    const type = typeIPv6(valeur);
    /** @type {Record<string, [string, string]>} */
    const explications = {
      lien: [
        'fe80::/10 : lien local. Chaque interface IPv6 en possède une ; elle n’est jamais routée.',
        'fe80::/10: link-local. Every IPv6 interface has one; it is never routed.',
      ],
      ula: [
        'fc00::/7, en pratique fd00::/8 : adresses locales uniques (ULA), l’équivalent des plages privées.',
        'fc00::/7, in practice fd00::/8: unique local addresses (ULA), the equivalent of private ranges.',
      ],
      multicast: [
        'ff00::/8 : multicast. IPv6 n’a pas de diffusion : ff02::1 joint tous les nœuds du lien.',
        'ff00::/8: multicast. IPv6 has no broadcast: ff02::1 reaches every node on the link.',
      ],
      global: [
        '2000::/3 : unicast global, routable sur Internet.',
        '2000::/3: global unicast, routable on the Internet.',
      ],
      bouclage: [
        '::1 : l’adresse de bouclage, comme 127.0.0.1 en IPv4.',
        '::1: the loopback address, like 127.0.0.1 in IPv4.',
      ],
      documentation: [
        '2001:db8::/32 : réservée à la documentation et aux exemples (RFC 3849).',
        '2001:db8::/32: reserved for documentation and examples (RFC 3849).',
      ],
    };
    // Mêmes libellés que typeIPv6, dans la langue de la page.
    const libelles =
      langue() === 'en'
        ? [
            'Link-local',
            'Unique local address (ULA)',
            'Multicast',
            'Global unicast',
            'Loopback',
            'Documentation (RFC 3849)',
          ]
        : [
            'Lien local',
            'Locale unique (ULA)',
            'Multicast',
            'Unicast global',
            'Bouclage (loopback)',
            'Documentation (RFC 3849)',
          ];
    const autres = melanger(
      h,
      libelles.filter((l) => l !== type),
    ).slice(0, 3);
    return question(
      'ipv6-type',
      tr('De quel type est cette adresse IPv6 ?', 'What type of IPv6 address is this?'),
      formatCompresse(valeur),
      { genre: 'choix', valeur: type },
      { choix: melanger(h, [type, ...autres]), etapes: [tr(...explications[cas])] },
    );
  },
};

/** Types de questions de chaque niveau. */
const SERIES = {
  debutant: [
    'reseau',
    'diffusion',
    'premier',
    'dernier',
    'masque',
    'prefixe',
    'hotes',
    'binaire-octet',
    'decimal-octet',
    'classe',
    'privee',
    'masque-defaut',
  ],
  intermediaire: [
    'reseau',
    'diffusion',
    'premier',
    'dernier',
    'masque',
    'prefixe',
    'hotes',
    'wildcard',
    'appartenance',
  ],
  examenIPv4: ['hote-valide', 'masque-valide', 'hotes', 'diffusion-31', 'reseau', 'appartenance'],
  examenIPv6: ['ipv6-compresser', 'ipv6-etendre', 'ipv6-reseau', 'ipv6-nb64', 'ipv6-type'],
};

/**
 * Crée une série de NB_QUESTIONS questions. Le même niveau et le même code donnent toujours la même
 * série.
 * @param {Niveau} niveau
 * @param {string} code
 * @returns {Question[]}
 */
export function creerSerie(niveau, code) {
  const h = hasard(graine(`${niveau}:${code}`));
  /** @type {string[]} */
  let types;
  if (niveau === 'debutant') types = melanger(h, SERIES.debutant).slice(0, NB_QUESTIONS);
  else if (niveau === 'intermediaire') {
    types = melanger(h, [...SERIES.intermediaire, parmi(h, ['reseau', 'diffusion', 'appartenance'])]);
  } else types = melanger(h, [...melanger(h, SERIES.examenIPv4).slice(0, 5), ...SERIES.examenIPv6]);
  return types.map((type) => GENERATEURS[type](h, niveau));
}

// ---------------------------------------------------------------------------------------------
// Vérification des réponses
// ---------------------------------------------------------------------------------------------

/**
 * @typedef {object} Verification
 * @property {boolean} juste
 * @property {string | null} remarque précision sur une réponse refusée (format, forme non canonique)
 */

/** Nombre entier écrit avec ou sans séparateurs de milliers, ou puissance de 2 (2^16). @param {string} texte */
function lireNombre(texte) {
  const propre = texte.replace(/\s/g, '');
  if (/^\d+$/.test(propre)) return BigInt(propre);
  const puissance = /^2\^(\d{1,3})$/.exec(propre);
  return puissance ? 2n ** BigInt(puissance[1]) : null;
}

/**
 * Règle de la RFC 5952 que ne respecte pas une adresse correcte mais mal écrite.
 * @param {string} texte saisie, déjà reconnue comme la bonne adresse
 * @param {bigint} valeur
 */
function ecartRFC5952(texte, valeur) {
  const canonique = formatCompresse(valeur);
  if (/[A-F]/.test(texte))
    return tr(
      `Bonne adresse, mais la RFC 5952 impose les minuscules : ${canonique}.`,
      `Right address, but RFC 5952 requires lowercase: ${canonique}.`,
    );
  if (texte.split(/:+/).some((g) => /^0[0-9a-f]/.test(g))) {
    return tr(
      `Bonne adresse, mais les zéros en tête de chaque groupe doivent disparaître : ${canonique}.`,
      `Right address, but the leading zeros of each group must be removed: ${canonique}.`,
    );
  }
  if (!texte.includes('::')) {
    return tr(
      `Bonne adresse, mais la plus longue suite de groupes nuls doit être remplacée par « :: » : ${canonique}.`,
      `Right address, but the longest run of zero groups must be replaced by “::”: ${canonique}.`,
    );
  }
  const remplaces = 8 - texte.split(/::|:/).filter((g) => g !== '').length;
  const plusLongue = Math.max(0, ...suitesNulles(groupesIPv6(valeur)).map(([, longueur]) => longueur));
  if (remplaces === 1)
    return tr(
      `« :: » ne remplace jamais un seul groupe nul : écrivez 0. Forme canonique : ${canonique}.`,
      `“::” never replaces a single zero group: write 0. Canonical form: ${canonique}.`,
    );
  if (remplaces < plusLongue)
    return tr(
      `« :: » doit remplacer la plus longue suite de groupes nuls : ${canonique}.`,
      `“::” must replace the longest run of zero groups: ${canonique}.`,
    );
  return tr(
    `À longueur égale, « :: » remplace la première suite de groupes nuls : ${canonique}.`,
    `When runs are the same length, “::” replaces the first one: ${canonique}.`,
  );
}

/**
 * Vérifie une réponse. Les écritures équivalentes sont acceptées (espaces, « / » devant un préfixe,
 * séparateurs de milliers, 2^16), sauf quand l'écriture est l'objet de la question (IPv6 canonique ou
 * complète).
 * @param {Question} q
 * @param {string} saisie
 * @returns {Verification}
 */
export function verifierReponse(q, saisie) {
  const texte = saisie.trim();
  const { genre, valeur } = q.attendu;
  if (texte === '') return { juste: false, remarque: tr('Aucune réponse.', 'No answer.') };
  switch (genre) {
    case 'choix':
      return { juste: texte === valeur, remarque: null };
    case 'ipv4':
    case 'masque': {
      if (genre === 'masque' && /^\/?\s*\d{1,2}$/.test(texte)) {
        return {
          juste: false,
          remarque: tr(
            'La question demande le masque en décimal pointé, par exemple 255.255.240.0.',
            'The question asks for the mask in dotted decimal, for example 255.255.240.0.',
          ),
        };
      }
      // « 192.168.1.0/24 » répond aussi bien que « 192.168.1.0 » à « quelle est l'adresse du réseau ? ».
      let adresse = texte.replace(/\s/g, '');
      if (genre === 'ipv4') adresse = adresse.replace(/\/\d{1,2}$/, '');
      try {
        return { juste: parseIPv4(adresse) === parseIPv4(valeur), remarque: null };
      } catch (erreur) {
        return { juste: false, remarque: erreur instanceof Error ? erreur.message : null };
      }
    }
    case 'prefixe': {
      const lu = /^\/?\s*(\d{1,2})$/.exec(texte);
      if (!lu)
        return {
          juste: false,
          remarque: tr('Format attendu : un préfixe, par exemple /20.', 'Expected format: a prefix, for example /20.'),
        };
      return { juste: `/${Number(lu[1])}` === valeur, remarque: null };
    }
    case 'nombre': {
      const lu = lireNombre(texte);
      if (lu === null)
        return {
          juste: false,
          remarque: tr(
            'Format attendu : un nombre entier, par exemple 62 ou 2^16.',
            'Expected format: a whole number, for example 62 or 2^16.',
          ),
        };
      return { juste: lu === BigInt(valeur), remarque: null };
    }
    case 'binaire': {
      const chiffres = texte.replace(/[\s.]/g, '');
      if (!/^[01]+$/.test(chiffres))
        return { juste: false, remarque: tr('Écrivez uniquement des 0 et des 1.', 'Write only 0s and 1s.') };
      if (chiffres.length !== valeur.length && Number.parseInt(chiffres, 2) === Number.parseInt(valeur, 2)) {
        return {
          juste: false,
          remarque: tr(
            `Bonne valeur, mais il faut ${valeur.length} bits, zéros de tête compris.`,
            `Right value, but ${valeur.length} bits are needed, leading zeros included.`,
          ),
        };
      }
      return { juste: chiffres === valeur, remarque: null };
    }
    case 'ipv6-canonique':
    case 'ipv6-etendue': {
      let lu;
      try {
        lu = parseIPv6(texte);
      } catch {
        return {
          juste: false,
          remarque: tr('Ce n’est pas une adresse IPv6 valide.', 'This is not a valid IPv6 address.'),
        };
      }
      if (lu !== parseIPv6(valeur)) return { juste: false, remarque: null };
      if (genre === 'ipv6-etendue') {
        return /^([0-9a-f]{4}:){7}[0-9a-f]{4}$/i.test(texte)
          ? { juste: true, remarque: null }
          : {
              juste: false,
              remarque: tr(
                'Bonne adresse, mais pas sous sa forme complète : 8 groupes de 4 chiffres.',
                'Right address, but not in its full form: 8 groups of 4 digits.',
              ),
            };
      }
      return texte === valeur ? { juste: true, remarque: null } : { juste: false, remarque: ecartRFC5952(texte, lu) };
    }
    case 'ipv6-prefixe': {
      const [adresseAttendue, longueurAttendue] = valeur.split('/');
      const [adresse, longueur] = texte.split('/').map((m) => m.trim());
      if (longueur !== undefined && longueur !== longueurAttendue) {
        return {
          juste: false,
          remarque: tr(
            `La longueur du préfixe ne change pas : /${longueurAttendue}.`,
            `The prefix length does not change: /${longueurAttendue}.`,
          ),
        };
      }
      try {
        const lu = parseIPv6(adresse);
        if (lu === parseIPv6(adresseAttendue)) return { juste: true, remarque: null };
        if (lu === parseIPv6(q.donnee.split('/')[0])) {
          return {
            juste: false,
            remarque: tr(
              'C’est l’adresse donnée : les bits après le préfixe doivent passer à 0.',
              'That is the address given: the bits after the prefix must become 0.',
            ),
          };
        }
        return { juste: false, remarque: null };
      } catch {
        return {
          juste: false,
          remarque: tr(
            'Format attendu : une adresse IPv6, avec ou sans /longueur.',
            'Expected format: an IPv6 address, with or without /length.',
          ),
        };
      }
    }
    default:
      return { juste: false, remarque: null };
  }
}

// ---------------------------------------------------------------------------------------------
// Bilan
// ---------------------------------------------------------------------------------------------

/**
 * Durée lisible : « 48 s », « 3 min 12 s ».
 * @param {number} millisecondes
 */
export function formatDuree(millisecondes) {
  const secondes = Math.max(1, Math.round(millisecondes / 1000));
  const minutes = Math.floor(secondes / 60);
  return minutes === 0 ? `${secondes} s` : `${minutes} min ${secondes % 60} s`;
}

/**
 * Appréciation du score, affichée dans le bilan.
 * @param {number} score
 * @param {number} total
 */
export function appreciation(score, total) {
  if (score === total)
    return tr(
      'Sans faute ! Passez au niveau supérieur, ou défiez quelqu’un sur cette série.',
      'Perfect score! Move up a level, or challenge someone on this series.',
    );
  if (score >= total * 0.8)
    return tr(
      'Très bon score : relisez les corrections des questions manquées.',
      'Great score: read the corrections of the questions you missed.',
    );
  if (score >= total * 0.5)
    return tr(
      'Bonne base : reprenez les corrections, puis tentez une nouvelle série.',
      'Good basis: go over the corrections, then try a new series.',
    );
  return tr(
    'Relisez le guide sur la notation CIDR, puis retentez votre chance.',
    'Read the guide on CIDR notation again, then try your luck once more.',
  );
}

/**
 * Texte du bilan, prêt à coller dans Discord, LinkedIn ou un message : score, temps, une case par
 * question et le lien pour refaire la même série.
 * @param {{ niveau: Niveau, resultats: readonly boolean[], duree: number, lien: string }} bilan duree en millisecondes
 */
export function texteBilan({ niveau, resultats, duree, lien }) {
  const score = resultats.filter(Boolean).length;
  const temps = formatDuree(duree);
  return [
    tr(`🧠 Défi réseau · niveau ${nomNiveau(niveau)}`, `🧠 Subnetting challenge · ${nomNiveau(niveau)} level`),
    tr(`Score : ${score}/${resultats.length} en ${temps}`, `Score: ${score}/${resultats.length} in ${temps}`),
    resultats.map((juste) => (juste ? '🟩' : '🟥')).join(''),
    tr(`À vous de battre ce score, même série : ${lien}`, `Your turn to beat this score, same series: ${lien}`),
  ].join('\n');
}
