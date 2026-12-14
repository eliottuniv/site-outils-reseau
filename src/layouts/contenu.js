/**
 * Blocs écrits dans le contenu des pages : fil d'Ariane, avis sans JavaScript, encadré « Voir aussi » d'un
 * outil ou d'une fiche, et ses cartes.
 */

import { guides, guidesDe, outilDe } from '../catalogue/index.js';
import { iconeHTML } from '../components/ui/icones.js';
import { textes } from '../i18n/gabarit.js';
import { accueilDe, echapper, lien } from './html.js';

/** @typedef {import('../catalogue/index.js').Outil} Outil */
/** @typedef {import('../catalogue/index.js').Guide} Guide */
/** @typedef {import('../i18n/index.js').Langue} Langue */

/**
 * Carte d'un outil ou d'une fiche : icône, titre lié, description.
 * @param {Outil | Guide} page
 * @param {string} base
 */
export const carte = (page, base) =>
  '<li class="carte">' +
  `<span class="carte-icone" aria-hidden="true">${iconeHTML(page.icone)}</span>` +
  `<h3><a href="${echapper(base + page.chemin)}">${echapper(page.titre)}</a></h3>` +
  `<p>${echapper(page.description)}</p>${iconeHTML('fleche', 'icone carte-fleche')}</li>`;

/**
 * @param {Outil[]} cartesOutils cartes affichées
 * @param {string} base
 * @param {Guide[]} guidesCites guides cités sous les cartes
 * @param {Langue} langue
 */
function encadreVoirAussi(cartesOutils, base, guidesCites, langue) {
  const t = textes(langue);
  const lignes = guidesCites
    .map((g) => `<li><a href="${echapper(base + g.chemin)}">${echapper(g.titre)}</a> : ${echapper(g.description)}</li>`)
    .join('');
  return (
    '<section class="voir-aussi" aria-labelledby="titre-voir-aussi">' +
    `<h2 id="titre-voir-aussi">${t.voirAussi}</h2>` +
    `<ul class="cartes">${cartesOutils.map((o) => carte(o, base)).join('')}</ul>` +
    (lignes ? `<ul class="guides-lies" aria-label="${t.coursLies}">${lignes}</ul>` : '') +
    '</section>'
  );
}

/**
 * Encadré « Voir aussi » à la fin d'un outil : ses trois outils liés et les fiches qui le mettent en pratique.
 * @param {Outil} outil
 * @param {string} base
 * @throws {Error} si un outil lié n'existe pas dans le catalogue
 */
export function voirAussi(outil, base) {
  const lies = outil.lies.map((chemin) => {
    const lie = outilDe(chemin);
    if (!lie || lie === outil) throw new Error(`Outil lié inconnu ou identique : ${chemin} (depuis ${outil.chemin})`);
    return lie;
  });
  return encadreVoirAussi(lies, base, guidesDe(outil.chemin), outil.langue);
}

/**
 * Encadré « Voir aussi » à la fin d'une fiche : les outils qu'elle met en pratique et les autres fiches.
 * @param {Guide} guide
 * @param {string} base
 * @throws {Error} si un outil cité n'existe pas dans le catalogue
 */
export function voirAussiGuide(guide, base) {
  const cites = guide.outils.map((chemin) => {
    const outil = outilDe(chemin);
    if (!outil) throw new Error(`Outil inconnu : ${chemin} (depuis ${guide.chemin})`);
    return outil;
  });
  return encadreVoirAussi(
    cites,
    base,
    guides(guide.langue).filter((g) => g !== guide),
    guide.langue,
  );
}

/**
 * Fil d'Ariane visible (le JSON-LD BreadcrumbList de build/seo.js reprend les mêmes niveaux).
 * @param {string} titre titre de la page courante
 * @param {string} base
 * @param {Langue} [langue]
 */
export function filAriane(titre, base, langue = 'fr') {
  const t = textes(langue);
  return (
    `<nav class="fil-ariane" aria-label="${t.ariane}"><ol>` +
    `<li><a href="${echapper(lien(base, accueilDe(langue)))}">${t.accueil}</a></li>` +
    `<li><span aria-current="page">${echapper(titre)}</span></li>` +
    '</ol></nav>'
  );
}

/**
 * Message affiché quand JavaScript est désactivé : les calculs en dépendent.
 * @param {Langue} langue
 */
export const avisSansJS = (langue) => `<noscript><p class="avis-sans-js">${textes(langue).sansJS}</p></noscript>`;
