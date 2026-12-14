/** Adresses IPv6 : lecture, préfixes, types, EUI-64, et page du calculateur IPv6. */

import { dictionnaire } from './index.js';

/** @typedef {import('./index.js').Valeur} Valeur */

const fr = {
  saisissezAdresseIpv6Exemple: 'Saisissez une adresse IPv6, par exemple 2001:db8::1.',
  contientIdentifiantZoneRetirez: (/** @type {Valeur} */ texte) =>
    `« ${texte} » contient un identifiant de zone (%…) : retirez-le, il ne fait pas partie de l'adresse.`,
  contientCrochetsEspacesSaisissez: (/** @type {Valeur} */ texte) =>
    `« ${texte} » contient des crochets ou des espaces : saisissez l'adresse seule.`,
  contientPlusieursSeulAutorise: (/** @type {Valeur} */ texte) =>
    `« ${texte} » contient plusieurs « :: » : un seul est autorisé, sinon l'adresse est ambiguë.`,
  groupesLieuUtilisezAbreger: (/** @type {Valeur} */ texte, /** @type {Valeur} */ total) =>
    `« ${texte} » a ${total} groupes au lieu de 8 (ou utilisez « :: » pour abréger).`,
  tropLongueDoitAvoir: (/** @type {Valeur} */ texte) =>
    `« ${texte} » est trop longue : avec « :: », il doit y avoir au plus 7 groupes.`,
  contientGroupeVideTrop: (/** @type {Valeur} */ texte) =>
    `« ${texte} » contient un groupe vide (« : » en trop ou mal placé).`,
  adresseIpv4PermiseFin: (/** @type {Valeur} */ texte) =>
    `« ${texte} » : une adresse IPv4 n'est permise qu'à la fin de l'adresse.`,
  groupeValideChiffresHexadecimaux: (/** @type {Valeur} */ g) =>
    `« ${g} » n'est pas un groupe valide (1 à 4 chiffres hexadécimaux).`,
  prefixeIpv6ValideEntier: (/** @type {Valeur} */ prefixe) =>
    `/${prefixe} n'est pas un préfixe IPv6 valide (entier de 0 à 128).`,
  saisissezAdresseIpv6Exemple2: 'Saisissez une adresse IPv6, par exemple 2001:db8::1/64.',
  contientPlusieurs: (/** @type {Valeur} */ propre) => `« ${propre} » contient plusieurs « / ».`,
  prefixeValideEntier: (/** @type {Valeur} */ texteprefixe) =>
    `« /${texteprefixe} » n'est pas un préfixe valide (entier de 0 à 128).`,
  reserveeIetf: 'Réservée (IETF)',
  saisissezAdresseMacExemple: 'Saisissez une adresse MAC, par exemple 00:1a:2b:3c:4d:5e.',
  adresseMacEcrivezExemple: (/** @type {Valeur} */ propre) =>
    `« ${propre} » n'est pas une adresse MAC : écrivez par exemple 00:1a:2b:3c:4d:5e, 00-1A-2B-3C-4D-5E ou 001a.2b3c.4d5e.`,
  euiExigePrefixeBits: (/** @type {Valeur} */ prefixe) =>
    `L'EUI-64 exige un préfixe de 64 bits au plus : /${prefixe} est trop long.`,
  formeCompresseeRfc: 'Forme compressée (RFC 5952)',
  formeEtendue: 'Forme étendue',
  typeAdresse: 'Type d’adresse',
  prefixe: 'Préfixe',
  masque: 'Masque',
  premiereAdresse: 'Première adresse',
  derniereAdresse: 'Dernière adresse',
  nombreAdresses: 'Nombre d’adresses',
  sousReseaux: 'Sous-réseaux /64',
  identifiantInterface: 'Identifiant d’interface',
  macOrigineEui: 'MAC d’origine (EUI-64)',
  nomInversePtr: 'Nom inverse (PTR)',
  aucunPrefixeIndiqueSuppose: 'Aucun préfixe indiqué : /64 est supposé, la taille standard d’un sous-réseau.',
  liaisonPointPointRfc: '/127 : liaison point à point (RFC 6164), deux adresses utilisables.',
  seuleAdresseRouteHote: '/128 : une seule adresse (route hôte, interface de bouclage…).',
  lienLocal: 'Lien local',
  ula: 'ULA en /48',
  adresseLienLocal: 'Adresse lien local',
  adressePrefixe: 'Adresse dans le préfixe',
  notationCisco: 'Notation Cisco',
  prefixe2: 'Sans préfixe',
  indiquezLongueurSousReseaux: 'Indiquez la longueur des sous-réseaux, par exemple 56 ou 64.',
  longueurPrefixeInvalide: (/** @type {Valeur} */ texte) =>
    `« ${texte} » n’est pas une longueur de préfixe (un nombre de 1 à 128, par exemple 64).`,
  sousReseauxPlusLongs: (/** @type {Valeur} */ longueur, /** @type {Valeur} */ prefixe) =>
    `Des sous-réseaux /${longueur} ne découpent pas un /${prefixe} : choisissez une longueur supérieure à ${prefixe}.`,
  resumeDecoupage: (
    /** @type {Valeur} */ nombre,
    /** @type {Valeur} */ longueur,
    /** @type {Valeur} */ reseau,
    /** @type {Valeur} */ taille,
  ) => `${nombre} sous-réseaux /${longueur} dans ${reseau}, de ${taille} adresses chacun.`,
  decoupageNormalise: (/** @type {Valeur} */ adresse, /** @type {Valeur} */ prefixe, /** @type {Valeur} */ reseau) =>
    `${adresse} n’est pas l’adresse réseau de son /${prefixe} : le découpage part de ${reseau}.`,
  premiersAffiches: (/** @type {Valeur} */ affiches, /** @type {Valeur} */ dernier) =>
    `Les ${affiches} premiers sont affichés ; le dernier est ${dernier}.`,
  copieLimitee: (/** @type {Valeur} */ copies) => `La copie de la liste contient les ${copies} premiers.`,
  colNumero: 'N°',
  colSousReseau: 'Sous-réseau',
  sousReseauNumero: (/** @type {Valeur} */ numero) => `Sous-réseau n° ${numero}`,
  planDecoupage: 'Plan de découpage',
  copierListe: 'Copier la liste',
  site48En56: 'Site /48 en /56',
  site48En64: 'Site /48 en /64',
  operateur32En48: 'Opérateur /32 en /48',
  plages: /** @type {Record<string, string>} */ ({
    '::/128': 'Non spécifiée',
    '::1/128': 'Bouclage (loopback)',
    '::ffff:0:0/96': 'IPv4-mappée',
    '64:ff9b::/96': 'Traduction NAT64 (RFC 6052)',
    '64:ff9b:1::/48': 'Traduction NAT64 locale (RFC 8215)',
    '100::/64': 'Poubelle (discard, RFC 6666)',
    '2001::/32': 'Teredo',
    '2001:2::/48': 'Tests de performance (RFC 5180)',
    '2001:20::/28': 'ORCHIDv2 (RFC 7343)',
    '2001:db8::/32': 'Documentation (RFC 3849)',
    '2002::/16': '6to4',
    '3fff::/20': 'Documentation (RFC 9637)',
    'fc00::/7': 'Locale unique (ULA)',
    'fe80::/10': 'Lien local',
    'fec0::/10': 'Site local (obsolète)',
    'ff00::/8': 'Multicast',
    '2000::/3': 'Unicast global',
  }),
};

/** @type {typeof fr} */
const en = {
  saisissezAdresseIpv6Exemple: 'Enter an IPv6 address, for example 2001:db8::1.',
  contientIdentifiantZoneRetirez: (texte) =>
    `“${texte}” contains a zone ID (%…): remove it, it is not part of the address.`,
  contientCrochetsEspacesSaisissez: (texte) => `“${texte}” contains brackets or spaces: enter the address alone.`,
  contientPlusieursSeulAutorise: (texte) =>
    `“${texte}” contains more than one “::”: only one is allowed, otherwise the address is ambiguous.`,
  groupesLieuUtilisezAbreger: (texte, total) =>
    `“${texte}” has ${total} groups instead of 8 (or use “::” to shorten it).`,
  tropLongueDoitAvoir: (texte) => `“${texte}” is too long: with “::”, there can be at most 7 groups.`,
  contientGroupeVideTrop: (texte) => `“${texte}” has an empty group (an extra or misplaced “:”).`,
  adresseIpv4PermiseFin: (texte) => `“${texte}”: an IPv4 address is only allowed at the end of the address.`,
  groupeValideChiffresHexadecimaux: (g) => `“${g}” is not a valid group (1 to 4 hexadecimal digits).`,
  prefixeIpv6ValideEntier: (prefixe) => `/${prefixe} is not a valid IPv6 prefix length (an integer from 0 to 128).`,
  saisissezAdresseIpv6Exemple2: 'Enter an IPv6 address, for example 2001:db8::1/64.',
  contientPlusieurs: (propre) => `“${propre}” contains more than one “/”.`,
  prefixeValideEntier: (texteprefixe) => `“/${texteprefixe}” is not a valid prefix length (an integer from 0 to 128).`,
  reserveeIetf: 'Reserved (IETF)',
  saisissezAdresseMacExemple: 'Enter a MAC address, for example 00:1a:2b:3c:4d:5e.',
  adresseMacEcrivezExemple: (propre) =>
    `“${propre}” is not a MAC address: write for example 00:1a:2b:3c:4d:5e, 00-1A-2B-3C-4D-5E or 001a.2b3c.4d5e.`,
  euiExigePrefixeBits: (prefixe) => `EUI-64 requires a prefix of 64 bits at most: /${prefixe} is too long.`,
  formeCompresseeRfc: 'Compressed form (RFC 5952)',
  formeEtendue: 'Expanded form',
  typeAdresse: 'Address type',
  prefixe: 'Prefix',
  masque: 'Mask',
  premiereAdresse: 'First address',
  derniereAdresse: 'Last address',
  nombreAdresses: 'Total addresses',
  sousReseaux: '/64 subnets',
  identifiantInterface: 'Interface identifier',
  macOrigineEui: 'Original MAC (EUI-64)',
  nomInversePtr: 'Reverse DNS name (PTR)',
  aucunPrefixeIndiqueSuppose: 'No prefix given: /64 is assumed, the standard size of a subnet.',
  liaisonPointPointRfc: '/127: point-to-point link (RFC 6164), two usable addresses.',
  seuleAdresseRouteHote: '/128: a single address (host route, loopback interface…).',
  lienLocal: 'Link-local',
  ula: '/48 ULA',
  adresseLienLocal: 'Link-local address',
  adressePrefixe: 'Address in the prefix',
  notationCisco: 'Cisco notation',
  prefixe2: 'Without prefix',
  indiquezLongueurSousReseaux: 'Enter the length of the subnets, for example 56 or 64.',
  longueurPrefixeInvalide: (texte) => `“${texte}” is not a prefix length (a number from 1 to 128, for example 64).`,
  sousReseauxPlusLongs: (longueur, prefixe) =>
    `/${longueur} subnets cannot split a /${prefixe}: choose a length greater than ${prefixe}.`,
  resumeDecoupage: (nombre, longueur, reseau, taille) =>
    `${nombre} /${longueur} subnets in ${reseau}, ${taille} addresses each.`,
  decoupageNormalise: (adresse, prefixe, reseau) =>
    `${adresse} is not the network address of its /${prefixe}: the split starts from ${reseau}.`,
  premiersAffiches: (affiches, dernier) => `The first ${affiches} are shown; the last one is ${dernier}.`,
  copieLimitee: (copies) => `The copied list holds the first ${copies}.`,
  colNumero: 'No.',
  colSousReseau: 'Subnet',
  sousReseauNumero: (numero) => `Subnet no. ${numero}`,
  planDecoupage: 'Subnet plan',
  copierListe: 'Copy the list',
  site48En56: 'Site /48 into /56',
  site48En64: 'Site /48 into /64',
  operateur32En48: 'ISP /32 into /48',
  plages: {
    '::/128': 'Unspecified',
    '::1/128': 'Loopback',
    '::ffff:0:0/96': 'IPv4-mapped',
    '64:ff9b::/96': 'NAT64 translation (RFC 6052)',
    '64:ff9b:1::/48': 'Local-use NAT64 translation (RFC 8215)',
    '100::/64': 'Discard-only (RFC 6666)',
    '2001::/32': 'Teredo',
    '2001:2::/48': 'Benchmarking (RFC 5180)',
    '2001:20::/28': 'ORCHIDv2 (RFC 7343)',
    '2001:db8::/32': 'Documentation (RFC 3849)',
    '2002::/16': '6to4',
    '3fff::/20': 'Documentation (RFC 9637)',
    'fc00::/7': 'Unique local address (ULA)',
    'fe80::/10': 'Link-local',
    'fec0::/10': 'Site-local (deprecated)',
    'ff00::/8': 'Multicast',
    '2000::/3': 'Global unicast',
  },
};

/** Textes dans la langue de la page. */
export const textes = dictionnaire(fr, en);
