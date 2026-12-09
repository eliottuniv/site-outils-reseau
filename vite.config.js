import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

/** Une entrée par page HTML : ajouter ici chaque nouvel outil. */
const pages = {
  accueil: 'index.html',
  'sous-reseau': 'outils/sous-reseau.html',
  convertisseur: 'outils/convertisseur.html',
  vlsm: 'outils/vlsm.html',
  ipv6: 'outils/ipv6.html',
};

export default defineConfig({
  // Le site est publié sur https://<utilisateur>.github.io/site-outils-reseau/
  base: '/site-outils-reseau/',
  build: {
    rolldownOptions: {
      input: Object.fromEntries(
        Object.entries(pages).map(([nom, chemin]) => [nom, resolve(import.meta.dirname, chemin)]),
      ),
    },
  },
  test: {
    include: ['tests/**/*.test.js'],
  },
});
