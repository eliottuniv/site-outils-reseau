/**
 * En-tête de chaque page : lien d'évitement, logo, navigation en trois menus (Outils réseau, Fiches de
 * révision, Informations), sélecteur de langue, bouton de thème et bouton du menu mobile.
 *
 * Les menus sont des <details> : ils s'ouvrent sans JavaScript, et leurs liens sont dans le HTML servi, lus
 * par les moteurs. Le même attribut name les rend exclusifs. src/components/ui/navigation.js ajoute la
 * fermeture par Échap et par un clic à l'extérieur, et le menu mobile.
 */

import {
  equivalent,
  FAMILLES,
  guideDe,
  guides,
  langueDe,
  NOMS_SITE,
  outilDe,
  outils,
  pagesInfo,
} from '../catalogue/index.js';
import { iconeHTML } from '../components/ui/icones.js';
import { textes } from '../i18n/gabarit.js';
import { LANGUES } from '../i18n/index.js';
import { accueilDe, ariaCurrent, echapper, estCourant, lien } from './html.js';

/** @typedef {import('../i18n/index.js').Langue} Langue */

/** Nom de chaque langue, écrit dans cette langue (sélecteur). @type {Record<Langue, string>} */
const NOMS_LANGUES = { fr: 'Français', en: 'English' };

/**
 * Un lien de menu avec icône, titre et description courte (outils, fiches).
 * @param {{ chemin: string, titre: string, description: string, icone: import('../components/ui/icones.js').NomIcone }} page
 * @param {string} courant
 * @param {string} base
 */
const lienDecrit = (page, courant, base) =>
  `<li><a href="${echapper(base + page.chemin)}"${ariaCurrent(page.chemin, courant)}>${iconeHTML(page.icone)}` +
  `<span class="menu-texte"><span class="menu-titre">${echapper(page.titre)}</span>` +
  `<span class="menu-description">${echapper(page.description)}</span></span></a></li>`;

/**
 * Un menu de la barre.
 * @param {string} titre
 * @param {string} classe
 * @param {string} contenu
 * @param {boolean} actif la page courante est dans ce menu
 */
const menu = (titre, classe, contenu, actif) =>
  `<li class="nav-groupe"><details class="nav-menu ${classe}" name="menu-principal"${actif ? ' data-actif=""' : ''}>` +
  `<summary>${echapper(titre)}</summary><div class="nav-panneau">${contenu}</div></details></li>`;

/**
 * Menu « Outils réseau » : les outils rangés par famille.
 * @param {Langue} langue
 * @param {string} courant
 * @param {string} base
 */
function menuOutils(langue, courant, base) {
  const t = textes(langue);
  const colonnes = FAMILLES.map((famille) => {
    const id = `menu-famille-${famille}`;
    const liens = outils(langue)
      .filter((o) => o.famille === famille)
      .map((o) => lienDecrit(o, courant, base))
      .join('');
    return (
      `<div class="nav-famille"><p class="nav-famille-titre" id="${id}">${echapper(t.familles[famille])}</p>` +
      `<ul aria-labelledby="${id}">${liens}</ul></div>`
    );
  }).join('');
  return menu(t.outilsReseau, 'menu-outils', `<div class="nav-familles">${colonnes}</div>`, Boolean(outilDe(courant)));
}

/**
 * Menu « Fiches de révision ».
 * @param {Langue} langue
 * @param {string} courant
 * @param {string} base
 */
function menuFiches(langue, courant, base) {
  const liens = guides(langue)
    .map((g) => lienDecrit(g, courant, base))
    .join('');
  return menu(textes(langue).fiches, 'menu-guides', `<ul>${liens}</ul>`, Boolean(guideDe(courant)));
}

/**
 * Menu « Informations » : à propos, contact, mentions légales, confidentialité.
 * @param {Langue} langue
 * @param {string} courant
 * @param {string} base
 */
function menuInfos(langue, courant, base) {
  const pages = pagesInfo(langue);
  const liens = pages
    .map(
      (p) =>
        `<li><a href="${echapper(base + p.chemin)}"${ariaCurrent(p.chemin, courant)}>${echapper(p.titre)}</a></li>`,
    )
    .join('');
  const actif = pages.some((p) => estCourant(p.chemin, courant));
  return menu(textes(langue).infos, 'menu-infos', `<ul>${liens}</ul>`, actif);
}

/**
 * Sélecteur de langue : un lien par langue vers la même page dans cette langue (l'accueil pour une page
 * hors de la table des routes, comme la 404). La langue de la page est marquée aria-current. Aucune
 * redirection automatique : le choix est seulement mémorisé au clic.
 * @param {string} courant
 * @param {string} base
 */
export function selecteurLangue(courant, base) {
  const actuelle = langueDe(courant);
  const liens = LANGUES.map((l) => {
    const cible = lien(base, equivalent(courant, l) ?? accueilDe(l));
    return (
      `<li><a href="${echapper(cible)}" hreflang="${l}" lang="${l}" data-langue="${l}"` +
      `${l === actuelle ? ' aria-current="true"' : ''}>${l.toUpperCase()}` +
      `<span class="visuellement-cache"> (${NOMS_LANGUES[l]})</span></a></li>`
    );
  }).join('');
  return `<ul class="nav-langues" aria-label="${textes(actuelle).langue}">${liens}</ul>`;
}

/**
 * Contenu de <header id="entete">. Le bouton de thème n'a pas encore d'aria-pressed : le script le pose
 * selon le thème réel.
 * @param {string} courant chemin de la page (ex. /outils/vlsm.html)
 * @param {string} base préfixe des liens (base de Vite, terminée par /)
 */
export function entete(courant, base) {
  const langue = langueDe(courant);
  const t = textes(langue);
  return [
    `<a href="#contenu" class="lien-evitement">${t.evitement}</a>`,
    `<a href="${echapper(lien(base, accueilDe(langue)))}" class="logo">${iconeHTML('logo', 'icone logo-icone')}` +
      `<span>${echapper(NOMS_SITE[langue])}</span></a>`,
    `<nav id="navigation" aria-label="${t.navigation}"><ul class="nav-liens">` +
      menuOutils(langue, courant, base) +
      menuFiches(langue, courant, base) +
      menuInfos(langue, courant, base) +
      `</ul>${selecteurLangue(courant, base)}</nav>`,
    `<button type="button" class="bouton-icone bouton-theme" aria-label="${t.theme}" title="${t.titreTheme}">` +
      `${iconeHTML('lune', 'icone icone-lune')}${iconeHTML('soleil', 'icone icone-soleil')}</button>`,
    '<button type="button" class="bouton-icone bouton-menu" aria-controls="navigation" aria-expanded="false"' +
      ` aria-label="${t.boutonMenu}">${iconeHTML('menu', 'icone icone-ouvrir')}${iconeHTML('fermer', 'icone icone-fermer')}</button>`,
  ].join('');
}
