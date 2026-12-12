import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ajouterAudience,
  appliquerGabarit,
  carte,
  echapper,
  entete,
  filAriane,
  pied,
  scriptAudience,
  voirAussi,
} from '../scripts/gabarit.js';
import { normaliserChemin, OUTILS, outilDe, PAGES_INFO, PIED_LOCAL } from '../src/lib/catalogue.js';

const OPTIONS = { base: '/', annee: 2026, domaine: 'exemple.fr' };
const racine = resolve(import.meta.dirname, '..');

const page = (corps = '<h1>Titre</h1>') =>
  `<html><body><header id="entete"></header><main id="contenu">${corps}</main><footer id="pied"></footer></body></html>`;

describe('catalogue', () => {
  it('normalise les chemins comme GitHub Pages les sert', () => {
    expect(normaliserChemin('/')).toBe('');
    expect(normaliserChemin('/index.html')).toBe('');
    expect(normaliserChemin('/outils/vlsm.html?reseau=1#x')).toBe('outils/vlsm');
    expect(normaliserChemin('outils/vlsm')).toBe('outils/vlsm');
  });
  it('retrouve un outil par son chemin, avec ou sans extension', () => {
    expect(outilDe('/outils/vlsm')?.titre).toBe('Découpage VLSM');
    expect(outilDe('/contact.html')).toBeUndefined();
  });
  it('a des chemins uniques, et des outils liés qui existent et diffèrent de l’outil', () => {
    expect(new Set(OUTILS.map((o) => o.chemin)).size).toBe(OUTILS.length);
    for (const outil of OUTILS) {
      expect(outil.lies, outil.chemin).toHaveLength(3);
      expect(new Set(outil.lies).size).toBe(3);
      for (const chemin of outil.lies) {
        expect(outilDe(chemin), chemin).toBeDefined();
        expect(chemin).not.toBe(outil.chemin);
      }
    }
  });
});

describe('echapper', () => {
  it('neutralise le HTML', () => {
    expect(echapper('<a href="x">&</a>')).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;');
  });
});

describe('entete', () => {
  it('lie chaque outil et marque la page courante', () => {
    const html = entete('/outils/vlsm.html', '/');
    for (const outil of OUTILS) expect(html).toContain(`href="/${outil.chemin}"`);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toContain('<a href="/outils/vlsm.html" aria-current="page">');
    expect(html).toContain('class="lien-evitement"');
  });
  it('écrit le bouton de thème sans aria-pressed (posé par layout.js selon le thème réel)', () => {
    const bouton = entete('/', '/').match(/<button[^>]*bouton-theme[^>]*>/)?.[0];
    expect(bouton).toBeDefined();
    expect(bouton).not.toContain('aria-pressed');
  });
  it('préfixe les liens par la base', () => {
    expect(entete('/', '/site/')).toContain('href="/site/outils/ipv6.html"');
  });
});

describe('pied', () => {
  it('signale les services externes sur les outils qui en utilisent', () => {
    expect(pied('/outils/dns-lookup.html', '/', OPTIONS)).toContain('Cloudflare');
    expect(pied('/outils/vlsm.html', '/', OPTIONS)).toContain(echapper(PIED_LOCAL));
  });
  it('lie les pages d’information et marque la courante', () => {
    const html = pied('/contact.html', '/', OPTIONS);
    for (const { chemin } of PAGES_INFO) expect(html).toContain(`href="/${chemin}"`);
    expect(html).toContain('<a href="/contact.html" aria-current="page">Contact</a>');
    expect(html).toContain('© 2026 Outils réseau · exemple.fr');
  });
});

describe('cartes et voir aussi', () => {
  it('écrit une carte avec titre lié, description et notions', () => {
    const html = carte(OUTILS[0], 2, '/');
    expect(html).toContain('style="--i: 2"');
    expect(html).toContain(`<h3><a href="/${OUTILS[0].chemin}">${echapper(OUTILS[0].titre)}</a></h3>`);
    expect(html).toContain('class="etiquettes"');
  });
  it('propose les trois outils liés, sans les notions', () => {
    const vlsm = /** @type {import('../src/lib/catalogue.js').Outil} */ (outilDe('outils/vlsm.html'));
    const html = voirAussi(vlsm, '/');
    expect(html.match(/class="carte"/g)).toHaveLength(3);
    for (const chemin of vlsm.lies) expect(html).toContain(`href="/${chemin}"`);
    expect(html).not.toContain('class="etiquettes"');
  });
  it('refuse un outil lié inconnu', () => {
    expect(() => voirAussi({ ...OUTILS[0], lies: ['outils/absent.html'] }, '/')).toThrow(/inconnu/);
  });
});

describe('appliquerGabarit', () => {
  it('remplit l’en-tête, le pied, le fil d’Ariane, le titre et « Voir aussi » d’un outil', () => {
    const html = appliquerGabarit(page('<h1>Découpage VLSM</h1><p>Texte</p>'), '/outils/vlsm.html', OPTIONS);
    expect(html).toContain('<nav id="navigation"');
    expect(html).toContain('class="liens-pied"');
    expect(html).toContain(filAriane('Découpage VLSM', '/'));
    expect(html).toMatch(/<p class="surtitre">IPv4<\/p>\s*<h1><span class="titre-icone"/);
    expect(html).toContain('<noscript>');
    expect(html).toMatch(/<section class="voir-aussi"[\s\S]*<\/section>\s*<\/main>/);
  });
  it('ajoute le fil d’Ariane aux pages d’information, même si <main> a une classe', () => {
    const source = page().replace('<main id="contenu">', '<main id="contenu" class="page-info">');
    const html = appliquerGabarit(source, '/mentions-legales.html', OPTIONS);
    expect(html).toContain(`<main id="contenu" class="page-info">\n      ${filAriane('Mentions légales', '/')}`);
    expect(html).not.toContain('voir-aussi');
  });
  it('n’ajoute ni fil d’Ariane ni « Voir aussi » à l’accueil ou à la 404, mais remplit les cartes', () => {
    for (const chemin of ['/', '/404.html']) {
      const html = appliquerGabarit(page('<ul class="cartes" id="cartes"></ul>'), chemin, OPTIONS);
      expect(html).not.toContain('fil-ariane');
      expect(html).not.toContain('voir-aussi');
      expect(html.match(/class="carte"/g)).toHaveLength(OUTILS.length);
    }
  });
  it('trouve ses emplacements vides dans chaque page du site', () => {
    const chemins = ['index.html', '404.html', ...OUTILS.map((o) => o.chemin), ...PAGES_INFO.map((p) => p.chemin)];
    for (const chemin of chemins) {
      const html = readFileSync(resolve(racine, chemin), 'utf8');
      expect(html, chemin).toContain('<header id="entete"></header>');
      expect(html, chemin).toContain('<footer id="pied"></footer>');
      expect(html, chemin).toMatch(/<main id="contenu"[^>]*>/);
      const rendu = appliquerGabarit(html, `/${chemin}`, OPTIONS);
      expect(rendu.match(/<h1[\s>]/g), chemin).toHaveLength(1);
      if (outilDe(chemin)) expect(rendu, chemin).toContain('fil-ariane');
    }
  });
});

describe('mesure d’audience (Umami)', () => {
  it('écrit le script Umami limité au domaine public, sans paramètres d’URL, respectant « Ne pas suivre »', () => {
    const script = scriptAudience('exemple.fr');
    expect(script).toMatch(/^<script defer src="https:\/\/cloud\.umami\.is\/script\.js"/);
    expect(script).toContain('data-website-id="942ef59c-4e92-4626-8bde-b87ee82b28da"');
    expect(script).toContain('data-domains="exemple.fr"');
    expect(script).toContain('data-exclude-search="true"');
    expect(script).toContain('data-do-not-track="true"');
    expect(script).toMatch(/><\/script>$/);
  });
  it('l’ajoute juste avant </head>, une seule fois', () => {
    const source = '<html><head><title>T</title></head><body></body></html>';
    const html = ajouterAudience(source, 'exemple.fr');
    expect(html).toContain(`${scriptAudience('exemple.fr')}\n  </head>`);
    expect(ajouterAudience(html, 'exemple.fr')).toBe(html);
  });
  it('trouve </head> dans chaque page du site', () => {
    const chemins = ['index.html', '404.html', ...OUTILS.map((o) => o.chemin), ...PAGES_INFO.map((p) => p.chemin)];
    for (const chemin of chemins) {
      const html = ajouterAudience(readFileSync(resolve(racine, chemin), 'utf8'), 'exemple.fr');
      expect(html.match(/cloud\.umami\.is\/script\.js/g), chemin).toHaveLength(1);
    }
  });
});
