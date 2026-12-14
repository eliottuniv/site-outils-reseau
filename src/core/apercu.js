/**
 * Aperçu du calculateur de sous-réseau sur l'accueil : les valeurs clés d'une saisie, formatées dans la
 * langue demandée. Écrit au build dans le HTML, puis recalculé à chaque frappe dans le navigateur.
 */

import { calculerSousReseau, formatIPv4, parseAdresseEtMasque } from './ipv4/index.js';

/** @typedef {'reseau' | 'masque' | 'premier' | 'dernier' | 'diffusion' | 'hotes'} CleApercu */

/**
 * @param {string} saisie adresse et masque (« 192.168.1.10/24 »)
 * @param {string} locale locale des nombres (fr-FR, en-US)
 * @returns {[CleApercu, string][]}
 * @throws {import('./ipv4/index.js').ErreurSaisie} si la saisie n'est pas une adresse et un masque
 */
export function valeursApercu(saisie, locale) {
  const { adresse, prefixe } = parseAdresseEtMasque(saisie);
  const r = calculerSousReseau(adresse, prefixe);
  return [
    ['reseau', `${formatIPv4(r.reseau)}/${r.prefixe}`],
    ['masque', formatIPv4(r.masque)],
    ['premier', formatIPv4(r.premierHote)],
    ['dernier', formatIPv4(r.dernierHote)],
    // /31 et /32 n'ont pas d'adresse de diffusion.
    ['diffusion', r.broadcast === null ? '—' : formatIPv4(r.broadcast)],
    ['hotes', r.nbHotes.toLocaleString(locale)],
  ];
}

/** Saisie de l'aperçu au chargement de l'accueil (valeur du champ dans le HTML). */
export const SAISIE_APERCU = '192.168.1.10/24';
