/**
 * Calculs IPv4. Logique pure, sans accès au DOM.
 *
 * Une adresse IPv4 est représentée par un entier 32 bits NON signé (0 à 4 294 967 295).
 * En JavaScript, les opérateurs bit à bit (& | ~ <<) renvoient des entiers 32 bits SIGNÉS :
 * chaque résultat est donc ramené en non signé avec `>>> 0`.
 */

/** Erreur de saisie, avec un message en français destiné à l'utilisateur. */
export class ErreurSaisie extends Error {
  /** @param {string} message */
  constructor(message) {
    super(message);
    this.name = 'ErreurSaisie';
  }
}

const MOTIF_OCTET = /^(0|[1-9]\d{0,2})$/;

/**
 * Convertit une adresse IPv4 en notation décimale pointée en entier non signé.
 * Refuse les espaces, les octets > 255 et les zéros initiaux (`010` est ambigu : octal ?).
 * @param {string} texte
 * @returns {number}
 */
export function parseIPv4(texte) {
  const octets = texte.split('.');
  if (octets.length !== 4) {
    throw new ErreurSaisie(`« ${texte} » n'est pas une adresse IPv4 : il faut 4 nombres séparés par des points.`);
  }
  let valeur = 0;
  for (const octet of octets) {
    if (!MOTIF_OCTET.test(octet)) {
      throw new ErreurSaisie(
        octet === ''
          ? `« ${texte} » contient un octet vide.`
          : `« ${octet} » n'est pas un octet valide (nombre de 0 à 255, sans zéro initial).`,
      );
    }
    const n = Number(octet);
    if (n > 255) {
      throw new ErreurSaisie(`« ${octet} » dépasse 255.`);
    }
    valeur = valeur * 256 + n;
  }
  return valeur;
}

/**
 * Convertit un entier non signé en notation décimale pointée.
 * @param {number} valeur
 * @returns {string}
 */
export function formatIPv4(valeur) {
  return [valeur >>> 24, (valeur >>> 16) & 255, (valeur >>> 8) & 255, valeur & 255].join('.');
}

/**
 * Masque correspondant à un préfixe CIDR.
 * Le cas /0 est traité à part : en JavaScript le décalage est modulo 32,
 * donc `0xFFFFFFFF << 32` vaut `0xFFFFFFFF` et non 0.
 * @param {number} prefixe entier de 0 à 32
 * @returns {number}
 */
export function prefixeVersMasque(prefixe) {
  verifierPrefixe(prefixe);
  return prefixe === 0 ? 0 : (0xffffffff << (32 - prefixe)) >>> 0;
}

/**
 * Préfixe CIDR correspondant à un masque. Refuse les masques non contigus (ex. 255.0.255.0).
 * @param {number} masque
 * @returns {number}
 */
export function masqueVersPrefixe(masque) {
  const inverse = ~masque >>> 0;
  // Un masque contigu a son inverse de la forme 0…01…1, donc inverse + 1 est une puissance de 2.
  if ((inverse & (inverse + 1)) !== 0) {
    throw new ErreurSaisie(`${formatIPv4(masque)} n'est pas un masque valide : ses bits à 1 doivent être contigus.`);
  }
  return 32 - Math.log2(inverse + 1);
}

/** @param {number} prefixe */
function verifierPrefixe(prefixe) {
  if (!Number.isInteger(prefixe) || prefixe < 0 || prefixe > 32) {
    throw new ErreurSaisie(`/${prefixe} n'est pas un préfixe valide (entier de 0 à 32).`);
  }
}

/**
 * Lit un masque écrit en préfixe (`/24` ou `24`) ou en décimal pointé (`255.255.255.0`).
 * @param {string} texte
 * @returns {number} le préfixe
 */
export function parseMasque(texte) {
  const prefixe = /^\/?(\d{1,2})$/.exec(texte);
  if (prefixe) {
    const n = Number(prefixe[1]);
    verifierPrefixe(n);
    return n;
  }
  if (texte.includes('.')) {
    return masqueVersPrefixe(parseIPv4(texte));
  }
  throw new ErreurSaisie(`« ${texte} » n'est pas un masque : écrivez par exemple /24 ou 255.255.255.0.`);
}

/**
 * Lit une saisie « adresse + masque » : `192.168.1.10/24`, `192.168.1.10 /24`
 * ou `192.168.1.10 255.255.255.0`.
 * @param {string} texte
 * @returns {{ adresse: number, prefixe: number }}
 */
export function parseAdresseEtMasque(texte) {
  const propre = texte.trim();
  if (propre === '') {
    throw new ErreurSaisie('Saisissez une adresse, par exemple 192.168.1.10/24.');
  }
  const morceaux = propre.split(/\s*\/\s*|\s+/);
  if (morceaux.length !== 2) {
    throw new ErreurSaisie(
      'Indiquez une adresse et un masque, par exemple 192.168.1.10/24 ou 192.168.1.10 255.255.255.0.',
    );
  }
  return { adresse: parseIPv4(morceaux[0]), prefixe: parseMasque(morceaux[1]) };
}

/**
 * @typedef {object} SousReseau
 * @property {number} adresse
 * @property {number} prefixe
 * @property {number} masque
 * @property {number} wildcard masque inversé (utilisé dans les ACL)
 * @property {number} reseau
 * @property {number | null} broadcast null pour /31 et /32, qui n'ont pas d'adresse de diffusion
 * @property {number} premierHote
 * @property {number} dernierHote
 * @property {number} nbAdresses
 * @property {number} nbHotes
 */

/**
 * Caractéristiques du sous-réseau contenant `adresse`.
 * /31 suit la RFC 3021 (liaison point à point : 2 hôtes, pas d'adresse réseau ni de diffusion).
 * /32 désigne un hôte unique.
 * @param {number} adresse
 * @param {number} prefixe
 * @returns {SousReseau}
 */
export function calculerSousReseau(adresse, prefixe) {
  const masque = prefixeVersMasque(prefixe);
  const wildcard = ~masque >>> 0;
  const reseau = (adresse & masque) >>> 0;
  const derniere = (reseau | wildcard) >>> 0;
  const nbAdresses = 2 ** (32 - prefixe);

  if (prefixe >= 31) {
    return {
      adresse,
      prefixe,
      masque,
      wildcard,
      reseau,
      broadcast: null,
      premierHote: reseau,
      dernierHote: derniere,
      nbAdresses,
      nbHotes: nbAdresses,
    };
  }
  return {
    adresse,
    prefixe,
    masque,
    wildcard,
    reseau,
    broadcast: derniere,
    premierHote: reseau + 1,
    dernierHote: derniere - 1,
    nbAdresses,
    nbHotes: nbAdresses - 2,
  };
}

/** Plages spéciales, de la plus spécifique à la plus large (la première qui correspond l'emporte). */
const PLAGES_SPECIALES = [
  ['255.255.255.255', 32, 'Diffusion limitée'],
  ['0.0.0.0', 8, 'Réseau courant (« ce réseau »)'],
  ['10.0.0.0', 8, 'Privée (RFC 1918)'],
  ['100.64.0.0', 10, 'Partagée CGNAT (RFC 6598)'],
  ['127.0.0.0', 8, 'Bouclage (loopback)'],
  ['169.254.0.0', 16, 'Lien local (APIPA)'],
  ['172.16.0.0', 12, 'Privée (RFC 1918)'],
  ['192.0.0.0', 24, 'Réservée IETF'],
  ['192.0.2.0', 24, 'Documentation (TEST-NET-1)'],
  ['192.168.0.0', 16, 'Privée (RFC 1918)'],
  ['198.18.0.0', 15, 'Tests de performance (RFC 2544)'],
  ['198.51.100.0', 24, 'Documentation (TEST-NET-2)'],
  ['203.0.113.0', 24, 'Documentation (TEST-NET-3)'],
  ['224.0.0.0', 4, 'Multicast'],
  ['240.0.0.0', 4, 'Réservée (usage futur)'],
].map(([base, prefixe, libelle]) => ({
  reseau: parseIPv4(/** @type {string} */ (base)),
  masque: prefixeVersMasque(/** @type {number} */ (prefixe)),
  libelle: /** @type {string} */ (libelle),
}));

/**
 * Type d'une adresse : privée, bouclage, multicast… ou publique.
 * @param {number} adresse
 * @returns {string}
 */
export function typeAdresse(adresse) {
  const plage = PLAGES_SPECIALES.find((p) => (adresse & p.masque) >>> 0 === p.reseau);
  return plage ? plage.libelle : 'Publique';
}

/**
 * Classe historique (avant CIDR), encore enseignée.
 * @param {number} adresse
 * @returns {'A' | 'B' | 'C' | 'D' | 'E'}
 */
export function classeAdresse(adresse) {
  const premier = adresse >>> 24;
  if (premier < 128) return 'A';
  if (premier < 192) return 'B';
  if (premier < 224) return 'C';
  if (premier < 240) return 'D';
  return 'E';
}

/**
 * Les 32 bits d'une valeur, sans séparateur.
 * @param {number} valeur
 * @returns {string}
 */
export function enBinaire(valeur) {
  return valeur.toString(2).padStart(32, '0');
}

/**
 * Les 32 bits groupés par octet : `11000000.10101000.00000001.00001010`.
 * @param {number} valeur
 * @returns {string}
 */
export function enBinairePointe(valeur) {
  return enBinaire(valeur).match(/.{8}/g)?.join('.') ?? '';
}
