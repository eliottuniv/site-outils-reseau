/**
 * Interrupteur de thème : le site s'ouvre dans le thème sombre ; le choix du thème clair est mémorisé.
 * Le script en ligne de <head> (src/layouts/tete.js) l'applique avant le premier affichage.
 */

import { textes } from '../../i18n/commun.js';
import { COULEURS_THEME as COULEURS } from '../../layouts/tete.js';
import { mouvementReduit } from './dom.js';

/**
 * @param {HTMLButtonElement} bouton
 */
export function brancherTheme(bouton) {
  const racine = document.documentElement;
  const estSombre = () => racine.dataset.theme !== 'clair';
  const actualiser = () => {
    // Le bouton est un interrupteur « thème sombre » : aria-pressed indique s'il est actif.
    bouton.setAttribute('aria-label', textes().themeSombre);
    bouton.setAttribute('aria-pressed', String(estSombre()));
    bouton.title = estSombre() ? textes().passerThemeClair : textes().passerThemeSombre;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', COULEURS[estSombre() ? 'sombre' : 'clair']);
  };
  const appliquer = (/** @type {'clair' | 'sombre'} */ theme) => {
    if (theme === 'clair') racine.dataset.theme = 'clair';
    else delete racine.dataset.theme;
    try {
      if (theme === 'clair') localStorage.setItem('theme', theme);
      else localStorage.removeItem('theme');
    } catch {
      // Stockage indisponible (navigation privée stricte) : le thème vaut pour la page seulement.
    }
    actualiser();
  };

  bouton.addEventListener('click', () => {
    const theme = estSombre() ? 'clair' : 'sombre';
    if (mouvementReduit() || !document.startViewTransition) {
      appliquer(theme);
      return;
    }
    // Le nouveau thème se dévoile en cercle depuis le bouton (voir ::view-transition-new).
    const { left, top, width, height } = bouton.getBoundingClientRect();
    racine.style.setProperty('--vt-x', `${left + width / 2}px`);
    racine.style.setProperty('--vt-y', `${top + height / 2}px`);
    document.startViewTransition(() => appliquer(theme));
  });
  actualiser();
}
