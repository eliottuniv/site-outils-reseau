/**
 * Calculs IPv6. Logique pure, sans accès au DOM.
 *
 * Une adresse IPv6 est représentée par un BigInt de 128 bits (0n à 2^128 - 1).
 * Contrairement aux opérateurs sur `number`, les décalages BigInt ne sont pas modulo 32 :
 * `1n << 128n` vaut bien 2^128, ce qui simplifie les préfixes extrêmes (/0, /128).
 */

import { tr } from '../../i18n/index.js';
import { ErreurSaisie, formatIPv4, parseIPv4 } from '../ipv4/index.js';

export const MAX_IPV6 = (1n << 128n) - 1n;
const GROUPE = /^[0-9a-f]{1,4}$/i;

/**
 * Convertit une adresse IPv6 textuelle en BigInt.
 * Accepte : majuscules et minuscules, zéros initiaux, un seul `::` (remplaçant un groupe ou plus)
 * et une adresse IPv4 en fin d'adresse (`::ffff:192.0.2.1`, `64:ff9b::198.51.100.7`).
 * @param {string} texte
 * @returns {bigint}
 */
export function parseIPv6(texte) {
  if (texte === '') {
    throw new ErreurSaisie(
      tr('Saisissez une adresse IPv6, par exemple 2001:db8::1.', 'Enter an IPv6 address, for example 2001:db8::1.'),
    );
  }
  if (texte.includes('%')) {
    throw new ErreurSaisie(
      tr(
        `« ${texte} » contient un identifiant de zone (%…) : retirez-le, il ne fait pas partie de l'adresse.`,
        `“${texte}” contains a zone ID (%…): remove it, it is not part of the address.`,
      ),
    );
  }
  if (/[[\]\s]/.test(texte)) {
    throw new ErreurSaisie(
      tr(
        `« ${texte} » contient des crochets ou des espaces : saisissez l'adresse seule.`,
        `“${texte}” contains brackets or spaces: enter the address alone.`,
      ),
    );
  }
  const moities = texte.split('::');
  if (moities.length > 2) {
    throw new ErreurSaisie(
      tr(
        `« ${texte} » contient plusieurs « :: » : un seul est autorisé, sinon l'adresse est ambiguë.`,
        `“${texte}” contains more than one “::”: only one is allowed, otherwise the address is ambiguous.`,
      ),
    );
  }
  const compressee = moities.length === 2;
  // L'IPv4 n'est permise qu'en fin d'adresse : jamais à gauche d'un « :: ».
  const gauche = lireGroupes(moities[0], texte, !compressee);
  const droite = compressee ? lireGroupes(moities[1], texte, true) : [];
  const total = gauche.length + droite.length;

  if (!compressee && total !== 8) {
    throw new ErreurSaisie(
      tr(
        `« ${texte} » a ${total} groupes au lieu de 8 (ou utilisez « :: » pour abréger).`,
        `“${texte}” has ${total} groups instead of 8 (or use “::” to shorten it).`,
      ),
    );
  }
  if (compressee && total > 7) {
    throw new ErreurSaisie(
      tr(
        `« ${texte} » est trop longue : avec « :: », il doit y avoir au plus 7 groupes.`,
        `“${texte}” is too long: with “::”, there can be at most 7 groups.`,
      ),
    );
  }
  const groupes = [...gauche, ...Array(8 - total).fill(0), ...droite];
  return groupes.reduce((valeur, g) => (valeur << 16n) | BigInt(g), 0n);
}

/**
 * Lit une suite de groupes séparés par « : » (une moitié d'adresse autour de « :: »).
 * @param {string} morceau
 * @param {string} texte l'adresse entière, pour les messages
 * @param {boolean} ipv4Permise vrai si ce morceau termine l'adresse (seul endroit où l'IPv4 est permise)
 * @returns {number[]}
 */
function lireGroupes(morceau, texte, ipv4Permise) {
  if (morceau === '') return [];
  const groupes = morceau.split(':');
  /** @type {number[]} */
  const valeurs = [];
  groupes.forEach((g, i) => {
    if (g.includes('.') && ipv4Permise && i === groupes.length - 1) {
      const v4 = parseIPv4(g);
      valeurs.push(v4 >>> 16, v4 & 0xffff);
    } else if (g === '') {
      throw new ErreurSaisie(
        tr(
          `« ${texte} » contient un groupe vide (« : » en trop ou mal placé).`,
          `“${texte}” has an empty group (an extra or misplaced “:”).`,
        ),
      );
    } else if (!GROUPE.test(g)) {
      throw new ErreurSaisie(
        g.includes('.')
          ? tr(
              `« ${texte} » : une adresse IPv4 n'est permise qu'à la fin de l'adresse.`,
              `“${texte}”: an IPv4 address is only allowed at the end of the address.`,
            )
          : tr(
              `« ${g} » n'est pas un groupe valide (1 à 4 chiffres hexadécimaux).`,
              `“${g}” is not a valid group (1 to 4 hexadecimal digits).`,
            ),
      );
    } else {
      valeurs.push(Number.parseInt(g, 16));
    }
  });
  return valeurs;
}

/**
 * Les 8 groupes de 16 bits d'une adresse.
 * @param {bigint} valeur
 * @returns {number[]}
 */
function groupes(valeur) {
  return Array.from({ length: 8 }, (_, i) => Number((valeur >> BigInt(16 * (7 - i))) & 0xffffn));
}

/**
 * Forme étendue : 8 groupes de 4 chiffres hexadécimaux en minuscules.
 * @param {bigint} valeur
 * @returns {string}
 */
export function formatEtendu(valeur) {
  return groupes(valeur)
    .map((g) => g.toString(16).padStart(4, '0'))
    .join(':');
}

/**
 * Forme canonique selon la RFC 5952 : minuscules, sans zéros initiaux, la plus longue suite
 * d'au moins deux groupes nuls remplacée par « :: » (la première en cas d'égalité), jamais un
 * groupe nul isolé. Les adresses IPv4-mappées s'écrivent ::ffff:a.b.c.d (§ 5).
 * @param {bigint} valeur
 * @returns {string}
 */
export function formatCompresse(valeur) {
  // IPv4-mappée (::ffff:0:0/96) : les 96 premiers bits valent 0…0ffff.
  if (valeur >> 32n === 0xffffn) {
    return `::ffff:${formatIPv4(Number(valeur & 0xffffffffn))}`;
  }
  const g = groupes(valeur);
  let debutMax = -1;
  let longueurMax = 1; // une suite doit compter au moins 2 groupes pour être compressée
  for (let i = 0; i < 8; ) {
    if (g[i] !== 0) {
      i++;
      continue;
    }
    let j = i;
    while (j < 8 && g[j] === 0) j++;
    if (j - i > longueurMax) {
      debutMax = i;
      longueurMax = j - i;
    }
    i = j;
  }
  const hex = g.map((n) => n.toString(16));
  if (debutMax === -1) return hex.join(':');
  return `${hex.slice(0, debutMax).join(':')}::${hex.slice(debutMax + longueurMax).join(':')}`;
}

/**
 * Masque d'un préfixe IPv6.
 * @param {number} prefixe entier de 0 à 128
 * @returns {bigint}
 */
export function masqueIPv6(prefixe) {
  verifierPrefixe(prefixe);
  return MAX_IPV6 ^ ((1n << BigInt(128 - prefixe)) - 1n);
}

/** @param {number} prefixe */
function verifierPrefixe(prefixe) {
  if (!Number.isInteger(prefixe) || prefixe < 0 || prefixe > 128) {
    throw new ErreurSaisie(
      tr(
        `/${prefixe} n'est pas un préfixe IPv6 valide (entier de 0 à 128).`,
        `/${prefixe} is not a valid IPv6 prefix length (an integer from 0 to 128).`,
      ),
    );
  }
}

/** Préfixe supposé quand l'utilisateur n'en indique pas : la taille standard d'un sous-réseau. */
export const PREFIXE_PAR_DEFAUT = 64;

/**
 * Lit `2001:db8::1/64` ou `2001:db8::1` (préfixe /64 supposé, signalé par `prefixeSuppose`).
 * @param {string} texte
 * @returns {{ adresse: bigint, prefixe: number, prefixeSuppose: boolean }}
 */
export function parseIPv6AvecPrefixe(texte) {
  const propre = texte.trim();
  if (propre === '') {
    throw new ErreurSaisie(
      tr(
        'Saisissez une adresse IPv6, par exemple 2001:db8::1/64.',
        'Enter an IPv6 address, for example 2001:db8::1/64.',
      ),
    );
  }
  const morceaux = propre.split('/');
  if (morceaux.length > 2) {
    throw new ErreurSaisie(tr(`« ${propre} » contient plusieurs « / ».`, `“${propre}” contains more than one “/”.`));
  }
  const adresse = parseIPv6(morceaux[0].trim());
  if (morceaux.length === 1) {
    return { adresse, prefixe: PREFIXE_PAR_DEFAUT, prefixeSuppose: true };
  }
  const texteprefixe = morceaux[1].trim();
  if (!/^(0|[1-9]\d{0,2})$/.test(texteprefixe)) {
    throw new ErreurSaisie(
      tr(
        `« /${texteprefixe} » n'est pas un préfixe valide (entier de 0 à 128).`,
        `“/${texteprefixe}” is not a valid prefix length (an integer from 0 to 128).`,
      ),
    );
  }
  const prefixe = Number(texteprefixe);
  verifierPrefixe(prefixe);
  return { adresse, prefixe, prefixeSuppose: false };
}

/**
 * @typedef {object} PrefixeIPv6
 * @property {bigint} adresse
 * @property {number} prefixe
 * @property {bigint} masque
 * @property {bigint} reseau première adresse du préfixe
 * @property {bigint} derniere dernière adresse du préfixe
 * @property {bigint} nbAdresses
 * @property {bigint | null} nbSousReseaux64 nombre de /64 contenus (null si prefixe > 64)
 */

/**
 * Caractéristiques du préfixe contenant `adresse`.
 * IPv6 n'a pas d'adresse de diffusion : toutes les adresses de la plage sont listées.
 * @param {bigint} adresse
 * @param {number} prefixe
 * @returns {PrefixeIPv6}
 */
export function calculerPrefixeIPv6(adresse, prefixe) {
  const masque = masqueIPv6(prefixe);
  const reseau = adresse & masque;
  return {
    adresse,
    prefixe,
    masque,
    reseau,
    derniere: reseau | (MAX_IPV6 ^ masque),
    nbAdresses: 1n << BigInt(128 - prefixe),
    nbSousReseaux64: prefixe <= 64 ? 1n << BigInt(64 - prefixe) : null,
  };
}

/**
 * Plages spéciales, de la plus spécifique à la plus large (la première qui correspond l'emporte), avec leur
 * nom en français et en anglais.
 */
const PLAGES_SPECIALES = [
  ['::', 128, 'Non spécifiée', 'Unspecified'],
  ['::1', 128, 'Bouclage (loopback)', 'Loopback'],
  ['::ffff:0:0', 96, 'IPv4-mappée', 'IPv4-mapped'],
  ['64:ff9b::', 96, 'Traduction NAT64 (RFC 6052)', 'NAT64 translation (RFC 6052)'],
  ['64:ff9b:1::', 48, 'Traduction NAT64 locale (RFC 8215)', 'Local-use NAT64 translation (RFC 8215)'],
  ['100::', 64, 'Poubelle (discard, RFC 6666)', 'Discard-only (RFC 6666)'],
  ['2001::', 32, 'Teredo', 'Teredo'],
  ['2001:2::', 48, 'Tests de performance (RFC 5180)', 'Benchmarking (RFC 5180)'],
  ['2001:20::', 28, 'ORCHIDv2 (RFC 7343)', 'ORCHIDv2 (RFC 7343)'],
  ['2001:db8::', 32, 'Documentation (RFC 3849)', 'Documentation (RFC 3849)'],
  ['2002::', 16, '6to4', '6to4'],
  ['3fff::', 20, 'Documentation (RFC 9637)', 'Documentation (RFC 9637)'],
  ['fc00::', 7, 'Locale unique (ULA)', 'Unique local address (ULA)'],
  ['fe80::', 10, 'Lien local', 'Link-local'],
  ['fec0::', 10, 'Site local (obsolète)', 'Site-local (deprecated)'],
  ['ff00::', 8, 'Multicast', 'Multicast'],
  ['2000::', 3, 'Unicast global', 'Global unicast'],
].map(([base, prefixe, fr, en]) => ({
  reseau: parseIPv6(/** @type {string} */ (base)),
  masque: masqueIPv6(/** @type {number} */ (prefixe)),
  fr: /** @type {string} */ (fr),
  en: /** @type {string} */ (en),
}));

/**
 * Type d'une adresse IPv6 : lien local, ULA, multicast, documentation…
 * @param {bigint} adresse
 * @returns {string}
 */
export function typeIPv6(adresse) {
  const plage = PLAGES_SPECIALES.find((p) => (adresse & p.masque) === p.reseau);
  return plage ? tr(plage.fr, plage.en) : tr('Réservée (IETF)', 'Reserved (IETF)');
}

/**
 * Nom de domaine inverse (enregistrement PTR) : les 32 chiffres hexadécimaux, inversés.
 * @param {bigint} adresse
 * @returns {string}
 */
export function nomInverse(adresse) {
  return `${[...adresse.toString(16).padStart(32, '0')].reverse().join('.')}.ip6.arpa`;
}

// --- MAC ↔ EUI-64 ------------------------------------------------------------------------------

const FORMATS_MAC = [
  /^[0-9a-f]{2}(:[0-9a-f]{2}){5}$/i, // 00:1a:2b:3c:4d:5e
  /^[0-9a-f]{2}(-[0-9a-f]{2}){5}$/i, // 00-1A-2B-3C-4D-5E (Windows)
  /^[0-9a-f]{4}(\.[0-9a-f]{4}){2}$/i, // 001a.2b3c.4d5e (Cisco)
  /^[0-9a-f]{12}$/i, // 001a2b3c4d5e
];

/**
 * Lit une adresse MAC (48 bits) dans les écritures courantes.
 * @param {string} texte
 * @returns {bigint}
 */
export function parseMac(texte) {
  const propre = texte.trim();
  if (propre === '') {
    throw new ErreurSaisie(
      tr(
        'Saisissez une adresse MAC, par exemple 00:1a:2b:3c:4d:5e.',
        'Enter a MAC address, for example 00:1a:2b:3c:4d:5e.',
      ),
    );
  }
  if (!FORMATS_MAC.some((motif) => motif.test(propre))) {
    throw new ErreurSaisie(
      tr(
        `« ${propre} » n'est pas une adresse MAC : écrivez par exemple 00:1a:2b:3c:4d:5e, 00-1A-2B-3C-4D-5E ou 001a.2b3c.4d5e.`,
        `“${propre}” is not a MAC address: write for example 00:1a:2b:3c:4d:5e, 00-1A-2B-3C-4D-5E or 001a.2b3c.4d5e.`,
      ),
    );
  }
  return BigInt(`0x${propre.replace(/[:.-]/g, '')}`);
}

/**
 * @param {bigint} mac
 * @returns {string} au format 00:1a:2b:3c:4d:5e
 */
export function formatMac(mac) {
  return mac.toString(16).padStart(12, '0').match(/.{2}/g)?.join(':') ?? '';
}

/** Bit « universel/local » (7e bit du premier octet), inversé dans l'identifiant EUI-64 modifié. */
const BIT_UL = 0x02n << 56n;

/**
 * Identifiant d'interface EUI-64 modifié (RFC 4291, annexe A) : `ff:fe` inséré au milieu de la MAC
 * et bit universel/local inversé.
 * @param {bigint} mac
 * @returns {bigint} 64 bits
 */
export function macVersIdentifiant(mac) {
  return (((mac >> 24n) << 40n) | (0xfffen << 24n) | (mac & 0xffffffn)) ^ BIT_UL;
}

/**
 * MAC d'origine d'un identifiant EUI-64, ou null s'il ne contient pas `ff:fe` au milieu
 * (identifiant aléatoire ou attribué manuellement).
 * @param {bigint} identifiant 64 bits de poids faible d'une adresse
 * @returns {bigint | null}
 */
export function identifiantVersMac(identifiant) {
  const id = identifiant & 0xffffffffffffffffn;
  if (((id >> 24n) & 0xffffn) !== 0xfffen) return null;
  const restaure = id ^ BIT_UL;
  return ((restaure >> 40n) << 24n) | (restaure & 0xffffffn);
}

/**
 * Identifiant d'interface au format `021a:2bff:fe3c:4d5e`.
 * @param {bigint} identifiant
 * @returns {string}
 */
export function formatIdentifiant(identifiant) {
  return formatEtendu(identifiant).split(':').slice(4).join(':');
}

/**
 * Adresse formée d'un préfixe (ses 64 premiers bits) et de l'identifiant EUI-64 d'une MAC.
 * @param {bigint} adresse adresse quelconque du préfixe
 * @param {number} prefixe doit valoir au plus 64 (l'identifiant occupe les 64 bits de poids faible)
 * @param {bigint} mac
 * @returns {bigint}
 */
export function adresseEUI64(adresse, prefixe, mac) {
  verifierPrefixe(prefixe);
  if (prefixe > 64) {
    throw new ErreurSaisie(
      tr(
        `L'EUI-64 exige un préfixe de 64 bits au plus : /${prefixe} est trop long.`,
        `EUI-64 requires a prefix of 64 bits at most: /${prefixe} is too long.`,
      ),
    );
  }
  return (adresse & masqueIPv6(64)) | macVersIdentifiant(mac);
}
