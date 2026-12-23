/** Mémos et cas pratiques des guides d'outils : chaque chiffre écrit dans la page est recalculé avec src/core/. */

import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { appliquerGabarit } from '../build/gabarit.js';
import { equivalent, OUTILS } from '../src/catalogue/index.js';
import { FIABILITE } from '../src/catalogue/sources.js';
import { convertirMasque } from '../src/core/conversion.js';
import { calculerSousReseau, formatIPv4, parseIPv4 } from '../src/core/ipv4/index.js';
import { decouperPrefixeIPv6, parseIPv6 } from '../src/core/ipv6/index.js';
import {
  analyserMotDePasse,
  ESSAIS_PAR_SECONDE,
  entropieMotDePasse,
  entropiePhrase,
  motsPhrase,
  OPTIONS_DEFAUT,
} from '../src/core/mot-de-passe.js';
import { calculerVLSM, parseBesoins } from '../src/core/vlsm.js';
import { definirLangue } from '../src/i18n/index.js';
import { lirePage, racine } from './pages.js';

const LANGUES = /** @type {const} */ (['fr', 'en']);

/** @param {string} html */
const texte = (html) =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** Lignes du mémo d'une page, cellule par cellule. @param {string} chemin @returns {string[][]} */
const memo = (chemin) => {
  const corps = /<table class="resultats tableau-memo[^"]*">[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/.exec(lirePage(chemin));
  if (!corps) throw new Error(`Mémo absent : ${chemin}`);
  return [...corps[1].matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((l) =>
    [...l[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map((c) => texte(c[1])),
  );
};

/** @param {string} chemin @param {(page: string, langue: 'fr' | 'en') => void} controle */
const dansLesDeuxLangues = (chemin, controle) => {
  for (const langue of LANGUES) {
    definirLangue(langue);
    controle(/** @type {string} */ (equivalent(chemin, langue)), langue);
  }
};

afterEach(() => definirLangue('fr'));

describe('mémos des guides d’outils', () => {
  it('convertisseur : les huit valeurs d’un octet de masque', () => {
    dansLesDeuxLangues('outils/convertisseur.html', (page) => {
      const lignes = memo(page);
      expect(lignes).toHaveLength(8);
      lignes.forEach(([octet, binaire, hexa, inverse, prefixes, pas], i) => {
        const bits = i + 1;
        const dernier = (/** @type {string} */ adresse) => adresse.split('.')[3];
        const m = convertirMasque(`/${24 + bits}`);
        expect(octet, page).toBe(dernier(m.masque));
        expect(binaire).toBe(dernier(m.binaire));
        expect(hexa).toBe(Number(octet).toString(16).toUpperCase());
        expect(inverse).toBe(dernier(m.wildcard));
        expect(prefixes).toBe(`/${8 + bits}, /${16 + bits}, /${24 + bits}`);
        expect(Number(pas)).toBe(Number(m.nbAdresses));
      });
    });
  });

  it('IPv6 : nombre de réseaux /64 par préfixe', () => {
    dansLesDeuxLangues('outils/ipv6.html', (page) => {
      for (const [prefixe, reseaux] of memo(page)) {
        const longueur = Number(prefixe.slice(1));
        if (longueur > 64) expect(reseaux, `${page} ${prefixe}`).toBe('–');
        else {
          const attendu = longueur === 64 ? 1n : decouperPrefixeIPv6(parseIPv6('2001:db8::'), longueur, 64).nombre;
          expect(reseaux.replace(/\D/g, ''), `${page} ${prefixe}`).toBe(String(attendu));
        }
      }
    });
  });

  it('mots de passe : entropies et durées du mémo, dans la liste de mots de chaque langue', () => {
    const an = 31_557_600;
    const secondes = (/** @type {number} */ bits) => 2 ** (bits - 1) / ESSAIS_PAR_SECONDE;
    // Bornes écrites dans la troisième colonne, en secondes.
    const durees = {
      fr: [
        [2 * 3600, 4 * 3600],
        [0.45 * an, 2.5 * an],
        [230 * an, 590 * an],
        [700_000 * an, Infinity],
      ],
      en: [
        [2 * 3600, 22.5 * 3600],
        [2 * an, 5 * an],
        [7000 * an, 22_000 * an],
        [1e6 * an, Infinity],
      ],
    };
    dansLesDeuxLangues('outils/generateur-mot-de-passe.html', (page, langue) => {
      memo(page).forEach(([caracteres, mots], i) => {
        const lire = (/** @type {string} */ t) =>
          /^(\d+) \((\d+(?:[.,]\d)?) bits\)$/
            .exec(t)
            ?.slice(1)
            .map((v) => Number(v.replace(',', '.'))) ?? [];
        const [nbCaracteres, bitsCaracteres] = lire(caracteres);
        const [nbMots, bitsMots] = lire(mots);
        const h = [entropieMotDePasse(nbCaracteres, OPTIONS_DEFAUT), entropiePhrase(nbMots)];
        // Arrondi à l'entier, ou au dixième si la page l'écrit ainsi (50,5 bits, comme l'outil).
        [bitsCaracteres, bitsMots].forEach((ecrit, j) => {
          const decimales = Number.isInteger(ecrit) ? 0 : 1;
          expect(Number(h[j].toFixed(decimales)), `${page} ligne ${i + 1}`).toBe(ecrit);
        });
        for (const bits of h) {
          expect(secondes(bits)).toBeGreaterThanOrEqual(durees[langue][i][0]);
          expect(secondes(bits)).toBeLessThanOrEqual(durees[langue][i][1]);
        }
      });
      const taille = motsPhrase()
        .length.toLocaleString(langue === 'fr' ? 'fr-FR' : 'en-US')
        .replace(/\s/g, ' ');
      expect(texte(lirePage(page)).replace(/\s/g, ' ')).toContain(
        langue === 'fr' ? `${taille} mots` : `${taille} words`,
      );
    });
  });

  it('mots de passe : exemples des erreurs fréquentes', () => {
    const minuscules = { ...OPTIONS_DEFAUT, majuscules: false, chiffres: false, symboles: false };
    expect(Math.round(entropieMotDePasse(16, minuscules))).toBe(75);
    expect(Math.round(analyserMotDePasse('P@ssw0rd').entropie)).toBe(8);
  });

  it('schéma réseau : le /24 partagé entre quatre VLAN', () => {
    const plan = calculerVLSM(
      parseIPv4('192.168.50.0'),
      24,
      parseBesoins('Postes:90\nTéléphones:50\nInvités:25\nGestion:10'),
    );
    const attendus = [
      ['192.168.50.0/25', 126],
      ['192.168.50.128/26', 62],
      ['192.168.50.192/27', 30],
      ['192.168.50.224/28', 14],
    ];
    const reseaux = plan.sousReseaux.map((s) => {
      const { reseau, nbHotes } = calculerSousReseau(s.reseau, s.prefixe);
      return [`${formatIPv4(reseau)}/${s.prefixe}`, nbHotes];
    });
    expect(reseaux).toEqual(attendus);
    dansLesDeuxLangues('outils/schema-reseau.html', (page) => {
      const contenu = texte(lirePage(page));
      for (const [reseau, hotes] of attendus) {
        expect(contenu, page).toContain(String(reseau));
        expect(contenu, page).toMatch(new RegExp(`${String(reseau).replace(/[./]/g, '\\$&')} \\(${hotes}`));
      }
      expect(contenu).toContain('192.168.50.240');
    });
  });
});

describe('fiabilité et sources', () => {
  it('couvre chaque outil du catalogue, et aucun autre', () => {
    expect(Object.keys(FIABILITE).sort()).toEqual(OUTILS.map((o) => o.chemin).sort());
  });
  it('cite un fichier de tests présent dans le dépôt et des références en HTTPS', () => {
    for (const [chemin, { tests, sources }] of Object.entries(FIABILITE)) {
      expect(existsSync(resolve(racine, 'tests', tests)), chemin).toBe(true);
      expect(sources.length, chemin).toBeGreaterThan(0);
      for (const { url } of sources) expect(url).toMatch(/^https:\/\//);
    }
  });
  it('est écrite dans chaque page d’outil, avec l’auteur et le contact de la langue', () => {
    for (const { chemin } of OUTILS) {
      dansLesDeuxLangues(chemin, (page, langue) => {
        const html = appliquerGabarit(lirePage(page), `/${page}`, { base: '/', annee: 2026, domaine: 'exemple.fr' });
        const bloc = /<section class="fiabilite"[\s\S]*?<\/section>/.exec(html)?.[0] ?? '';
        expect(bloc, page).toContain(langue === 'fr' ? 'href="/a-propos.html"' : 'href="/en/about.html"');
        expect(bloc, page).toContain(langue === 'fr' ? 'href="/contact.html"' : 'href="/en/contact.html"');
        expect(bloc.match(/<li>/g), page).toHaveLength(FIABILITE[chemin].sources.length);
      });
    }
  });
});
