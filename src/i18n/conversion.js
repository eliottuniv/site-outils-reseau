/** Convertisseur : nombres, masques et adresses. */

import { dictionnaire } from './index.js';

/** @typedef {import('./index.js').Valeur} Valeur */

const fr = {
  decimal: 'décimal',
  texte: '0 à 9',
  binaire: 'binaire',
  texte2: '0 et 1',
  hexadecimal: 'hexadécimal',
  f: '0 à 9 et A à F',
  saisissezNombre: (/** @type {Valeur} */ nom) => `Saisissez un nombre en ${nom}.`,
  nombreChiffresAutorises: (/** @type {Valeur} */ valeur, /** @type {Valeur} */ nom, /** @type {Valeur} */ chiffres) =>
    `« ${valeur} » n'est pas un nombre ${nom} (chiffres autorisés : ${chiffres}).`,
  octetPlein: 'Octet plein 255',
  binaire2: 'Binaire 11000000',
  hexadecimalC0a8: 'Hexadécimal C0A8',
  prefixeCidr: 'Préfixe CIDR',
  masque: 'Masque',
  masqueInverseWildcard: 'Masque inversé (wildcard)',
  binaire3: 'Binaire',
  nombreAdresses: 'Nombre d’adresses',
  masque2: 'Masque 255.255.240.0',
  prefixe: 'Préfixe /30',
  entierDecimal: 'Entier décimal',
  hexadecimal2: 'Hexadécimal',
  diffusion: 'Diffusion 255.255.255.255',
};

/** @type {typeof fr} */
const en = {
  decimal: 'decimal',
  texte: '0 to 9',
  binaire: 'binary',
  texte2: '0 and 1',
  hexadecimal: 'hexadecimal',
  f: '0 to 9 and A to F',
  saisissezNombre: (nom) => `Enter a ${nom} number.`,
  nombreChiffresAutorises: (valeur, nom, chiffres) =>
    `“${valeur}” is not a ${nom} number (allowed digits: ${chiffres}).`,
  octetPlein: 'Full octet 255',
  binaire2: 'Binary 11000000',
  hexadecimalC0a8: 'Hexadecimal C0A8',
  prefixeCidr: 'CIDR prefix',
  masque: 'Subnet mask',
  masqueInverseWildcard: 'Wildcard mask',
  binaire3: 'Binary',
  nombreAdresses: 'Total addresses',
  masque2: 'Mask 255.255.240.0',
  prefixe: 'Prefix /30',
  entierDecimal: 'Decimal integer',
  hexadecimal2: 'Hexadecimal',
  diffusion: 'Broadcast 255.255.255.255',
};

/** Textes dans la langue de la page. */
export const textes = dictionnaire(fr, en);
