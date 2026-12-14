/**
 * Langue des textes produits par le code (résultats, erreurs, exports, corrections) : français ou anglais.
 *
 * Les textes sont rangés par domaine dans ce dossier (vlsm.js, ipv6.js, commun.js…) : un objet `fr`, un
 * objet `en` de même forme, et leur accesseur `textes()`. Un texte qui insère des valeurs est une fonction
 * (`textes().ligneInvalide(n)`), avec ses propres accords dans chaque langue. Un même module sert les pages
 * françaises et les pages anglaises (/en/).
 *
 * La langue vient de l'attribut lang de la page (<html lang="en">), lu une fois au chargement : les pages
 * anglaises sont des fichiers distincts, il n'y a jamais de bascule sans rechargement. Sous Node (tests,
 * build), il n'y a pas de document : la langue est le français, sauf appel à definirLangue.
 *
 * Aucun texte traduit n'est lu au chargement d'un module : textes() est toujours appelée dans une fonction,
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
 * Dictionnaire d'un domaine : ses textes dans la langue de la page. La version anglaise est typée
 * `typeof fr`, si bien que tsc refuse une clé manquante ou une signature différente.
 * @template T
 * @param {T} fr
 * @param {T} en
 * @returns {(langue?: Langue) => T} textes de la langue de la page, ou de la langue demandée (build) ; à
 *   appeler au moment d'afficher, jamais au chargement d'un module
 */
export const dictionnaire =
  (fr, en) =>
  (langue = courante) =>
    langue === 'en' ? en : fr;

/** Valeur insérée dans un texte (nombre déjà formaté, adresse, nom saisi…). @typedef {string | number | bigint} Valeur */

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
 * @param {readonly string[]} formes singulier et pluriel, pris dans un dictionnaire
 */
export const compte = (n, formes) => `${nombre(n)} ${formes[auPluriel(n) ? 1 : 0]}`;
