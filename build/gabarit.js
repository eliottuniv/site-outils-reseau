/**
 * Gabarit commun écrit dans chaque page au build (plugin Vite) : en-tête, navigation et sélecteur de langue,
 * fil d'Ariane, icône et surtitre du titre, encadré « Voir aussi », cartes de l'accueil, pied de page.
 *
 * Le HTML servi contient ainsi tous les liens et le texte, sans attendre JavaScript : les moteurs de
 * recherche les lisent directement, et la page ne bouge pas au chargement. src/pages/commun.js ne
 * fait plus qu'ajouter le comportement (menu mobile, bouton de thème, choix de langue mémorisé).
 *
 * La langue d'une page vient de son chemin (les pages anglaises sont sous /en/) : textes du gabarit,
 * catalogue et liens sont alors ceux de cette langue. Toutes les valeurs écrites sont échappées.
 */

import {
  equivalent,
  guideDe,
  guides,
  guidesDe,
  langueDe,
  NOMS_SITE,
  normaliserChemin,
  outilDe,
  outils,
  PIEDS_HORS_LIGNE,
  PIEDS_LOCAL,
  pagesInfo,
} from '../src/catalogue/index.js';
import { iconeHTML } from '../src/components/ui/icones.js';
import { LANGUES } from '../src/i18n/index.js';

/** @typedef {import('../src/catalogue/index.js').Outil} Outil */
/** @typedef {import('../src/catalogue/index.js').Guide} Guide */
/** @typedef {import('../src/i18n/index.js').Langue} Langue */

/** Textes du gabarit, dans chaque langue. */
const TEXTES = {
  fr: {
    evitement: 'Aller au contenu',
    boutonMenu: 'Menu des outils et des guides',
    navigation: 'Navigation principale',
    tousLesOutils: 'Tous les outils',
    guides: 'Guides',
    theme: 'Thème sombre',
    titreTheme: 'Changer de thème',
    langue: 'Langue',
    navGuides: 'Guides et exercices corrigés',
    navInfo: 'Informations sur le site',
    notions: 'Notions',
    voirAussi: 'Voir aussi',
    coursLies: 'Cours et exercices corrigés',
    ariane: 'Fil d’Ariane',
    accueil: 'Accueil',
    autreVersion: 'English version',
    apercuQuestion: 'réseau ?',
    sansJS:
      'Cette page a besoin de JavaScript pour calculer les résultats : activez-le dans votre navigateur. ' +
      'Le guide ci-dessous reste lisible.',
  },
  en: {
    evitement: 'Skip to content',
    boutonMenu: 'Tools and guides menu',
    navigation: 'Main navigation',
    tousLesOutils: 'All tools',
    guides: 'Guides',
    theme: 'Dark theme',
    titreTheme: 'Change theme',
    langue: 'Language',
    navGuides: 'Guides and worked exercises',
    navInfo: 'About this site',
    notions: 'Topics',
    voirAussi: 'See also',
    coursLies: 'Courses and worked exercises',
    ariane: 'Breadcrumb',
    accueil: 'Home',
    autreVersion: 'Version française',
    apercuQuestion: 'network?',
    sansJS:
      'This page needs JavaScript to compute the results: please enable it in your browser. ' +
      'The guide below remains readable.',
  },
};

/** Nom de chaque langue, écrit dans cette langue (sélecteur). @type {Record<Langue, string>} */
const NOMS_LANGUES = { fr: 'Français', en: 'English' };

/** Échappe un texte pour le HTML (contenu ou attribut). @param {string} texte */
export const echapper = (texte) =>
  texte.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Lien vers une page : l'accueil d'une langue est servi à la racine de son dossier (« / », « /en/ »).
 * @param {string} base
 * @param {string} chemin
 */
const lien = (base, chemin) => base + chemin.replace(/(^|\/)index\.html$/, '$1');

/** Accueil d'une langue. @param {Langue} langue */
const accueilDe = (langue) => (langue === 'en' ? 'en/index.html' : 'index.html');

/** @param {string} chemin @param {string} courant */
const estCourant = (chemin, courant) => normaliserChemin(chemin) === normaliserChemin(courant);

/** @param {string} chemin @param {string} courant */
const ariaCurrent = (chemin, courant) => (estCourant(chemin, courant) ? ' aria-current="page"' : '');

/**
 * Un lien d'un menu déroulant : icône, titre et description courte.
 * @param {{ chemin: string, titre: string, description: string, icone: import('../src/components/ui/icones.js').NomIcone }} page
 * @param {string} courant
 * @param {string} base
 */
const lienMenu = (page, courant, base) =>
  `<li><a href="${echapper(base + page.chemin)}"${ariaCurrent(page.chemin, courant)}>${iconeHTML(page.icone)}` +
  `<span class="menu-texte"><span class="menu-titre">${echapper(page.titre)}</span>` +
  `<span class="menu-description">${echapper(page.description)}</span></span></a></li>`;

/**
 * Menu déroulant de la navigation : un <details> (il s'ouvre sans JavaScript, et ses liens sont dans le
 * HTML servi, lus par les moteurs). Le même attribut name rend les menus exclusifs : en ouvrir un ferme
 * l'autre. layout.js ajoute la fermeture par Échap et par un clic à l'extérieur.
 * @param {string} titre
 * @param {string} classe
 * @param {string} liens
 * @param {boolean} actif la page courante est dans ce menu
 */
const menuDeroulant = (titre, classe, liens, actif) =>
  `<li class="nav-groupe"><details class="nav-menu ${classe}" name="menu-principal"${actif ? ' data-actif=""' : ''}>` +
  `<summary>${echapper(titre)}</summary><div class="nav-panneau"><ul>${liens}</ul></div></details></li>`;

/**
 * Sélecteur de langue : un lien par langue vers la même page dans cette langue (l'accueil pour une page
 * hors de la table des routes, comme la 404). La langue de la page est marquée aria-current. Aucune
 * redirection automatique : layout.js mémorise seulement le choix au clic.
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
  return `<ul class="nav-langues" aria-label="${TEXTES[actuelle].langue}">${liens}</ul>`;
}

/**
 * Contenu de <header id="entete"> : lien d'évitement, logo, bouton du menu mobile, navigation (avec le
 * sélecteur de langue, visible dans la barre comme dans le menu mobile), bouton de thème.
 * La barre montre les outils principaux, puis deux menus : tous les outils et les guides.
 * Le bouton de thème n'a pas encore d'aria-pressed : layout.js le pose selon le thème réel (voir main.css).
 * @param {string} courant chemin de la page (ex. /outils/vlsm.html)
 * @param {string} base préfixe des liens (base de Vite, terminée par /)
 */
export function entete(courant, base) {
  const langue = langueDe(courant);
  const t = TEXTES[langue];
  const directs = outils(langue)
    .filter((o) => o.principal)
    .map(
      (o) =>
        `<li><a href="${echapper(base + o.chemin)}"${ariaCurrent(o.chemin, courant)}>${iconeHTML(o.icone)}` +
        `<span class="libelle-court">${echapper(o.court)}</span><span class="libelle-long">${echapper(o.titre)}</span></a></li>`,
    )
    .join('');
  const menuOutils = outils(langue)
    .map((o) => lienMenu(o, courant, base))
    .join('');
  const menuGuides = guides(langue)
    .map((g) => lienMenu(g, courant, base))
    .join('');
  return [
    `<a href="#contenu" class="lien-evitement">${t.evitement}</a>`,
    `<a href="${echapper(lien(base, accueilDe(langue)))}" class="logo">${iconeHTML('logo', 'icone logo-icone')}` +
      `<span>${echapper(NOMS_SITE[langue])}</span></a>`,
    '<button type="button" class="bouton-icone bouton-menu" aria-controls="navigation" aria-expanded="false"' +
      ` aria-label="${t.boutonMenu}">${iconeHTML('menu', 'icone icone-ouvrir')}${iconeHTML('fermer', 'icone icone-fermer')}</button>`,
    `<nav id="navigation" aria-label="${t.navigation}"><ul class="nav-liens">${directs}` +
      menuDeroulant(t.tousLesOutils, 'menu-outils', menuOutils, Boolean(outilDe(courant))) +
      menuDeroulant(t.guides, 'menu-guides', menuGuides, Boolean(guideDe(courant))) +
      `</ul>${selecteurLangue(courant, base)}</nav>`,
    `<button type="button" class="bouton-icone bouton-theme" aria-label="${t.theme}" title="${t.titreTheme}">` +
      `${iconeHTML('lune', 'icone icone-lune')}${iconeHTML('soleil', 'icone icone-soleil')}</button>`,
  ].join('');
}

/**
 * Contenu de <footer id="pied"> : phrase sur les données (propre aux outils qui interrogent un service
 * externe), hors ligne, liens vers les guides et vers les pages d'information, mention du site et lien vers
 * la même page dans l'autre langue.
 * @param {string} courant
 * @param {string} base
 * @param {{ annee: number, domaine: string }} options
 */
export function pied(courant, base, { annee, domaine }) {
  const langue = langueDe(courant);
  const t = TEXTES[langue];
  const outil = outilDe(courant);
  const liens = pagesInfo(langue)
    .map(
      (p) =>
        `<li><a href="${echapper(base + p.chemin)}"${ariaCurrent(p.chemin, courant)}>${echapper(p.titre)}</a></li>`,
    )
    .join('');
  const liensGuides = guides(langue)
    .map(
      (g) =>
        `<li><a href="${echapper(base + g.chemin)}"${ariaCurrent(g.chemin, courant)}>${echapper(g.titre)}</a></li>`,
    )
    .join('');
  const autre = langue === 'en' ? 'fr' : 'en';
  const versionAutre = lien(base, equivalent(courant, autre) ?? accueilDe(autre));
  return [
    `<p>${echapper(outil?.externe ?? PIEDS_LOCAL[langue])}</p>`,
    `<p>${echapper(PIEDS_HORS_LIGNE[langue])}</p>`,
    `<nav class="liens-pied" aria-label="${t.navGuides}"><ul>${liensGuides}</ul></nav>`,
    `<nav class="liens-pied" aria-label="${t.navInfo}"><ul>${liens}</ul></nav>`,
    `<p class="signature">© ${annee} ${echapper(NOMS_SITE[langue])} · ${echapper(domaine)} · ` +
      `<a href="${echapper(versionAutre)}" hreflang="${autre}" lang="${autre}" data-langue="${autre}">${t.autreVersion}</a></p>`,
  ].join('');
}

/**
 * Notions d'un outil, sous forme d'étiquettes.
 * @param {Outil} outil
 */
const etiquettes = (outil) =>
  `<ul class="etiquettes" aria-label="${TEXTES[outil.langue].notions}">` +
  `${outil.etiquettes.map((e) => `<li>${echapper(e)}</li>`).join('')}</ul>`;

/**
 * Une carte d'outil (accueil et « Voir aussi »).
 * @param {Outil} outil
 * @param {number} rang décale l'animation d'apparition
 * @param {string} base
 * @param {{ etiquettes?: boolean, niveau?: 2 | 3 }} [options]
 */
export function carte(outil, rang, base, { etiquettes: avecEtiquettes = true, niveau = 3 } = {}) {
  return (
    `<li class="carte" style="--i: ${rang}">` +
    `<div class="carte-entete"><span class="carte-icone" aria-hidden="true">${iconeHTML(outil.icone)}</span>` +
    `<span class="badge">${echapper(outil.badge)}</span></div>` +
    `<h${niveau}><a href="${echapper(base + outil.chemin)}">${echapper(outil.titre)}</a></h${niveau}>` +
    `<p>${echapper(outil.description)}</p>${avecEtiquettes ? etiquettes(outil) : ''}${iconeHTML('fleche', 'icone carte-fleche')}</li>`
  );
}

/**
 * Une carte de guide (accueil).
 * @param {Guide} guide
 * @param {number} rang décale l'animation d'apparition
 * @param {string} base
 */
export function carteGuide(guide, rang, base) {
  return (
    `<li class="carte" style="--i: ${rang}">` +
    `<div class="carte-entete"><span class="carte-icone" aria-hidden="true">${iconeHTML(guide.icone)}</span>` +
    `<span class="badge">${echapper(guide.badge)}</span></div>` +
    `<h3><a href="${echapper(base + guide.chemin)}">${echapper(guide.titre)}</a></h3>` +
    `<p>${echapper(guide.description)}</p>${iconeHTML('fleche', 'icone carte-fleche')}</li>`
  );
}

/**
 * Aperçus décoratifs des cartes « À la une » (textes et couleurs fixes, aucune donnée saisie) : une
 * topologie miniature pour le schéma réseau, une série de résultats pour l'entraînement.
 * @param {string} icone
 * @param {Langue} langue
 */
function apercu(icone, langue) {
  if (icone === 'schema') {
    return (
      '<svg class="apercu apercu-schema" viewBox="0 0 240 72" aria-hidden="true" focusable="false">' +
      '<path class="apercu-lien seg-0" d="M52 36C90 36 92 12 128 12"/><path class="apercu-lien seg-1" d="M52 36H128"/>' +
      '<path class="apercu-lien seg-2" d="M52 36C90 36 92 60 128 60"/>' +
      '<circle class="apercu-noeud" cx="34" cy="36" r="18"/>' +
      '<path class="apercu-fleches" d="M37 33 43 27M39 27h4v4M31 39 25 45M29 45h-4v-4M25 27 31 33M27 33h4v-4M43 45 37 39M41 39h-4v4"/>' +
      '<rect class="apercu-vlan seg-0" x="128" y="3" width="104" height="18" rx="5"/>' +
      '<rect class="apercu-vlan seg-1" x="128" y="27" width="104" height="18" rx="5"/>' +
      '<rect class="apercu-vlan seg-2" x="128" y="51" width="104" height="18" rx="5"/></svg>'
    );
  }
  if (icone === 'entrainement') {
    return (
      '<div class="apercu apercu-entrainement" aria-hidden="true">' +
      `<p class="apercu-question"><span class="mono">10.20.37.200/20</span><span>${TEXTES[langue].apercuQuestion}</span>` +
      '<span class="mono apercu-reponse">10.20.32.0</span></p>' +
      '<p class="apercu-score">' +
      `${'<span class="apercu-case juste"></span>'.repeat(3)}<span class="apercu-case faux"></span>` +
      `${'<span class="apercu-case juste"></span>'.repeat(5)}<span class="apercu-case faux"></span>` +
      '<strong>8/10</strong></p></div>'
    );
  }
  return '';
}

/**
 * Grande carte d'un outil « à la une » (accueil) : aperçu décoratif, description et notions.
 * @param {Outil} outil
 * @param {number} rang décale l'animation d'apparition
 * @param {string} base
 */
export function carteVedette(outil, rang, base) {
  return (
    `<li class="carte carte-vedette" style="--i: ${rang}">` +
    `<div class="carte-entete"><span class="carte-icone" aria-hidden="true">${iconeHTML(outil.icone)}</span>` +
    `<span class="badge">${echapper(outil.badge)}</span></div>` +
    `<h3><a href="${echapper(base + outil.chemin)}">${echapper(outil.titre)}</a></h3>` +
    `<p>${echapper(outil.description)}</p>${apercu(outil.icone, outil.langue)}${etiquettes(outil)}` +
    `${iconeHTML('fleche', 'icone carte-fleche')}</li>`
  );
}

/**
 * Cartes de la grille des outils (accueil, 404) : les outils « à la une » ont leur propre bloc.
 * @param {string} base
 * @param {Langue} [langue]
 */
export function cartes(base, langue = 'fr') {
  return outils(langue)
    .filter((o) => !o.vedette)
    .map((o, i) => carte(o, i, base))
    .join('');
}

/**
 * Grandes cartes des outils « à la une ».
 * @param {string} base
 * @param {Langue} [langue]
 */
export function cartesVedette(base, langue = 'fr') {
  return outils(langue)
    .filter((o) => o.vedette)
    .map((o, i) => carteVedette(o, i, base))
    .join('');
}

/**
 * Encadré « Voir aussi » placé à la fin d'une page d'outil.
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
 * Encadré « Voir aussi » placé à la fin d'un guide : les outils qu'il met en pratique.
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
 * @param {Outil[]} cartesOutils cartes affichées
 * @param {string} base
 * @param {Guide[]} guidesCites guides cités sous les cartes
 * @param {Langue} langue
 */
function encadreVoirAussi(cartesOutils, base, guidesCites, langue) {
  const t = TEXTES[langue];
  const lignes = guidesCites
    .map((g) => `<li><a href="${echapper(base + g.chemin)}">${echapper(g.titre)}</a> : ${echapper(g.description)}</li>`)
    .join('');
  return (
    '<section class="voir-aussi" aria-labelledby="titre-voir-aussi">' +
    `<h2 id="titre-voir-aussi">${t.voirAussi}</h2>` +
    `<ul class="cartes cartes-compactes">${cartesOutils.map((o, i) => carte(o, i, base, { etiquettes: false })).join('')}</ul>` +
    (lignes ? `<ul class="guides-lies" aria-label="${t.coursLies}">${lignes}</ul>` : '') +
    '</section>'
  );
}

/**
 * Fil d'Ariane visible (le JSON-LD BreadcrumbList de build/seo.js reprend les mêmes niveaux).
 * @param {string} titre titre de la page courante
 * @param {string} base
 * @param {Langue} [langue]
 */
export function filAriane(titre, base, langue = 'fr') {
  const t = TEXTES[langue];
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
export const avisSansJS = (langue) => `<noscript><p class="avis-sans-js">${TEXTES[langue].sansJS}</p></noscript>`;

/**
 * Écrit le gabarit dans une page. Les emplacements attendus sont vides dans les sources
 * (<header id="entete"></header>, <footer id="pied"></footer>, et sur l'accueil <ul class="cartes" id="cartes"></ul>,
 * <ul class="cartes cartes-vedette" id="vedettes"></ul> et <ul class="cartes cartes-compactes" id="guides"></ul>).
 * @param {string} html
 * @param {string} courant chemin de la page servie
 * @param {{ base: string, annee: number, domaine: string }} options
 */
export function appliquerGabarit(html, courant, { base, annee, domaine }) {
  const langue = langueDe(courant);
  const outil = outilDe(courant);
  let resultat = html
    .replace('<header id="entete"></header>', `<header id="entete">${entete(courant, base)}</header>`)
    .replace('<footer id="pied"></footer>', `<footer id="pied">${pied(courant, base, { annee, domaine })}</footer>`)
    .replace('<ul class="cartes" id="cartes"></ul>', `<ul class="cartes" id="cartes">${cartes(base, langue)}</ul>`)
    .replace(
      '<ul class="cartes cartes-vedette" id="vedettes"></ul>',
      `<ul class="cartes cartes-vedette" id="vedettes">${cartesVedette(base, langue)}</ul>`,
    )
    .replace(
      '<ul class="cartes cartes-compactes" id="guides"></ul>',
      `<ul class="cartes cartes-compactes" id="guides">${guides(langue)
        .map((g, i) => carteGuide(g, i, base))
        .join('')}</ul>`,
    );
  const guide = guideDe(courant);

  // Fil d'Ariane sur les outils, les guides et les pages d'information ; ni sur l'accueil ni sur la page 404.
  const titreAriane =
    outil?.titre ?? guide?.titre ?? pagesInfo(langue).find((p) => estCourant(p.chemin, courant))?.titre;
  if (titreAriane) {
    resultat = resultat.replace(
      /<main id="contenu"([^>]*)>/,
      (balise) => `${balise}\n      ${filAriane(titreAriane, base, langue)}`,
    );
  }
  if (outil) {
    resultat = resultat
      .replace(
        /<h1([^>]*)>/,
        `<p class="surtitre">${echapper(outil.badge)}</p>\n      <h1$1><span class="titre-icone" aria-hidden="true">${iconeHTML(outil.icone)}</span>`,
      )
      .replace('</h1>', `</h1>\n      ${avisSansJS(langue)}`)
      .replace('</main>', `  ${voirAussi(outil, base)}\n    </main>`);
  }
  if (guide) resultat = resultat.replace('</main>', `  ${voirAussiGuide(guide, base)}\n    </main>`);
  return resultat;
}

/**
 * Mesure d'audience Umami Cloud, sans cookies. data-domains : seules les visites sur le domaine public sont
 * comptées (ni le serveur de développement, ni l'aperçu local). data-exclude-search : l'adresse transmise
 * s'arrête avant « ? », car les liens de partage y portent les valeurs saisies (adresses, réseaux, domaines).
 * data-do-not-track : l'option « Ne pas suivre » du navigateur est respectée (annoncé dans la politique de confidentialité).
 * @param {string} domaine
 */
export const scriptAudience = (domaine) =>
  '<script defer src="https://cloud.umami.is/script.js" data-website-id="942ef59c-4e92-4626-8bde-b87ee82b28da"' +
  ` data-domains="${echapper(domaine)}" data-exclude-search="true" data-do-not-track="true"></script>`;

/**
 * Ajoute le script de mesure d'audience juste avant </head>, une seule fois.
 * @param {string} html
 * @param {string} domaine
 */
export const ajouterAudience = (html, domaine) =>
  html.includes('cloud.umami.is/script.js') ? html : html.replace('</head>', `  ${scriptAudience(domaine)}\n  </head>`);

/**
 * Plugin Vite : ajoute la mesure d'audience à chaque page. Ordre « post » : après les balises du
 * référencement et celles de Vite, le script reste le dernier élément de <head>.
 * @param {{ domaine: string }} options domaine public, seul compté
 * @returns {import('vite').Plugin}
 */
export function audience({ domaine }) {
  return {
    name: 'audience',
    transformIndexHtml: {
      order: 'post',
      handler: (html) => ajouterAudience(html, domaine),
    },
  };
}

/**
 * Plugin Vite : écrit le gabarit dans chaque page, en développement comme au build.
 * @param {{ domaine: string }} options domaine affiché dans le pied de page
 * @returns {import('vite').Plugin}
 */
export function gabarit({ domaine }) {
  /** @type {string} */
  let base = '/';
  return {
    name: 'gabarit',
    configResolved(config) {
      base = config.base;
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html, { path }) {
        return appliquerGabarit(html, path.split('?')[0], { base, annee: new Date().getFullYear(), domaine });
      },
    },
  };
}
