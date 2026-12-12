import { resolve } from 'node:path';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import { audience, gabarit } from './scripts/gabarit.js';
import { referencement } from './scripts/seo.js';

/** Adresse publique du site : URL canoniques, Open Graph, sitemap.xml et robots.txt. */
const SITE = 'https://labo-reseau.fr/';

/** Une entrée par page HTML : ajouter ici chaque nouvel outil. */
const pages = {
  accueil: 'index.html',
  'sous-reseau': 'outils/sous-reseau.html',
  convertisseur: 'outils/convertisseur.html',
  vlsm: 'outils/vlsm.html',
  'schema-reseau': 'outils/schema-reseau.html',
  entrainement: 'outils/entrainement.html',
  ipv6: 'outils/ipv6.html',
  appartenance: 'outils/appartenance.html',
  agregation: 'outils/agregation.html',
  'mon-ip': 'outils/mon-ip.html',
  'generateur-mot-de-passe': 'outils/generateur-mot-de-passe.html',
  'dns-lookup': 'outils/dns-lookup.html',
};

/** Pages d'information, liées depuis le pied de page : construites et dans le sitemap, sans raccourci PWA. */
const pagesInfo = {
  'a-propos': 'a-propos.html',
  contact: 'contact.html',
  'mentions-legales': 'mentions-legales.html',
  'politique-confidentialite': 'politique-confidentialite.html',
};

/** Guides pédagogiques (cours et exercices corrigés) : construits et dans le sitemap, sans raccourci PWA. */
const pagesGuides = {
  'guide-vlsm': 'guides/calculer-masque-vlsm-etape-par-etape.html',
  'guide-cidr': 'guides/comprendre-notation-cidr-et-sous-reseaux-ipv4.html',
  'guide-ports': 'guides/ports-tcp-udp-essentiels.html',
  'guide-adresses': 'guides/adresses-ip-privees-et-reservees.html',
};

const toutesLesPages = { ...pages, ...pagesGuides, ...pagesInfo };

/** Page servie par GitHub Pages pour toute adresse inconnue : construite, mais hors du sitemap. */
const pageErreur = { 404: '404.html' };

/** Noms des raccourcis proposés par l'application installée (appui long sur l'icône). */
/** @type {Record<string, string>} */
const raccourcis = {
  'sous-reseau': 'Calculateur de sous-réseau',
  convertisseur: 'Convertisseur',
  vlsm: 'Découpage VLSM',
  'schema-reseau': 'Schéma réseau',
  entrainement: 'Entraînement',
  ipv6: 'Calculateur IPv6',
  appartenance: 'Appartenance et chevauchement',
  agregation: 'Agrégation de routes',
  'mon-ip': 'Mon adresse IP publique',
  'generateur-mot-de-passe': 'Générateur de mots de passe',
  'dns-lookup': 'Recherche DNS',
};

export default defineConfig({
  // Le site est publié sur https://labo-reseau.fr/ (domaine personnalisé, fichier public/CNAME) : base = '/'
  base: new URL(SITE).pathname,
  plugins: [
    // Le gabarit (en-tête, fil d'Ariane, pied de page) d'abord : le référencement lit le fil d'Ariane écrit.
    gabarit({ domaine: new URL(SITE).hostname }),
    referencement({ site: SITE, nomSite: 'Outils réseau', pages: Object.values(toutesLesPages) }),
    // Mesure d'audience Umami (sans cookies), dernier élément de <head> de chaque page.
    audience({ domaine: new URL(SITE).hostname }),
    VitePWA({
      // Le service worker est enregistré par src/ui/shared/layout.js, commun à toutes les pages.
      injectRegister: false,
      // Nouvelle version activée dès qu'elle est téléchargée (skipWaiting + clientsClaim) :
      // le site n'a pas d'état à préserver, la page suivante charge la nouvelle version.
      registerType: 'autoUpdate',
      // Les icônes du manifeste sont déjà couvertes par globPatterns : pas de doublons dans le cache.
      includeManifestIcons: false,
      manifest: {
        name: 'Outils réseau',
        short_name: 'Outils réseau',
        description:
          'Calculateur de sous-réseau IPv4, découpage VLSM, schéma réseau et plan d’adressage, entraînement corrigé, calculateur IPv6, appartenance et chevauchement de réseaux, agrégation de routes, convertisseur, générateur de mots de passe : utilisables hors ligne. Affichage de votre adresse IP publique et recherche DNS.',
        lang: 'fr',
        dir: 'ltr',
        display: 'standalone',
        theme_color: '#1f5fbf',
        background_color: '#f5f7fb',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
        shortcuts: Object.entries(pages)
          .filter(([nom]) => nom !== 'accueil')
          .map(([nom, chemin]) => ({ name: raccourcis[nom], url: chemin })),
      },
      workbox: {
        // Tout le site (21 pages avec la 404, scripts, styles, icônes) est mis en cache à l'installation. Les pages
        // « Mon adresse IP » et « Recherche DNS » s'ouvrent hors ligne, mais leurs requêtes demandent le
        // réseau (message dédié). Les réponses DNS ne sont jamais mises en cache par le service worker.
        globPatterns: ['**/*.{html,js,css,svg,png}'],
        // L'image de partage ne sert qu'aux réseaux sociaux : inutile de la mettre en cache.
        globIgnores: ['og-image.png'],
        // Partage par URL : ?ip=… doit servir la page en cache. Par défaut, Workbox n'ignore que
        // utm_* et fbclid, et une page avec d'autres paramètres échouerait hors ligne.
        ignoreURLParametersMatching: [/.*/],
        // Pas de repli sur index.html : une adresse inconnue doit rester une erreur 404.
        navigateFallback: null,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: {
    rolldownOptions: {
      input: Object.fromEntries(
        Object.entries({ ...toutesLesPages, ...pageErreur }).map(([nom, chemin]) => [
          nom,
          resolve(import.meta.dirname, chemin),
        ]),
      ),
    },
  },
  test: {
    include: ['tests/**/*.test.js'],
  },
});
