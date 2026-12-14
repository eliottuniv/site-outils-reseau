/**
 * Liens du sélecteur de langue (en-tête et pied de page) : le choix est mémorisé au clic. Il n'entraîne
 * aucune redirection automatique : chaque page reste servie dans sa langue, aux visiteurs comme aux moteurs
 * de recherche, et le lien mène à la même page dans l'autre langue.
 */
export function brancherLangues() {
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
