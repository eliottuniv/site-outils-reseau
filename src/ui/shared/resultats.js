/**
 * Affichage des résultats et des erreurs de saisie, communs aux outils.
 */

import { ErreurSaisie } from '../../lib/ipv4.js';
import { creer } from './layout.js';

/**
 * @typedef {object} Ligne
 * @property {string} libelle
 * @property {string} valeur
 * @property {boolean} [copiable] bouton « Copier » (vrai par défaut)
 * @property {boolean} [mono] police à chasse fixe (vrai par défaut)
 */

/**
 * Remplit le <tbody> d'un tableau de résultats : une ligne par valeur, avec un bouton « Copier ».
 * @param {HTMLTableSectionElement} corps
 * @param {Ligne[]} lignes
 */
export function afficherLignes(corps, lignes) {
  corps.replaceChildren(
    ...lignes.map(({ libelle, valeur, copiable = true, mono = true }) => {
      const tr = creer('tr');
      const td = creer('td', mono ? { class: 'mono' } : {}, valeur);
      const tdAction = creer('td', { class: 'action' });
      if (copiable) tdAction.append(boutonCopier(valeur, libelle));
      tr.append(creer('th', { scope: 'row' }, libelle), td, tdAction);
      return tr;
    }),
  );
}

/**
 * Bouton qui copie `valeur` dans le presse-papiers et l'annonce aux lecteurs d'écran.
 * @param {string} valeur
 * @param {string} libelle
 */
export function boutonCopier(valeur, libelle) {
  const bouton = creer('button', { type: 'button', class: 'copier', 'aria-label': `Copier : ${libelle}` }, 'Copier');
  bouton.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(valeur);
      bouton.textContent = 'Copié ✓';
    } catch {
      bouton.textContent = 'Échec';
    }
    setTimeout(() => {
      bouton.textContent = 'Copier';
    }, 1500);
  });
  return bouton;
}

/**
 * Relie un champ à sa zone d'erreur et renvoie une fonction qui exécute un calcul :
 * en cas d'ErreurSaisie, le message est affiché et le champ marqué invalide.
 * La zone d'erreur doit porter aria-live="polite" pour être annoncée.
 * @param {HTMLInputElement} champ
 * @param {HTMLElement} zoneErreur
 * @param {HTMLElement} zoneResultat masquée tant que la saisie est invalide
 * @returns {(calcul: () => void) => void}
 */
export function gestionSaisie(champ, zoneErreur, zoneResultat) {
  champ.setAttribute(
    'aria-describedby',
    [champ.getAttribute('aria-describedby'), zoneErreur.id].filter(Boolean).join(' '),
  );
  return (calcul) => {
    try {
      calcul();
      zoneErreur.textContent = '';
      champ.removeAttribute('aria-invalid');
      zoneResultat.hidden = false;
    } catch (erreur) {
      if (!(erreur instanceof ErreurSaisie)) throw erreur;
      // Pas d'erreur affichée pour un champ vide : l'utilisateur n'a encore rien saisi.
      zoneErreur.textContent = champ.value.trim() === '' ? '' : erreur.message;
      champ.setAttribute('aria-invalid', String(champ.value.trim() !== ''));
      zoneResultat.hidden = true;
    }
  };
}

/**
 * Récupère un élément par son id, avec son type, ou lève une erreur explicite.
 * @template {HTMLElement} T
 * @param {string} id
 * @param {new () => T} type
 * @returns {T}
 */
export function element(id, type) {
  const el = document.getElementById(id);
  if (!(el instanceof type)) throw new Error(`Élément #${id} introuvable ou de mauvais type.`);
  return el;
}
