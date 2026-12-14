/**
 * Exports texte des tableaux de résultats, communs aux outils : CSV pour les tableurs, Markdown pour
 * les wikis, les tickets et les comptes rendus. Logique pure, sans DOM.
 */

import { textes } from '../../i18n/exports.js';

/**
 * Cellule CSV : neutralise les formules (une cellule commençant par = + - @ serait exécutée par
 * un tableur) puis applique les guillemets de la RFC 4180 si nécessaire.
 * @param {string} valeur
 * @param {string} separateur
 */
function celluleCSV(valeur, separateur) {
  const sure = /^[=+\-@\t\r\n]/.test(valeur) ? `'${valeur}` : valeur;
  return sure.includes(separateur) || /["\r\n]/.test(sure) ? `"${sure.replaceAll('"', '""')}"` : sure;
}

/**
 * Séparateur CSV attendu par les tableurs de la langue : le point-virgule en français (où la virgule est le
 * séparateur décimal), la virgule en anglais.
 */
export const separateurCSV = () => textes().texte;

/**
 * Tableau CSV, au séparateur de la langue de la page.
 * @param {readonly (readonly string[])[]} lignes ligne d'en-tête comprise
 * @param {string} [separateur]
 * @returns {string}
 */
export function tableauCSV(lignes, separateur = separateurCSV()) {
  return lignes.map((ligne) => ligne.map((c) => celluleCSV(c, separateur)).join(separateur)).join('\r\n');
}

/**
 * Tableau Markdown ; une cellule vide est écrite « — ».
 * @param {readonly string[]} entete
 * @param {readonly (readonly string[])[]} lignes
 * @returns {string}
 */
export function tableauMarkdown(entete, lignes) {
  const ligne = (/** @type {readonly string[]} */ valeurs) =>
    `| ${valeurs.map((v) => v.replaceAll('\\', '\\\\').replaceAll('|', '\\|')).join(' | ')} |`;
  return [
    ligne(entete),
    `|${entete.map(() => ' --- ').join('|')}|`,
    ...lignes.map((l) => ligne(l.map((v) => v || '—'))),
  ].join('\n');
}
