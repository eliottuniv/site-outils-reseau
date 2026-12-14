/** Textes communs à plusieurs pages : en-tête, thème, langue, service worker. */

import { dictionnaire } from './index.js';

const fr = {
  themeSombre: 'Thème sombre',
  passerThemeClair: 'Passer au thème clair',
  passerThemeSombre: 'Passer au thème sombre',
};

/** @type {typeof fr} */
const en = {
  themeSombre: 'Dark theme',
  passerThemeClair: 'Switch to light theme',
  passerThemeSombre: 'Switch to dark theme',
};

/** Textes dans la langue de la page. */
export const textes = dictionnaire(fr, en);
