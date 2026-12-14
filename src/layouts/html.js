/**
 * Outils communs des mises en page : échappement et liens. Les mises en page sont des fonctions pures qui
 * renvoient du HTML, appelées au build par build/gabarit.js ; tout ce qu'elles écrivent est échappé.
 */

import { normaliserChemin } from '../catalogue/index.js';

/** @typedef {import('../i18n/index.js').Langue} Langue */

/** Échappe un texte pour le HTML (contenu ou attribut). @param {string} texte */
export const echapper = (texte) =>
  texte.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Lien vers une page : l'accueil d'une langue est servi à la racine de son dossier (« / », « /en/ »).
 * @param {string} base
 * @param {string} chemin
 */
export const lien = (base, chemin) => base + chemin.replace(/(^|\/)index\.html$/, '$1');

/** Accueil d'une langue. @param {Langue} langue */
export const accueilDe = (langue) => (langue === 'en' ? 'en/index.html' : 'index.html');

/** @param {string} chemin @param {string} courant */
export const estCourant = (chemin, courant) => normaliserChemin(chemin) === normaliserChemin(courant);

/** @param {string} chemin @param {string} courant */
export const ariaCurrent = (chemin, courant) => (estCourant(chemin, courant) ? ' aria-current="page"' : '');
