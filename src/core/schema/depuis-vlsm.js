/**
 * Passage d'un découpage VLSM au schéma réseau. Module à part, sans le dessin : la page VLSM n'a
 * besoin que de ces lignes pour construire son lien « Dessiner le schéma de ce plan ».
 */

import { tr } from '../../i18n/index.js';
import { ErreurSaisie, formatIPv4 } from '../ipv4/index.js';

/** Nombre maximal de sous-réseaux sur un schéma : au-delà, il ne se lit plus d'un coup d'œil. */
export const MAX_SOUS_RESEAUX = 24;

/**
 * Lignes à coller dans le schéma, tirées d'un découpage VLSM : « Nom ; VLAN 10 ; réseau/préfixe »,
 * VLAN numérotés de 10 en 10 dans l'ordre du découpage.
 * @param {import('../vlsm.js').ResultatVLSM} resultat
 * @returns {string}
 * @throws {ErreurSaisie} si le découpage compte plus de MAX_SOUS_RESEAUX sous-réseaux
 */
export function lignesDepuisVLSM(resultat) {
  if (resultat.sousReseaux.length > MAX_SOUS_RESEAUX) {
    throw new ErreurSaisie(
      tr(
        `Le schéma accepte ${MAX_SOUS_RESEAUX} sous-réseaux au plus : ce découpage en compte ${resultat.sousReseaux.length}.`,
        `The diagram accepts at most ${MAX_SOUS_RESEAUX} subnets: this plan has ${resultat.sousReseaux.length}.`,
      ),
    );
  }
  return resultat.sousReseaux
    .map((s, i) => `${s.nom.replace(/[;|\t]/g, ',')} ; VLAN ${(i + 1) * 10} ; ${formatIPv4(s.reseau)}/${s.prefixe}`)
    .join('\n');
}
