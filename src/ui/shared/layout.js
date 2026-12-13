/**
 * Comportement commun à toutes les pages : menu mobile, bascule de thème, choix de langue mémorisé, zone
 * d'annonces pour les lecteurs d'écran, service worker. L'en-tête, la navigation, le sélecteur de langue et
 * le pied de page sont écrits dans le HTML au build (scripts/gabarit.js) : ce module ne fait qu'y brancher
 * les boutons.
 */

import '../../styles/main.css';
import { tr } from '../../lib/i18n.js';

const BASE = import.meta.env.BASE_URL;

export { OUTILS, PAGES_INFO } from '../../lib/catalogue.js';

/**
 * Crée un élément avec ses attributs et son texte (jamais de HTML injecté).
 * @template {keyof HTMLElementTagNameMap} K
 * @param {K} balise
 * @param {Record<string, string>} [attributs]
 * @param {string} [texte]
 * @returns {HTMLElementTagNameMap[K]}
 */
export function creer(balise, attributs = {}, texte = '') {
  const el = document.createElement(balise);
  for (const [nom, valeur] of Object.entries(attributs)) el.setAttribute(nom, valeur);
  if (texte) el.textContent = texte;
  return el;
}

/** Vrai si l'utilisateur a demandé de réduire les animations. */
export const mouvementReduit = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Zone lue par les lecteurs d'écran pour les confirmations (copie…). */
const zoneAnnonce = creer('p', { class: 'visuellement-cache', 'aria-live': 'polite', role: 'status' });

/**
 * Annonce un message aux lecteurs d'écran sans l'afficher.
 * @param {string} message
 */
export function annoncer(message) {
  // Vider puis remplir au tour suivant : un message identique au précédent est ainsi relu.
  zoneAnnonce.textContent = '';
  setTimeout(() => {
    zoneAnnonce.textContent = message;
  }, 50);
}

/** Branche le menu mobile, les menus déroulants et le bouton de thème de l'en-tête, et y ajoute la zone d'annonces. */
function brancherEntete() {
  const entete = document.getElementById('entete');
  if (!entete) return;
  const menu = entete.querySelector('.bouton-menu');
  const theme = entete.querySelector('.bouton-theme');
  const deroulants = /** @type {HTMLDetailsElement[]} */ ([...entete.querySelectorAll('details.nav-menu')]);
  brancherDeroulants(deroulants);
  if (menu instanceof HTMLButtonElement) brancherMenu(entete, menu, deroulants);
  if (theme instanceof HTMLButtonElement) brancherTheme(theme);
  entete.append(zoneAnnonce);
}

/**
 * Liens du sélecteur de langue (en-tête et pied de page) : le choix est mémorisé au clic. Il n'entraîne
 * aucune redirection automatique : chaque page reste servie dans sa langue, aux visiteurs comme aux moteurs
 * de recherche, et le lien mène à la même page dans l'autre langue.
 */
function brancherLangues() {
  for (const lien of document.querySelectorAll('a[data-langue]')) {
    lien.addEventListener('click', () => {
      try {
        localStorage.setItem('langue', /** @type {HTMLElement} */ (lien).dataset.langue ?? '');
      } catch {
        // Stockage indisponible (navigation privée stricte) : le lien fonctionne, le choix n'est pas retenu.
      }
    });
  }
}

/**
 * Menus déroulants de la navigation (« Tous les outils », « Guides ») : ce sont des <details>, qui
 * s'ouvrent sans script. Ce module ajoute la fermeture par Échap (le focus revient au titre du menu),
 * par un clic à l'extérieur, et l'exclusivité pour les navigateurs qui ignorent l'attribut name.
 * @param {HTMLDetailsElement[]} deroulants
 */
function brancherDeroulants(deroulants) {
  for (const menu of deroulants) {
    menu.addEventListener('toggle', () => {
      if (!menu.open) return;
      for (const autre of deroulants) if (autre !== menu) autre.open = false;
    });
  }
  document.addEventListener('click', (e) => {
    for (const menu of deroulants) {
      if (menu.open && e.target instanceof Node && !menu.contains(e.target)) menu.open = false;
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const ouvert = deroulants.find((menu) => menu.open);
    if (!ouvert) return;
    ouvert.open = false;
    ouvert.querySelector('summary')?.focus();
    // Échap ne referme ensuite pas le menu mobile : une seule action par appui.
    e.stopImmediatePropagation();
  });
}

/**
 * Bouton « menu » affiché sur mobile : ouvre et ferme la navigation.
 * @param {HTMLElement} entete
 * @param {HTMLButtonElement} bouton
 * @param {HTMLDetailsElement[]} deroulants refermés avec le menu
 */
function brancherMenu(entete, bouton, deroulants) {
  const basculer = (/** @type {boolean} */ ouvert) => {
    bouton.setAttribute('aria-expanded', String(ouvert));
    entete.classList.toggle('menu-ouvert', ouvert);
    if (!ouvert) for (const menu of deroulants) menu.open = false;
  };
  bouton.addEventListener('click', () => basculer(bouton.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && entete.classList.contains('menu-ouvert')) {
      basculer(false);
      bouton.focus();
    }
  });
}

/**
 * Bouton qui alterne thème clair et sombre ; le choix est mémorisé.
 * @param {HTMLButtonElement} bouton
 */
function brancherTheme(bouton) {
  const racine = document.documentElement;
  const estSombre = () =>
    racine.dataset.theme
      ? racine.dataset.theme === 'sombre'
      : window.matchMedia('(prefers-color-scheme: dark)').matches;
  const actualiser = () => {
    // Le bouton est un interrupteur « thème sombre » : aria-pressed indique s'il est actif.
    bouton.setAttribute('aria-label', tr('Thème sombre', 'Dark theme'));
    bouton.setAttribute('aria-pressed', String(estSombre()));
    bouton.title = estSombre()
      ? tr('Passer au thème clair', 'Switch to light theme')
      : tr('Passer au thème sombre', 'Switch to dark theme');
  };
  const appliquer = (/** @type {string} */ theme) => {
    racine.dataset.theme = theme;
    try {
      localStorage.setItem('theme', theme);
    } catch {
      // Stockage indisponible (navigation privée stricte) : le thème vaut pour la page seulement.
    }
    actualiser();
  };

  bouton.addEventListener('click', () => {
    const theme = estSombre() ? 'clair' : 'sombre';
    if (mouvementReduit()) {
      appliquer(theme);
      return;
    }
    if (!document.startViewTransition) {
      // Repli : fondu des couleurs le temps du changement.
      racine.classList.add('theme-en-transition');
      appliquer(theme);
      setTimeout(() => racine.classList.remove('theme-en-transition'), 400);
      return;
    }
    // Le nouveau thème se dévoile en cercle depuis le bouton (voir ::view-transition-new dans main.css).
    const { left, top, width, height } = bouton.getBoundingClientRect();
    racine.style.setProperty('--vt-x', `${left + width / 2}px`);
    racine.style.setProperty('--vt-y', `${top + height / 2}px`);
    document.startViewTransition(() => appliquer(theme));
  });
  // Sans thème mémorisé, la page suit le système : s'il change (passage automatique au sombre le
  // soir), l'état annoncé du bouton et son infobulle doivent suivre.
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', actualiser);
  actualiser();
}

/**
 * Mode hors ligne : enregistre le service worker généré par vite-plugin-pwa (build seulement),
 * qui met tout le site en cache. La page n'en dépend pas : un échec d'enregistrement est sans effet.
 */
function enregistrerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const enregistrer = async () => {
    try {
      const enregistrement = await navigator.serviceWorker.register(`${BASE}sw.js`, { scope: BASE });
      // Application installée restée ouverte : cherche une nouvelle version à chaque retour au premier
      // plan. Elle s'installe en arrière-plan et sert à la page suivante, sans recharger celle-ci.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && navigator.onLine) enregistrement.update().catch(() => {});
      });
    } catch {
      // Service worker refusé (navigation privée, réglages) : le site marche, sans hors ligne.
    }
  };
  if (document.readyState === 'complete') enregistrer();
  else window.addEventListener('load', enregistrer);
}

brancherEntete();
brancherLangues();
enregistrerServiceWorker();
