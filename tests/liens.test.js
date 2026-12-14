/**
 * Liens du site, vérifiés sur les pages telles que le gabarit les écrit (en-tête, pied et « Voir aussi »
 * compris) : chemins internes, ancres, paramètres d'URL lus par l'outil visé, liens externes.
 */

import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { appliquerGabarit } from '../build/gabarit.js';
import { equivalent, langueDe, ROUTES } from '../src/catalogue/index.js';
import { lirePage } from './pages.js';

const racine = resolve(import.meta.dirname, '..');
const OPTIONS = { base: '/', annee: 2026, domaine: 'labo-reseau.fr' };
/** Toutes les pages : françaises, anglaises (sous /en/) et la 404. */
const PAGES = ['404.html', ...ROUTES.flatMap((r) => [r.fr, r.en])];

/** Page rendue par le gabarit, à partir de sa source. */
const rendu = new Map(PAGES.map((chemin) => [chemin, appliquerGabarit(lirePage(chemin), `/${chemin}`, OPTIONS)]));

/** Page visée par un chemin d'URL : « / » et « /en/ » sont les accueils. @param {string} chemin */
const pageDe = (chemin) => (chemin.endsWith('/') ? `${chemin.slice(1)}index.html` : chemin.slice(1));

/** Balises ouvrantes d'une page, avec leurs attributs. @param {string} html */
function balises(html) {
  return [...html.matchAll(/<([a-z][a-z0-9-]*)\b([^>]*)>/g)].map(([, nom, attributs]) => ({
    nom,
    attributs: Object.fromEntries(
      [...attributs.matchAll(/([a-z][a-z0-9:-]*)="([^"]*)"/g)].map(([, cle, valeur]) => [
        cle,
        valeur.replace(/&amp;/g, '&'),
      ]),
    ),
  }));
}

/**
 * Paramètres d'URL qu'un outil lit au chargement : clés passées à partagerParURL et lectures de
 * URLSearchParams (params.get('…')) dans son script.
 * @param {string} page
 */
function clesLues(page) {
  const script = /<script type="module" src="\/(src\/pages\/[a-z0-9/-]+\.js)"/.exec(rendu.get(page) ?? '')?.[1];
  if (!script) return new Set();
  const source = readFileSync(resolve(racine, script), 'utf8');
  return new Set([
    ...[...source.matchAll(/\[\s*'([a-z0-9-]+)',\s*[a-zA-Z]/g)].map((m) => m[1]),
    ...[...source.matchAll(/params\.get\('([a-z0-9-]+)'\)/g)].map((m) => m[1]),
  ]);
}

/** Identifiants d'une page. @param {string} html */
const identifiants = (html) => new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));

/**
 * Paramètres d'URL lus par chaque page, figés avant la refonte : les liens déjà partagés (`?ip=…`,
 * `?reseau=…&besoins=…`) doivent restaurer les mêmes saisies après elle.
 */
const PARAMETRES_PARTAGES = {
  'outils/agregation.html': ['reseaux'],
  'outils/appartenance.html': ['ip', 'reseaux'],
  'outils/convertisseur.html': ['ip', 'masque'],
  'outils/dns-lookup.html': ['nom', 'resolveur', 'type'],
  'outils/entrainement.html': ['defi', 'niveau'],
  'outils/generateur-mot-de-passe.html': [
    'ambigus',
    'chiffres',
    'longueur',
    'majuscules',
    'minuscules',
    'mode',
    'mots',
    'symboles',
  ],
  'outils/ipv6.html': ['decoupe', 'ip', 'longueur', 'mac', 'prefixe'],
  'outils/schema-reseau.html': [
    'equipement',
    'interfaces',
    'methode',
    'passerelle',
    'reseaux',
    'theme',
    'titre',
    'wan',
  ],
  'outils/sous-reseau.html': ['ip'],
  'outils/vlsm.html': ['besoins', 'reseau', 'slash31'],
  'guides/ports-tcp-udp-essentiels.html': ['categorie', 'q', 'transport'],
};

describe('liens partagés', () => {
  it('chaque page lit toujours les mêmes paramètres, dans ses deux langues', () => {
    for (const [page, cles] of Object.entries(PARAMETRES_PARTAGES)) {
      for (const langue of /** @type {const} */ (['fr', 'en'])) {
        const chemin = langue === 'fr' ? page : equivalent(page, 'en');
        expect([...clesLues(chemin ?? '')].sort(), `${chemin}`).toEqual(cles);
      }
    }
  });
});

describe('liens du site', () => {
  it('ne visent que des pages et des fichiers qui existent', () => {
    for (const [chemin, html] of rendu) {
      for (const { attributs } of balises(html)) {
        for (const cle of ['href', 'src', 'action']) {
          const cible = attributs[cle];
          if (!cible?.startsWith('/')) continue;
          const { pathname } = new URL(cible, 'https://labo-reseau.fr');
          if (pathname.endsWith('/') || pathname.endsWith('.html')) {
            expect(PAGES, `${chemin} → ${cible}`).toContain(pageDe(pathname));
          } else {
            const fichier = [resolve(racine, 'public', pathname.slice(1)), resolve(racine, pathname.slice(1))];
            expect(
              fichier.some((f) => existsSync(f)),
              `${chemin} → ${cible}`,
            ).toBe(true);
          }
        }
      }
    }
  });
  it('ont des ancres qui existent dans la page visée', () => {
    for (const [chemin, html] of rendu) {
      for (const { attributs } of balises(html)) {
        const cible = attributs.href;
        if (!cible?.includes('#')) continue;
        const [adresse, ancre] = cible.split('#');
        const page = adresse === '' ? chemin : pageDe(new URL(adresse, 'https://labo-reseau.fr').pathname);
        expect(identifiants(rendu.get(page) ?? ''), `${chemin} → ${cible}`).toContain(ancre);
      }
    }
  });
  it('ne passent à un outil que des paramètres qu’il lit', () => {
    let verifies = 0;
    for (const [chemin, html] of rendu) {
      for (const { attributs } of balises(html)) {
        const cible = attributs.href;
        if (!cible?.startsWith('/') || !cible.includes('?')) continue;
        const url = new URL(cible, 'https://labo-reseau.fr');
        const lues = clesLues(pageDe(url.pathname));
        for (const cle of url.searchParams.keys()) expect(lues, `${chemin} → ${cible}`).toContain(cle);
        verifies++;
      }
      // Formulaires GET vers un outil : chaque champ nommé doit être lu par la page visée.
      for (const [, action, contenu] of html.matchAll(
        /<form[^>]*action="(\/[^"]+)"[^>]*method="get"[^>]*>([\s\S]*?)<\/form>/g,
      )) {
        const lues = clesLues(pageDe(action));
        for (const [, nom] of contenu.matchAll(/\sname="([^"]+)"/g))
          expect(lues, `${chemin} → ${action}`).toContain(nom);
        verifies++;
      }
    }
    expect(verifies).toBeGreaterThan(30);
  });
  it('n’utilisent que HTTPS vers l’extérieur, et protègent les nouveaux onglets', () => {
    for (const [chemin, html] of rendu) {
      for (const { nom, attributs } of balises(html)) {
        const cible = attributs.href ?? attributs.src ?? '';
        if (nom === 'svg' || cible.startsWith('http://www.w3.org/')) continue;
        expect(cible.startsWith('http://'), `${chemin} → ${cible}`).toBe(false);
        if (attributs.target === '_blank') expect(attributs.rel ?? '', `${chemin} → ${cible}`).toMatch(/\bnoopener\b/);
      }
    }
  });
  it('relient chaque nouvelle page depuis la navigation de toutes les pages', () => {
    for (const [chemin, html] of rendu) {
      for (const page of [
        'outils/schema-reseau.html',
        'outils/entrainement.html',
        'guides/ports-tcp-udp-essentiels.html',
        'guides/adresses-ip-privees-et-reservees.html',
      ]) {
        expect(html, chemin).toContain(`href="/${equivalent(page, langueDe(chemin))}"`);
      }
    }
  });
  it('lisent bien les paramètres annoncés par les liens de défi et de recherche', () => {
    expect(clesLues('outils/entrainement.html')).toEqual(new Set(['niveau', 'defi']));
    expect(clesLues('guides/ports-tcp-udp-essentiels.html')).toEqual(new Set(['q', 'transport', 'categorie']));
    expect(clesLues('outils/appartenance.html')).toEqual(new Set(['reseaux', 'ip']));
    for (const { fr, en } of ROUTES) expect(clesLues(en), en).toEqual(clesLues(fr));
  });
});
