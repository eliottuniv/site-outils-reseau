/**
 * Dictionnaires de src/i18n/ : la version anglaise a exactement la forme de la version française (tsc le
 * vérifie déjà par `@type {typeof fr}` ; ce test couvre aussi les tableaux et les fonctions), et aucun
 * texte anglais n'est resté en français.
 */

import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { definirLangue } from '../src/i18n/index.js';

const dossier = resolve(import.meta.dirname, '../src/i18n');
const domaines = readdirSync(dossier)
  .filter((f) => f.endsWith('.js') && f !== 'index.js')
  .map((f) => f.replace(/\.js$/, ''));

/**
 * Forme d'une valeur : type, clés, longueur, nombre de paramètres.
 * @param {unknown} v
 * @returns {unknown}
 */
function forme(v) {
  if (typeof v === 'function') return `fonction/${v.length}`;
  if (Array.isArray(v)) return v.map(forme);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, forme(x)]));
  return typeof v;
}

/**
 * Tous les textes d'un dictionnaire ; les fonctions sont appelées avec des valeurs neutres.
 * @param {unknown} v
 * @returns {string[]}
 */
function textes(v) {
  if (typeof v === 'function') return textes(v(...Array.from({ length: v.length }, (_, i) => `x${i}`)));
  if (Array.isArray(v)) return v.flatMap(textes);
  if (v && typeof v === 'object') return Object.values(v).flatMap(textes);
  return typeof v === 'string' ? [v] : [];
}

/** Indices de français dans un texte anglais. */
const FRANCAIS = /[«»]|\s[:;!?](?:\s|$)|\b(?:le|la|les|des|une|est|sont|pour|avec|dans|sur|réseau|adresse)\b/i;

describe('dictionnaires de textes', () => {
  afterEach(() => definirLangue('fr'));

  it('existent pour chaque domaine', () => {
    expect(domaines.length).toBeGreaterThanOrEqual(15);
  });

  for (const domaine of domaines) {
    it(`${domaine} : même forme en anglais, aucun texte vide ni français`, async () => {
      const { textes: accesseur } = await import(`../src/i18n/${domaine}.js`);
      definirLangue('fr');
      const fr = accesseur();
      definirLangue('en');
      const en = accesseur();
      expect(forme(en)).toEqual(forme(fr));
      expect(en).not.toBe(fr);
      for (const texte of textes(en)) {
        expect(texte.replace(/'[^']*'|"[^"]*"/g, ''), `${domaine} : ${texte}`).not.toMatch(FRANCAIS);
      }
      for (const texte of textes(fr)) expect(texte.trim(), domaine).not.toBe('');
    });
  }
});
