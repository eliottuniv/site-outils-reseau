/** Partage d’une saisie par l’URL. */

import { dictionnaire } from './index.js';

const fr = {
  saisieTropLongueEtre: 'Saisie trop longue pour être partagée par un lien.',
  lienConserveSaisies: 'Le lien conserve vos saisies.',
  copierLien: 'Copier le lien',
  lienVersResultat: 'Lien vers ce résultat',
};

/** @type {typeof fr} */
const en = {
  saisieTropLongueEtre: 'Input too long to be shared as a link.',
  lienConserveSaisies: 'The link keeps what you typed.',
  copierLien: 'Copy link',
  lienVersResultat: 'Link to this result',
};

/** Textes dans la langue de la page. */
export const textes = dictionnaire(fr, en);
