/**
 * Construction du DOM sans HTML injecté : toute valeur saisie ou lue dans l'URL passe par textContent.
 */

/**
 * Crée un élément avec ses attributs et son texte.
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
