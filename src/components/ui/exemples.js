/**
 * Boutons d'exemples pré-remplis : un clic remplit les champs d'un formulaire, relance le calcul
 * et met à jour l'URL partageable, comme une saisie de l'utilisateur.
 */

import { textes } from '../../i18n/composants.js';
import { annoncer } from './annonce.js';
import { creer } from './dom.js';
import { icone } from './icones.js';

/** @typedef {HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement} Champ */

/**
 * @typedef {object} Exemple
 * @property {string} libelle texte du bouton
 * @property {[Champ, string | boolean][]} valeurs champ → valeur (booléen pour une case à cocher)
 */

/**
 * Ajoute une rangée de boutons d'exemples au début d'un formulaire.
 *
 * Toutes les valeurs sont écrites avant le premier événement : un formulaire à plusieurs champs
 * n'est jamais calculé dans un état intermédiaire (ex. nouveau réseau avec les anciens besoins).
 * Les événements `input` / `change` déclenchent les mêmes traitements qu'une frappe : calcul,
 * erreurs, annonces et réécriture de l'URL ; `synchroniserURL` réécrit ensuite l'URL sans délai.
 * @param {HTMLFormElement} formulaire
 * @param {Exemple[]} exemples
 * @param {() => void} synchroniserURL
 * @param {string} [intitule] texte placé devant les boutons
 */
export function ajouterExemples(formulaire, exemples, synchroniserURL, intitule = textes().exemples) {
  const zone = creer('div', { class: 'exemples', role: 'group' });
  const titre = creer('span', { class: 'exemples-titre', id: `${formulaire.id}-exemples` }, intitule);
  zone.setAttribute('aria-labelledby', titre.id);
  zone.append(titre);

  for (const { libelle, valeurs } of exemples) {
    const bouton = creer('button', { type: 'button', class: 'exemple' });
    bouton.append(icone('plus'), creer('span', {}, libelle));
    bouton.addEventListener('click', () => {
      for (const [champ, valeur] of valeurs) {
        if (typeof valeur === 'boolean') /** @type {HTMLInputElement} */ (champ).checked = valeur;
        else champ.value = valeur;
      }
      // Événement émis même si la valeur n'a pas changé : dans le convertisseur, il fait aussi du
      // champ de l'exemple la « source » écrite dans l'URL.
      for (const [champ, valeur] of valeurs) {
        champ.dispatchEvent(new Event(typeof valeur === 'boolean' ? 'change' : 'input', { bubbles: true }));
      }
      synchroniserURL();
      annoncer(textes().exempleCharge(libelle));
    });
    zone.append(bouton);
  }
  // Le build a réservé la place de la rangée (src/layouts/reserves.js) : le formulaire ne bouge pas.
  const reserve = formulaire.querySelector('.exemples[data-reserve]');
  if (reserve) reserve.replaceWith(zone);
  else formulaire.prepend(zone);
}
