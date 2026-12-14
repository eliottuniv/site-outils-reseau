/**
 * Navigation de l'en-tête : menus déroulants (<details>, qui s'ouvrent sans script) et menu mobile.
 * Ce module ajoute la fermeture par Échap (le focus revient au titre du menu) et par un clic à l'extérieur,
 * l'exclusivité pour les navigateurs qui ignorent l'attribut name, et le bouton du menu mobile.
 */

/**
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
 * Branche les menus et le menu mobile de l'en-tête.
 * @param {HTMLElement} entete
 */
export function brancherNavigation(entete) {
  const deroulants = /** @type {HTMLDetailsElement[]} */ ([...entete.querySelectorAll('details.nav-menu')]);
  brancherDeroulants(deroulants);
  const bouton = entete.querySelector('.bouton-menu');
  if (bouton instanceof HTMLButtonElement) brancherMenu(entete, bouton, deroulants);
}
