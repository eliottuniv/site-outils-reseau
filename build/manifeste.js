/**
 * Manifeste de l'application installée pour les pages anglaises (plugin Vite).
 *
 * vite-plugin-pwa écrit un seul manifeste, en français, et le relie à chaque page. Ce plugin publie un second
 * manifeste, en anglais (nom, description, raccourcis vers /en/tools/…), et le relie aux pages sous /en/ à la
 * place du premier : une page anglaise installée s'appelle « Network Tools » et s'ouvre sur l'accueil anglais.
 */

import { langueDe } from '../src/catalogue/index.js';

/**
 * Remplace, dans une page anglaise, le lien vers le manifeste français par le lien vers le manifeste anglais.
 * @param {string} html
 * @param {string} chemin chemin de la page
 * @param {{ base: string, fichier: string }} options
 */
export function relierManifeste(html, chemin, { base, fichier }) {
  if (langueDe(chemin) !== 'en') return html;
  return html.replace(/(<link rel="manifest" href=")[^"]*"/, `$1${base}${fichier}"`);
}

/**
 * @param {{ manifeste: Record<string, unknown>, fichier?: string }} options manifeste anglais complet ; chemin
 *   du fichier publié, depuis la racine du site
 * @returns {import('vite').Plugin}
 */
export function manifesteAnglais({ manifeste, fichier = 'en/manifest.webmanifest' }) {
  let base = '/';
  return {
    name: 'manifeste-anglais',
    // Après vite-plugin-pwa, qui ajoute le lien vers son manifeste en fin de transformation.
    enforce: 'post',
    configResolved(config) {
      base = config.base;
    },
    transformIndexHtml: {
      order: 'post',
      handler: (html, { path }) => relierManifeste(html, path.split('?')[0], { base, fichier }),
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: fichier, source: `${JSON.stringify(manifeste, null, 2)}\n` });
    },
  };
}
