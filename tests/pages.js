/**
 * Accès aux pages sources depuis les tests : elles sont dans routes/, aux chemins de leurs URL.
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** Racine du projet. */
export const racine = resolve(import.meta.dirname, '..');

/** Longueurs admises des balises de référencement, en caractères : l'extrait affiché par Google n'est pas coupé. */
export const LONGUEURS = { titre: { min: 50, max: 65 }, description: { min: 120, max: 160 } };

/**
 * Chemin absolu du fichier source d'une page.
 * @param {string} chemin chemin de la page dans le site, sans / initiale (outils/vlsm.html)
 */
export const cheminPage = (chemin) => resolve(racine, 'routes', chemin);

/**
 * HTML source d'une page, avant le gabarit.
 * @param {string} chemin chemin de la page dans le site, sans / initiale
 */
export const lirePage = (chemin) => readFileSync(cheminPage(chemin), 'utf8');
