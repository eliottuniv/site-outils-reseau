import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { appliquerGabarit } from '../build/gabarit.js';
import { equivalent, OUTILS } from '../src/catalogue/index.js';
import { RESERVES, reserverPlaces } from '../src/layouts/reserves.js';
import { lirePage, racine } from './pages.js';

const OPTIONS = { base: '/', annee: 2026, domaine: 'exemple.fr' };

/** Script d'un outil, où sont appelées partagerParURL et ajouterExemples. @param {string} chemin */
const script = (chemin) =>
  readFileSync(resolve(racine, 'src/pages/outils', chemin.replace('outils/', '').replace('.html', '.js')), 'utf8');

describe('places réservées aux blocs ajoutés par JavaScript', () => {
  it('couvrent chaque outil qui ajoute un bouton de partage ou des exemples, et aucun autre', () => {
    for (const { chemin } of OUTILS) {
      const code = script(chemin);
      expect(chemin in RESERVES, chemin).toBe(/partagerParURL\(/.test(code) || /ajouterExemples\(/.test(code));
    }
  });
  it('déclarent autant de rangées d’exemples que le script de l’outil en ajoute', () => {
    for (const [chemin, reserve] of Object.entries(RESERVES)) {
      const rangees = Object.keys(reserve('fr').exemples).length;
      expect(script(chemin).match(/^ajouterExemples\(/gm) ?? [], chemin).toHaveLength(rangees);
    }
  });
  it('sont écrites dans les pages françaises et anglaises, invisibles et hors de l’arbre d’accessibilité', () => {
    for (const [chemin, reserve] of Object.entries(RESERVES)) {
      for (const langue of /** @type {const} */ (['fr', 'en'])) {
        const page = /** @type {string} */ (equivalent(chemin, langue));
        const html = appliquerGabarit(lirePage(page), `/${page}`, OPTIONS);
        const { exemples } = reserve(langue);
        const blocs = html.match(/<div class="(?:partage|exemples)" data-reserve aria-hidden="true">/g);
        expect(blocs, page).toHaveLength(1 + Object.keys(exemples).length);
        for (const libelles of Object.values(exemples)) {
          expect(
            libelles.every((l) => typeof l === 'string' && l !== ''),
            page,
          ).toBe(true);
        }
      }
    }
  });
  it('laissent intacte une page sans bloc ajouté et refusent un formulaire inconnu', () => {
    expect(reserverPlaces('<noscript></noscript>', '/outils/mon-ip.html', 'fr')).toBe('<noscript></noscript>');
    expect(() => reserverPlaces('<noscript></noscript>', '/outils/vlsm.html', 'fr')).toThrow(/Formulaire absent/);
  });
});
