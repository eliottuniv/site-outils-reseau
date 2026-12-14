/**
 * Affichage des résultats et des erreurs de saisie, communs aux outils.
 */

import { ErreurSaisie } from '../../core/ipv4/index.js';
import { tr } from '../../i18n/index.js';
import { annoncer, creer } from '../../pages/commun.js';
import { icone } from './icones.js';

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
 * Bouton qui copie une valeur dans le presse-papiers. Retour visuel : l'icône devient une coche
 * et une infobulle « Copié ! » apparaît ; le résultat est aussi annoncé aux lecteurs d'écran.
 * @param {string | (() => string)} valeur texte à copier, ou fonction appelée au moment du clic
 * @param {string} libelle ce qui est copié (pour le nom accessible du bouton)
 * @param {string} [texte] texte visible ; sans texte, le bouton n'affiche qu'une icône
 */
export function boutonCopier(valeur, libelle, texte) {
  const bouton = creer('button', {
    type: 'button',
    class: texte ? 'copier' : 'copier icone-seule',
    'data-infobulle': tr('Copier', 'Copy'),
  });
  if (!texte) bouton.setAttribute('aria-label', tr(`Copier : ${libelle}`, `Copy: ${libelle}`));
  const icones = creer('span', { class: 'copier-icones' });
  icones.append(icone('copier', 'icone icone-copier'), icone('valide', 'icone icone-valide'));
  bouton.append(icones);
  if (texte) bouton.append(creer('span', {}, texte));

  // Échap masque l'infobulle sans déplacer le focus (WCAG 1.4.13) ; elle revient au prochain survol ou focus.
  bouton.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') bouton.dataset.masquee = '';
  });
  for (const evenement of ['blur', 'pointerleave']) {
    bouton.addEventListener(evenement, () => {
      delete bouton.dataset.masquee;
    });
  }

  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let minuteur;
  bouton.addEventListener('click', async () => {
    clearTimeout(minuteur);
    delete bouton.dataset.masquee;
    try {
      await navigator.clipboard.writeText(typeof valeur === 'function' ? valeur() : valeur);
      bouton.dataset.etat = 'copie';
      bouton.dataset.infobulle = tr('Copié !', 'Copied!');
      annoncer(tr(`${libelle} copié dans le presse-papiers.`, `${libelle} copied to the clipboard.`));
    } catch (erreur) {
      // Une ErreurSaisie (ex. lien trop long) porte un message destiné à l'utilisateur.
      const message = erreur instanceof ErreurSaisie ? erreur.message : tr('La copie a échoué.', 'Copy failed.');
      bouton.dataset.etat = 'echec';
      bouton.dataset.infobulle = erreur instanceof ErreurSaisie ? message : tr('Échec de la copie', 'Copy failed');
      annoncer(message);
    }
    minuteur = setTimeout(
      () => {
        delete bouton.dataset.etat;
        bouton.dataset.infobulle = tr('Copier', 'Copy');
      },
      bouton.dataset.etat === 'echec' ? 4000 : 1600,
    );
  });
  return bouton;
}

/** Délai avant d'afficher une erreur : une saisie en cours (« 10.0. ») n'est pas annoncée à chaque frappe. */
export const DELAI_ERREUR = 500;

/**
 * Affichage différé des erreurs : le message et aria-invalid n'apparaissent qu'après une pause
 * de DELAI_ERREUR dans la frappe ; une saisie redevenue valide efface tout immédiatement.
 * @param {HTMLElement} zoneErreur
 * @param {Champ[]} champs
 */
function signalement(zoneErreur, champs) {
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let minuteur;
  // Au chargement (ex. lien partagé avec une valeur invalide), rien n'est en cours de frappe :
  // la première erreur est affichée sans attendre.
  let premier = true;
  const effacer = () => {
    premier = false;
    clearTimeout(minuteur);
    zoneErreur.textContent = '';
    for (const c of champs) c.removeAttribute('aria-invalid');
  };
  return {
    effacer,
    /**
     * @param {string} message
     * @param {Champ | undefined} fautif champ à marquer invalide
     */
    signaler(message, fautif) {
      clearTimeout(minuteur);
      const delai = premier ? 0 : DELAI_ERREUR;
      premier = false;
      minuteur = setTimeout(() => {
        zoneErreur.textContent = message;
        for (const c of champs) {
          if (c === fautif) c.setAttribute('aria-invalid', 'true');
          else c.removeAttribute('aria-invalid');
        }
      }, delai);
    },
  };
}

/**
 * Relie un champ à sa zone d'erreur et renvoie une fonction qui exécute un calcul :
 * en cas d'ErreurSaisie, le message est affiché (après une pause dans la frappe) et le champ marqué invalide.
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
  const erreurs = signalement(zoneErreur, [champ]);
  return (calcul) => {
    try {
      calcul();
      erreurs.effacer();
      zoneResultat.hidden = false;
    } catch (erreur) {
      if (!(erreur instanceof ErreurSaisie)) throw erreur;
      // Pas d'erreur affichée pour un champ vide : l'utilisateur n'a encore rien saisi.
      if (champ.value.trim() === '') erreurs.effacer();
      else erreurs.signaler(erreur.message, champ);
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
  const erreurs = signalement(zoneErreur, champs);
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
      try {
        calcul();
        erreurs.effacer();
        zoneResultat.hidden = false;
      } catch (erreur) {
        if (!(erreur instanceof ErreurSaisie)) throw erreur;
        if (champs.every((c) => c.value.trim() === '')) erreurs.effacer();
        else erreurs.signaler(erreur.message, fautifs.get(erreur));
        zoneResultat.hidden = true;
      }
    },
  };
}

/**
 * Propose un contenu (texte ou image déjà produite) au téléchargement sous forme de fichier.
 * @param {string | Blob} contenu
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

/**
 * Délai avant d'annoncer les conclusions d'un outil aux lecteurs d'écran : le calcul suit chaque
 * frappe, l'annonce attend une pause pour ne pas interrompre la saisie.
 */
export const DELAI_ANNONCE = 1000;

/**
 * Annonce différée des conclusions d'un outil (verdicts) : après une pause de DELAI_ANNONCE dans la
 * frappe, et seulement si elles ont changé depuis la dernière annonce. Rien n'est annoncé au
 * premier calcul réussi du chargement, où la page est lue en entier.
 */
export function annonceDifferee() {
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let minuteur;
  /** @type {string | null} dernières conclusions annoncées ; null avant le premier calcul */
  let derniere = null;
  return {
    /** @param {string} message conclusions actuelles */
    programmer(message) {
      clearTimeout(minuteur);
      if (derniere === null) {
        derniere = message;
        return;
      }
      minuteur = setTimeout(() => {
        if (message === derniere) return;
        derniere = message;
        annoncer(message);
      }, DELAI_ANNONCE);
    },
    /** Annule l'annonce en attente : une nouvelle saisie peut la rendre fausse (ex. erreur). */
    annuler() {
      clearTimeout(minuteur);
    },
    /**
     * À appeler quand la saisie est invalide (résultat masqué) : le prochain résultat sera annoncé,
     * même s'il est identique au précédent, et même si la page s'est ouverte sur une erreur
     * (lien partagé invalide) : ce n'est plus le chargement.
     */
    invalider() {
      clearTimeout(minuteur);
      derniere = '';
    },
  };
}
