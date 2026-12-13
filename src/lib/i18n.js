/**
 * Langue des textes produits par le code (résultats, erreurs, exports, corrections) : français ou anglais.
 *
 * Chaque texte est écrit dans les deux langues à l'endroit où il sert : `tr('Adresse réseau', 'Network
 * address')`. Les deux versions restent côte à côte, avec leurs propres accords et pluriels, et le choix se
 * fait à l'appel : un même module sert les pages françaises et les pages anglaises (/en/).
 *
 * La langue vient de l'attribut lang de la page (<html lang="en">), lu une fois au chargement : les pages
 * anglaises sont des fichiers distincts, il n'y a jamais de bascule sans rechargement. Sous Node (tests,
 * build), il n'y a pas de document : la langue est le français, sauf appel à definirLangue.
 *
 * Aucun texte traduit n'est calculé au chargement d'un module : tr est toujours appelée dans une fonction,
 * si bien que definirLangue suffit pour tester un module en anglais.
 */

/** @typedef {'fr' | 'en'} Langue */

/** Langues du site, la langue par défaut (x-default) en premier. @type {readonly Langue[]} */
export const LANGUES = ['fr', 'en'];

/** @returns {Langue} */
const langueDuDocument = () => (globalThis.document?.documentElement?.lang?.startsWith('en') ? 'en' : 'fr');

/** @type {Langue} */
let courante = langueDuDocument();

/** Langue des textes produits. */
export const langue = () => courante;

/**
 * Change la langue des textes produits (tests ; le site la lit dans la page).
 * @param {Langue} nouvelle
 */
export function definirLangue(nouvelle) {
  courante = nouvelle;
}

/**
 * Texte dans la langue courante.
 * @param {string} fr
 * @param {string} en
 */
export const tr = (fr, en) => (courante === 'en' ? en : fr);

/** Locale des nombres et des dates : espace fine et virgule en français, virgule et point en anglais. */
export const locale = () => (courante === 'en' ? 'en-US' : 'fr-FR');

/**
 * Nombre écrit à la manière de la langue courante (« 16 777 216 » ou « 16,777,216 »).
 * @param {number | bigint} n
 * @param {Intl.NumberFormatOptions} [options] pour un number seulement (décimales…)
 */
export const nombre = (n, options) =>
  typeof n === 'bigint' ? n.toLocaleString(locale()) : n.toLocaleString(locale(), options);

/**
 * Accord d'un nom avec un nombre, selon la langue : en français, 0 et 1 sont au singulier ; en anglais,
 * seul 1 l'est (« 0 hôte », mais « 0 hosts »).
 * @param {number | bigint} n
 */
export const auPluriel = (n) => (courante === 'en' ? n !== 1 && n !== 1n : n > 1);

/**
 * Nombre suivi de son nom accordé : « 1 réseau », « 3 réseaux », « 0 networks ».
 * @param {number} n
 * @param {[string, string]} fr singulier et pluriel français
 * @param {[string, string]} en singulier et pluriel anglais
 */
export const compte = (n, fr, en) => `${nombre(n)} ${(courante === 'en' ? en : fr)[auPluriel(n) ? 1 : 0]}`;
