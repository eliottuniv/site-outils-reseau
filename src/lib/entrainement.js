/**
 * Entraînement : exercices de sous-réseaux IPv4 et IPv6 générés à l'infini, corrigés pas à pas et bit
 * à bit. Logique pure, sans DOM.
 *
 * Une série est entièrement déterminée par son niveau et son code (la graine du générateur) : le même
 * lien redonne les mêmes questions, pour défier quelqu'un sur la même série.
 */

import {
  calculerSousReseau,
  classeAdresse,
  enBinaire,
  formatIPv4,
  masqueVersPrefixe,
  parseIPv4,
  prefixeVersMasque,
} from './ipv4.js';
import { formatCompresse, formatEtendu, masqueIPv6, parseIPv6, typeIPv6 } from './ipv6.js';

/** Nombre de questions d'une série. */
export const NB_QUESTIONS = 10;

/** @typedef {'debutant' | 'intermediaire' | 'examen'} Niveau */

/** Niveaux proposés : nom et contenu. @type {Readonly<Record<Niveau, { nom: string, contenu: string }>>} */
export const NIVEAUX = {
  debutant: {
    nom: 'Débutant',
    contenu: 'Classes d’adresses, masques /8, /16, /24 et du dernier octet, conversions binaires.',
  },
  intermediaire: {
    nom: 'Intermédiaire',
    contenu: 'Masques variables de /17 à /30 : réseau, diffusion, plage d’hôtes, masque inversé, appartenance.',
  },
  examen: {
    nom: 'Examen R&T',
    contenu: 'Pièges (/31, /32, masques non contigus, adresses limites) et IPv6 : compression, préfixes, types.',
  },
};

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
const nombre = (/** @type {number | bigint} */ n) => n.toLocaleString('fr-FR');
const ORDINAUX = ['premier', 'deuxième', 'troisième', 'quatrième', 'cinquième', 'sixième', 'septième', 'huitième'];
const POIDS = [128, 64, 32, 16, 8, 4, 2, 1];

/** Octet de rang `rang` (0 à 3) d'une adresse. @param {number} valeur @param {number} rang */
const octet = (valeur, rang) => Math.floor(valeur / 2 ** (24 - 8 * rang)) % 256;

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

/** @param {boolean} oui */
const ouiNon = (oui) => ({ genre: /** @type {const} */ ('choix'), valeur: oui ? 'Oui' : 'Non' });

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
  const etapes = [`/${prefixe} : ${prefixe} bits à 1, soit le masque ${formatIPv4(masque)}.`];
  if (!b) {
    etapes.push(
      `Le masque s’arrête à la frontière d’un octet : on garde les ${prefixe / 8} premiers octets de l’adresse, les suivants passent à 0.`,
    );
  } else {
    etapes.push(
      `Le ${ORDINAUX[b.rang]} octet du masque vaut ${b.octetMasque} : les blocs y font 256 − ${b.octetMasque} = ${b.taille} adresses.`,
      `${b.valeur} est dans le bloc ${b.debut} à ${b.fin} : le ${ORDINAUX[b.rang]} octet du réseau vaut ${b.debut}` +
        `${b.rang < 3 ? ', les octets suivants passent à 0' : ''}.`,
    );
  }
  etapes.push(`ET logique bit à bit entre l’adresse et le masque : ${formatIPv4((adresse & masque) >>> 0)}.`);
  return etapes;
}

/** Étapes du calcul de l'adresse de diffusion. @param {number} adresse @param {number} prefixe */
function etapesDiffusion(adresse, prefixe) {
  const s = calculerSousReseau(adresse, prefixe);
  const b = bloc(adresse, prefixe);
  const etapes = [`/${prefixe} laisse ${32 - prefixe} bits d’hôte : la diffusion les met tous à 1.`];
  if (!b) {
    etapes.push(`Le masque tombe sur une frontière d’octet : les ${4 - prefixe / 8} derniers octets passent à 255.`);
  } else {
    etapes.push(
      `Blocs de ${b.taille} dans le ${ORDINAUX[b.rang]} octet : ${b.valeur} est dans le bloc ${b.debut} à ${b.fin}, ` +
        `donc cet octet vaut ${b.fin}${b.rang < 3 ? ' et les suivants 255' : ''}.`,
    );
  }
  etapes.push(
    `OU logique avec le masque inversé ${formatIPv4(s.wildcard)} : ${formatIPv4(/** @type {number} */ (s.broadcast))}.`,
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
      'Quelle est l’adresse du réseau ?',
      `${formatIPv4(a)}/${p}`,
      { genre: 'ipv4', valeur: formatIPv4(s.reseau) },
      {
        format: 'a.b.c.d',
        etapes: etapesReseau(a, p),
        lignes: [bits('Adresse', a, p), bits('Masque', s.masque, p), bits('Réseau', s.reseau, p)],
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
      'Quelle est l’adresse de diffusion (broadcast) ?',
      `${formatIPv4(a)}/${p}`,
      { genre: 'ipv4', valeur: formatIPv4(diffusion) },
      {
        format: 'a.b.c.d',
        etapes: etapesDiffusion(a, p),
        lignes: [bits('Adresse', a, p), bits('Masque inversé', s.wildcard, p), bits('Diffusion', diffusion, p)],
      },
    );
  },

  premier(h, niveau) {
    const p = prefixeCalcul(h, niveau);
    const a = adresseHote(h, p);
    const s = calculerSousReseau(a, p);
    return question(
      'premier',
      'Quelle est la première adresse d’hôte utilisable ?',
      `${formatIPv4(a)}/${p}`,
      { genre: 'ipv4', valeur: formatIPv4(s.premierHote) },
      {
        format: 'a.b.c.d',
        etapes: [
          ...etapesReseau(a, p),
          `Le premier hôte suit l’adresse du réseau : ${formatIPv4(s.reseau)} + 1 = ${formatIPv4(s.premierHote)}.`,
        ],
        lignes: [bits('Adresse', a, p), bits('Réseau', s.reseau, p), bits('Premier hôte', s.premierHote, p)],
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
      'Quelle est la dernière adresse d’hôte utilisable ?',
      `${formatIPv4(a)}/${p}`,
      { genre: 'ipv4', valeur: formatIPv4(s.dernierHote) },
      {
        format: 'a.b.c.d',
        etapes: [
          ...etapesDiffusion(a, p),
          `Le dernier hôte précède la diffusion : ${formatIPv4(diffusion)} − 1 = ${formatIPv4(s.dernierHote)}.`,
        ],
        lignes: [bits('Adresse', a, p), bits('Diffusion', diffusion, p), bits('Dernier hôte', s.dernierHote, p)],
      },
    );
  },

  masque(h, niveau) {
    const p = prefixeMasque(h, niveau);
    const m = prefixeVersMasque(p);
    const pleins = Math.floor(p / 8);
    const reste = p % 8;
    const etapes = [`/${p} : ${p} bits à 1, puis ${32 - p} bits à 0.`];
    if (pleins === 1) etapes.push('Le premier octet est entièrement à 1 : il vaut 255.');
    if (pleins > 1) etapes.push(`Les ${pleins} premiers octets sont entièrement à 1 : ils valent 255.`);
    if (reste > 0) {
      etapes.push(
        reste === 1
          ? 'Puis 1 bit à 1 dans l’octet suivant : il vaut 128.'
          : `Puis ${reste} bits à 1 dans l’octet suivant : ${decomposition(octet(m, pleins))} = ${octet(m, pleins)}.`,
      );
    }
    etapes.push(`Masque : ${formatIPv4(m)}.`);
    return question(
      'masque',
      'Quel est le masque, en décimal pointé ?',
      `/${p}`,
      { genre: 'masque', valeur: formatIPv4(m) },
      { format: '255.255.255.0', etapes, lignes: [bits('Masque', m, p)] },
    );
  },

  prefixe(h, niveau) {
    const p = prefixeMasque(h, niveau);
    const m = prefixeVersMasque(p);
    const etapes = [
      `On compte les bits à 1 du masque, octet par octet : ${[0, 1, 2, 3]
        .map((rang) => {
          const v = octet(m, rang);
          return `${v} → ${POIDS.filter((poids) => v & poids).length}`;
        })
        .join(', ')}.`,
      `Total : ${p} bits à 1, soit /${p}.`,
    ];
    return question(
      'prefixe',
      'Quel est le préfixe CIDR de ce masque ?',
      formatIPv4(m),
      { genre: 'prefixe', valeur: `/${p}` },
      { format: '/24', etapes, lignes: [bits('Masque', m, p)] },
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
      etapes = ['/32 : une seule adresse, qui désigne un hôte unique (route hôte, interface de bouclage).'];
    } else if (p === 31) {
      nb = 2;
      etapes = [
        '/31 : 2 adresses, toutes deux utilisables (RFC 3021).',
        'Sur une liaison point à point, ni adresse réseau ni diffusion : on ne retire rien.',
      ];
    } else {
      nb = total - 2;
      etapes = [
        `32 − ${p} = ${32 - p} bits d’hôte, soit 2^${32 - p} = ${nombre(total)} adresses.`,
        `On retire l’adresse du réseau et celle de diffusion : ${nombre(total)} − 2 = ${nombre(nb)}.`,
      ];
    }
    return question(
      'hotes',
      'Combien d’adresses d’hôtes utilisables contient ce réseau ?',
      `/${p} (${formatIPv4(m)})`,
      { genre: 'nombre', valeur: String(nb) },
      { format: 'nombre', etapes, lignes: [bits('Masque', m, p)] },
    );
  },

  wildcard(h, niveau) {
    const p = prefixeMasque(h, niveau);
    const m = prefixeVersMasque(p);
    const w = ~m >>> 0;
    return question(
      'wildcard',
      'Quel est le masque inversé (wildcard) ?',
      `${formatIPv4(m)} (/${p})`,
      { genre: 'ipv4', valeur: formatIPv4(w) },
      {
        format: '0.0.0.255',
        etapes: [
          'Chaque octet du masque inversé vaut 255 moins l’octet du masque :',
          [0, 1, 2, 3].map((rang) => `255 − ${octet(m, rang)} = ${octet(w, rang)}`).join(' ; '),
          `Masque inversé : ${formatIPv4(w)}, utilisé par les ACL et OSPF sur les équipements Cisco.`,
        ],
        lignes: [bits('Masque', m, p), bits('Masque inversé', w, p)],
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
      `Cette adresse appartient-elle au réseau ${cible} ?`,
      formatIPv4(x),
      ouiNon(dedans),
      {
        choix: ['Oui', 'Non'],
        etapes: [
          `On applique le masque /${p} à l’adresse : ${formatIPv4(x)} ET ${formatIPv4(reseau.masque)} = ${formatIPv4(et)}.`,
          dedans
            ? `Le résultat est l’adresse du réseau ${cible} : l’adresse lui appartient.`
            : `Le résultat diffère de ${formatIPv4(reseau.reseau)} : l’adresse est dans le réseau voisin ${formatIPv4(et)}/${p}.`,
          `Plage de ${cible} : ${formatIPv4(reseau.reseau)} à ${formatIPv4(reseau.reseau + taille - 1)}.`,
        ],
        lignes: [
          bits('Adresse', x, p),
          bits('Masque', reseau.masque, p),
          bits('ET logique', et, p),
          bits('Réseau', reseau.reseau, p),
        ],
      },
    );
  },

  'binaire-octet'(h) {
    const v = h() < 0.4 ? parmi(h, [128, 192, 224, 240, 248, 252, 254, 255]) : entier(h, 1, 254);
    const chiffres = v.toString(2).padStart(8, '0');
    return question(
      'binaire-octet',
      'Écrivez cet octet en binaire, sur 8 bits.',
      String(v),
      { genre: 'binaire', valeur: chiffres },
      {
        format: '8 bits',
        etapes: [
          `On décompose ${v} en puissances de 2, de 128 à 1 : ${decomposition(v)}.`,
          `Chaque poids présent donne un 1, les autres un 0 : ${chiffres}.`,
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
      'Que vaut cet octet en décimal ?',
      chiffres,
      { genre: 'nombre', valeur: String(v) },
      {
        format: 'nombre',
        etapes: [
          `Poids des 8 bits, de gauche à droite : ${POIDS.join(', ')}.`,
          `On additionne les poids des bits à 1 : ${decomposition(v)} = ${v}.`,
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
      'À quelle classe appartient cette adresse ?',
      formatIPv4(a),
      { genre: 'choix', valeur: classeAdresse(a) },
      {
        choix: ['A', 'B', 'C', 'D', 'E'],
        etapes: [
          `Le premier octet vaut ${premier}, soit ${binaire} en binaire.`,
          'Classe A : premier bit 0 (1 à 126). B : bits 10 (128 à 191). C : bits 110 (192 à 223). ' +
            'D : bits 1110, multicast (224 à 239). E : bits 1111, réservée (240 à 255).',
          'Les classes ne servent plus au routage depuis CIDR (1993), mais restent au programme.',
        ],
        lignes: [{ libelle: 'Premier octet', chiffres: binaire, coupure: null, base: 'binaire' }],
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
    /** @type {Record<string, string>} */
    const precisions = {
      'hors-172': '172.16.0.0/12 va de 172.16.0.0 à 172.31.255.255 : cette adresse est juste à côté, donc publique.',
      'hors-192': '192.168.0.0/16 ne couvre que les adresses qui commencent par 192.168 : celle-ci est publique.',
      cgnat:
        '100.64.0.0/10 est l’espace partagé des opérateurs (CGNAT, RFC 6598) : non routé sur Internet, mais pas privé au sens de la RFC 1918.',
      apipa:
        '169.254.0.0/16 est le lien local (APIPA), attribué faute de DHCP : ce n’est pas une plage de la RFC 1918.',
      publique: 'Elle n’entre dans aucune des trois plages : c’est une adresse publique.',
    };
    return question('privee', 'Cette adresse est-elle privée au sens de la RFC 1918 ?', formatIPv4(a), ouiNon(privee), {
      choix: ['Oui', 'Non'],
      etapes: [
        'La RFC 1918 réserve trois plages privées : 10.0.0.0/8, 172.16.0.0/12 (172.16.0.0 à 172.31.255.255) et 192.168.0.0/16.',
        precisions[cas] ?? 'L’adresse est dans l’une de ces plages : elle est privée.',
      ],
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
      'Quel est le masque par défaut (masque de classe) de cette adresse ?',
      formatIPv4(a),
      { genre: 'masque', valeur: formatIPv4(m) },
      {
        format: '255.0.0.0',
        etapes: [
          `Premier octet ${premier} : classe ${nom}.`,
          `Masque par défaut de la classe ${nom} : /${p}, soit ${formatIPv4(m)}.`,
        ],
        lignes: [bits('Masque', m, p)],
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
    const role = a === s.reseau ? 'l’adresse du réseau' : 'l’adresse de diffusion';
    return question(
      'hote-valide',
      'Peut-on attribuer cette adresse à un poste ?',
      `${formatIPv4(a)}/${p}`,
      ouiNon(valide),
      {
        choix: ['Oui', 'Non'],
        etapes: [
          `Réseau ${formatIPv4(s.reseau)}/${p}, diffusion ${formatIPv4(diffusion)}.`,
          valide
            ? `L’adresse est entre ${formatIPv4(s.premierHote)} et ${formatIPv4(s.dernierHote)} : c’est un hôte utilisable` +
              `${a % 256 === 0 || a % 256 === 255 ? `, même si son dernier octet vaut ${a % 256}` : ''}.`
            : `C’est ${role} : elle ne peut pas être attribuée à un poste.`,
        ],
        lignes: [bits('Adresse', a, p), bits('Réseau', s.reseau, p), bits('Diffusion', diffusion, p)],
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
    const debut = uns === 1 ? 'le premier bit à 1' : `les ${uns} premiers bits à 1`;
    return question('masque-valide', 'Est-ce un masque de sous-réseau valide ?', formatIPv4(m), ouiNon(valide), {
      choix: ['Oui', 'Non'],
      etapes: valide
        ? [`Les bits à 1 sont tous à gauche, sans trou : c’est le masque /${uns}.`]
        : [
            'Un masque est une suite de 1 suivie d’une suite de 0, sans trou.',
            `Ici, après ${debut}, un 0 puis de nouveau un 1 : ce n’est pas un masque.`,
          ],
      lignes: [bits('Masque', m, uns)],
    });
  },

  'diffusion-31'(h) {
    const p = h() < 0.6 ? 31 : 30;
    const s = calculerSousReseau(adresseIPv4(h), p);
    const aucune = 'Aucune (RFC 3021)';
    const attendue = p === 31 ? aucune : formatIPv4(/** @type {number} */ (s.broadcast));
    return question(
      'diffusion-31',
      'Quelle est l’adresse de diffusion de cette liaison point à point ?',
      `${formatIPv4(s.reseau)}/${p}`,
      { genre: 'choix', valeur: attendue },
      {
        choix: melanger(h, [formatIPv4(s.reseau + 1), formatIPv4(s.reseau + 3), aucune]),
        etapes:
          p === 31
            ? [
                '/31 : 2 adresses, toutes deux attribuées aux extrémités de la liaison (RFC 3021).',
                'Il n’y a ni adresse réseau ni adresse de diffusion.',
              ]
            : [
                `/30 : blocs de 4 adresses, ${formatIPv4(s.reseau)} à ${formatIPv4(s.reseau + 3)}.`,
                `La diffusion est la dernière : ${attendue} ; les hôtes sont ${formatIPv4(s.premierHote)} et ${formatIPv4(s.dernierHote)}.`,
              ],
        lignes: [bits('Réseau', s.reseau, p)],
      },
    );
  },

  'ipv6-compresser'(h) {
    const { valeur, cas } = ipv6ACompresser(h);
    const canonique = formatCompresse(valeur);
    const exemple = formatEtendu(valeur)
      .split(':')
      .find((g) => g.startsWith('0') && g !== '0000');
    /** @type {Record<typeof cas, string>} */
    const regle = {
      une: 'La suite de groupes nuls est remplacée par « :: », une seule fois par adresse.',
      longue: 'Deux suites de groupes nuls : « :: » remplace la plus longue, l’autre s’écrit 0:0.',
      egales: 'Deux suites de même longueur : « :: » remplace la première (RFC 5952), l’autre s’écrit 0:0.',
      isole: 'Un groupe nul isolé ne se remplace pas par « :: » : il s’écrit simplement 0.',
    };
    return question(
      'ipv6-compresser',
      'Écrivez cette adresse sous sa forme compressée canonique (RFC 5952).',
      formatEtendu(valeur),
      { genre: 'ipv6-canonique', valeur: canonique },
      {
        format: 'forme compressée',
        etapes: [
          `On supprime les zéros en tête de chaque groupe${exemple ? ` : ${exemple} devient ${exemple.replace(/^0+/, '')}` : ''}, 0000 devient 0.`,
          regle[cas],
          `Forme canonique, en minuscules : ${canonique}.`,
        ],
        lignes: [hexa('Adresse', valeur, null)],
      },
    );
  },

  'ipv6-etendre'(h) {
    const { valeur } = ipv6ACompresser(h);
    const compressee = formatCompresse(valeur);
    const visibles = compressee.includes('::') ? compressee.split(/::|:/).filter((g) => g !== '').length : 8;
    return question(
      'ipv6-etendre',
      'Écrivez cette adresse sous sa forme complète : 8 groupes de 4 chiffres.',
      compressee,
      { genre: 'ipv6-etendue', valeur: formatEtendu(valeur) },
      {
        format: '8 groupes de 4 chiffres',
        etapes: [
          compressee.includes('::')
            ? `L’adresse montre ${visibles} groupes : « :: » en remplace ${8 - visibles}, tous nuls (0000).`
            : 'L’adresse montre déjà ses 8 groupes.',
          'Chaque groupe est complété à 4 chiffres par des zéros en tête.',
          `Forme complète : ${formatEtendu(valeur)}.`,
        ],
        lignes: [hexa('Adresse', valeur, null)],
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
      'Quel est le préfixe réseau de cette adresse ?',
      `${formatCompresse(valeur)}/${p}`,
      { genre: 'ipv6-prefixe', valeur: attendu },
      {
        format: 'adresse/longueur',
        etapes: [
          `/${p} : ${p} bits, soit ${p / 4} chiffres hexadécimaux (un chiffre = 4 bits) à garder ; les suivants passent à 0.`,
          p % 16 === 0
            ? `${p} est un multiple de 16 : on garde exactement ${groupesEntiers} groupes.`
            : `On garde ${groupesEntiers} groupes entiers, puis ${(p % 16) / 4} chiffre${p % 16 > 4 ? 's' : ''} du ${ORDINAUX[groupesEntiers]} groupe.`,
          `Préfixe : ${attendu}.`,
        ],
        lignes: [hexa('Adresse', valeur, p / 4), hexa('Réseau', reseau, p / 4)],
      },
    );
  },

  'ipv6-nb64'(h) {
    const p = parmi(h, [48, 52, 56, 60]);
    const g = Array.from({ length: 8 }, () => entier(h, 1, 0xffff));
    [g[0], g[1]] = [0x2001, 0x0db8];
    const prefixe = depuisGroupes(g) & masqueIPv6(p);
    const nb = 2n ** BigInt(64 - p);
    /** @type {Record<number, string>} */
    const usages = {
      48: 'Un /48 est l’attribution classique d’un site d’entreprise.',
      56: 'Un /56 est souvent attribué à un abonné particulier.',
    };
    return question(
      'ipv6-nb64',
      'Combien de sous-réseaux /64 peut-on créer dans ce préfixe ?',
      `${formatCompresse(prefixe)}/${p}`,
      { genre: 'nombre', valeur: String(nb) },
      {
        format: 'nombre ou 2^n',
        etapes: [
          `64 − ${p} = ${64 - p} bits servent à numéroter les sous-réseaux /64.`,
          `2^${64 - p} = ${nombre(nb)} sous-réseaux.`,
          usages[p] ?? 'Chaque /64 contient lui-même 2^64 adresses.',
        ],
        lignes: [hexa('Préfixe', prefixe, p / 4)],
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
    /** @type {Record<string, string>} */
    const explications = {
      lien: 'fe80::/10 : lien local. Chaque interface IPv6 en possède une ; elle n’est jamais routée.',
      ula: 'fc00::/7, en pratique fd00::/8 : adresses locales uniques (ULA), l’équivalent des plages privées.',
      multicast: 'ff00::/8 : multicast. IPv6 n’a pas de diffusion : ff02::1 joint tous les nœuds du lien.',
      global: '2000::/3 : unicast global, routable sur Internet.',
      bouclage: '::1 : l’adresse de bouclage, comme 127.0.0.1 en IPv4.',
      documentation: '2001:db8::/32 : réservée à la documentation et aux exemples (RFC 3849).',
    };
    const libelles = [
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
      'De quel type est cette adresse IPv6 ?',
      formatCompresse(valeur),
      { genre: 'choix', valeur: type },
      { choix: melanger(h, [type, ...autres]), etapes: [explications[cas]] },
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
  if (/[A-F]/.test(texte)) return `Bonne adresse, mais la RFC 5952 impose les minuscules : ${canonique}.`;
  if (texte.split(/:+/).some((g) => /^0[0-9a-f]/.test(g))) {
    return `Bonne adresse, mais les zéros en tête de chaque groupe doivent disparaître : ${canonique}.`;
  }
  if (!texte.includes('::')) {
    return `Bonne adresse, mais la plus longue suite de groupes nuls doit être remplacée par « :: » : ${canonique}.`;
  }
  const remplaces = 8 - texte.split(/::|:/).filter((g) => g !== '').length;
  const plusLongue = Math.max(0, ...suitesNulles(groupesIPv6(valeur)).map(([, longueur]) => longueur));
  if (remplaces === 1)
    return `« :: » ne remplace jamais un seul groupe nul : écrivez 0. Forme canonique : ${canonique}.`;
  if (remplaces < plusLongue) return `« :: » doit remplacer la plus longue suite de groupes nuls : ${canonique}.`;
  return `À longueur égale, « :: » remplace la première suite de groupes nuls : ${canonique}.`;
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
  if (texte === '') return { juste: false, remarque: 'Aucune réponse.' };
  switch (genre) {
    case 'choix':
      return { juste: texte === valeur, remarque: null };
    case 'ipv4':
    case 'masque': {
      if (genre === 'masque' && /^\/?\s*\d{1,2}$/.test(texte)) {
        return {
          juste: false,
          remarque: 'La question demande le masque en décimal pointé, par exemple 255.255.240.0.',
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
      if (!lu) return { juste: false, remarque: 'Format attendu : un préfixe, par exemple /20.' };
      return { juste: `/${Number(lu[1])}` === valeur, remarque: null };
    }
    case 'nombre': {
      const lu = lireNombre(texte);
      if (lu === null) return { juste: false, remarque: 'Format attendu : un nombre entier, par exemple 62 ou 2^16.' };
      return { juste: lu === BigInt(valeur), remarque: null };
    }
    case 'binaire': {
      const chiffres = texte.replace(/[\s.]/g, '');
      if (!/^[01]+$/.test(chiffres)) return { juste: false, remarque: 'Écrivez uniquement des 0 et des 1.' };
      if (chiffres.length !== valeur.length && Number.parseInt(chiffres, 2) === Number.parseInt(valeur, 2)) {
        return { juste: false, remarque: `Bonne valeur, mais il faut ${valeur.length} bits, zéros de tête compris.` };
      }
      return { juste: chiffres === valeur, remarque: null };
    }
    case 'ipv6-canonique':
    case 'ipv6-etendue': {
      let lu;
      try {
        lu = parseIPv6(texte);
      } catch {
        return { juste: false, remarque: 'Ce n’est pas une adresse IPv6 valide.' };
      }
      if (lu !== parseIPv6(valeur)) return { juste: false, remarque: null };
      if (genre === 'ipv6-etendue') {
        return /^([0-9a-f]{4}:){7}[0-9a-f]{4}$/i.test(texte)
          ? { juste: true, remarque: null }
          : { juste: false, remarque: 'Bonne adresse, mais pas sous sa forme complète : 8 groupes de 4 chiffres.' };
      }
      return texte === valeur ? { juste: true, remarque: null } : { juste: false, remarque: ecartRFC5952(texte, lu) };
    }
    case 'ipv6-prefixe': {
      const [adresseAttendue, longueurAttendue] = valeur.split('/');
      const [adresse, longueur] = texte.split('/').map((m) => m.trim());
      if (longueur !== undefined && longueur !== longueurAttendue) {
        return { juste: false, remarque: `La longueur du préfixe ne change pas : /${longueurAttendue}.` };
      }
      try {
        const lu = parseIPv6(adresse);
        if (lu === parseIPv6(adresseAttendue)) return { juste: true, remarque: null };
        if (lu === parseIPv6(q.donnee.split('/')[0])) {
          return { juste: false, remarque: 'C’est l’adresse donnée : les bits après le préfixe doivent passer à 0.' };
        }
        return { juste: false, remarque: null };
      } catch {
        return { juste: false, remarque: 'Format attendu : une adresse IPv6, avec ou sans /longueur.' };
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
  if (score === total) return 'Sans faute ! Passez au niveau supérieur, ou défiez quelqu’un sur cette série.';
  if (score >= total * 0.8) return 'Très bon score : relisez les corrections des questions manquées.';
  if (score >= total * 0.5) return 'Bonne base : reprenez les corrections, puis tentez une nouvelle série.';
  return 'Relisez le guide sur la notation CIDR, puis retentez votre chance.';
}

/**
 * Texte du bilan, prêt à coller dans Discord, LinkedIn ou un message : score, temps, une case par
 * question et le lien pour refaire la même série.
 * @param {{ niveau: Niveau, resultats: readonly boolean[], duree: number, lien: string }} bilan duree en millisecondes
 */
export function texteBilan({ niveau, resultats, duree, lien }) {
  const score = resultats.filter(Boolean).length;
  return [
    `🧠 Défi réseau · niveau ${NIVEAUX[niveau].nom}`,
    `Score : ${score}/${resultats.length} en ${formatDuree(duree)}`,
    resultats.map((juste) => (juste ? '🟩' : '🟥')).join(''),
    `À vous de battre ce score, même série : ${lien}`,
  ].join('\n');
}
