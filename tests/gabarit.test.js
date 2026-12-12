import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ajouterAudience,
  appliquerGabarit,
  carte,
  carteGuide,
  echapper,
  entete,
  filAriane,
  pied,
  scriptAudience,
  voirAussi,
  voirAussiGuide,
} from '../scripts/gabarit.js';
import {
  GUIDES,
  guideDe,
  guidesDe,
  normaliserChemin,
  OUTILS,
  outilDe,
  PAGES_INFO,
  PIED_LOCAL,
} from '../src/lib/catalogue.js';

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

describe('guides du catalogue', () => {
  it('ont un fichier, une entrée de build, une description courte et des outils existants', () => {
    const config = readFileSync(resolve(racine, 'vite.config.js'), 'utf8');
    for (const guide of GUIDES) {
      expect(guide.chemin).toMatch(/^guides\/[a-z0-9-]+\.html$/);
      expect(readFileSync(resolve(racine, guide.chemin), 'utf8')).toContain('<footer id="pied"></footer>');
      expect(config).toContain(`'${guide.chemin}'`);
      expect(guide.description.length).toBeLessThanOrEqual(160);
      expect(guide.outils.length).toBeGreaterThan(0);
      for (const chemin of guide.outils) expect(outilDe(chemin), chemin).toBeDefined();
      expect(guideDe(`/${guide.chemin}`)).toBe(guide);
    }
  });
  it('relient chaque outil cité à ses guides', () => {
    expect(guidesDe('/outils/vlsm.html').map((g) => g.chemin)).toContain(GUIDES[0].chemin);
    expect(guidesDe('/outils/dns-lookup.html').map((g) => g.chemin)).toEqual(['guides/ports-tcp-udp-essentiels.html']);
    expect(guidesDe('/outils/generateur-mot-de-passe.html')).toEqual([]);
  });
  it('sont tous liés depuis le guide de chaque outil qu’ils citent', () => {
    for (const guide of GUIDES) {
      for (const chemin of guide.outils) {
        const html = readFileSync(resolve(racine, guide.chemin), 'utf8');
        expect(html, `${guide.chemin} → ${chemin}`).toContain(`href="/${chemin}`);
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
  it('lie chaque outil et chaque guide, et marque la page courante', () => {
    const html = entete('/outils/vlsm.html', '/');
    for (const outil of OUTILS) expect(html).toContain(`href="/${outil.chemin}"`);
    for (const guide of GUIDES) expect(html).toContain(`href="/${guide.chemin}"`);
    // Un outil principal est marqué deux fois : son lien direct et son entrée du menu « Tous les outils ».
    expect(html.match(/aria-current="page"/g)).toHaveLength(2);
    expect(html.match(/<a href="\/outils\/vlsm\.html" aria-current="page">/g)).toHaveLength(2);
    expect(html).toContain('class="lien-evitement"');
  });
  it('met en avant les outils principaux, puis range tous les outils et les guides dans deux menus', () => {
    const html = entete('/', '/');
    const directs = html.slice(0, html.indexOf('<li class="nav-groupe">'));
    const principaux = OUTILS.filter((o) => o.principal);
    expect(principaux.length).toBeGreaterThanOrEqual(3);
    expect(directs.match(/<li><a href=/g)).toHaveLength(principaux.length);
    for (const outil of principaux) expect(directs).toContain(`href="/${outil.chemin}"`);
    expect(html.match(/<details class="nav-menu/g)).toHaveLength(2);
    expect(html.match(/name="menu-principal"/g)).toHaveLength(2);
    expect(html).not.toContain('data-actif');
  });
  it('signale le menu qui contient la page courante', () => {
    const outil = entete('/outils/ipv6.html', '/');
    expect(outil.match(/aria-current="page"/g)).toHaveLength(1);
    expect(outil).toMatch(/<details class="nav-menu menu-outils"[^>]*data-actif/);
    const guide = entete(`/${GUIDES[0].chemin}`, '/');
    expect(guide).toMatch(/<details class="nav-menu menu-guides"[^>]*data-actif/);
    expect(guide).not.toMatch(/menu-outils"[^>]*data-actif/);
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
  it('lie chaque guide dans une navigation dédiée', () => {
    const html = pied(`/${GUIDES[1].chemin}`, '/', OPTIONS);
    expect(html).toContain('aria-label="Guides et exercices corrigés"');
    for (const { chemin } of GUIDES) expect(html).toContain(`href="/${chemin}"`);
    expect(html).toContain(`<a href="/${GUIDES[1].chemin}" aria-current="page">`);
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
  it('cite sous un outil les guides qui le mettent en pratique', () => {
    const vlsm = /** @type {import('../src/lib/catalogue.js').Outil} */ (outilDe('outils/vlsm.html'));
    expect(voirAussi(vlsm, '/')).toContain(`<ul class="guides-lies"`);
    expect(voirAussi(vlsm, '/')).toContain(`href="/${GUIDES[0].chemin}"`);
    const mdp = /** @type {import('../src/lib/catalogue.js').Outil} */ (outilDe('outils/generateur-mot-de-passe.html'));
    expect(voirAussi(mdp, '/')).not.toContain('guides-lies');
  });
  it('propose sous un guide ses outils et les autres guides', () => {
    const html = voirAussiGuide(GUIDES[0], '/');
    expect(html.match(/class="carte"/g)).toHaveLength(GUIDES[0].outils.length);
    for (const chemin of GUIDES[0].outils) expect(html).toContain(`href="/${chemin}"`);
    expect(html).toContain(`href="/${GUIDES[1].chemin}"`);
    expect(html).not.toContain(`href="/${GUIDES[0].chemin}"`);
    expect(() => voirAussiGuide({ ...GUIDES[0], outils: ['outils/absent.html'] }, '/')).toThrow(/inconnu/);
  });
  it('écrit une carte de guide liée', () => {
    const html = carteGuide(GUIDES[0], 1, '/');
    expect(html).toContain(`<h3><a href="/${GUIDES[0].chemin}">${echapper(GUIDES[0].titre)}</a></h3>`);
    expect(html).toContain('Cours · exercices');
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
  it('ajoute à un guide son fil d’Ariane et son « Voir aussi », sans avis JavaScript', () => {
    const source = page('<h1>Guide</h1>').replace(
      '<main id="contenu">',
      '<main id="contenu" class="page-info page-guide">',
    );
    const html = appliquerGabarit(source, `/${GUIDES[0].chemin}`, OPTIONS);
    expect(html).toContain(filAriane(GUIDES[0].titre, '/'));
    expect(html).toMatch(/<section class="voir-aussi"[\s\S]*<\/section>\s*<\/main>/);
    expect(html).not.toContain('<noscript>');
  });
  it('remplit les cartes des guides de l’accueil', () => {
    const html = appliquerGabarit(page('<ul class="cartes cartes-compactes" id="guides"></ul>'), '/', OPTIONS);
    for (const { chemin } of GUIDES) expect(html).toContain(`<h3><a href="/${chemin}">`);
    const accueil = readFileSync(resolve(racine, 'index.html'), 'utf8');
    expect(accueil).toContain('<ul class="cartes cartes-compactes" id="guides"></ul>');
  });
  it('n’ajoute ni fil d’Ariane ni « Voir aussi » à l’accueil ou à la 404, mais remplit les cartes', () => {
    for (const chemin of ['/', '/404.html']) {
      const html = appliquerGabarit(page('<ul class="cartes" id="cartes"></ul>'), chemin, OPTIONS);
      expect(html).not.toContain('fil-ariane');
      expect(html).not.toContain('voir-aussi');
      expect(html.match(/class="carte"/g)).toHaveLength(OUTILS.filter((o) => !o.vedette).length);
    }
  });
  it('remplit les cartes « à la une » de l’accueil et de la 404, avec leur aperçu', () => {
    const vedettes = OUTILS.filter((o) => o.vedette);
    expect(vedettes.length).toBe(2);
    const html = appliquerGabarit(page('<ul class="cartes cartes-vedette" id="vedettes"></ul>'), '/', OPTIONS);
    expect(html.match(/class="carte carte-vedette"/g)).toHaveLength(vedettes.length);
    for (const { chemin } of vedettes) expect(html).toContain(`<h3><a href="/${chemin}">`);
    expect(html.match(/class="apercu/g)?.length).toBeGreaterThanOrEqual(vedettes.length);
    for (const chemin of ['index.html', '404.html']) {
      const source = readFileSync(resolve(racine, chemin), 'utf8');
      expect(source, chemin).toContain('<ul class="cartes cartes-vedette" id="vedettes"></ul>');
      expect(source, chemin).toContain('<ul class="cartes" id="cartes"></ul>');
    }
  });
  it('trouve ses emplacements vides dans chaque page du site', () => {
    const chemins = [
      'index.html',
      '404.html',
      ...OUTILS.map((o) => o.chemin),
      ...GUIDES.map((g) => g.chemin),
      ...PAGES_INFO.map((p) => p.chemin),
    ];
    for (const chemin of chemins) {
      const html = readFileSync(resolve(racine, chemin), 'utf8');
      expect(html, chemin).toContain('<header id="entete"></header>');
      expect(html, chemin).toContain('<footer id="pied"></footer>');
      expect(html, chemin).toMatch(/<main id="contenu"[^>]*>/);
      const rendu = appliquerGabarit(html, `/${chemin}`, OPTIONS);
      expect(rendu.match(/<h1[\s>]/g), chemin).toHaveLength(1);
      if (outilDe(chemin) || guideDe(chemin)) expect(rendu, chemin).toContain('fil-ariane');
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
    const chemins = [
      'index.html',
      '404.html',
      ...OUTILS.map((o) => o.chemin),
      ...GUIDES.map((g) => g.chemin),
      ...PAGES_INFO.map((p) => p.chemin),
    ];
    for (const chemin of chemins) {
      const html = ajouterAudience(readFileSync(resolve(racine, chemin), 'utf8'), 'exemple.fr');
      expect(html.match(/cloud\.umami\.is\/script\.js/g), chemin).toHaveLength(1);
    }
  });
});
