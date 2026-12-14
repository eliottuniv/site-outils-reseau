/**
 * Référencement : plugin Vite qui complète chaque page au build et génère sitemap.xml et robots.txt.
 *
 * Source unique : le <title>, la <meta name="description"> et la FAQ (<details class="faq-question">) écrits
 * dans chaque page HTML. Le plugin en dérive l'URL canonique, les balises Open Graph et les données
 * structurées JSON-LD (WebSite pour l'accueil, WebApplication + FAQPage pour un outil, Article + FAQPage pour
 * un guide, WebPage pour une page d'information comme les mentions légales, BreadcrumbList d'après le fil
 * d'Ariane visible) : elles ne
 * peuvent pas diverger du contenu visible. La page d'erreur 404 n'est pas indexée : ni canonique ni partage.
 *
 * Le fil d'Ariane est écrit par le plugin du gabarit (build/gabarit.js), placé avant celui-ci.
 *
 * Site bilingue : chaque page française a son équivalent anglais sous /en/ (table ROUTES du catalogue). Les
 * deux versions se citent par des balises hreflang (fr, en, et x-default vers le français), og:locale et
 * inLanguage suivent la langue de la page, et le sitemap déclare les mêmes alternatives.
 */

import { equivalent, langueDe, NOMS_SITE } from '../src/catalogue/index.js';
import { LANGUES } from '../src/i18n/index.js';

/** @typedef {import('../src/i18n/index.js').Langue} Langue */

/** Image de partage de chaque langue, à la racine du site (public/), produite par scripts/image-og.js. */
export const FICHIERS_IMAGE = { fr: 'og-image.png', en: 'og-image-en.png' };

/** Textes des données structurées et des balises, dans chaque langue. */
const TEXTES = {
  fr: {
    accueil: 'Accueil',
    systeme: 'Tout navigateur récent',
    prerequis: 'JavaScript activé',
    locale: 'fr_FR',
    altImage:
      'Outils réseau (labo-reseau.fr) : calculateurs IPv4, VLSM, IPv6 et DNS, cours et exercices corrigés ; gratuit, sans inscription, hors ligne. Exemple : découpage VLSM de 172.16.0.0/22.',
  },
  en: {
    accueil: 'Home',
    systeme: 'Any modern web browser',
    prerequis: 'Requires JavaScript',
    locale: 'en_US',
    altImage:
      'Network Tools (labo-reseau.fr/en/): IPv4 subnet, VLSM, IPv6, CIDR and DNS calculators, lessons and worked exercises; free, no sign-up, offline PWA. Example: VLSM subnetting of 172.16.0.0/22.',
  },
};

/** @typedef {'accueil' | 'outil' | 'guide' | 'page' | 'erreur'} TypePage */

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
 * @property {string | null} ariane nom de la page dans le fil d'Ariane visible, s'il y en a un
 * @property {string | null} date date de mise à jour affichée (<p class="maj"> … <time datetime="AAAA-MM-JJ">)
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
  const fil = html.match(/<nav class="fil-ariane"[\s\S]*?<\/nav>/)?.[0];
  const ariane = fil?.match(/<span aria-current="page">([\s\S]*?)<\/span>/)?.[1];
  const date = html.match(/<p class="maj">[\s\S]*?<time datetime="(\d{4}-\d{2}-\d{2})">/)?.[1];
  return {
    titre: texteBrut(titre),
    description: texteBrut(description),
    titreOutil: h1 ? texteBrut(h1) : texteBrut(titre),
    faq,
    ariane: ariane ? texteBrut(ariane) : null,
    date: date ?? null,
  };
}

/**
 * URL publique d'une page : l'accueil est servi à la racine du site.
 * @param {string} site URL du site, terminée par /
 * @param {string} chemin
 */
export function urlPage(site, chemin) {
  return new URL(chemin.replace(/^\/+/, '').replace(/(^|\/)index\.html$/, '$1'), site).href;
}

/**
 * Accueil du site dans une langue (racine du site, ou /en/).
 * @param {string} site
 * @param {Langue} langue
 */
const accueilDe = (site, langue) => urlPage(site, langue === 'en' ? 'en/index.html' : 'index.html');

/**
 * Versions d'une page dans chaque langue, ou null pour une page hors de la table des routes.
 * @param {string} site
 * @param {string} chemin
 * @returns {Record<Langue, string> | null}
 */
export function versions(site, chemin) {
  const fr = equivalent(chemin, 'fr');
  const en = equivalent(chemin, 'en');
  return fr && en ? { fr: urlPage(site, fr), en: urlPage(site, en) } : null;
}

/**
 * Balises hreflang d'une page : une par langue, et x-default vers la version française.
 * @param {Record<Langue, string>} urls
 */
export function balisesHreflang(urls) {
  return [
    ...LANGUES.map((l) => `<link rel="alternate" hreflang="${l}" href="${attribut(urls[l])}" />`),
    `<link rel="alternate" hreflang="x-default" href="${attribut(urls.fr)}" />`,
  ];
}

/**
 * Nature d'une page d'après son chemin : l'accueil, un outil (dossier outils/), un guide (dossier guides/),
 * la page d'erreur 404 ou une page d'information (mentions légales, politique de confidentialité…).
 * @param {string} chemin chemin depuis la racine du site, avec ou sans / initial
 * @returns {TypePage}
 */
export function typePage(chemin) {
  const relatif = chemin
    .split('?')[0]
    .replace(/^\/+/, '')
    .replace(/^en(\/|$)/, '');
  if (relatif === '' || relatif === 'index.html') return 'accueil';
  if (relatif === '404.html') return 'erreur';
  if (relatif.startsWith('outils/') || relatif.startsWith('tools/')) return 'outil';
  return relatif.startsWith('guides/') ? 'guide' : 'page';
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
 * Fil d'Ariane (Accueil › page), ou null si la page n'en affiche pas.
 * @param {MetaPage} meta
 * @param {string} url
 * @param {string} site
 * @param {Langue} [langue]
 */
export function filArianeLD(meta, url, site, langue = 'fr') {
  if (!meta.ariane) return null;
  return {
    '@type': 'BreadcrumbList',
    '@id': `${url}#ariane`,
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: TEXTES[langue].accueil, item: accueilDe(site, langue) },
      { '@type': 'ListItem', position: 2, name: meta.ariane, item: url },
    ],
  };
}

/**
 * Questions fréquentes de la page (FAQPage), ou null si elle n'en a pas.
 * @param {MetaPage} meta
 * @param {string} url
 * @param {Langue} [langue]
 */
export function faqLD(meta, url, langue = 'fr') {
  if (meta.faq.length === 0) return null;
  return {
    '@type': 'FAQPage',
    '@id': `${url}#faq`,
    url,
    inLanguage: langue,
    mainEntity: meta.faq.map(({ question, reponse }) => ({
      '@type': 'Question',
      name: question,
      acceptedAnswer: { '@type': 'Answer', text: reponse },
    })),
  };
}

/**
 * Données structurées d'une page, dans sa langue : textes, inLanguage, et site d'appartenance (l'accueil
 * français ou l'accueil anglais).
 * @param {MetaPage} meta
 * @param {string} url
 * @param {{ site: string, nomSite: string, type: TypePage, image?: Image, langue?: Langue }} options
 */
export function donneesStructurees(meta, url, { site, nomSite, type, image, langue = 'fr' }) {
  const accueil = accueilDe(site, langue);
  if (type === 'accueil') {
    return {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: nomSite,
      url,
      description: meta.description,
      inLanguage: langue,
    };
  }
  const ariane = filArianeLD(meta, url, site, langue);
  const faq = faqLD(meta, url, langue);
  const siteWeb = { '@type': 'WebSite', name: nomSite, url: accueil };
  if (type === 'guide') {
    const editeur = { '@type': 'Organization', name: nomSite, url: site };
    /** @type {Record<string, unknown>} */
    const article = {
      '@type': 'Article',
      '@id': `${url}#article`,
      headline: meta.titreOutil,
      description: meta.description,
      url,
      mainEntityOfPage: url,
      inLanguage: langue,
      isAccessibleForFree: true,
      author: editeur,
      publisher: editeur,
      isPartOf: siteWeb,
    };
    if (image) article.image = image.url;
    if (meta.date) Object.assign(article, { datePublished: meta.date, dateModified: meta.date });
    return { '@context': 'https://schema.org', '@graph': [article, faq, ariane].filter(Boolean) };
  }
  if (type === 'page' || type === 'erreur') {
    const page = {
      '@type': 'WebPage',
      name: meta.titreOutil,
      url,
      description: meta.description,
      inLanguage: langue,
      isPartOf: siteWeb,
    };
    return ariane
      ? { '@context': 'https://schema.org', '@graph': [page, ariane] }
      : { '@context': 'https://schema.org', ...page };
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
      operatingSystem: TEXTES[langue].systeme,
      browserRequirements: TEXTES[langue].prerequis,
      inLanguage: langue,
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
      isPartOf: siteWeb,
    },
  ];
  if (faq) graphe.push(faq);
  if (ariane) graphe.push(ariane);
  return { '@context': 'https://schema.org', '@graph': graphe };
}

/**
 * Balises à ajouter dans le <head> d'une page.
 * @param {MetaPage} meta
 * @param {string} url
 * @param {{ site: string, nomSite: string, image: Image, type: TypePage, langue?: Langue,
 *   versions?: Record<Langue, string> | null }} options versions : URL de la page dans chaque langue (hreflang)
 */
export function balisesHead(meta, url, options) {
  const { nomSite, image, langue = 'fr', versions: urls = null } = options;
  const meta_ = (/** @type {string} */ propriete, /** @type {string} */ valeur, cle = 'property') =>
    `<meta ${cle}="${propriete}" content="${attribut(valeur)}" />`;
  return [
    `<link rel="canonical" href="${attribut(url)}" />`,
    ...(urls ? balisesHreflang(urls) : []),
    // Un guide est un article ; l'accueil, les outils et les pages d'information sont des pages de site.
    meta_('og:type', options.type === 'guide' ? 'article' : 'website'),
    meta_('og:site_name', nomSite),
    meta_('og:locale', TEXTES[langue].locale),
    ...(urls ? LANGUES.filter((l) => l !== langue).map((l) => meta_('og:locale:alternate', TEXTES[l].locale)) : []),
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
 * les pages serait fausse, et les moteurs ignorent une date peu fiable. Une page qui existe dans les
 * deux langues déclare ses versions (xhtml:link hreflang), comme les balises de son <head>.
 * @param {(string | { url: string, versions: Record<Langue, string> | null })[]} pages
 */
export function sitemap(pages) {
  const entrees = pages.map((page) => {
    const { url, versions: urls } = typeof page === 'string' ? { url: page, versions: null } : page;
    if (!urls) return `  <url><loc>${attribut(url)}</loc></url>`;
    const liens = [...LANGUES.map((l) => [l, urls[l]]), ['x-default', urls.fr]].map(
      ([l, href]) => `\n    <xhtml:link rel="alternate" hreflang="${l}" href="${attribut(href)}"/>`,
    );
    return `  <url>\n    <loc>${attribut(url)}</loc>${liens.join('')}\n  </url>`;
  });
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
    `${entrees.join('\n')}\n</urlset>\n`
  );
}

/** @param {string} urlSitemap */
export function robots(urlSitemap) {
  return `User-agent: *\nAllow: /\n\nSitemap: ${urlSitemap}\n`;
}

/**
 * Image de partage d'une page, avec son texte alternatif dans la langue de la page.
 * @param {string} site
 * @param {Langue} langue
 * @returns {Image}
 */
export const imagePartage = (site, langue) => ({
  // Générée par scripts/image-og.js à partir de scripts/image-og.html.
  url: new URL(FICHIERS_IMAGE[langue], site).href,
  largeur: 1200,
  hauteur: 630,
  alt: TEXTES[langue].altImage,
});

/**
 * Plugin Vite.
 * @param {{ site: string, pages: string[] }} options
 *   site : URL publique terminée par / ; pages : chemins des fichiers HTML (français et anglais)
 * @returns {import('vite').Plugin}
 */
export function referencement({ site, pages }) {
  return {
    name: 'referencement',
    transformIndexHtml: {
      order: 'pre',
      handler(html, { path }) {
        // En développement, path peut porter une requête (?ip=…) : seul le chemin compte.
        const chemin = path.split('?')[0];
        const type = typePage(chemin);
        const url = urlPage(site, chemin);
        // Page d'erreur : servie à toute adresse inconnue, elle ne doit être ni indexée ni partagée.
        if (type === 'erreur') {
          lireMeta(html);
          return html.replace('</head>', '  <meta name="robots" content="noindex" />\n  </head>');
        }
        const langue = langueDe(chemin);
        const balises = balisesHead(lireMeta(html), url, {
          site,
          nomSite: NOMS_SITE[langue],
          image: imagePartage(site, langue),
          type,
          langue,
          versions: versions(site, chemin),
        });
        return html.replace('</head>', `  ${balises}\n  </head>`);
      },
    },
    generateBundle() {
      const entrees = pages.map((chemin) => ({ url: urlPage(site, chemin), versions: versions(site, chemin) }));
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap(entrees) });
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots(new URL('sitemap.xml', site).href) });
    },
  };
}
