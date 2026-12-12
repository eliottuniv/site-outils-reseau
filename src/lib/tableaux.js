/**
 * Exports texte des tableaux de résultats, communs aux outils : CSV pour les tableurs, Markdown pour
 * les wikis, les tickets et les comptes rendus. Logique pure, sans DOM.
 */

/**
 * Cellule CSV : neutralise les formules (une cellule commençant par = + - @ serait exécutée par
 * un tableur) puis applique les guillemets de la RFC 4180 si nécessaire.
 * @param {string} valeur
 */
function celluleCSV(valeur) {
  const sure = /^[=+\-@\t\r\n]/.test(valeur) ? `'${valeur}` : valeur;
  return /[;"\r\n]/.test(sure) ? `"${sure.replaceAll('"', '""')}"` : sure;
}

/**
 * Tableau CSV séparé par des points-virgules (ouvert correctement par un tableur en français).
 * @param {readonly (readonly string[])[]} lignes ligne d'en-tête comprise
 * @returns {string}
 */
export function tableauCSV(lignes) {
  return lignes.map((ligne) => ligne.map(celluleCSV).join(';')).join('\r\n');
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
