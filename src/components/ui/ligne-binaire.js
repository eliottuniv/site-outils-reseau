/**
 * Ligne de chiffres colorés : les 32 bits d'une adresse IPv4, ou les 32 chiffres hexadécimaux d'une
 * adresse IPv6, partagés entre partie réseau et partie hôte. Utilisée par le calculateur de
 * sous-réseau et par les corrections de l'entraînement.
 */

import { textes } from '../../i18n/composants.js';
import { creer } from '../../pages/commun.js';

/**
 * @typedef {object} OptionsLigne
 * @property {number} [groupe] chiffres par groupe (8 pour les octets, 4 pour les groupes IPv6)
 * @property {string} [separateur] affiché entre deux groupes
 * @property {'bits' | 'chiffres'} [unite] nature des chiffres, lue par les lecteurs d'écran
 * @property {string} [nomSeparateur] lecture du séparateur (« point », « deux-points ») ; par défaut « point »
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
  { groupe = 8, separateur = '.', unite = 'bits', nomSeparateur = textes().point } = {},
) {
  // role="img" : un paragraphe ne peut pas porter d'aria-label, une image si.
  const ligne = creer('div', { class: 'ligne-binaire', role: 'img' });
  // Chiffres séparés par des espaces : sinon « 11000000 » serait lu « onze millions ».
  const groupes = (chiffres.match(new RegExp(`.{1,${groupe}}`, 'g')) ?? []).map((g) => [...g].join(' '));
  const [singulier, pluriel] = unite === 'bits' ? ['bit', 'bits'] : [textes().chiffre, textes().chiffres];
  let partieReseau = '';
  if (coupure === 0) partieReseau = textes().aucunFormePartieReseau(singulier);
  else if (coupure === 1) partieReseau = textes().premierFormePartieReseau(singulier);
  else if (coupure !== null) partieReseau = textes().premiersFormentPartieReseau(coupure, pluriel);
  ligne.setAttribute(
    'aria-label',
    `${libelle}${textes().texte}${groupes.join(`, ${nomSeparateur}, `)}.${partieReseau}`,
  );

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
