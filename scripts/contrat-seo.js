/**
 * Contrat de référencement : ce que les moteurs de recherche lisent de chaque page publiée.
 *
 *   node scripts/contrat-seo.js           compare dist/ à tests/fixtures/contrat-seo.json (échec au moindre écart)
 *   node scripts/contrat-seo.js --figer   enregistre l'état de dist/ comme nouvelle référence
 *
 * Il couvre la liste des fichiers publiés, et pour chaque page : langue, titre, description, robots,
 * canonique, hreflang, Open Graph et Twitter, JSON-LD, titre h1, balises Umami et AdSense ; pour les pages
 * d'information (mentions légales, confidentialité, à propos, contact), le texte intégral de <main> ;
 * enfin sitemap.xml, robots.txt, CNAME, ads.txt et le fichier de vérification Google, à l'identique.
 * La vérification est lancée par `npm run build`, en local comme dans GitHub Actions.
 */

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { texteBrut } from '../build/seo.js';

const racine = resolve(import.meta.dirname, '..');
const dist = join(racine, 'dist');
const reference = join(racine, 'tests/fixtures/contrat-seo.json');

/** Pages dont le texte doit rester identique au caractère près (conformité LCEN, RGPD, AdSense). */
const PAGES_TEXTE = new Set([
  'a-propos.html',
  'contact.html',
  'mentions-legales.html',
  'politique-confidentialite.html',
  'en/about.html',
  'en/contact.html',
  'en/legal-notice.html',
  'en/privacy-policy.html',
]);

/** Fichiers publics hors HTML dont la présence fait partie du contrat (images de partage citées par og:image). */
const PUBLICS = ['CNAME', 'og-image.png', 'og-image-en.png'];

/** Fichiers copiés tels quels, comparés octet par octet. */
const FICHIERS_BRUTS = ['sitemap.xml', 'robots.txt', 'CNAME', 'ads.txt', 'google2c4e0b822b4b74e4.html'];

/**
 * Tous les fichiers d'un dossier, en chemins relatifs à barres obliques.
 * @param {string} dossier
 * @returns {string[]}
 */
function fichiers(dossier) {
  return readdirSync(dossier, { withFileTypes: true, recursive: true })
    .filter((f) => f.isFile())
    .map((f) => relative(dist, join(f.parentPath, f.name)).replaceAll('\\', '/'))
    .sort();
}

/**
 * Valeur d'un attribut dans une balise.
 * @param {string} balise
 * @param {string} nom
 */
const attribut = (balise, nom) => balise.match(new RegExp(`\\s${nom}="([^"]*)"`))?.[1] ?? null;

/**
 * Ce que le contrat retient d'une page HTML construite.
 * @param {string} html
 * @param {string} chemin
 */
function lirePage(html, chemin) {
  const tete = html.slice(0, html.indexOf('</head>'));
  const metas = [...tete.matchAll(/<meta\s[^>]*>/g)].map((m) => m[0]);
  const liens = [...tete.matchAll(/<link\s[^>]*>/g)].map((m) => m[0]);
  const meta = (/** @type {string} */ nom) =>
    metas.find((b) => attribut(b, 'name') === nom || attribut(b, 'property') === nom);
  /** @type {Record<string, string | null>} */
  const sociaux = {};
  for (const b of metas) {
    const cle = attribut(b, 'property') ?? attribut(b, 'name');
    if (cle && /^(og|twitter):/.test(cle)) sociaux[cle] = attribut(b, 'content');
  }
  const h1 = html.match(/<h1[\s>][\s\S]*?<\/h1>/)?.[0];
  const main = html.match(/<main[\s>][\s\S]*<\/main>/)?.[0];
  return {
    langue: html.match(/<html[^>]*\slang="([^"]*)"/)?.[1] ?? null,
    titre: texteBrut(tete.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? ''),
    description: attribut(meta('description') ?? '', 'content'),
    robots: attribut(meta('robots') ?? '', 'content'),
    canonique: attribut(liens.find((b) => attribut(b, 'rel') === 'canonical') ?? '', 'href'),
    hreflang: Object.fromEntries(
      liens
        .filter((b) => attribut(b, 'rel') === 'alternate' && attribut(b, 'hreflang'))
        .map((b) => [attribut(b, 'hreflang'), attribut(b, 'href')]),
    ),
    sociaux,
    jsonld: [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) =>
      JSON.parse(m[1]),
    ),
    h1: h1 ? texteBrut(h1) : null,
    audience: tete.match(/<script[^>]*cloud\.umami\.is[^>]*><\/script>/)?.[0] ?? null,
    publicite: tete.match(/<script[^>]*pagead2\.googlesyndication\.com[^>]*><\/script>/)?.[0] ?? null,
    ...(PAGES_TEXTE.has(chemin) && main ? { texte: texteBrut(main) } : {}),
  };
}

/** État actuel de dist/. */
function etat() {
  const tous = fichiers(dist);
  const pages = tous.filter((f) => f.endsWith('.html') && !f.startsWith('google'));
  return {
    publies: tous.filter((f) => /\.(html|xml)$/.test(f) || /^[^/]+\.txt$/.test(f) || PUBLICS.includes(f)),
    pages: Object.fromEntries(pages.map((p) => [p, lirePage(readFileSync(join(dist, p), 'utf8'), p)])),
    bruts: Object.fromEntries(FICHIERS_BRUTS.map((f) => [f, readFileSync(join(dist, f), 'utf8')])),
  };
}

/**
 * Différences entre deux valeurs JSON, en chemins lisibles.
 * @param {unknown} attendu
 * @param {unknown} obtenu
 * @param {string} chemin
 * @returns {string[]}
 */
function ecarts(attendu, obtenu, chemin = '') {
  if (JSON.stringify(attendu) === JSON.stringify(obtenu)) return [];
  const objet = (/** @type {unknown} */ v) => v !== null && typeof v === 'object';
  if (!objet(attendu) || !objet(obtenu) || Array.isArray(attendu) !== Array.isArray(obtenu)) {
    return [`${chemin}\n    attendu : ${JSON.stringify(attendu)}\n    obtenu  : ${JSON.stringify(obtenu)}`];
  }
  const a = /** @type {Record<string, unknown>} */ (attendu);
  const o = /** @type {Record<string, unknown>} */ (obtenu);
  return [...new Set([...Object.keys(a), ...Object.keys(o)])].flatMap((cle) =>
    ecarts(a[cle], o[cle], chemin ? `${chemin} › ${cle}` : cle),
  );
}

const actuel = etat();
if (process.argv.includes('--figer')) {
  writeFileSync(reference, `${JSON.stringify(actuel, null, 2)}\n`);
  console.log(`Contrat SEO figé : ${Object.keys(actuel.pages).length} pages.`);
} else {
  const liste = ecarts(JSON.parse(readFileSync(reference, 'utf8')), actuel);
  if (liste.length) {
    console.error(`Contrat SEO rompu (${liste.length} écart${liste.length > 1 ? 's' : ''}) :\n`);
    for (const e of liste.slice(0, 40)) console.error(`  ${e}`);
    process.exit(1);
  }
  console.log(`Contrat SEO respecté : ${Object.keys(actuel.pages).length} pages identiques.`);
}
