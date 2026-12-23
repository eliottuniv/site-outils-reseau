import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ajouterAudience, appliquerGabarit, scriptAudience } from '../build/gabarit.js';
import {
  FAMILLES,
  GUIDES,
  guideDe,
  guidesDe,
  normaliserChemin,
  OUTILS,
  outilDe,
  PAGES_INFO,
  PIED_LOCAL,
} from '../src/catalogue/index.js';
import { comparatif, listeOutils } from '../src/layouts/accueil.js';
import { carte, filAriane, voirAussi, voirAussiGuide } from '../src/layouts/contenu.js';
import { entete } from '../src/layouts/entete.js';
import { echapper } from '../src/layouts/html.js';
import { pied } from '../src/layouts/pied.js';
import { lirePage } from './pages.js';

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
      expect(lirePage(guide.chemin)).toContain('<footer id="pied"></footer>');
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
        const html = lirePage(guide.chemin);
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
  it('lie chaque outil, chaque guide et chaque page d’information, et marque la page courante', () => {
    const html = entete('/outils/vlsm.html', '/');
    for (const outil of OUTILS) expect(html).toContain(`href="/${outil.chemin}"`);
    for (const guide of GUIDES) expect(html).toContain(`href="/${guide.chemin}"`);
    for (const info of PAGES_INFO) expect(html).toContain(`href="/${info.chemin}"`);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toContain('<a href="/outils/vlsm.html" aria-current="page">');
    expect(html).toContain('class="lien-evitement"');
  });
  it('range la navigation en trois menus exclusifs : outils réseau, fiches de révision, informations', () => {
    const html = entete('/', '/');
    expect(html.match(/<details class="nav-menu/g)).toHaveLength(3);
    expect(html.match(/name="menu-principal"/g)).toHaveLength(3);
    for (const menu of ['menu-outils', 'menu-guides', 'menu-infos']) expect(html).toContain(`nav-menu ${menu}"`);
    expect(html).toContain('Fiches de révision');
    expect(html).not.toContain('data-actif');
  });
  it('regroupe les outils par famille, chaque liste nommée par son titre', () => {
    const html = entete('/', '/');
    expect(html.match(/class="nav-famille"/g)).toHaveLength(FAMILLES.length);
    for (const famille of FAMILLES) {
      expect(html).toContain(`id="menu-famille-${famille}"`);
      expect(html).toContain(`aria-labelledby="menu-famille-${famille}"`);
    }
    for (const outil of OUTILS) expect(FAMILLES).toContain(outil.famille);
  });
  it('signale le menu qui contient la page courante', () => {
    const outil = entete('/outils/ipv6.html', '/');
    expect(outil).toMatch(/<details class="nav-menu menu-outils"[^>]*data-actif/);
    const guide = entete(`/${GUIDES[0].chemin}`, '/');
    expect(guide).toMatch(/<details class="nav-menu menu-guides"[^>]*data-actif/);
    expect(guide).not.toMatch(/menu-outils"[^>]*data-actif/);
    expect(entete('/contact.html', '/')).toMatch(/<details class="nav-menu menu-infos"[^>]*data-actif/);
  });
  it('écrit le bouton de thème sans aria-pressed (posé par le script selon le thème réel)', () => {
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
  it('lie les conditions d’utilisation juste après les mentions légales, dans les deux langues', () => {
    expect(pied('/contact.html', '/', OPTIONS)).toContain(
      '<a href="/mentions-legales.html">Mentions légales</a></li><li><a href="/mentions-legales.html#titre-cgu">Conditions d’utilisation</a>',
    );
    expect(pied('/en/contact.html', '/', OPTIONS)).toContain(
      '<a href="/en/legal-notice.html">Legal notice</a></li><li><a href="/en/legal-notice.html#titre-cgu">Terms of use</a>',
    );
  });
  it('lie chaque outil et chaque guide dans des colonnes dédiées', () => {
    const html = pied(`/${GUIDES[1].chemin}`, '/', OPTIONS);
    expect(html.match(/<nav class="pied-colonne"/g)).toHaveLength(3);
    for (const { chemin } of [...OUTILS, ...GUIDES]) expect(html).toContain(`href="/${chemin}"`);
    expect(html).toContain(`<a href="/${GUIDES[1].chemin}" aria-current="page">`);
  });
});

describe('cartes et voir aussi', () => {
  it('écrit une carte avec icône, titre lié et description', () => {
    const html = carte(OUTILS[0], '/');
    expect(html).toContain('class="carte-icone"');
    expect(html).toContain(`<h3><a href="/${OUTILS[0].chemin}">${echapper(OUTILS[0].titre)}</a></h3>`);
    expect(html).toContain(`<p>${echapper(OUTILS[0].description)}</p>`);
  });
  it('propose les trois outils liés', () => {
    const vlsm = /** @type {import('../src/catalogue/index.js').Outil} */ (outilDe('outils/vlsm.html'));
    const html = voirAussi(vlsm, '/');
    expect(html.match(/class="carte"/g)).toHaveLength(3);
    for (const chemin of vlsm.lies) expect(html).toContain(`href="/${chemin}"`);
  });
  it('cite sous un outil les guides qui le mettent en pratique', () => {
    const vlsm = /** @type {import('../src/catalogue/index.js').Outil} */ (outilDe('outils/vlsm.html'));
    expect(voirAussi(vlsm, '/')).toContain(`<ul class="guides-lies"`);
    expect(voirAussi(vlsm, '/')).toContain(`href="/${GUIDES[0].chemin}"`);
    const mdp = /** @type {import('../src/catalogue/index.js').Outil} */ (
      outilDe('outils/generateur-mot-de-passe.html')
    );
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
  it('refuse un outil lié inconnu', () => {
    expect(() => voirAussi({ ...OUTILS[0], lies: ['outils/absent.html'] }, '/')).toThrow(/inconnu/);
  });
});

describe('appliquerGabarit', () => {
  it('remplit l’en-tête, le pied, le fil d’Ariane, le titre et « Voir aussi » d’un outil', () => {
    const html = appliquerGabarit(
      page('<h1>Découpage VLSM</h1><form id="formulaire"></form>'),
      '/outils/vlsm.html',
      OPTIONS,
    );
    expect(html).toContain('<nav id="navigation"');
    expect(html).toContain('class="pied-grille"');
    expect(html).toContain(filAriane('Découpage VLSM', '/'));
    expect(html).toContain('<main id="contenu" class="outil outil-empilee">');
    expect(html).toMatch(/<h1>Découpage VLSM<\/h1>\s*<noscript>/);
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
  it('dispose les outils à résultat compact côte à côte avec leur saisie', () => {
    const html = appliquerGabarit(
      page('<h1>Calculateur</h1><form id="formulaire"></form>'),
      '/outils/sous-reseau.html',
      OPTIONS,
    );
    expect(html).toContain('<main id="contenu" class="outil outil-cote">');
  });
  it('remplit les zones de l’accueil : chiffres, vitrine calculée, aperçu, fiches et comparatif', () => {
    const zones = ['chiffres', 'fiches-accueil', 'comparatif', 'apercu-resultat', 'vitrine-vlsm', 'vitrine-ipv6'];
    const source = lirePage('index.html');
    for (const id of zones) expect(source, id).toMatch(new RegExp(`id="${id}"[^>]*></`));
    const html = appliquerGabarit(source, '/', OPTIONS);
    expect(html).not.toContain('fil-ariane');
    expect(html).not.toContain('voir-aussi');
    expect(html.match(/<li class="chiffre">/g)).toHaveLength(4);
    expect(html).toContain(`value="${OUTILS.length}"`);
    for (const { chemin } of GUIDES) expect(html).toContain(`<a href="/${chemin}">`);
    // Valeurs calculées par src/core/, pas recopiées : 192.168.1.10/24 et le plan VLSM d'exemple.
    expect(html).toContain('<dd class="mono" data-cle="reseau">192.168.1.0/24</dd>');
    expect(html).toContain('<dd class="mono" data-cle="hotes">254</dd>');
    expect(html).toContain('192.168.1.0/25');
    expect(html).toContain('2001:db8:85a3::8a2e:370:7334');
  });
  it('compare tous les outils, rangés par famille, avec un libellé par cellule pour les fiches mobiles', () => {
    const html = comparatif('fr', '/');
    expect(html.match(/<tr class="comparatif-famille">/g)).toHaveLength(FAMILLES.length);
    for (const outil of OUTILS) expect(html).toContain(`href="/${outil.chemin}"`);
    expect(html.match(/<th scope="row">/g)).toHaveLength(OUTILS.length);
    expect(html.match(/data-libelle="/g)).toHaveLength(OUTILS.length * 3);
    expect(html.match(/class="en-ligne"/g)).toHaveLength(OUTILS.filter((o) => o.externe).length);
  });
  it('liste tous les outils par famille sur la 404, sans fil d’Ariane', () => {
    const source = lirePage('404.html');
    expect(source).toContain('<ul class="liste-outils" id="liste-outils"></ul>');
    const html = appliquerGabarit(source, '/404.html', OPTIONS);
    expect(html).not.toContain('fil-ariane');
    for (const outil of OUTILS) expect(html).toContain(`href="/${outil.chemin}"`);
    expect(listeOutils('fr', '/').match(/class="liste-famille"/g)).toHaveLength(FAMILLES.length);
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
      const html = lirePage(chemin);
      expect(html, chemin).toContain('<header id="entete"></header>');
      expect(html, chemin).toContain('<footer id="pied"></footer>');
      expect(html, chemin).toMatch(/<main id="contenu"[^>]*>/);
      const rendu = appliquerGabarit(html, `/${chemin}`, OPTIONS);
      expect(rendu.match(/<h1[\s>]/g), chemin).toHaveLength(1);
      if (outilDe(chemin) || guideDe(chemin)) expect(rendu, chemin).toContain('fil-ariane');
    }
  });
});

describe('publicité (Google AdSense)', () => {
  it('place la balise AdSense une seule fois dans le <head> de chaque page, 404 comprise', () => {
    const chemins = [
      'index.html',
      '404.html',
      ...OUTILS.map((o) => o.chemin),
      ...GUIDES.map((g) => g.chemin),
      ...PAGES_INFO.map((p) => p.chemin),
    ];
    for (const chemin of chemins) {
      const tete = appliquerGabarit(lirePage(chemin), `/${chemin}`, OPTIONS).split('</head>')[0];
      expect(tete.match(/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js/g), chemin).toHaveLength(1);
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
      const html = ajouterAudience(lirePage(chemin), 'exemple.fr');
      expect(html.match(/cloud\.umami\.is\/script\.js/g), chemin).toHaveLength(1);
    }
  });
});
