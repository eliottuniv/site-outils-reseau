import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  balisesHead,
  donneesStructurees,
  jsonLD,
  lireMeta,
  robots,
  sitemap,
  texteBrut,
  typePage,
  urlPage,
} from '../build/seo.js';
import { baliseTete, COULEURS_THEME, EDITEUR_ADSENSE } from '../src/layouts/tete.js';
import { LONGUEURS, lirePage } from './pages.js';

const SITE = 'https://exemple.github.io/site/';
const IMAGE = { url: `${SITE}og.png`, largeur: 1200, hauteur: 630, alt: 'Aperçu' };
const OPTIONS = { site: SITE, nomSite: 'Outils réseau', image: IMAGE };

const page = (corps = '') => `<!doctype html><html><head>
<meta name="description" content="Calcul d’un &quot;réseau&quot;." />
<title>Outil · Site</title>
</head><body><main><h1>Mon outil</h1>${corps}</main></body></html>`;

describe('texteBrut', () => {
  it('retire les balises sans couper les mots ni séparer la ponctuation', () => {
    expect(texteBrut('Le réseau <code>10.0.0.0/8</code>. <strong>Très</strong> privé')).toBe(
      'Le réseau 10.0.0.0/8. Très privé',
    );
  });
  it('sépare les blocs et fusionne les espaces', () => {
    expect(texteBrut('<p>Un.</p>\n   <p>Deux.</p><ul><li>a</li><li>b</li></ul>')).toBe('Un. Deux. a b');
  });
  it('décode les entités nommées et numériques', () => {
    expect(texteBrut('a &lt; b &amp;&amp; c &gt; d &quot;x&quot; &#39;y&#39; &#x2192; &inconnue;')).toBe(
      'a < b && c > d "x" \'y\' → &inconnue;',
    );
  });
});

describe('lireMeta', () => {
  it('lit le titre, la description, le h1 et les questions de la FAQ', () => {
    const meta = lireMeta(
      page(`<details class="faq-question"><summary>Pourquoi <code>/31</code> ?</summary>
        <div class="faq-reponse"><p>RFC 3021.</p></div></details>
        <details><summary>Autre détail</summary>pas une question</details>
        <details class="faq-question" open>
          <summary>Et /32 ?</summary><div><p>Un hôte.</p><p>Seul.</p></div>
        </details>`),
    );
    expect(meta).toEqual({
      titre: 'Outil · Site',
      description: 'Calcul d’un "réseau".',
      titreOutil: 'Mon outil',
      faq: [
        { question: 'Pourquoi /31 ?', reponse: 'RFC 3021.' },
        { question: 'Et /32 ?', reponse: 'Un hôte. Seul.' },
      ],
      ariane: null,
      date: null,
    });
  });
  it('lit le nom de la page dans le fil d’Ariane visible', () => {
    const fil =
      '<nav class="fil-ariane" aria-label="Fil d’Ariane"><ol><li><a href="/">Accueil</a></li>' +
      '<li><span aria-current="page">Découpage &amp; VLSM</span></li></ol></nav>';
    expect(lireMeta(page(fil)).ariane).toBe('Découpage & VLSM');
  });
  it('refuse une page sans titre ou sans description', () => {
    expect(() => lireMeta('<html><head><title>T</title></head></html>')).toThrow();
    expect(() => lireMeta('<meta name="description" content="D" />')).toThrow();
  });
});

describe('urlPage', () => {
  it("sert l'accueil à la racine du site", () => {
    expect(urlPage(SITE, 'index.html')).toBe(SITE);
    expect(urlPage(SITE, '/index.html')).toBe(SITE);
  });
  it('résout les pages par rapport au site', () => {
    expect(urlPage(SITE, 'outils/vlsm.html')).toBe(`${SITE}outils/vlsm.html`);
    expect(urlPage(SITE, '/outils/vlsm.html')).toBe(`${SITE}outils/vlsm.html`);
  });
});

describe('jsonLD', () => {
  it('ne peut pas fermer la balise <script>', () => {
    const texte = jsonLD({ a: '</script><script>alert(1)</script>' });
    expect(texte).not.toContain('<');
    expect(JSON.parse(texte)).toEqual({ a: '</script><script>alert(1)</script>' });
  });
});

describe('donneesStructurees', () => {
  const meta = {
    titre: 'T',
    description: 'D',
    titreOutil: 'Outil',
    faq: [{ question: 'Q ?', reponse: 'R.' }],
    ariane: /** @type {string | null} */ (null),
    date: /** @type {string | null} */ (null),
  };
  const ariane = (/** @type {string} */ url, /** @type {string} */ nom) => ({
    '@type': 'BreadcrumbList',
    '@id': `${url}#ariane`,
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Accueil', item: SITE },
      { '@type': 'ListItem', position: 2, name: nom, item: url },
    ],
  });

  it("décrit l'accueil comme un WebSite", () => {
    expect(donneesStructurees(meta, SITE, { ...OPTIONS, type: 'accueil' })).toMatchObject({
      '@type': 'WebSite',
      name: 'Outils réseau',
      url: SITE,
    });
  });
  it('décrit un outil comme une WebApplication gratuite suivie de sa FAQ', () => {
    const url = `${SITE}outils/x.html`;
    const { '@graph': graphe } = /** @type {{ '@graph': Record<string, any>[] }} */ (
      donneesStructurees(meta, url, { ...OPTIONS, type: 'outil' })
    );
    expect(graphe[0]).toMatchObject({ '@type': 'WebApplication', name: 'Outil', url, isAccessibleForFree: true });
    expect(graphe[0].offers).toEqual({ '@type': 'Offer', price: '0', priceCurrency: 'EUR' });
    expect(graphe[1]).toMatchObject({
      '@type': 'FAQPage',
      mainEntity: [{ '@type': 'Question', name: 'Q ?', acceptedAnswer: { '@type': 'Answer', text: 'R.' } }],
    });
  });
  it('ajoute le fil d’Ariane d’un outil après sa FAQ', () => {
    const url = `${SITE}outils/x.html`;
    const { '@graph': graphe } = /** @type {{ '@graph': unknown[] }} */ (
      donneesStructurees({ ...meta, ariane: 'Mon outil' }, url, { ...OPTIONS, type: 'outil' })
    );
    expect(graphe).toHaveLength(3);
    expect(graphe[2]).toEqual(ariane(url, 'Mon outil'));
  });
  it('décrit une page d’information avec son fil d’Ariane dans un graphe', () => {
    const url = `${SITE}contact.html`;
    expect(donneesStructurees({ ...meta, ariane: 'Contact' }, url, { ...OPTIONS, type: 'page' })).toEqual({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebPage',
          name: 'Outil',
          url,
          description: 'D',
          inLanguage: 'fr',
          isPartOf: { '@type': 'WebSite', name: 'Outils réseau', url: SITE },
        },
        ariane(url, 'Contact'),
      ],
    });
  });
  it('omet la FAQPage sans question', () => {
    const { '@graph': graphe } = /** @type {{ '@graph': unknown[] }} */ (
      donneesStructurees({ ...meta, faq: [] }, SITE, { ...OPTIONS, type: 'outil' })
    );
    expect(graphe).toHaveLength(1);
  });
  it('décrit une page d’information comme une WebPage du site, sans application ni FAQ', () => {
    const url = `${SITE}mentions-legales.html`;
    expect(donneesStructurees(meta, url, { ...OPTIONS, type: 'page' })).toEqual({
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'Outil',
      url,
      description: 'D',
      inLanguage: 'fr',
      isPartOf: { '@type': 'WebSite', name: 'Outils réseau', url: SITE },
    });
  });
});

describe('donneesStructurees (guides)', () => {
  const meta = {
    titre: 'T',
    description: 'D',
    titreOutil: 'Calculer un plan VLSM',
    faq: [{ question: 'Q ?', reponse: 'R.' }],
    ariane: 'Guide VLSM',
    date: '2026-12-12',
  };
  const url = `${SITE}guides/vlsm.html`;
  const { '@graph': graphe } = /** @type {{ '@graph': Record<string, any>[] }} */ (
    donneesStructurees(meta, url, { ...OPTIONS, type: 'guide' })
  );

  it('décrit un guide comme un Article gratuit, daté, illustré par l’image de partage', () => {
    expect(graphe.map((n) => n['@type'])).toEqual(['Article', 'FAQPage', 'BreadcrumbList']);
    expect(graphe[0]).toMatchObject({
      '@id': `${url}#article`,
      headline: 'Calculer un plan VLSM',
      description: 'D',
      url,
      mainEntityOfPage: url,
      inLanguage: 'fr',
      isAccessibleForFree: true,
      image: IMAGE.url,
      datePublished: '2026-12-12',
      dateModified: '2026-12-12',
      author: { '@type': 'Organization', name: 'Outils réseau', url: SITE },
    });
    expect(graphe[2].itemListElement[1]).toEqual({ '@type': 'ListItem', position: 2, name: 'Guide VLSM', item: url });
  });
  it('omet la date, la FAQ et le fil d’Ariane absents', () => {
    const { '@graph': seul } = /** @type {{ '@graph': Record<string, any>[] }} */ (
      donneesStructurees({ ...meta, faq: [], ariane: null, date: null }, url, { ...OPTIONS, type: 'guide' })
    );
    expect(seul).toHaveLength(1);
    expect(seul[0]).not.toHaveProperty('datePublished');
  });
  it('lit la date de mise à jour affichée', () => {
    const html = page('<p class="maj">Mis à jour le <time datetime="2026-12-12">12 décembre 2026</time>.</p>');
    expect(lireMeta(html).date).toBe('2026-12-12');
  });
  it('déclare le type Open Graph « article » pour un guide seulement', () => {
    expect(balisesHead(meta, url, { ...OPTIONS, type: 'guide' })).toContain(
      '<meta property="og:type" content="article" />',
    );
    expect(balisesHead(meta, url, { ...OPTIONS, type: 'outil' })).toContain(
      '<meta property="og:type" content="website" />',
    );
  });
});

describe('typePage', () => {
  it("distingue l'accueil, les outils et les pages d'information", () => {
    expect(typePage('/')).toBe('accueil');
    expect(typePage('/index.html?ip=1')).toBe('accueil');
    expect(typePage('/outils/vlsm.html')).toBe('outil');
    expect(typePage('outils/dns-lookup.html')).toBe('outil');
    expect(typePage('/mentions-legales.html')).toBe('page');
    expect(typePage('/guides/calculer-masque-vlsm-etape-par-etape.html')).toBe('guide');
    expect(typePage('politique-confidentialite.html')).toBe('page');
    expect(typePage('/404.html')).toBe('erreur');
  });
});

describe('balisesHead', () => {
  it('échappe les attributs et produit des URL absolues', () => {
    const html = balisesHead(lireMeta(page()), `${SITE}outils/x.html`, { ...OPTIONS, type: 'outil' });
    expect(html).toContain(`<link rel="canonical" href="${SITE}outils/x.html" />`);
    expect(html).toContain('<meta property="og:description" content="Calcul d’un &quot;réseau&quot;." />');
    expect(html).toContain(`<meta property="og:image" content="${SITE}og.png" />`);
    expect(html).toContain('<meta property="og:image:width" content="1200" />');
    expect(html).toContain('<meta property="og:image:height" content="630" />');
    expect(html).toContain('<meta property="og:image:alt" content="Aperçu" />');
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />');
    expect(html).toContain('<script type="application/ld+json">');
  });
});

it('choisit la petite carte Twitter pour une image carrée', () => {
  const carree = {
    ...OPTIONS,
    image: { ...IMAGE, largeur: 512, hauteur: 512 },
    type: /** @type {const} */ ('accueil'),
  };
  expect(balisesHead(lireMeta(page()), SITE, carree)).toContain('<meta name="twitter:card" content="summary" />');
});

describe('sitemap et robots', () => {
  it('liste chaque URL une fois, au format sitemaps.org', () => {
    const xml = sitemap([SITE, `${SITE}a.html?x=1&y=2`]);
    expect(xml).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>\n<urlset xmlns="http:\/\/www.sitemaps.org/);
    expect(xml).toContain(`<url><loc>${SITE}</loc></url>`);
    expect(xml).toContain(`<loc>${SITE}a.html?x=1&amp;y=2</loc>`);
  });
  it('autorise tout et indique le plan du site', () => {
    expect(robots(`${SITE}sitemap.xml`)).toBe(`User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);
  });
});

describe('pages du site', () => {
  const racine = resolve(import.meta.dirname, '..');

  it('ont une image de partage de 1200 × 630 dans public/', () => {
    const png = readFileSync(resolve(racine, 'public/og-image.png'));
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
  });
  const chemins = [
    'index.html',
    'outils/sous-reseau.html',
    'outils/convertisseur.html',
    'outils/vlsm.html',
    'outils/ipv6.html',
    'outils/appartenance.html',
    'outils/agregation.html',
    'outils/mon-ip.html',
    'outils/generateur-mot-de-passe.html',
    'outils/dns-lookup.html',
    'outils/schema-reseau.html',
    'outils/entrainement.html',
    'guides/calculer-masque-vlsm-etape-par-etape.html',
    'guides/comprendre-notation-cidr-et-sous-reseaux-ipv4.html',
    'guides/ports-tcp-udp-essentiels.html',
    'guides/adresses-ip-privees-et-reservees.html',
    'a-propos.html',
    'contact.html',
    'mentions-legales.html',
    'politique-confidentialite.html',
  ];
  const metas = chemins.map((chemin) => lireMeta(lirePage(chemin)));

  it('ont un titre et une description uniques et de longueur raisonnable', () => {
    expect(new Set(metas.map((m) => m.titre)).size).toBe(chemins.length);
    expect(new Set(metas.map((m) => m.description)).size).toBe(chemins.length);
    for (const { titre, description } of metas) {
      expect(titre.length, titre).toBeGreaterThanOrEqual(LONGUEURS.titre.min);
      expect(titre.length, titre).toBeLessThanOrEqual(LONGUEURS.titre.max);
      expect(description.length, description).toBeGreaterThanOrEqual(LONGUEURS.description.min);
      expect(description.length, description).toBeLessThanOrEqual(LONGUEURS.description.max);
    }
  });
  it('ont chacune trois à cinq questions fréquentes, sauf les pages d’information', () => {
    expect(metas.map((m) => m.faq.length)).toEqual([3, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 3, 3, 5, 5, 0, 0, 0, 0]);
    for (const { faq } of metas) {
      for (const { question, reponse } of faq) {
        expect(question).toMatch(/\?$/);
        expect(reponse.length).toBeGreaterThan(80);
      }
    }
  });
  it('sont toutes des entrées du build, donc dans le sitemap', () => {
    const config = readFileSync(resolve(racine, 'vite.config.js'), 'utf8');
    for (const chemin of chemins) expect(config).toContain(`'${chemin}'`);
  });
  it('ont une page 404 construite, hors du sitemap, au titre et à la description propres', () => {
    const config = readFileSync(resolve(racine, 'vite.config.js'), 'utf8');
    expect(config).toContain("const pageErreur = { 404: '404.html' }");
    const erreur = lireMeta(lirePage('404.html'));
    expect(metas.map((m) => m.titre)).not.toContain(erreur.titre);
    expect(erreur.description.length).toBeGreaterThanOrEqual(LONGUEURS.description.min);
    expect(erreur.description.length).toBeLessThanOrEqual(LONGUEURS.description.max);
  });
  it('affichent la date de mise à jour de chaque guide', () => {
    for (const [i, chemin] of chemins.entries()) {
      if (typePage(chemin) !== 'guide') continue;
      expect(metas[i].date, chemin).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
  it('ne lient que des pages qui existent', () => {
    for (const chemin of [...chemins, '404.html']) {
      const html = lirePage(chemin);
      for (const [, cible] of html.matchAll(/href="\/([^"#?]*)/g)) {
        if (cible === '' || !cible.endsWith('.html')) continue;
        expect(chemins, `${chemin} → /${cible}`).toContain(cible);
      }
    }
  });
  it('reçoivent au build le thème sombre par défaut, sa couleur de barre et le script du thème mémorisé', () => {
    const tete = baliseTete();
    expect(tete).toContain('<meta name="color-scheme" content="dark light" />');
    expect(tete).toContain(`<meta name="theme-color" content="${COULEURS_THEME.sombre}" />`);
    expect(tete).toContain(`'${COULEURS_THEME.clair}'`);
    // La balise viewport sert de repère d'insertion : chaque page doit l'avoir.
    for (const chemin of [...chemins, '404.html'])
      expect(lirePage(chemin), chemin).toMatch(/<meta name="viewport"[^>]*>/);
  });
  it('reçoivent la balise Google AdSense, dont l’éditeur est celui déclaré dans ads.txt', () => {
    expect(baliseTete()).toContain(
      '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6278205812695717" crossorigin="anonymous"></script>',
    );
    expect(readFileSync(resolve(import.meta.dirname, '../public/ads.txt'), 'utf8').trim()).toBe(
      `google.com, ${EDITEUR_ADSENSE.replace(/^ca-/, '')}, DIRECT, f08c47fec0942fa0`,
    );
  });
});
