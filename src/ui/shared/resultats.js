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
 * Bouton qui copie une valeur dans le presse-papiers et l'annonce aux lecteurs d'écran.
 * @param {string | (() => string)} valeur texte à copier, ou fonction appelée au moment du clic
 * @param {string} libelle ce qui est copié (pour le nom accessible du bouton)
 * @param {string} [texte] texte visible du bouton
 */
export function boutonCopier(valeur, libelle, texte = 'Copier') {
  const attributs = { type: 'button', class: 'copier' };
  const bouton = creer(
    'button',
    texte === 'Copier' ? { ...attributs, 'aria-label': `Copier : ${libelle}` } : attributs,
    texte,
  );
  bouton.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(typeof valeur === 'function' ? valeur() : valeur);
      bouton.textContent = 'Copié ✓';
    } catch {
      bouton.textContent = 'Échec';
    }
    setTimeout(() => {
      bouton.textContent = texte;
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

/** @typedef {HTMLInputElement | HTMLTextAreaElement} Champ */

/**
 * Variante de gestionSaisie pour un calcul qui lit plusieurs champs.
 * `lire(champ, fn)` exécute une lecture et, si elle échoue, retient le champ fautif :
 * seul celui-ci est marqué aria-invalid. Aucune erreur n'est affichée tant que tous les champs
 * sont vides.
 * @param {Champ[]} champs
 * @param {HTMLElement} zoneErreur doit porter aria-live="polite"
 * @param {HTMLElement} zoneResultat masquée tant que la saisie est invalide
 */
export function gestionSaisieMultiple(champs, zoneErreur, zoneResultat) {
  /** @type {WeakMap<Error, Champ>} */
  const fautifs = new WeakMap();
  for (const champ of champs) {
    champ.setAttribute(
      'aria-describedby',
      [champ.getAttribute('aria-describedby'), zoneErreur.id].filter(Boolean).join(' '),
    );
  }
  return {
    /**
     * @template T
     * @param {Champ} champ
     * @param {() => T} lecture
     * @returns {T}
     */
    lire(champ, lecture) {
      try {
        return lecture();
      } catch (erreur) {
        if (erreur instanceof ErreurSaisie) fautifs.set(erreur, champ);
        throw erreur;
      }
    },
    /** @param {() => void} calcul */
    executer(calcul) {
      for (const champ of champs) champ.removeAttribute('aria-invalid');
      try {
        calcul();
        zoneErreur.textContent = '';
        zoneResultat.hidden = false;
      } catch (erreur) {
        if (!(erreur instanceof ErreurSaisie)) throw erreur;
        const toutVide = champs.every((c) => c.value.trim() === '');
        zoneErreur.textContent = toutVide ? '' : erreur.message;
        const champ = fautifs.get(erreur);
        if (champ && !toutVide) champ.setAttribute('aria-invalid', 'true');
        zoneResultat.hidden = true;
      }
    },
  };
}

/**
 * Propose un texte au téléchargement sous forme de fichier.
 * @param {string} contenu
 * @param {string} nomFichier
 * @param {string} type type MIME
 */
export function telecharger(contenu, nomFichier, type) {
  const url = URL.createObjectURL(new Blob([contenu], { type }));
  const lien = creer('a', { href: url, download: nomFichier });
  document.body.append(lien);
  lien.click();
  lien.remove();
  // Laisse au navigateur le temps de démarrer le téléchargement avant de libérer l'URL.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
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
