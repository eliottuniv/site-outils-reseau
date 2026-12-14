/**
 * Module commun à toutes les pages, importé par chaque module de page pour son effet : feuille de style,
 * navigation de l'en-tête, interrupteur de thème, langue mémorisée, service worker. L'en-tête, la navigation
 * et le pied de page sont écrits dans le HTML au build (build/gabarit.js) : ce module n'y branche que le
 * comportement.
 */

import '../styles/index.css';
import { brancherLangues } from '../components/ui/langues.js';
import { brancherNavigation } from '../components/ui/navigation.js';
import { brancherTheme } from '../components/ui/theme.js';

const BASE = import.meta.env.BASE_URL;

/**
 * Mode hors ligne : enregistre le service worker généré par vite-plugin-pwa (build seulement), qui met tout
 * le site en cache. La page n'en dépend pas : un échec d'enregistrement est sans effet.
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

const entete = document.getElementById('entete');
if (entete) brancherNavigation(entete);
const theme = entete?.querySelector('.bouton-theme');
if (theme instanceof HTMLButtonElement) brancherTheme(theme);
brancherLangues();
enregistrerServiceWorker();
