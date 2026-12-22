/**
 * Version anglaise du site : parité des routes, sélecteur de langue, référencement multilingue (hreflang,
 * og:locale, JSON-LD, sitemap), pages et calculateurs sans reste de français.
 */

import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { appliquerGabarit } from '../build/gabarit.js';
import { FICHIERS_IMAGE, lireMeta, referencement, texteBrut } from '../build/seo.js';
import { equivalent, langueDe, outils, ROUTES } from '../src/catalogue/index.js';
import { parseReseaux } from '../src/core/appartenance.js';
import { MOTS_ANGLAIS } from '../src/core/donnees/mots-anglais.js';
import { appreciation, creerSerie, NIVEAUX, texteBilan, verifierReponse } from '../src/core/entrainement/index.js';
import {
  calculerSousReseau,
  ErreurSaisie,
  parseAdresseEtMasque,
  parseIPv4,
  parseMasque,
  typeAdresse,
} from '../src/core/ipv4/index.js';
import { parseIPv6, typeIPv6 } from '../src/core/ipv6/index.js';
import { analyserMotDePasse, formaterDuree, genererPhrase, motsPhrase, niveauForce } from '../src/core/mot-de-passe.js';
import { compteLignes } from '../src/core/ports.js';
import {
  configurationIOS,
  construirePlan,
  descriptionSchema,
  fichierSVG,
  lireWAN,
  modeles,
  parseSousReseaux,
  planCSV,
  planMarkdown,
} from '../src/core/schema/index.js';
import { formaterTTL, lireSaisie, messageErreurDNS, traduireStatut } from '../src/core/services/dns.js';
import { calculerVLSM, parseBesoins, versCSV } from '../src/core/vlsm.js';
import { definirLangue, langue } from '../src/i18n/index.js';
import { selecteurLangue } from '../src/layouts/entete.js';
import { cheminPage, LONGUEURS, lirePage } from './pages.js';

const racine = resolve(import.meta.dirname, '..');
const lire = (/** @type {string} */ chemin) => readFileSync(resolve(racine, chemin), 'utf8');
const SITE = 'https://labo-reseau.fr/';
const OPTIONS = { base: '/', annee: 2026, domaine: 'labo-reseau.fr' };
const FRANCAIS = ROUTES.map((r) => r.fr);
const ANGLAIS = ROUTES.map((r) => r.en);

/**
 * Indices d'un texte français : lettres accentuées, guillemets « », mots outils courants.
 * @param {string} texte
 */
const indicesFrancais = (texte) =>
  [...texte.matchAll(/[àâçéèêëîïôûùœ«»]|\b(?:le|la|les|des|du|une|est|pour|avec|dans|sur|votre|vos|aucun)\b/gi)].map(
    (m) => texte.slice(Math.max(0, m.index - 30), m.index + 30),
  );

/** Page telle que servie : gabarit puis référencement. @param {string} chemin */
function servie(chemin) {
  const plugin = referencement({ site: SITE, pages: [...FRANCAIS, ...ANGLAIS] });
  const { handler } = /** @type {{ handler: (html: string, ctx: { path: string }) => string }} */ (
    plugin.transformIndexHtml
  );
  return handler(appliquerGabarit(lirePage(chemin), `/${chemin}`, OPTIONS), { path: `/${chemin}` });
}

/** @param {string} html */
const identifiants = (html) => [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]).sort();

/** @param {string} html @returns {any[]} objets JSON-LD de la page, @graph déplié */
const donneesLD = (html) =>
  [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap((m) => {
    const json = JSON.parse(m[1]);
    return json['@graph'] ?? [json];
  });

describe('table des routes', () => {
  it('associe chaque page française à une page anglaise qui existe, et réciproquement', () => {
    expect(ROUTES).toHaveLength(20);
    expect(new Set([...FRANCAIS, ...ANGLAIS]).size).toBe(40);
    for (const { fr, en } of ROUTES) {
      expect(existsSync(cheminPage(fr)), fr).toBe(true);
      expect(existsSync(cheminPage(en)), en).toBe(true);
      expect(en).toMatch(
        /^en\/(index|about|contact|legal-notice|privacy-policy|tools\/[a-z0-9-]+|guides\/[a-z0-9-]+)\.html$/,
      );
      expect([equivalent(fr, 'en'), equivalent(en, 'fr')]).toEqual([en, fr]);
      expect([langueDe(fr), langueDe(en)]).toEqual(['fr', 'en']);
    }
    expect(equivalent('/', 'en')).toBe('en/index.html');
    expect(equivalent('/en/', 'fr')).toBe('index.html');
    expect(equivalent('404.html', 'en')).toBeUndefined();
  });
  it('donne à chaque version la langue de son chemin, la même structure et le même script', () => {
    for (const { fr, en } of ROUTES) {
      const [htmlFr, htmlEn] = [lirePage(fr), lirePage(en)];
      expect(htmlFr, fr).toContain('<html lang="fr">');
      expect(htmlEn, en).toContain('<html lang="en">');
      expect(identifiants(htmlEn), en).toEqual(identifiants(htmlFr));
      const script = (/** @type {string} */ h) =>
        [...h.matchAll(/<script type="module" src="([^"]+)"/g)].map((m) => m[1]);
      expect(script(htmlEn), en).toEqual(script(htmlFr));
      const compter = (/** @type {string} */ h, /** @type {RegExp} */ motif) => h.match(motif)?.length ?? 0;
      for (const motif of [/<section/g, /<details class="faq-question"/g, /<tr\b/g, /<li\b/g, /<input\b/g]) {
        expect(compter(htmlEn, motif), `${en} ${motif}`).toBe(compter(htmlFr, motif));
      }
    }
  });
});

describe('sélecteur de langue', () => {
  it('mène à la page équivalente de l’autre langue, jamais à l’accueil', () => {
    const html = selecteurLangue('/outils/vlsm.html', '/');
    expect(html).toContain('href="/en/tools/vlsm-calculator.html" hreflang="en" lang="en" data-langue="en"');
    expect(html).toMatch(/href="\/outils\/vlsm\.html"[^>]*aria-current="true"/);
    expect(selecteurLangue('/en/guides/common-tcp-udp-ports.html', '/')).toContain(
      'href="/guides/ports-tcp-udp-essentiels.html" hreflang="fr"',
    );
  });
  it('figure dans la navigation de chaque page, desktop comme mobile (menu)', () => {
    for (const { fr, en } of ROUTES) {
      for (const [chemin, autre] of [
        [fr, en],
        [en, fr],
      ]) {
        const html = appliquerGabarit(lirePage(chemin), `/${chemin}`, OPTIONS);
        const nav = /<nav[^>]*id="navigation"[\s\S]*?<\/nav>/.exec(html)?.[0] ?? '';
        expect(nav, chemin).toContain('<ul class="nav-langues"');
        expect(nav, chemin).toContain(`href="/${autre.replace(/(^|\/)index\.html$/, '$1')}"`);
      }
    }
  });
  it('mémorise le choix sans jamais rediriger automatiquement', () => {
    const script = lire('src/components/ui/langues.js');
    expect(script).toContain("localStorage.setItem('langue'");
    expect(script).not.toMatch(/location\.(replace|assign)|location\.href\s*=|navigator\.languages?/);
  });
});

describe('référencement multilingue', () => {
  const metas = [...FRANCAIS, ...ANGLAIS].map((chemin) => ({ chemin, ...lireMeta(lirePage(chemin)) }));

  it('a des titres et descriptions uniques dans les deux langues, de longueur raisonnable', () => {
    expect(new Set(metas.map((m) => m.titre)).size).toBe(40);
    expect(new Set(metas.map((m) => m.description)).size).toBe(40);
    for (const { chemin, titre, description } of metas) {
      expect(titre.length, chemin).toBeGreaterThanOrEqual(LONGUEURS.titre.min);
      expect(titre.length, chemin).toBeLessThanOrEqual(LONGUEURS.titre.max);
      expect(description.length, chemin).toBeGreaterThanOrEqual(LONGUEURS.description.min);
      expect(description.length, chemin).toBeLessThanOrEqual(LONGUEURS.description.max);
    }
  });
  it('pose autant de questions fréquentes en anglais qu’en français', () => {
    for (const [i, { en }] of ROUTES.entries()) {
      const anglais = metas[20 + i];
      expect(anglais.faq.length, en).toBe(metas[i].faq.length);
      for (const { question } of anglais.faq) expect(question, en).toMatch(/\?$/);
    }
  });
  it('relie les deux versions par hreflang (fr, en, x-default) avec des URL complètes', () => {
    for (const { fr, en } of ROUTES) {
      const url = (/** @type {string} */ c) => SITE + c.replace(/(^|\/)index\.html$/, '$1');
      for (const chemin of [fr, en]) {
        const html = servie(chemin);
        expect(html, chemin).toContain(`<link rel="canonical" href="${url(chemin)}" />`);
        expect(html, chemin).toContain(`<link rel="alternate" hreflang="fr" href="${url(fr)}" />`);
        expect(html, chemin).toContain(`<link rel="alternate" hreflang="en" href="${url(en)}" />`);
        expect(html, chemin).toContain(`<link rel="alternate" hreflang="x-default" href="${url(fr)}" />`);
      }
      expect(servie(en)).toContain('<meta property="og:locale" content="en_US" />');
      expect(servie(en)).toContain('<meta property="og:locale:alternate" content="fr_FR" />');
      expect(servie(fr)).toContain('<meta property="og:locale" content="fr_FR" />');
    }
  });
  it('écrit en anglais les données structurées des pages anglaises, fidèles au texte visible', () => {
    for (const en of ANGLAIS) {
      const html = servie(en);
      const donnees = donneesLD(html);
      const types = donnees.map((d) => d['@type']);
      if (en.startsWith('en/tools/')) expect(types, en).toContain('WebApplication');
      if (en.startsWith('en/guides/')) expect(types, en).toContain('Article');
      if (en === 'en/index.html') expect(types).toEqual(['WebSite']);
      for (const d of donnees) if ('inLanguage' in d) expect(d.inLanguage, en).toBe('en');
      const ariane = donnees.find((d) => d['@type'] === 'BreadcrumbList');
      if (en !== 'en/index.html') {
        expect(ariane?.itemListElement[0], en).toMatchObject({ name: 'Home', item: `${SITE}en/` });
      }
      const faq = donnees.find((d) => d['@type'] === 'FAQPage');
      const visibles = en === 'en/index.html' ? [] : lireMeta(lirePage(en)).faq;
      expect(faq?.mainEntity.map((/** @type {any} */ q) => q.name) ?? [], en).toEqual(visibles.map((q) => q.question));
      expect(indicesFrancais(JSON.stringify(donnees)), en).toEqual([]);
    }
  });
  it('liste les 40 pages dans le sitemap, chacune avec ses deux versions', () => {
    const plugin = referencement({ site: SITE, pages: [...FRANCAIS, ...ANGLAIS] });
    /** @type {{ fileName: string, source: string }[]} */
    const fichiers = [];
    /** @type {Function} */ (plugin.generateBundle).call({ emitFile: (/** @type {any} */ f) => fichiers.push(f) });
    const plan = fichiers.find((f) => f.fileName === 'sitemap.xml')?.source ?? '';
    expect(plan.match(/<url>/g)).toHaveLength(40);
    expect(plan.match(/hreflang="x-default"/g)).toHaveLength(40);
    expect(plan).toContain(`<loc>${SITE}en/tools/subnet-calculator.html</loc>`);
    expect(plan).toContain(`<loc>${SITE}en/</loc>`);
  });
});

describe('images de partage', () => {
  /** @param {string} fichier */
  const dimensions = (fichier) => {
    const png = readFileSync(resolve(racine, 'public', fichier));
    return [png.subarray(1, 4).toString(), png.readUInt32BE(16), png.readUInt32BE(20)];
  };

  it('existent dans chaque langue, en 1200 × 630, et diffèrent', () => {
    expect(FICHIERS_IMAGE).toEqual({ fr: 'og-image.png', en: 'og-image-en.png' });
    for (const fichier of Object.values(FICHIERS_IMAGE)) expect(dimensions(fichier)).toEqual(['PNG', 1200, 630]);
    expect(
      readFileSync(resolve(racine, 'public/og-image-en.png')).equals(
        readFileSync(resolve(racine, 'public/og-image.png')),
      ),
    ).toBe(false);
  });
  it('sont référencées par og:image et twitter:image, l’anglaise sur toutes les pages /en/', () => {
    for (const { fr, en } of ROUTES) {
      for (const [chemin, fichier] of [
        [fr, 'og-image.png'],
        [en, 'og-image-en.png'],
      ]) {
        const html = servie(chemin);
        expect(html, chemin).toContain(`<meta property="og:image" content="${SITE}${fichier}" />`);
        expect(html, chemin).toContain(`<meta name="twitter:image" content="${SITE}${fichier}" />`);
      }
    }
  });
  it('sont générées depuis un même modèle bilingue, aux textes de l’image anglaise', () => {
    const modele = lire('scripts/image-og.html');
    for (const texte of [
      'labo-reseau.fr/en/',
      'Network Tools',
      '>Free<',
      '>No sign-up<',
      '>Offline PWA<',
      'VLSM subnetting',
    ])
      expect(modele).toContain(texte);
    expect(lire('scripts/image-og.js')).toContain("'public/og-image-en.png'");
  });
});

describe('pages anglaises', () => {
  /** Texte d'une page servie, sans scripts ni passages explicitement en français (lang="fr"). @param {string} html */
  const texteAnglais = (html) => {
    const sansFr = html
      .replace(/<script[\s\S]*?<\/script>/g, '')
      .replace(/<(a|span|p)\b[^>]*\slang="fr"[^>]*>[\s\S]*?<\/\1>/g, '')
      .replace(/<link [^>]*>/g, '');
    const attributs = [...sansFr.matchAll(/\s(?:aria-label|title|placeholder|alt|content|value)="([^"]*)"/g)].map(
      (m) => m[1],
    );
    return `${texteBrut(sansFr)} ${attributs.join(' ')}`;
  };

  it('ne contiennent aucun reste de français, en-tête, menus, cartes et pied compris', () => {
    for (const en of ANGLAIS) expect(indicesFrancais(texteAnglais(servie(en))), en).toEqual([]);
  });
  it('ne lient que des pages anglaises, sauf pour changer de langue', () => {
    for (const en of ANGLAIS) {
      const html = appliquerGabarit(lirePage(en), `/${en}`, OPTIONS);
      for (const [balise, cible] of html.matchAll(/<(?:a|form)\b[^>]*?(?:href|action)="(\/[^"#?]*)[^"]*"[^>]*>/g)) {
        if (!(cible === '/' || cible.endsWith('.html') || cible.endsWith('/'))) continue;
        if (/hreflang="fr"/.test(balise)) continue;
        expect(langueDe(cible), `${en} → ${cible}`).toBe('en');
      }
    }
  });
  it('ont des pages françaises qui ne lient que des pages françaises, sauf pour changer de langue', () => {
    for (const fr of [...FRANCAIS, '404.html']) {
      const html = appliquerGabarit(lirePage(fr), `/${fr}`, OPTIONS);
      for (const [balise, cible] of html.matchAll(/<(?:a|form)\b[^>]*?(?:href|action)="(\/[^"#?]*)[^"]*"[^>]*>/g)) {
        if (/hreflang="en"/.test(balise)) continue;
        expect(langueDe(cible), `${fr} → ${cible}`).toBe('fr');
      }
    }
  });
  it('recalculent les nombres des guides avec la bibliothèque, au format anglais', () => {
    const cidr = lirePage('en/guides/cidr-notation-explained.html');
    for (let p = 8; p <= 32; p++) {
      const r = calculerSousReseau(0, p);
      const n = (/** @type {number} */ x) => x.toLocaleString('en-US');
      expect(cidr).toContain(`/${p}</th>`);
      expect(cidr).toMatch(
        new RegExp(`>/${p}</th>.*?<td class="nombre">${n(r.nbAdresses)}</td><td class="nombre">${n(r.nbHotes)}</td>`),
      );
    }
  });
});

describe('calculateurs en anglais', () => {
  beforeEach(() => definirLangue('en'));
  afterEach(() => definirLangue('fr'));

  /** Message d'erreur d'un appel qui doit échouer. @param {() => unknown} appel */
  const erreur = (appel) => {
    try {
      appel();
    } catch (e) {
      return e instanceof Error ? e.message : String(e);
    }
    throw new Error('aucune erreur levée');
  };

  it('traduisent les erreurs de saisie, autrement qu’en français', () => {
    const appels = [
      () => parseIPv4('300.1.1.1'),
      () => parseIPv4(''),
      () => parseMasque('255.0.255.0'),
      () => parseAdresseEtMasque('10.0.0.1/33'),
      () => parseIPv6('1:::2'),
      () => parseBesoins('Servers'),
      () => parseReseaux('not a network'),
      () => lireSaisie(''),
      () => parseSousReseaux('Users 10.0.0.0/33'),
    ];
    for (const appel of appels) {
      const anglais = erreur(appel);
      definirLangue('fr');
      const francais = erreur(appel);
      definirLangue('en');
      expect(anglais).not.toBe(francais);
      expect(indicesFrancais(anglais), anglais).toEqual([]);
    }
    expect(ErreurSaisie).toBeDefined();
  });
  it('nomment les types d’adresse avec la terminologie anglaise', () => {
    expect(typeAdresse(parseIPv4('10.1.2.3'))).toBe('Private (RFC 1918)');
    expect(typeAdresse(parseIPv4('8.8.8.8'))).toBe('Public');
    expect(typeIPv6(parseIPv6('fe80::1'))).toBe('Link-local');
  });
  it('écrivent l’export VLSM en anglais, séparé par des virgules', () => {
    const { adresse, prefixe } = parseAdresseEtMasque('172.16.0.0/22');
    const resultat = calculerVLSM(adresse, prefixe, parseBesoins('Production 300\nServers 25'));
    const csv = versCSV(resultat);
    expect(csv.split('\n')[0]).toMatch(/^Name,/);
    expect(csv).not.toContain(';');
    expect(indicesFrancais(csv)).toEqual([]);
    const trop = erreur(() => calculerVLSM(adresse, prefixe, parseBesoins('A 2000')));
    expect(indicesFrancais(trop)).toEqual([]);
  });
  it('génèrent des séries d’entraînement entièrement en anglais, corrections comprises', () => {
    for (const niveau of /** @type {(keyof typeof NIVEAUX)[]} */ (Object.keys(NIVEAUX))) {
      for (const code of ['abcd', 'test1', 'zz99', 'reseau', 'exam42']) {
        for (const q of creerSerie(niveau, code)) {
          const textes = [q.consigne, q.donnee, q.format, ...q.choix, ...q.etapes, ...q.lignes.map((l) => l.libelle)];
          const remarques = ['', 'x', 'FE80::1', '255.255.255.0', '/24', q.attendu.valeur.toUpperCase()].map(
            (s) => verifierReponse(q, s).remarque ?? '',
          );
          for (const t of [...textes, ...remarques]) expect(indicesFrancais(t), `${q.type} : ${t}`).toEqual([]);
        }
      }
      const bilan = texteBilan({
        niveau,
        resultats: [true, false, true],
        duree: 95000,
        lien: 'https://labo-reseau.fr/en/',
      });
      expect(indicesFrancais(bilan), bilan).toEqual([]);
    }
    for (let score = 0; score <= 10; score++) expect(indicesFrancais(appreciation(score, 10))).toEqual([]);
  });
  it('dessinent les schémas, plans et configurations des modèles en anglais', () => {
    expect(langue()).toBe('en');
    for (const m of modeles()) {
      const plan = construirePlan({ ...m, wan: lireWAN(m.wan), lignes: parseSousReseaux(m.reseaux) });
      const svg = fichierSVG(plan, 'clair');
      expect(svg).toContain('Generated on');
      const textes = [
        m.libelle,
        m.titre,
        planCSV(plan),
        planMarkdown(plan),
        ...configurationIOS(plan).map((c) => c.texte),
        descriptionSchema(plan),
        texteBrut(svg.replace(/<\?xml[^>]*>/, '')),
        ...plan.avertissements,
      ];
      for (const t of textes) expect(indicesFrancais(t), m.libelle).toEqual([]);
    }
  });
  it('tirent les phrases de passe dans la liste anglaise et décrivent la robustesse en anglais', () => {
    expect(motsPhrase()).toBe(MOTS_ANGLAIS);
    for (const mot of genererPhrase(8).split('-')) expect(MOTS_ANGLAIS).toContain(mot);
    expect(formaterDuree(0.5)).toBe('less than a second');
    expect(niveauForce(120).nom).toBe('Very strong');
    for (const s of [1, 90, 7200, 86400 * 3, 3.2e7 * 21718, 3.2e7 * 2e6, 1e30]) {
      expect(indicesFrancais(formaterDuree(s)), String(s)).toEqual([]);
    }
    expect(indicesFrancais(JSON.stringify(analyserMotDePasse('Password2024!')))).toEqual([]);
  });
  it('traduisent les durées, statuts et erreurs DNS, et le compte des ports', () => {
    expect(formaterTTL(93784)).toBe('93,784 s (1 d 2 h)');
    for (let code = 0; code <= 5; code++) expect(indicesFrancais(JSON.stringify(traduireStatut(code)))).toEqual([]);
    expect(indicesFrancais(messageErreurDNS(new TypeError('Failed to fetch'), { enLigne: false }))).toEqual([]);
    expect(compteLignes(64, 64)).toBe('All 64 protocols in the table are shown.');
    expect(compteLignes(1, 64)).toBe('1 protocol out of 64.');
    expect(compteLignes(0, 64)).toBe('No protocol matches, out of 64.');
  });
  it('décrivent les outils du catalogue en anglais', () => {
    for (const o of outils('en')) expect(indicesFrancais(`${o.titre} ${o.description}`), o.chemin).toEqual([]);
  });
});
