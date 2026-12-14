/** Composants d’interface : résultats, copie, exemples, lignes binaires. */

import { dictionnaire } from './index.js';

/** @typedef {import('./index.js').Valeur} Valeur */

const fr = {
  copier: 'Copier',
  copier2: (/** @type {Valeur} */ libelle) => `Copier : ${libelle}`,
  copie: 'Copié !',
  copiePressePapiers: (/** @type {Valeur} */ libelle) => `${libelle} copié dans le presse-papiers.`,
  copieEchoue: 'La copie a échoué.',
  echecCopie: 'Échec de la copie',
  point: 'point',
  chiffre: 'chiffre',
  chiffres: 'chiffres',
  aucunFormePartieReseau: (/** @type {Valeur} */ singulier) => ` Aucun ${singulier} ne forme la partie réseau.`,
  premierFormePartieReseau: (/** @type {Valeur} */ singulier) => ` Le premier ${singulier} forme la partie réseau.`,
  premiersFormentPartieReseau: (/** @type {Valeur} */ coupure, /** @type {Valeur} */ pluriel) =>
    ` Les ${coupure} premiers ${pluriel} forment la partie réseau.`,
  texte: ' : ',
  exemples: 'Exemples :',
  exempleCharge: (/** @type {Valeur} */ libelle) => `Exemple chargé : ${libelle}.`,
};

/** @type {typeof fr} */
const en = {
  copier: 'Copy',
  copier2: (libelle) => `Copy: ${libelle}`,
  copie: 'Copied!',
  copiePressePapiers: (libelle) => `${libelle} copied to the clipboard.`,
  copieEchoue: 'Copy failed.',
  echecCopie: 'Copy failed',
  point: 'dot',
  chiffre: 'digit',
  chiffres: 'digits',
  aucunFormePartieReseau: (singulier) => ` No ${singulier} is in the network part.`,
  premierFormePartieReseau: (singulier) => ` The first ${singulier} is the network part.`,
  premiersFormentPartieReseau: (coupure, pluriel) => ` The first ${coupure} ${pluriel} are the network part.`,
  texte: ': ',
  exemples: 'Examples:',
  exempleCharge: (libelle) => `Example loaded: ${libelle}.`,
};

/** Textes dans la langue de la page. */
export const textes = dictionnaire(fr, en);
