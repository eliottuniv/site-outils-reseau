/** Adresses IPv4 : lecture, calcul de sous-réseau, types d’adresse, et page du calculateur de sous-réseau. */

import { dictionnaire } from './index.js';

/** @typedef {import('./index.js').Valeur} Valeur */

const fr = {
  adresseIpv4FautNombres: (/** @type {Valeur} */ texte) =>
    `« ${texte} » n'est pas une adresse IPv4 : il faut 4 nombres séparés par des points.`,
  contientOctetVide: (/** @type {Valeur} */ texte) => `« ${texte} » contient un octet vide.`,
  octetValideNombreZero: (/** @type {Valeur} */ octet) =>
    `« ${octet} » n'est pas un octet valide (nombre de 0 à 255, sans zéro initial).`,
  depasse: (/** @type {Valeur} */ octet) => `« ${octet} » dépasse 255.`,
  masqueValideBitsDoivent: (/** @type {Valeur} */ masque) =>
    `${masque} n'est pas un masque valide : ses bits à 1 doivent être contigus.`,
  prefixeValideEntier: (/** @type {Valeur} */ prefixe) => `/${prefixe} n'est pas un préfixe valide (entier de 0 à 32).`,
  masqueEcrivezExemple: (/** @type {Valeur} */ texte) =>
    `« ${texte} » n'est pas un masque : écrivez par exemple /24 ou 255.255.255.0.`,
  saisissezAdresseExemple: 'Saisissez une adresse, par exemple 192.168.1.10/24.',
  indiquezAdresseMasqueExemple:
    'Indiquez une adresse et un masque, par exemple 192.168.1.10/24 ou 192.168.1.10 255.255.255.0.',
  publique: 'Publique',
  adresse: 'Adresse',
  masque: 'Masque',
  prefixeCidr: 'Préfixe CIDR',
  masqueInverseWildcard: 'Masque inversé (wildcard)',
  adresseReseau: 'Adresse réseau',
  adresseDiffusion: 'Adresse de diffusion',
  aucune: 'Aucune',
  premierHote: 'Premier hôte',
  dernierHote: 'Dernier hôte',
  nombreAdresses: 'Nombre d’adresses',
  hotesUtilisables: 'Hôtes utilisables',
  typeAdresse: 'Type d’adresse',
  classeHistorique: 'Classe historique',
  liaisonPointPointRfc:
    '/31 : liaison point à point (RFC 3021). Les deux adresses sont utilisables, sans adresse réseau ni de diffusion.',
  seuleAdresseDesigneHote: '/32 : une seule adresse, qui désigne un hôte unique (route hôte, interface de bouclage…).',
  masque2: 'Masque',
  reseau: 'Réseau',
  binaire: (/** @type {Valeur} */ libelle) => `${libelle} en binaire`,
  lan: 'LAN en /26',
  masquePointe: 'Masque pointé /20',
  liaison: 'Liaison /31',
  plages: /** @type {Record<string, string>} */ ({
    '255.255.255.255/32': 'Diffusion limitée',
    '0.0.0.0/8': 'Réseau courant (« ce réseau »)',
    '10.0.0.0/8': 'Privée (RFC 1918)',
    '100.64.0.0/10': 'Partagée CGNAT (RFC 6598)',
    '127.0.0.0/8': 'Bouclage (loopback)',
    '169.254.0.0/16': 'Lien local (APIPA)',
    '172.16.0.0/12': 'Privée (RFC 1918)',
    '192.0.0.0/24': 'Réservée IETF',
    '192.0.2.0/24': 'Documentation (TEST-NET-1)',
    '192.168.0.0/16': 'Privée (RFC 1918)',
    '198.18.0.0/15': 'Tests de performance (RFC 2544)',
    '198.51.100.0/24': 'Documentation (TEST-NET-2)',
    '203.0.113.0/24': 'Documentation (TEST-NET-3)',
    '224.0.0.0/4': 'Multicast',
    '240.0.0.0/4': 'Réservée (usage futur)',
  }),
};

/** @type {typeof fr} */
const en = {
  adresseIpv4FautNombres: (texte) => `“${texte}” is not an IPv4 address: it needs 4 numbers separated by dots.`,
  contientOctetVide: (texte) => `“${texte}” has an empty octet.`,
  octetValideNombreZero: (octet) => `“${octet}” is not a valid octet (a number from 0 to 255, without leading zeros).`,
  depasse: (octet) => `“${octet}” is greater than 255.`,
  masqueValideBitsDoivent: (masque) => `${masque} is not a valid subnet mask: its 1 bits must be contiguous.`,
  prefixeValideEntier: (prefixe) => `/${prefixe} is not a valid prefix length (an integer from 0 to 32).`,
  masqueEcrivezExemple: (texte) => `“${texte}” is not a subnet mask: write for example /24 or 255.255.255.0.`,
  saisissezAdresseExemple: 'Enter an address, for example 192.168.1.10/24.',
  indiquezAdresseMasqueExemple:
    'Enter an address and a mask, for example 192.168.1.10/24 or 192.168.1.10 255.255.255.0.',
  publique: 'Public',
  adresse: 'Address',
  masque: 'Subnet mask',
  prefixeCidr: 'CIDR prefix',
  masqueInverseWildcard: 'Wildcard mask',
  adresseReseau: 'Network address',
  adresseDiffusion: 'Broadcast address',
  aucune: 'None',
  premierHote: 'First usable host',
  dernierHote: 'Last usable host',
  nombreAdresses: 'Total addresses',
  hotesUtilisables: 'Usable hosts',
  typeAdresse: 'Address type',
  classeHistorique: 'Classful network class',
  liaisonPointPointRfc:
    '/31: point-to-point link (RFC 3021). Both addresses are usable, with no network or broadcast address.',
  seuleAdresseDesigneHote: '/32: a single address that identifies one host (host route, loopback interface…).',
  masque2: 'Mask',
  reseau: 'Network',
  binaire: (libelle) => `${libelle} in binary`,
  lan: '/26 LAN',
  masquePointe: 'Dotted /20 mask',
  liaison: '/31 link',
  plages: {
    '255.255.255.255/32': 'Limited broadcast',
    '0.0.0.0/8': 'Current network (“this network”)',
    '10.0.0.0/8': 'Private (RFC 1918)',
    '100.64.0.0/10': 'Shared CGNAT space (RFC 6598)',
    '127.0.0.0/8': 'Loopback',
    '169.254.0.0/16': 'Link-local (APIPA)',
    '172.16.0.0/12': 'Private (RFC 1918)',
    '192.0.0.0/24': 'IETF protocol assignments',
    '192.0.2.0/24': 'Documentation (TEST-NET-1)',
    '192.168.0.0/16': 'Private (RFC 1918)',
    '198.18.0.0/15': 'Benchmarking (RFC 2544)',
    '198.51.100.0/24': 'Documentation (TEST-NET-2)',
    '203.0.113.0/24': 'Documentation (TEST-NET-3)',
    '224.0.0.0/4': 'Multicast',
    '240.0.0.0/4': 'Reserved (future use)',
  },
};

/** Textes dans la langue de la page. */
export const textes = dictionnaire(fr, en);
