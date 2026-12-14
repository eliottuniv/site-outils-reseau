/**
 * Filtre du tableau des ports TCP et UDP : recherche par numéro, plage, service ou usage, sans tenir
 * compte des accents ni de la casse. Logique pure, sans DOM.
 */

import { tr } from '../i18n/index.js';

/**
 * @typedef {object} EntreePort une ligne du tableau
 * @property {[number, number][]} plages ports couverts, bornes incluses ; vide pour un protocole sans port
 * @property {string[]} transports 'tcp', 'udp' ou 'ip' (protocole porté directement par IP)
 * @property {string} categorie
 * @property {string} texte texte de la ligne et mots-clés, déjà normalisés
 */

/**
 * @typedef {object} Filtre
 * @property {string} recherche
 * @property {string} transport vide : tous
 * @property {string} categorie vide : toutes
 */

/**
 * Minuscules, sans accents, ponctuation remplacée par des espaces : « Bureau à distance (RDP) » donne
 * « bureau a distance rdp ». Les tirets séparent aussi : « 20-21 » se cherche comme « 20 21 ». Les points
 * (224.0.0.5, 802.1X) et le « + » de TACACS+ sont conservés.
 * @param {string} texte
 */
export function normaliser(texte) {
  return texte
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9.+]+/g, ' ')
    .trim();
}

/**
 * Lit les ports d'une ligne : « 443 », « 20-21 », « 67, 68 », « 10000-20000 » ; vide pour aucun port.
 * @param {string} texte
 * @returns {[number, number][]}
 * @throws {Error} si un port n'est pas un entier de 0 à 65535, ou une plage à l'envers
 */
export function lirePlages(texte) {
  if (texte.trim() === '') return [];
  return texte.split(',').map((morceau) => {
    const bornes = morceau.split('-').map((n) => n.trim());
    const [debut, fin] = [Number(bornes[0]), Number(bornes[bornes.length - 1])];
    if (bornes.length > 2 || !bornes.every((n) => /^\d{1,5}$/.test(n)) || fin > 65535 || debut > fin) {
      throw new Error(`Ports invalides : « ${texte} »`);
    }
    return /** @type {[number, number]} */ ([debut, fin]);
  });
}

/**
 * Vrai si la ligne passe le filtre : chaque mot cherché doit apparaître dans le texte de la ligne ; un
 * nombre correspond aussi aux plages qui le contiennent (5060 trouve SIP, 15000 trouve RTP).
 * @param {EntreePort} entree
 * @param {Filtre} filtre
 */
export function correspond(entree, { recherche, transport, categorie }) {
  if (transport && !entree.transports.includes(transport)) return false;
  if (categorie && entree.categorie !== categorie) return false;
  return normaliser(recherche)
    .split(' ')
    .filter(Boolean)
    .every((mot) => {
      if (entree.texte.includes(mot)) return true;
      if (!/^\d{1,5}$/.test(mot)) return false;
      const port = Number(mot);
      return entree.plages.some(([debut, fin]) => port >= debut && port <= fin);
    });
}

/**
 * Phrase du nombre de lignes affichées, lue par les lecteurs d'écran.
 * @param {number} affichees
 * @param {number} total
 */
export function compteLignes(affichees, total) {
  if (affichees === total)
    return tr(`Les ${total} protocoles du tableau sont affichés.`, `All ${total} protocols in the table are shown.`);
  if (affichees === 0)
    return tr(`Aucun protocole ne correspond, sur ${total}.`, `No protocol matches, out of ${total}.`);
  const s = affichees > 1 ? 's' : '';
  return tr(`${affichees} protocole${s} sur ${total}.`, `${affichees} protocol${s} out of ${total}.`);
}
