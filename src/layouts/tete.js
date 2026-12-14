/**
 * Balises communes de <head>, écrites au build après la balise viewport : thème sombre par défaut (le thème
 * clair mémorisé est appliqué avant le premier affichage), icônes, polices préchargées, Google AdSense.
 */

/** Couleur de la barre du navigateur, par thème (valeur de --fond). */
export const COULEURS_THEME = { sombre: '#0a0d0e', clair: '#f3f4f6' };

/**
 * Applique le thème mémorisé avant l'affichage : sans choix, la page reste dans le thème sombre.
 * Écrit en ligne dans <head> : aucune page ne clignote au chargement.
 */
const SCRIPT_THEME =
  "try{const t=localStorage.getItem('theme');if(t==='clair'){document.documentElement.dataset.theme=t;" +
  `document.querySelector('meta[name="theme-color"]')?.setAttribute('content','${COULEURS_THEME.clair}')}}catch{}`;

/** Polices préchargées : celles du texte courant et des données, sous-ensemble latin. */
const POLICES = ['/fonts/mona-sans-latin.woff2', '/fonts/jetbrains-mono-latin.woff2'];

/** Identifiant d'éditeur Google AdSense, le même que dans public/ads.txt (sans le préfixe « ca- »). */
export const EDITEUR_ADSENSE = 'ca-pub-6278205812695717';

/**
 * Balise Google AdSense, chargée sans bloquer l'affichage. Les annonces et le bandeau de consentement (CMP
 * certifiée TCF, décrite dans la politique de confidentialité) se règlent dans le compte AdSense.
 */
const SCRIPT_ADSENSE =
  `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${EDITEUR_ADSENSE}"` +
  ' crossorigin="anonymous"></script>';

/** Balises ajoutées à chaque page. */
export const baliseTete = () =>
  [
    '<meta name="color-scheme" content="dark light" />',
    `<meta name="theme-color" content="${COULEURS_THEME.sombre}" />`,
    '<link rel="icon" href="/favicon.svg" type="image/svg+xml" />',
    '<link rel="apple-touch-icon" href="/apple-touch-icon-180x180.png" />',
    ...POLICES.map((p) => `<link rel="preload" href="${p}" as="font" type="font/woff2" crossorigin />`),
    `<script>${SCRIPT_THEME}</script>`,
    SCRIPT_ADSENSE,
  ].join('\n    ');
