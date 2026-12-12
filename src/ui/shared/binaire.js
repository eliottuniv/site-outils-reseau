/**
 * Ligne de chiffres colorés : les 32 bits d'une adresse IPv4, ou les 32 chiffres hexadécimaux d'une
 * adresse IPv6, partagés entre partie réseau et partie hôte. Utilisée par le calculateur de
 * sous-réseau et par les corrections de l'entraînement.
 */

import { creer } from './layout.js';

/**
 * @typedef {object} OptionsLigne
 * @property {number} [groupe] chiffres par groupe (8 pour les octets, 4 pour les groupes IPv6)
 * @property {string} [separateur] affiché entre deux groupes
 * @property {string} [unite] nom d'un chiffre pour les lecteurs d'écran (« bits », « chiffres »)
 * @property {string} [nomSeparateur] lecture du séparateur (« point », « deux-points »)
 */

/**
 * Une ligne de chiffres : les `coupure` premiers forment la partie réseau, les suivants la partie
 * hôte ; sans coupure (null), les chiffres ne sont pas colorés. Les lecteurs d'écran lisent une
 * description textuelle à la place des chiffres.
 * @param {string} libelle
 * @param {string} chiffres
 * @param {number | null} coupure
 * @param {OptionsLigne} [options]
 */
export function ligneChiffres(
  libelle,
  chiffres,
  coupure,
  { groupe = 8, separateur = '.', unite = 'bits', nomSeparateur = 'point' } = {},
) {
  // role="img" : un paragraphe ne peut pas porter d'aria-label, une image si.
  const ligne = creer('div', { class: 'ligne-binaire', role: 'img' });
  // Chiffres séparés par des espaces : sinon « 11000000 » serait lu « onze millions ».
  const groupes = (chiffres.match(new RegExp(`.{1,${groupe}}`, 'g')) ?? []).map((g) => [...g].join(' '));
  const singulier = unite === 'bits' ? 'bit' : 'chiffre';
  let partieReseau = '';
  if (coupure === 0) partieReseau = ` Aucun ${singulier} ne forme la partie réseau.`;
  else if (coupure === 1) partieReseau = ` Le premier ${singulier} forme la partie réseau.`;
  else if (coupure !== null) partieReseau = ` Les ${coupure} premiers ${unite} forment la partie réseau.`;
  ligne.setAttribute('aria-label', `${libelle} : ${groupes.join(`, ${nomSeparateur}, `)}.${partieReseau}`);

  ligne.append(creer('span', { class: 'libelle', 'aria-hidden': 'true' }, libelle));
  const zone = creer('span', { class: 'bits mono', 'aria-hidden': 'true' });
  [...chiffres].forEach((chiffre, i) => {
    if (i > 0 && i % groupe === 0) zone.append(creer('span', { class: 'point' }, separateur));
    const classe = coupure === null ? 'neutre' : i < coupure ? 'reseau' : 'hote';
    zone.append(creer('span', { class: classe }, chiffre));
  });
  ligne.append(zone);
  return ligne;
}
