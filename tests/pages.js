/**
 * Accès aux pages sources depuis les tests : elles sont dans routes/, aux chemins de leurs URL.
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** Racine du projet. */
export const racine = resolve(import.meta.dirname, '..');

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
