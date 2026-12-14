/** Appels aux services en ligne : erreurs de réseau et délais. */

import { dictionnaire } from './index.js';

/** @typedef {import('./index.js').Valeur} Valeur */

const fr = {
  reponse: (/** @type {Valeur} */ valeur) => `Pas de réponse en ${valeur} s.`,
  requeteAnnulee: 'Requête annulée.',
  serviceInjoignable: 'Le service est injoignable.',
  serviceReponduCode: (/** @type {Valeur} */ status) => `Le service a répondu avec le code ${status}.`,
  serviceRenvoyeReponseIllisible: 'Le service a renvoyé une réponse illisible.',
};

/** @type {typeof fr} */
const en = {
  reponse: (valeur) => `No response within ${valeur} s.`,
  requeteAnnulee: 'Request aborted.',
  serviceInjoignable: 'The service cannot be reached.',
  serviceReponduCode: (status) => `The service answered with status code ${status}.`,
  serviceRenvoyeReponseIllisible: 'The service returned an unreadable response.',
};

/** Textes dans la langue de la page. */
export const textes = dictionnaire(fr, en);
