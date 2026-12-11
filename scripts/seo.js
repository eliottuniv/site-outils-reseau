/**
 * Référencement : plugin Vite qui complète chaque page au build et génère sitemap.xml et robots.txt.
 *
 * Source unique : le <title>, la <meta name="description"> et la FAQ (<details class="faq-question">) écrits
 * dans chaque page HTML. Le plugin en dérive l'URL canonique, les balises Open Graph et les données
 * structurées JSON-LD (WebSite pour l'accueil, WebApplication + FAQPage pour un outil, WebPage pour une
 * page d'information comme les mentions légales) : elles ne peuvent pas diverger du contenu visible.
 */

/** @typedef {'accueil' | 'outil' | 'page'} TypePage */

/**
 * @typedef {object} Page
 * @property {string} chemin chemin du fichier HTML depuis la racine du projet (ex. outils/vlsm.html)
 */

/**
 * @typedef {object} Image image de partage (Open Graph, Twitter)
 * @property {string} url URL absolue
 * @property {number} largeur
 * @property {number} hauteur
 * @property {string} alt
 */

/**
 * @typedef {object} MetaPage
 * @property {string} titre
 * @property {string} description
 * @property {string} titreOutil titre de l'outil (<h1>), sans le nom du site
 * @property {{ question: string, reponse: string }[]} faq
 */

const ENTITES = /** @type {Record<string, string>} */ ({
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
});

/**
 * Texte brut d'un fragment HTML : balises retirées, entités courantes décodées, espaces fusionnés.
 * Une balise de bloc sépare deux mots ; une balise en ligne (<code>, <strong>…) ne sépare rien,
 * pour que « <code>/24</code>. » donne « /24. ».
 * @param {string} html
 */
export function texteBrut(html) {
  return html
    .replace(/<\/?(?:p|div|li|ul|ol|dl|dt|dd|br|pre|h[1-6]|table|tr|td|th|figure|figcaption)\b[^>]*>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (tout, nom) => {
      if (nom[0] === '#') {
        const code = nom[1] === 'x' || nom[1] === 'X' ? Number.parseInt(nom.slice(2), 16) : Number(nom.slice(1));
        return String.fromCodePoint(code);
      }
      return ENTITES[nom] ?? tout;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

/** Échappe une valeur d'attribut HTML. @param {string} texte */
const attribut = (texte) =>
  texte.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Lit le titre, la description, le titre de l'outil et la FAQ d'une page.
 * @param {string} html
 * @returns {MetaPage}
 * @throws {Error} si le titre ou la description manque (toute page doit en avoir)
 */
export function lireMeta(html) {
  const titre = html.match(/<title>([\s\S]*?)<\/title>/)?.[1];
  const description = html.match(/<meta\s+name="description"\s+content="([^"]*)"/)?.[1];
  if (!titre || !description) throw new Error('Chaque page doit avoir un <title> et une <meta name="description">.');
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1];

  const faq = [];
  // Seuls les <details class="faq-question"> sont des questions fréquentes (pas de <details> imbriqué).
  for (const [, question, reponse] of html.matchAll(
    /<details class="faq-question"[^>]*>\s*<summary[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g,
  )) {
    faq.push({ question: texteBrut(question), reponse: texteBrut(reponse) });
  }
  return {
    titre: texteBrut(titre),
    description: texteBrut(description),
    titreOutil: h1 ? texteBrut(h1) : texteBrut(titre),
    faq,
  };
}

/**
 * URL publique d'une page : l'accueil est servi à la racine du site.
 * @param {string} site URL du site, terminée par /
 * @param {string} chemin
 */
export function urlPage(site, chemin) {
  const relatif = chemin.replace(/^\/+/, '');
  return new URL(relatif === 'index.html' ? '' : relatif, site).href;
}

/**
 * Nature d'une page d'après son chemin : l'accueil, un outil (dossier outils/) ou une page
 * d'information (mentions légales, politique de confidentialité…).
 * @param {string} chemin chemin depuis la racine du site, avec ou sans / initial
 * @returns {TypePage}
 */
export function typePage(chemin) {
  const relatif = chemin.split('?')[0].replace(/^\/+/, '');
  if (relatif === '' || relatif === 'index.html') return 'accueil';
  return relatif.startsWith('outils/') ? 'outil' : 'page';
}

/**
 * Sérialise des données JSON-LD pour un <script> : « < » est échappé, si bien qu'un texte
 * contenant « </script> » ne peut pas fermer la balise.
 * @param {unknown} donnees
 */
export function jsonLD(donnees) {
  return JSON.stringify(donnees).replace(/</g, '\\u003c');
}

/**
 * Données structurées d'une page.
 * @param {MetaPage} meta
 * @param {string} url
 * @param {{ site: string, nomSite: string, type: TypePage }} options
 */
export function donneesStructurees(meta, url, { site, nomSite, type }) {
  if (type === 'accueil') {
    return {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: nomSite,
      url,
      description: meta.description,
      inLanguage: 'fr',
    };
  }
  if (type === 'page') {
    return {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: meta.titreOutil,
      url,
      description: meta.description,
      inLanguage: 'fr',
      isPartOf: { '@type': 'WebSite', name: nomSite, url: site },
    };
  }
  /** @type {Record<string, unknown>[]} */
  const graphe = [
    {
      '@type': 'WebApplication',
      '@id': `${url}#outil`,
      name: meta.titreOutil,
      url,
      description: meta.description,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'Tout navigateur récent',
      browserRequirements: 'JavaScript activé',
      inLanguage: 'fr',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
      isPartOf: { '@type': 'WebSite', name: nomSite, url: site },
    },
  ];
  if (meta.faq.length > 0) {
    graphe.push({
      '@type': 'FAQPage',
      '@id': `${url}#faq`,
      url,
      inLanguage: 'fr',
      mainEntity: meta.faq.map(({ question, reponse }) => ({
        '@type': 'Question',
        name: question,
        acceptedAnswer: { '@type': 'Answer', text: reponse },
      })),
    });
  }
  return { '@context': 'https://schema.org', '@graph': graphe };
}

/**
 * Balises à ajouter dans le <head> d'une page.
 * @param {MetaPage} meta
 * @param {string} url
 * @param {{ site: string, nomSite: string, image: Image, type: TypePage }} options
 */
export function balisesHead(meta, url, options) {
  const { nomSite, image } = options;
  const meta_ = (/** @type {string} */ propriete, /** @type {string} */ valeur, cle = 'property') =>
    `<meta ${cle}="${propriete}" content="${attribut(valeur)}" />`;
  return [
    `<link rel="canonical" href="${attribut(url)}" />`,
    meta_('og:type', 'website'),
    meta_('og:site_name', nomSite),
    meta_('og:locale', 'fr_FR'),
    meta_('og:title', meta.titre),
    meta_('og:description', meta.description),
    meta_('og:url', url),
    meta_('og:image', image.url),
    meta_('og:image:type', 'image/png'),
    meta_('og:image:width', String(image.largeur)),
    meta_('og:image:height', String(image.hauteur)),
    meta_('og:image:alt', image.alt),
    // Grande carte pour une image paysage (1,91:1), petite vignette pour une icône carrée.
    meta_('twitter:card', image.largeur > image.hauteur ? 'summary_large_image' : 'summary', 'name'),
    meta_('twitter:title', meta.titre, 'name'),
    meta_('twitter:description', meta.description, 'name'),
    meta_('twitter:image', image.url, 'name'),
    meta_('twitter:image:alt', image.alt, 'name'),
    `<script type="application/ld+json">${jsonLD(donneesStructurees(meta, url, options))}</script>`,
  ].join('\n    ');
}

/**
 * Plan du site (protocole sitemaps.org). Pas de <lastmod> : une date de build appliquée à toutes
 * les pages serait fausse, et les moteurs ignorent une date peu fiable.
 * @param {string[]} urls
 */
export function sitemap(urls) {
  const entrees = urls.map((url) => `  <url><loc>${attribut(url)}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entrees}\n</urlset>\n`;
}

/** @param {string} urlSitemap */
export function robots(urlSitemap) {
  return `User-agent: *\nAllow: /\n\nSitemap: ${urlSitemap}\n`;
}

/**
 * Plugin Vite.
 * @param {{ site: string, nomSite: string, pages: string[] }} options
 *   site : URL publique terminée par / ; pages : chemins des fichiers HTML
 * @returns {import('vite').Plugin}
 */
export function referencement({ site, nomSite, pages }) {
  /** @type {Image} */
  const image = {
    // Générée par scripts/image-og.js à partir de scripts/image-og.html.
    url: new URL('og-image.png', site).href,
    largeur: 1200,
    hauteur: 630,
    alt: `${nomSite} : calculateurs IPv4 et IPv6, recherche DNS et générateur de mots de passe, gratuits. Exemple de calcul du sous-réseau 192.168.10.77/26.`,
  };
  return {
    name: 'referencement',
    transformIndexHtml: {
      order: 'pre',
      handler(html, { path }) {
        // En développement, path peut porter une requête (?ip=…) : seul le chemin compte.
        const chemin = path.split('?')[0];
        const type = typePage(chemin);
        const url = urlPage(site, type === 'accueil' ? 'index.html' : chemin);
        const balises = balisesHead(lireMeta(html), url, { site, nomSite, image, type });
        return html.replace('</head>', `  ${balises}\n  </head>`);
      },
    },
    generateBundle() {
      const urls = pages.map((chemin) => urlPage(site, chemin));
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap(urls) });
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots(new URL('sitemap.xml', site).href) });
    },
  };
}
