/**
 * Annonces aux lecteurs d'écran (copie réussie, résultat recalculé) : une zone aria-live invisible, ajoutée
 * à la page au premier message.
 */

import { creer } from './dom.js';

/** @type {HTMLElement | null} */
let zone = null;

/**
 * Annonce un message sans l'afficher. Vider puis remplir au tour suivant : un message identique au précédent
 * est ainsi relu.
 * @param {string} message
 */
export function annoncer(message) {
  if (!zone) {
    zone = creer('p', { class: 'visuellement-cache', 'aria-live': 'polite', role: 'status' });
    (document.getElementById('entete') ?? document.body).append(zone);
  }
  const cible = zone;
  cible.textContent = '';
  setTimeout(() => {
    cible.textContent = message;
  }, 50);
}
