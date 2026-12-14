/**
 * Ligne de chiffres colorés : les 32 bits d'une adresse IPv4, ou les 32 chiffres hexadécimaux d'une
 * adresse IPv6, partagés entre partie réseau et partie hôte. Utilisée par le calculateur de
 * sous-réseau et par les corrections de l'entraînement.
 */

import { tr } from '../../i18n/index.js';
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
  { groupe = 8, separateur = '.', unite = 'bits', nomSeparateur = tr('point', 'dot') } = {},
) {
  // role="img" : un paragraphe ne peut pas porter d'aria-label, une image si.
  const ligne = creer('div', { class: 'ligne-binaire', role: 'img' });
  // Chiffres séparés par des espaces : sinon « 11000000 » serait lu « onze millions ».
  const groupes = (chiffres.match(new RegExp(`.{1,${groupe}}`, 'g')) ?? []).map((g) => [...g].join(' '));
  const [singulier, pluriel] = unite === 'bits' ? ['bit', 'bits'] : [tr('chiffre', 'digit'), tr('chiffres', 'digits')];
  let partieReseau = '';
  if (coupure === 0)
    partieReseau = tr(` Aucun ${singulier} ne forme la partie réseau.`, ` No ${singulier} is in the network part.`);
  else if (coupure === 1)
    partieReseau = tr(
      ` Le premier ${singulier} forme la partie réseau.`,
      ` The first ${singulier} is the network part.`,
    );
  else if (coupure !== null)
    partieReseau = tr(
      ` Les ${coupure} premiers ${pluriel} forment la partie réseau.`,
      ` The first ${coupure} ${pluriel} are the network part.`,
    );
  ligne.setAttribute(
    'aria-label',
    `${libelle}${tr(' : ', ': ')}${groupes.join(`, ${nomSeparateur}, `)}.${partieReseau}`,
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
