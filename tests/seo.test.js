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
} from '../scripts/seo.js';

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
    });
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
  const meta = { titre: 'T', description: 'D', titreOutil: 'Outil', faq: [{ question: 'Q ?', reponse: 'R.' }] };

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

describe('typePage', () => {
  it("distingue l'accueil, les outils et les pages d'information", () => {
    expect(typePage('/')).toBe('accueil');
    expect(typePage('/index.html?ip=1')).toBe('accueil');
    expect(typePage('/outils/vlsm.html')).toBe('outil');
    expect(typePage('outils/dns-lookup.html')).toBe('outil');
    expect(typePage('/mentions-legales.html')).toBe('page');
    expect(typePage('politique-confidentialite.html')).toBe('page');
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
    'a-propos.html',
    'contact.html',
    'mentions-legales.html',
    'politique-confidentialite.html',
  ];
  const metas = chemins.map((chemin) => lireMeta(readFileSync(resolve(racine, chemin), 'utf8')));

  it('ont un titre et une description uniques et de longueur raisonnable', () => {
    expect(new Set(metas.map((m) => m.titre)).size).toBe(chemins.length);
    expect(new Set(metas.map((m) => m.description)).size).toBe(chemins.length);
    for (const { titre, description } of metas) {
      expect(titre.length).toBeLessThanOrEqual(70);
      expect(description.length).toBeGreaterThanOrEqual(100);
      expect(description.length).toBeLessThanOrEqual(170);
    }
  });
  it('ont chacune trois à cinq questions fréquentes, sauf l’accueil et les pages d’information', () => {
    expect(metas.map((m) => m.faq.length)).toEqual([0, 3, 3, 3, 3, 3, 3, 5, 5, 5, 0, 0, 0, 0]);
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
});
