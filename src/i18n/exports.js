/** Exports en tableau (CSV, Markdown). */

import { dictionnaire } from './index.js';

const fr = {
  texte: ';',
};

/** @type {typeof fr} */
const en = {
  texte: ',',
};

/** Textes dans la langue de la page. */
export const textes = dictionnaire(fr, en);
