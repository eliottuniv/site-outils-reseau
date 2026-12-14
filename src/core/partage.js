/**
 * Partage par URL : conversion entre l'état des champs d'un outil et les paramètres de l'URL.
 * Logique pure, sans DOM : la synchronisation avec la page est dans src/pages/partage-url.js.
 *
 * Seules les clés connues sont lues, et seules les valeurs qui diffèrent de la valeur par défaut
 * sont écrites : un lien reste court et ne contient que ce que l'utilisateur a changé.
 */

import { tr } from '../i18n/index.js';
import { ErreurSaisie } from './ipv4/index.js';

/**
 * Longueur maximale de la chaîne de requête encodée (« ?… »). Au-delà, certains serveurs
 * (dont GitHub Pages) répondent « 414 URI Too Long ». Un état plus long n'est pas partagé :
 * un lien tronqué donnerait silencieusement un autre résultat que celui affiché.
 */
export const LONGUEUR_MAX = 6000;

/**
 * Lit dans une chaîne de requête (`?ip=10.0.0.0/8`) les valeurs des clés attendues.
 * Les clés inconnues et les clés répétées au-delà de la première sont ignorées ; une requête
 * plus longue que LONGUEUR_MAX est ignorée entièrement.
 * @param {string} recherche partie « search » de l'URL, avec ou sans « ? »
 * @param {readonly string[]} cles clés reconnues par l'outil
 * @returns {Map<string, string>} valeurs trouvées, dans l'ordre de `cles`
 */
export function lireEtat(recherche, cles) {
  /** @type {Map<string, string>} */
  const etat = new Map();
  if (recherche.replace(/^\?/, '').length > LONGUEUR_MAX) return etat;
  const parametres = new URLSearchParams(recherche);
  for (const cle of cles) {
    const valeur = parametres.get(cle);
    if (valeur !== null) etat.set(cle, valeur);
  }
  return etat;
}

/**
 * Construit la chaîne de requête d'un état : une valeur égale à sa valeur par défaut est omise ;
 * une clé sans valeur par défaut est toujours écrite, même vide.
 * @param {Iterable<[string, string]>} valeurs paires clé → valeur, dans l'ordre voulu dans l'URL
 * @param {ReadonlyMap<string, string>} defauts valeurs par défaut des champs
 * @returns {string} « ?cle=valeur&… », ou chaîne vide si tout est par défaut
 * @throws {ErreurSaisie} si la requête encodée dépasse LONGUEUR_MAX
 */
export function ecrireEtat(valeurs, defauts) {
  const parametres = new URLSearchParams();
  for (const [cle, valeur] of valeurs) {
    if (valeur !== defauts.get(cle)) parametres.append(cle, valeur);
  }
  const texte = parametres.toString();
  if (texte.length > LONGUEUR_MAX) {
    throw new ErreurSaisie(
      tr('Saisie trop longue pour être partagée par un lien.', 'Input too long to be shared as a link.'),
    );
  }
  return texte ? `?${texte}` : '';
}

/** Valeur d'une case à cocher dans l'URL. */
export const COCHE = '1';
