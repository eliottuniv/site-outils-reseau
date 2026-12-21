/**
 * Pied de page : la marque et ce que le site fait des données, puis trois colonnes de liens (tous les outils,
 * les fiches de révision, les pages d'information), et la mention du site avec le lien vers l'autre langue.
 */

import {
  equivalent,
  guides,
  langueDe,
  liensPiedInfo,
  NOMS_SITE,
  outilDe,
  outils,
  PIEDS_HORS_LIGNE,
  PIEDS_LOCAL,
} from '../catalogue/index.js';
import { iconeHTML } from '../components/ui/icones.js';
import { textes } from '../i18n/gabarit.js';
import { accueilDe, ariaCurrent, echapper, lien } from './html.js';

/**
 * Colonne de liens.
 * @param {string} titre titre visible de la colonne
 * @param {string} etiquette nom accessible de la navigation
 * @param {{ chemin: string, titre: string }[]} pages
 * @param {string} courant
 * @param {string} base
 */
const colonne = (titre, etiquette, pages, courant, base) =>
  `<nav class="pied-colonne" aria-label="${echapper(etiquette)}"><p class="pied-titre">${echapper(titre)}</p><ul>` +
  pages
    .map(
      (p) =>
        `<li><a href="${echapper(base + p.chemin)}"${ariaCurrent(p.chemin, courant)}>${echapper(p.titre)}</a></li>`,
    )
    .join('') +
  '</ul></nav>';

/**
 * Contenu de <footer id="pied">. La phrase sur les données est propre aux outils qui interrogent un service
 * externe.
 * @param {string} courant
 * @param {string} base
 * @param {{ annee: number, domaine: string }} options
 */
export function pied(courant, base, { annee, domaine }) {
  const langue = langueDe(courant);
  const t = textes(langue);
  const outil = outilDe(courant);
  const autre = langue === 'en' ? 'fr' : 'en';
  const versionAutre = lien(base, equivalent(courant, autre) ?? accueilDe(autre));
  return [
    '<div class="pied-grille">',
    `<div class="pied-marque"><a href="${echapper(lien(base, accueilDe(langue)))}" class="logo">` +
      `${iconeHTML('logo', 'icone logo-icone')}<span>${echapper(NOMS_SITE[langue])}</span></a>` +
      `<p>${echapper(outil?.externe ?? PIEDS_LOCAL[langue])}</p><p>${echapper(PIEDS_HORS_LIGNE[langue])}</p></div>`,
    colonne(t.outilsReseau, t.navOutils, outils(langue), courant, base),
    colonne(t.fiches, t.navGuides, guides(langue), courant, base),
    colonne(t.infos, t.navInfo, liensPiedInfo(langue), courant, base),
    '</div>',
    `<p class="signature">© ${annee} ${echapper(NOMS_SITE[langue])} · ${echapper(domaine)} · ` +
      `<a href="${echapper(versionAutre)}" hreflang="${autre}" lang="${autre}" data-langue="${autre}">${t.autreVersion}</a></p>`,
  ].join('');
}
