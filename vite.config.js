import { resolve } from 'node:path';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import { audience, gabarit } from './build/gabarit.js';
import { manifesteAnglais } from './build/manifeste.js';
import { referencement } from './build/seo.js';
import { equivalent, ROUTES } from './src/catalogue/index.js';

/** Racine du projet ; les pages publiées sont dans routes/, aux mêmes chemins que leurs URL. */
const projet = import.meta.dirname;
const routes = resolve(projet, 'routes');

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

/**
 * Version anglaise de chaque page, sous /en/ (table ROUTES de src/catalogue/index.js) : en-index, en-vlsm…
 * @type {Record<string, string>}
 */
const pagesAnglaises = Object.fromEntries(
  Object.entries({ ...pages, ...pagesGuides, ...pagesInfo }).map(([nom, chemin]) => {
    const anglais = equivalent(chemin, 'en');
    if (!anglais) throw new Error(`Page sans version anglaise dans ROUTES : ${chemin}`);
    return [`en-${nom}`, anglais];
  }),
);
if (Object.keys(pagesAnglaises).length !== ROUTES.length) throw new Error('ROUTES et les pages du build divergent.');

const toutesLesPages = { ...pages, ...pagesGuides, ...pagesInfo, ...pagesAnglaises };

/** Page servie par GitHub Pages pour toute adresse inconnue : construite, mais hors du sitemap. */
const pageErreur = { 404: '404.html' };

/** Noms des raccourcis de l'application installée (appui long sur l'icône) : dix au plus, la limite de Chrome. */
/** @type {Record<string, Record<'fr' | 'en', string>>} */
const raccourcis = {
  'sous-reseau': { fr: 'Calculateur de sous-réseau', en: 'Subnet calculator' },
  convertisseur: { fr: 'Convertisseur', en: 'Converter' },
  vlsm: { fr: 'Découpage VLSM', en: 'VLSM calculator' },
  'schema-reseau': { fr: 'Schéma réseau', en: 'Network diagram' },
  entrainement: { fr: 'Entraînement', en: 'Subnetting practice' },
  ipv6: { fr: 'Calculateur IPv6', en: 'IPv6 calculator' },
  appartenance: { fr: 'Appartenance et chevauchement', en: 'IP in subnet and overlap' },
  agregation: { fr: 'Agrégation de routes', en: 'Route summarization' },
  'mon-ip': { fr: 'Mon adresse IP publique', en: 'My public IP address' },
  'dns-lookup': { fr: 'Recherche DNS', en: 'DNS lookup' },
};

/** Icônes de l'application, en chemins absolus : le manifeste anglais est publié dans /en/. */
const icones = [
  { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
  { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
  { src: '/maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' },
];

/**
 * Raccourcis de l'application installée, vers les outils de la langue.
 * @param {'fr' | 'en'} langue
 */
const raccourcisDe = (langue) =>
  Object.entries(pages)
    .filter(([nom]) => nom in raccourcis)
    .map(([nom, chemin]) => ({ name: raccourcis[nom][langue], url: `/${equivalent(chemin, langue)}` }));

/** Réglages communs aux deux manifestes. @type {Partial<import('vite-plugin-pwa').ManifestOptions>} */
const manifesteCommun = {
  dir: 'ltr',
  display: 'standalone',
  // Thème sombre par défaut : la barre et l'écran de lancement prennent la couleur de --fond.
  theme_color: '#0a0d0e',
  background_color: '#0a0d0e',
  icons: icones,
};

/** Manifeste des pages anglaises (build/manifeste.js) : même application, textes et accueil anglais. */
const manifesteEN = {
  name: 'Network Tools',
  short_name: 'Network Tools',
  description:
    'IPv4 subnet calculator, VLSM, network diagram and IP addressing plan, subnetting practice, IPv6 calculator, IP in subnet and overlap checker, route summarization, converter, password generator: all usable offline. Plus your public IP address and DNS lookup.',
  lang: 'en',
  id: '/en/',
  start_url: '/en/',
  scope: '/',
  ...manifesteCommun,
  shortcuts: raccourcisDe('en'),
};

export default defineConfig({
  // Le site est publié sur https://labo-reseau.fr/ (domaine personnalisé, fichier public/CNAME) : base = '/'
  base: new URL(SITE).pathname,
  // routes/ est la racine servie : son arborescence est celle des URL publiques.
  root: routes,
  publicDir: resolve(projet, 'public'),
  // Les pages chargent leurs scripts par /src/… : ils sont lus dans src/ à la racine du projet.
  resolve: { alias: [{ find: /^\/src\//, replacement: `${resolve(projet, 'src').replaceAll('\\', '/')}/` }] },
  server: { fs: { allow: [projet] } },
  plugins: [
    // Le gabarit (en-tête, fil d'Ariane, pied de page) d'abord : le référencement lit le fil d'Ariane écrit.
    gabarit({ domaine: new URL(SITE).hostname }),
    referencement({ site: SITE, pages: Object.values(toutesLesPages) }),
    // Mesure d'audience Umami (sans cookies), dernier élément de <head> de chaque page.
    audience({ domaine: new URL(SITE).hostname }),
    VitePWA({
      // Le service worker est enregistré par src/pages/commun.js, commun à toutes les pages.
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
        id: '/',
        start_url: '/',
        scope: '/',
        ...manifesteCommun,
        shortcuts: raccourcisDe('fr'),
      },
      workbox: {
        // Tout le site (41 pages : 20 en français, 20 en anglais et la 404, scripts, styles, icônes) est mis en cache à l'installation. Les pages
        // « Mon adresse IP » et « Recherche DNS » s'ouvrent hors ligne, mais leurs requêtes demandent le
        // réseau (message dédié). Les réponses DNS ne sont jamais mises en cache par le service worker.
        globPatterns: ['**/*.{html,js,css,svg,png,woff2}'],
        // Les images de partage ne servent qu'aux réseaux sociaux : inutile de les mettre en cache.
        globIgnores: ['og-image.png', 'og-image-en.png'],
        // Partage par URL : ?ip=… doit servir la page en cache. Par défaut, Workbox n'ignore que
        // utm_* et fbclid, et une page avec d'autres paramètres échouerait hors ligne.
        ignoreURLParametersMatching: [/.*/],
        // Pas de repli sur index.html : une adresse inconnue doit rester une erreur 404.
        navigateFallback: null,
        cleanupOutdatedCaches: true,
      },
    }),
    // Après vite-plugin-pwa : les pages anglaises sont reliées au manifeste anglais.
    manifesteAnglais({ manifeste: manifesteEN }),
  ],
  build: {
    outDir: resolve(projet, 'dist'),
    emptyOutDir: true,
    rolldownOptions: {
      input: Object.fromEntries(
        Object.entries({ ...toutesLesPages, ...pageErreur }).map(([nom, chemin]) => [nom, resolve(routes, chemin)]),
      ),
    },
  },
  test: {
    root: projet,
    include: ['tests/**/*.test.js'],
  },
});
