/** Fiche des ports TCP et UDP : filtre et compteur. */

import { dictionnaire } from './index.js';

/** @typedef {import('./index.js').Valeur} Valeur */

const fr = {
  protocolesTableauAffiches: (/** @type {Valeur} */ total) => `Les ${total} protocoles du tableau sont affichés.`,
  aucunProtocoleCorrespond: (/** @type {Valeur} */ total) => `Aucun protocole ne correspond, sur ${total}.`,
  protocole: (/** @type {Valeur} */ affichees, /** @type {Valeur} */ s, /** @type {Valeur} */ total) =>
    `${affichees} protocole${s} sur ${total}.`,
};

/** @type {typeof fr} */
const en = {
  protocolesTableauAffiches: (total) => `All ${total} protocols in the table are shown.`,
  aucunProtocoleCorrespond: (total) => `No protocol matches, out of ${total}.`,
  protocole: (affichees, s, total) => `${affichees} protocol${s} out of ${total}.`,
};

/** Textes dans la langue de la page. */
export const textes = dictionnaire(fr, en);
