/**
 * Entraînement : exercices de sous-réseaux IPv4 et IPv6 générés à l'infini, corrigés pas à pas et bit
 * à bit. Logique pure, sans DOM.
 *
 * Une série est entièrement déterminée par son niveau et son code (la graine du générateur) : le même
 * lien redonne les mêmes questions, pour défier quelqu'un sur la même série.
 */

import { textes } from '../../i18n/entrainement.js';
import { langue, nombre } from '../../i18n/index.js';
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
 * Valeur : rang de difficulté ; les noms sont dans src/i18n/entrainement.js.
 * @type {Readonly<Record<Niveau, number>>}
 */
export const NIVEAUX = Object.freeze({ debutant: 1, intermediaire: 2, examen: 3 });

/** Nom d'un niveau dans la langue de la page. @param {Niveau} niveau */
export const nomNiveau = (niveau) => textes().niveaux[niveau];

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
  adresse: () => textes().adresse,
  masque: () => textes().masque,
  reseau: () => textes().reseau,
  diffusion: () => textes().diffusion,
  wildcard: () => textes().masqueInverse,
  prefixe: () => textes().prefixe,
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
const reponsesOuiNon = () => [textes().oui, textes().non];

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
  const etapes = [textes().bitsSoitMasque(prefixe, formatIPv4(masque))];
  if (!b) {
    etapes.push(textes().masqueArreteFrontiereOctet(prefixe / 8));
  } else {
    const rang = ordinal(b.rang);
    etapes.push(
      textes().octetMasqueVautBlocs(rang, b.octetMasque, b.taille),
      textes().blocOctetReseauVaut(b.valeur, b.debut, b.fin, rang, b.rang < 3),
    );
  }
  const reseau = formatIPv4((adresse & masque) >>> 0);
  etapes.push(textes().logiqueBitBitEntre(reseau));
  return etapes;
}

/** Étapes du calcul de l'adresse de diffusion. @param {number} adresse @param {number} prefixe */
function etapesDiffusion(adresse, prefixe) {
  const s = calculerSousReseau(adresse, prefixe);
  const b = bloc(adresse, prefixe);
  const etapes = [textes().laisseBitsHoteDiffusion(prefixe, 32 - prefixe)];
  if (!b) {
    etapes.push(textes().masqueTombeFrontiereOctet(4 - prefixe / 8));
  } else {
    const rang = ordinal(b.rang);
    etapes.push(textes().blocsOctetBlocDonc(b.taille, rang, b.valeur, b.debut, b.fin, b.rang < 3));
  }
  const wildcard = formatIPv4(s.wildcard);
  const diffusion = formatIPv4(/** @type {number} */ (s.broadcast));
  etapes.push(textes().logiqueMasqueInverse(wildcard, diffusion));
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
      textes().quelleAdresseReseau,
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
      textes().quelleAdresseDiffusionBroadcast,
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
      textes().quellePremiereAdresseHote,
      `${formatIPv4(a)}/${p}`,
      { genre: 'ipv4', valeur: formatIPv4(s.premierHote) },
      {
        format: 'a.b.c.d',
        etapes: [
          ...etapesReseau(a, p),
          textes().premierHoteSuitAdresse(formatIPv4(s.reseau), formatIPv4(s.premierHote)),
        ],
        lignes: [
          bits(LIBELLES.adresse(), a, p),
          bits(LIBELLES.reseau(), s.reseau, p),
          bits(textes().premierHote, s.premierHote, p),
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
      textes().quelleDerniereAdresseHote,
      `${formatIPv4(a)}/${p}`,
      { genre: 'ipv4', valeur: formatIPv4(s.dernierHote) },
      {
        format: 'a.b.c.d',
        etapes: [
          ...etapesDiffusion(a, p),
          textes().dernierHotePrecedeDiffusion(formatIPv4(diffusion), formatIPv4(s.dernierHote)),
        ],
        lignes: [
          bits(LIBELLES.adresse(), a, p),
          bits(LIBELLES.diffusion(), diffusion, p),
          bits(textes().dernierHote, s.dernierHote, p),
        ],
      },
    );
  },

  masque(h, niveau) {
    const p = prefixeMasque(h, niveau);
    const m = prefixeVersMasque(p);
    const pleins = Math.floor(p / 8);
    const reste = p % 8;
    const etapes = [textes().bitsPuisBits(p, 32 - p)];
    if (pleins === 1) etapes.push(textes().premierOctetEntierementVaut);
    if (pleins > 1) etapes.push(textes().premiersOctetsEntierementIls(pleins));
    if (reste > 0) {
      const valeur = `${decomposition(octet(m, pleins))} = ${octet(m, pleins)}`;
      etapes.push(reste === 1 ? textes().puisBitOctetSuivant : textes().puisBitsOctetSuivant(reste, valeur));
    }
    etapes.push(textes().masque2(formatIPv4(m)));
    return question(
      'masque',
      textes().quelMasqueDecimalPointe,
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
    const etapes = [textes().compteBitsMasqueOctet(comptes), textes().totalBitsSoit(p)];
    return question(
      'prefixe',
      textes().quelPrefixeCidrMasque,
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
      etapes = [textes().seuleAdresseDesigneHote];
    } else if (p === 31) {
      nb = 2;
      etapes = [textes().adressesToutesDeuxUtilisables, textes().liaisonPointPointNi];
    } else {
      nb = total - 2;
      etapes = [
        textes().bitsHoteSoitAdresses(p, 32 - p, nombre(total)),
        textes().retireAdresseReseauCelle(nombre(total), nombre(nb)),
      ];
    }
    return question(
      'hotes',
      textes().combienAdressesHotesUtilisables,
      `/${p} (${formatIPv4(m)})`,
      { genre: 'nombre', valeur: String(nb) },
      { format: textes().nombre, etapes, lignes: [bits(LIBELLES.masque(), m, p)] },
    );
  },

  wildcard(h, niveau) {
    const p = prefixeMasque(h, niveau);
    const m = prefixeVersMasque(p);
    const w = ~m >>> 0;
    return question(
      'wildcard',
      textes().quelMasqueInverseWildcard,
      `${formatIPv4(m)} (/${p})`,
      { genre: 'ipv4', valeur: formatIPv4(w) },
      {
        format: '0.0.0.255',
        etapes: [
          textes().chaqueOctetMasqueInverse,
          [0, 1, 2, 3].map((rang) => `255 − ${octet(m, rang)} = ${octet(w, rang)}`).join(textes().texte),
          textes().masqueInverseUtiliseAcl(formatIPv4(w)),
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
    return question('appartenance', textes().adresseAppartientReseau(cible), formatIPv4(x), ouiNon(dedans), {
      choix: reponsesOuiNon(),
      etapes: [
        textes().appliqueMasqueAdresse(p, formatIPv4(x), formatIPv4(reseau.masque), formatIPv4(et)),
        dedans
          ? textes().resultatAdresseReseauAdresse(cible)
          : textes().resultatDiffereAdresseReseau(formatIPv4(reseau.reseau), formatIPv4(et), p),
        textes().plage(cible, formatIPv4(reseau.reseau), formatIPv4(reseau.reseau + taille - 1)),
      ],
      lignes: [
        bits(LIBELLES.adresse(), x, p),
        bits(LIBELLES.masque(), reseau.masque, p),
        bits(textes().logique, et, p),
        bits(LIBELLES.reseau(), reseau.reseau, p),
      ],
    });
  },

  'binaire-octet'(h) {
    const v = h() < 0.4 ? parmi(h, [128, 192, 224, 240, 248, 252, 254, 255]) : entier(h, 1, 254);
    const chiffres = v.toString(2).padStart(8, '0');
    return question(
      'binaire-octet',
      textes().ecrivezOctetBinaireBits,
      String(v),
      { genre: 'binaire', valeur: chiffres },
      {
        format: '8 bits',
        etapes: [textes().decomposePuissances(v, decomposition(v)), textes().chaquePoidsPresentDonne(chiffres)],
        lignes: [{ libelle: 'Octet', chiffres, coupure: null, base: 'binaire' }],
      },
    );
  },

  'decimal-octet'(h) {
    const v = h() < 0.4 ? parmi(h, [128, 192, 224, 240, 248, 252, 254]) : entier(h, 1, 254);
    const chiffres = v.toString(2).padStart(8, '0');
    return question(
      'decimal-octet',
      textes().vautOctetDecimal,
      chiffres,
      { genre: 'nombre', valeur: String(v) },
      {
        format: textes().nombre,
        etapes: [textes().poidsBitsGaucheDroite(POIDS.join(', ')), textes().additionnePoidsBits(decomposition(v), v)],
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
      textes().quelleClasseAppartientAdresse,
      formatIPv4(a),
      { genre: 'choix', valeur: classeAdresse(a) },
      {
        choix: ['A', 'B', 'C', 'D', 'E'],
        etapes: [
          textes().premierOctetVautSoit(premier, binaire),
          textes().classePremierBitB,
          textes().classesServentRoutageDepuis,
        ],
        lignes: [{ libelle: textes().premierOctet, chiffres: binaire, coupure: null, base: 'binaire' }],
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
    const precision = textes().precisionsPrivee[cas] ?? textes().precisionPriveeDefaut;
    return question('privee', textes().adressePriveeSensRfc, formatIPv4(a), ouiNon(privee), {
      choix: reponsesOuiNon(),
      etapes: [textes().rfcReserveTroisPlages, precision],
    });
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
      textes().quelMasqueDefautMasque,
      formatIPv4(a),
      { genre: 'masque', valeur: formatIPv4(m) },
      {
        format: '255.0.0.0',
        etapes: [textes().premierOctetClasse(premier, nom), textes().masqueDefautClasseSoit(nom, p, formatIPv4(m))],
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
    const role = a === s.reseau ? textes().adresseReseau : textes().adresseDiffusion;
    const [premier, dernier] = [formatIPv4(s.premierHote), formatIPv4(s.dernierHote)];
    const limite = a % 256 === 0 || a % 256 === 255;
    return question('hote-valide', textes().peutAttribuerAdressePoste, `${formatIPv4(a)}/${p}`, ouiNon(valide), {
      choix: reponsesOuiNon(),
      etapes: [
        textes().reseauDiffusion(formatIPv4(s.reseau), p, formatIPv4(diffusion)),
        valide ? textes().adresseEntreCHote(premier, dernier, limite, a % 256) : textes().cPeutEtreAttribuee(role),
      ],
      lignes: [
        bits(LIBELLES.adresse(), a, p),
        bits(LIBELLES.reseau(), s.reseau, p),
        bits(LIBELLES.diffusion(), diffusion, p),
      ],
    });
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
    const debut = uns === 1 ? textes().premierBit : textes().premiersBits(uns);
    return question('masque-valide', textes().masqueSousReseauValide, formatIPv4(m), ouiNon(valide), {
      choix: reponsesOuiNon(),
      etapes: valide
        ? [textes().bitsTousGaucheTrou(uns)]
        : [textes().masqueSuiteSuivieSuite, textes().iciApresPuisNouveau(debut)],
      lignes: [bits(LIBELLES.masque(), m, uns)],
    });
  },

  'diffusion-31'(h) {
    const p = h() < 0.6 ? 31 : 30;
    const s = calculerSousReseau(adresseIPv4(h), p);
    const aucune = textes().aucuneRfc;
    const attendue = p === 31 ? aucune : formatIPv4(/** @type {number} */ (s.broadcast));
    const [premier, dernier] = [formatIPv4(s.premierHote), formatIPv4(s.dernierHote)];
    return question(
      'diffusion-31',
      textes().quelleAdresseDiffusionLiaison,
      `${formatIPv4(s.reseau)}/${p}`,
      { genre: 'choix', valeur: attendue },
      {
        choix: melanger(h, [formatIPv4(s.reseau + 1), formatIPv4(s.reseau + 3), aucune]),
        etapes:
          p === 31
            ? [textes().adressesToutesDeuxAttribuees, textes().niAdresseReseauNi]
            : [
                textes().blocsAdresses(formatIPv4(s.reseau), formatIPv4(s.reseau + 3)),
                textes().diffusionDerniereHotes(attendue, premier, dernier),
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
    const sansZeros = exemple ? exemple.replace(/^0+/, '') : '';
    return question(
      'ipv6-compresser',
      textes().ecrivezAdresseSousForme,
      formatEtendu(valeur),
      { genre: 'ipv6-canonique', valeur: canonique },
      {
        format: textes().formeCompressee,
        etapes: [
          textes().supprimeZerosTeteChaque(exemple, sansZeros),
          textes().reglesCompression[cas],
          textes().formeCanoniqueMinuscules(canonique),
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
      textes().ecrivezAdresseSousForme2,
      compressee,
      { genre: 'ipv6-etendue', valeur: formatEtendu(valeur) },
      {
        format: textes().groupesChiffres,
        etapes: [
          compressee.includes('::')
            ? textes().adresseMontreGroupesRemplace(visibles, 8 - visibles)
            : textes().adresseMontreDejaGroupes,
          textes().chaqueGroupeCompleteChiffres,
          textes().formeComplete(formatEtendu(valeur)),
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
      textes().quelPrefixeReseauAdresse,
      `${formatCompresse(valeur)}/${p}`,
      { genre: 'ipv6-prefixe', valeur: attendu },
      {
        format: textes().adresseLongueur,
        etapes: [
          textes().bitsSoitChiffresHexadecimaux(p, p / 4),
          p % 16 === 0
            ? textes().multipleGardeExactementGroupes(p, groupesEntiers)
            : textes().gardeGroupesEntiersPuis(groupesEntiers, (p % 16) / 4, p % 16 > 4, ordinal(groupesEntiers)),
          textes().prefixe2(attendu),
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
    const usage = textes().usagesPrefixe[p] ?? textes().usagePrefixeDefaut;
    return question(
      'ipv6-nb64',
      textes().combienSousReseauxPeut,
      `${formatCompresse(prefixe)}/${p}`,
      { genre: 'nombre', valeur: String(nb) },
      {
        format: textes().nombre2,
        etapes: [textes().bitsServentNumeroterSous(p, 64 - p), textes().sousReseaux(64 - p, nombre(nb)), usage],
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
      textes().quelTypeAdresseIpv6,
      formatCompresse(valeur),
      { genre: 'choix', valeur: type },
      { choix: melanger(h, [type, ...autres]), etapes: [textes().explicationsTypeIPv6[cas]] },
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
  if (/[A-F]/.test(texte)) return textes().bonneAdresseMaisRfc(canonique);
  if (texte.split(/:+/).some((g) => /^0[0-9a-f]/.test(g))) {
    return textes().bonneAdresseMaisZeros(canonique);
  }
  if (!texte.includes('::')) {
    return textes().bonneAdresseMaisLongue(canonique);
  }
  const remplaces = 8 - texte.split(/::|:/).filter((g) => g !== '').length;
  const plusLongue = Math.max(0, ...suitesNulles(groupesIPv6(valeur)).map(([, longueur]) => longueur));
  if (remplaces === 1) return textes().remplaceJamaisSeulGroupe(canonique);
  if (remplaces < plusLongue) return textes().doitRemplacerLongueSuite(canonique);
  return textes().longueurEgaleRemplacePremiere(canonique);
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
  if (texte === '') return { juste: false, remarque: textes().aucuneReponse };
  switch (genre) {
    case 'choix':
      return { juste: texte === valeur, remarque: null };
    case 'ipv4':
    case 'masque': {
      if (genre === 'masque' && /^\/?\s*\d{1,2}$/.test(texte)) {
        return {
          juste: false,
          remarque: textes().questionDemandeMasqueDecimal,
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
          remarque: textes().formatAttenduPrefixeExemple,
        };
      return { juste: `/${Number(lu[1])}` === valeur, remarque: null };
    }
    case 'nombre': {
      const lu = lireNombre(texte);
      if (lu === null)
        return {
          juste: false,
          remarque: textes().formatAttenduNombreEntier,
        };
      return { juste: lu === BigInt(valeur), remarque: null };
    }
    case 'binaire': {
      const chiffres = texte.replace(/[\s.]/g, '');
      if (!/^[01]+$/.test(chiffres)) return { juste: false, remarque: textes().ecrivezUniquement };
      if (chiffres.length !== valeur.length && Number.parseInt(chiffres, 2) === Number.parseInt(valeur, 2)) {
        return {
          juste: false,
          remarque: textes().bonneValeurMaisFaut(valeur.length),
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
          remarque: textes().adresseIpv6Valide,
        };
      }
      if (lu !== parseIPv6(valeur)) return { juste: false, remarque: null };
      if (genre === 'ipv6-etendue') {
        return /^([0-9a-f]{4}:){7}[0-9a-f]{4}$/i.test(texte)
          ? { juste: true, remarque: null }
          : {
              juste: false,
              remarque: textes().bonneAdresseMaisSous,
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
          remarque: textes().longueurPrefixeChange(longueurAttendue),
        };
      }
      try {
        const lu = parseIPv6(adresse);
        if (lu === parseIPv6(adresseAttendue)) return { juste: true, remarque: null };
        if (lu === parseIPv6(q.donnee.split('/')[0])) {
          return {
            juste: false,
            remarque: textes().cAdresseDonneeBits,
          };
        }
        return { juste: false, remarque: null };
      } catch {
        return {
          juste: false,
          remarque: textes().formatAttenduAdresseIpv6,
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
  if (score === total) return textes().fautePassezNiveauSuperieur;
  if (score >= total * 0.8) return textes().tresBonScoreRelisez;
  if (score >= total * 0.5) return textes().bonneBaseReprenezCorrections;
  return textes().relisezGuideNotationCidr;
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
    textes().defiReseauNiveau(nomNiveau(niveau)),
    textes().score(score, resultats.length, temps),
    resultats.map((juste) => (juste ? '🟩' : '🟥')).join(''),
    textes().vousBattreScoreMeme(lien),
  ].join('\n');
}
