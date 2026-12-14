/**
 * Conversions de bases et de masques. Logique pure, sans accès au DOM.
 */

import { tr } from '../i18n/index.js';
import { ErreurSaisie, enBinairePointe, formatIPv4, parseIPv4, parseMasque, prefixeVersMasque } from './ipv4/index.js';

/** @typedef {'dec' | 'bin' | 'hex'} Base */

const BASES = {
  dec: { motif: /^\d+$/, prefixe: '' },
  bin: { motif: /^(0b)?[01]+$/i, prefixe: '0b' },
  hex: { motif: /^(0x)?[0-9a-f]+$/i, prefixe: '0x' },
};

/**
 * Nom d'une base et chiffres qu'elle autorise, dans la langue de la page.
 * @param {Base} base
 */
const textesBase = (base) =>
  ({
    dec: { nom: tr('décimal', 'decimal'), chiffres: tr('0 à 9', '0 to 9') },
    bin: { nom: tr('binaire', 'binary'), chiffres: tr('0 et 1', '0 and 1') },
    hex: { nom: tr('hexadécimal', 'hexadecimal'), chiffres: tr('0 à 9 et A à F', '0 to 9 and A to F') },
  })[base];

/**
 * Lit un entier positif dans la base indiquée. Les espaces et `_` servent de séparateurs
 * visuels et sont ignorés (`1100 0000`, `FF_FF`). Les préfixes `0b` et `0x` sont acceptés.
 * BigInt permet de convertir des nombres de toute taille.
 * @param {string} texte
 * @param {Base} base
 * @returns {bigint}
 */
export function parseNombre(texte, base) {
  const { motif, prefixe } = BASES[base];
  const { nom, chiffres } = textesBase(base);
  const propre = texte.replace(/[\s_]/g, '');
  if (propre === '') {
    throw new ErreurSaisie(tr(`Saisissez un nombre en ${nom}.`, `Enter a ${nom} number.`));
  }
  if (!motif.test(propre)) {
    throw new ErreurSaisie(
      tr(
        `« ${texte.trim()} » n'est pas un nombre ${nom} (chiffres autorisés : ${chiffres}).`,
        `“${texte.trim()}” is not a ${nom} number (allowed digits: ${chiffres}).`,
      ),
    );
  }
  const chiffresSeuls = prefixe ? propre.replace(new RegExp(`^${prefixe}`, 'i'), '') : propre;
  return BigInt(`${prefixe}${chiffresSeuls}`);
}

/**
 * Écrit un entier dans les trois bases. Le binaire est complété à un multiple de 8 bits
 * et groupé par octet ; l'hexadécimal est en majuscules, complété à un nombre pair de chiffres.
 * @param {bigint} valeur
 * @returns {{ dec: string, bin: string, hex: string }}
 */
export function versToutesBases(valeur) {
  const bin = valeur.toString(2);
  const binComplet = bin.padStart(Math.ceil(bin.length / 8) * 8, '0');
  const hex = valeur.toString(16).toUpperCase();
  return {
    dec: valeur.toString(10),
    bin: binComplet.match(/.{8}/g)?.join(' ') ?? binComplet,
    hex: hex.padStart(hex.length + (hex.length % 2), '0'),
  };
}

/**
 * Convertit un nombre saisi dans une base vers les trois bases.
 * @param {string} texte
 * @param {Base} base
 */
export function convertirNombre(texte, base) {
  return versToutesBases(parseNombre(texte, base));
}

/**
 * Toutes les écritures d'un masque saisi en préfixe (`/24`, `24`) ou en décimal pointé.
 * @param {string} texte
 */
export function convertirMasque(texte) {
  const prefixe = parseMasque(texte.trim());
  const masque = prefixeVersMasque(prefixe);
  const wildcard = ~masque >>> 0;
  return {
    prefixe: `/${prefixe}`,
    masque: formatIPv4(masque),
    wildcard: formatIPv4(wildcard),
    binaire: enBinairePointe(masque),
    nbAdresses: 2 ** (32 - prefixe),
  };
}

/**
 * Une adresse IPv4 sous forme d'entier, d'hexadécimal et de binaire.
 * @param {string} texte
 */
export function convertirAdresse(texte) {
  const valeur = parseIPv4(texte.trim());
  return {
    decimal: String(valeur),
    hex: `0x${valeur.toString(16).toUpperCase().padStart(8, '0')}`,
    binaire: enBinairePointe(valeur),
  };
}
