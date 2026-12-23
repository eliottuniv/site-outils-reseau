/** Bloc « Fiabilité et sources » d'un outil, écrit au build sous le guide : auteur, tests publics, références. */

import { equivalent } from '../catalogue/index.js';
import { FIABILITE } from '../catalogue/sources.js';
import { textes } from '../i18n/gabarit.js';
import { echapper } from './html.js';

/** @typedef {import('../i18n/index.js').Langue} Langue */

/** Dépôt public du site. */
export const DEPOT = 'https://github.com/eliottuniv/site-outils-reseau';

/**
 * @param {string} chemin chemin de l'outil, dans l'une ou l'autre langue
 * @param {string} base
 * @param {Langue} langue
 * @throws {Error} si l'outil n'a pas de références déclarées
 */
export function fiabilite(chemin, base, langue) {
  const fiche = FIABILITE[equivalent(chemin, 'fr') ?? ''];
  if (!fiche) throw new Error(`Références absentes de src/catalogue/sources.js : ${chemin}`);
  const t = textes(langue).fiabilite;
  const page = (/** @type {string} */ fr) => echapper(base + (equivalent(fr, langue) ?? fr));
  const externe = (/** @type {string} */ url, /** @type {string} */ texte) =>
    `<a href="${echapper(url)}" rel="noopener">${echapper(texte)}</a>`;
  return (
    '<section class="fiabilite" aria-labelledby="titre-fiabilite">' +
    `<h2 id="titre-fiabilite">${t.titre}</h2>` +
    `<p>${t.auteur} <a href="${page('a-propos.html')}">eliottuniv</a>, ${t.metier} ` +
    `${externe(`${DEPOT}/blob/main/tests/${fiche.tests}`, t.tests)}${t.rejoues} ` +
    `<a href="${page('contact.html')}">${t.signaler}</a>.</p>` +
    `<ul>${fiche.sources
      .map((s) => `<li>${externe(s.url, s.nom)}${t.deuxPoints}${echapper(s.objet[langue])}</li>`)
      .join('')}</ul></section>`
  );
}
