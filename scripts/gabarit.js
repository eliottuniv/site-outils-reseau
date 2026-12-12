/**
 * Gabarit commun écrit dans chaque page au build (plugin Vite) : en-tête et navigation, fil d'Ariane,
 * icône et surtitre du titre, encadré « Voir aussi », cartes de l'accueil, pied de page.
 *
 * Le HTML servi contient ainsi tous les liens et le texte, sans attendre JavaScript : les moteurs de
 * recherche les lisent directement, et la page ne bouge pas au chargement. src/ui/shared/layout.js ne
 * fait plus qu'ajouter le comportement (menu mobile, bouton de thème).
 *
 * Toutes les valeurs écrites viennent du catalogue (src/lib/catalogue.js) et sont échappées.
 */

import {
  GUIDES,
  guideDe,
  guidesDe,
  NOM_SITE,
  normaliserChemin,
  OUTILS,
  outilDe,
  PAGES_INFO,
  PIED_HORS_LIGNE,
  PIED_LOCAL,
} from '../src/lib/catalogue.js';
import { iconeHTML } from '../src/ui/shared/icones.js';

/** @typedef {import('../src/lib/catalogue.js').Outil} Outil */
/** @typedef {import('../src/lib/catalogue.js').Guide} Guide */

/** Échappe un texte pour le HTML (contenu ou attribut). @param {string} texte */
export const echapper = (texte) =>
  texte.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** @param {string} chemin @param {string} courant */
const estCourant = (chemin, courant) => normaliserChemin(chemin) === normaliserChemin(courant);

/** @param {string} chemin @param {string} courant */
const ariaCurrent = (chemin, courant) => (estCourant(chemin, courant) ? ' aria-current="page"' : '');

/**
 * Contenu de <header id="entete"> : lien d'évitement, logo, bouton du menu mobile, navigation, bouton de thème.
 * Le bouton de thème n'a pas encore d'aria-pressed : layout.js le pose selon le thème réel (voir main.css).
 * @param {string} courant chemin de la page (ex. /outils/vlsm.html)
 * @param {string} base préfixe des liens (base de Vite, terminée par /)
 */
export function entete(courant, base) {
  const liens = OUTILS.map(
    (o) =>
      `<li><a href="${echapper(base + o.chemin)}"${ariaCurrent(o.chemin, courant)}>${iconeHTML(o.icone)}` +
      `<span class="libelle-court">${echapper(o.court)}</span><span class="libelle-long">${echapper(o.titre)}</span></a></li>`,
  ).join('');
  return [
    '<a href="#contenu" class="lien-evitement">Aller au contenu</a>',
    `<a href="${echapper(base)}" class="logo">${iconeHTML('logo', 'icone logo-icone')}<span>${echapper(NOM_SITE)}</span></a>`,
    '<button type="button" class="bouton-icone bouton-menu" aria-controls="navigation" aria-expanded="false"' +
      ` aria-label="Menu des outils">${iconeHTML('menu', 'icone icone-ouvrir')}${iconeHTML('fermer', 'icone icone-fermer')}</button>`,
    `<nav id="navigation" aria-label="Outils"><ul>${liens}</ul></nav>`,
    '<button type="button" class="bouton-icone bouton-theme" aria-label="Thème sombre" title="Changer de thème">' +
      `${iconeHTML('lune', 'icone icone-lune')}${iconeHTML('soleil', 'icone icone-soleil')}</button>`,
  ].join('');
}

/**
 * Contenu de <footer id="pied"> : phrase sur les données (propre aux outils qui interrogent un service
 * externe), hors ligne, liens vers les guides et vers les pages d'information, mention du site.
 * @param {string} courant
 * @param {string} base
 * @param {{ annee: number, domaine: string }} options
 */
export function pied(courant, base, { annee, domaine }) {
  const outil = outilDe(courant);
  const liens = PAGES_INFO.map(
    (p) => `<li><a href="${echapper(base + p.chemin)}"${ariaCurrent(p.chemin, courant)}>${echapper(p.titre)}</a></li>`,
  ).join('');
  const guides = GUIDES.map(
    (g) => `<li><a href="${echapper(base + g.chemin)}"${ariaCurrent(g.chemin, courant)}>${echapper(g.titre)}</a></li>`,
  ).join('');
  return [
    `<p>${echapper(outil?.externe ?? PIED_LOCAL)}</p>`,
    `<p>${echapper(PIED_HORS_LIGNE)}</p>`,
    `<nav class="liens-pied" aria-label="Guides et exercices corrigés"><ul>${guides}</ul></nav>`,
    `<nav class="liens-pied" aria-label="Informations sur le site"><ul>${liens}</ul></nav>`,
    `<p class="signature">© ${annee} ${echapper(NOM_SITE)} · ${echapper(domaine)}</p>`,
  ].join('');
}

/**
 * Une carte d'outil (accueil et « Voir aussi »).
 * @param {Outil} outil
 * @param {number} rang décale l'animation d'apparition
 * @param {string} base
 * @param {{ etiquettes?: boolean, niveau?: 2 | 3 }} [options]
 */
export function carte(outil, rang, base, { etiquettes = true, niveau = 3 } = {}) {
  const notions = etiquettes
    ? `<ul class="etiquettes" aria-label="Notions">${outil.etiquettes.map((e) => `<li>${echapper(e)}</li>`).join('')}</ul>`
    : '';
  return (
    `<li class="carte" style="--i: ${rang}">` +
    `<div class="carte-entete"><span class="carte-icone" aria-hidden="true">${iconeHTML(outil.icone)}</span>` +
    `<span class="badge">${echapper(outil.badge)}</span></div>` +
    `<h${niveau}><a href="${echapper(base + outil.chemin)}">${echapper(outil.titre)}</a></h${niveau}>` +
    `<p>${echapper(outil.description)}</p>${notions}${iconeHTML('fleche', 'icone carte-fleche')}</li>`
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
    '<span class="badge">Cours · exercices</span></div>' +
    `<h3><a href="${echapper(base + guide.chemin)}">${echapper(guide.titre)}</a></h3>` +
    `<p>${echapper(guide.description)}</p>${iconeHTML('fleche', 'icone carte-fleche')}</li>`
  );
}

/** Cartes de tous les outils, pour l'accueil. @param {string} base */
export function cartes(base) {
  return OUTILS.map((o, i) => carte(o, i, base)).join('');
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
  return encadreVoirAussi(lies, base, guidesDe(outil.chemin));
}

/**
 * Encadré « Voir aussi » placé à la fin d'un guide : les outils qu'il met en pratique.
 * @param {Guide} guide
 * @param {string} base
 * @throws {Error} si un outil cité n'existe pas dans le catalogue
 */
export function voirAussiGuide(guide, base) {
  const outils = guide.outils.map((chemin) => {
    const outil = outilDe(chemin);
    if (!outil) throw new Error(`Outil inconnu : ${chemin} (depuis ${guide.chemin})`);
    return outil;
  });
  return encadreVoirAussi(
    outils,
    base,
    GUIDES.filter((g) => g !== guide),
  );
}

/**
 * @param {Outil[]} outils cartes affichées
 * @param {string} base
 * @param {Guide[]} guides guides cités sous les cartes
 */
function encadreVoirAussi(outils, base, guides) {
  const lignes = guides
    .map((g) => `<li><a href="${echapper(base + g.chemin)}">${echapper(g.titre)}</a> : ${echapper(g.description)}</li>`)
    .join('');
  return (
    '<section class="voir-aussi" aria-labelledby="titre-voir-aussi">' +
    '<h2 id="titre-voir-aussi">Voir aussi</h2>' +
    `<ul class="cartes cartes-compactes">${outils.map((o, i) => carte(o, i, base, { etiquettes: false })).join('')}</ul>` +
    (lignes ? `<ul class="guides-lies" aria-label="Cours et exercices corrigés">${lignes}</ul>` : '') +
    '</section>'
  );
}

/**
 * Fil d'Ariane visible (le JSON-LD BreadcrumbList de scripts/seo.js reprend les mêmes niveaux).
 * @param {string} titre titre de la page courante
 * @param {string} base
 */
export function filAriane(titre, base) {
  return (
    '<nav class="fil-ariane" aria-label="Fil d’Ariane"><ol>' +
    `<li><a href="${echapper(base)}">Accueil</a></li>` +
    `<li><span aria-current="page">${echapper(titre)}</span></li>` +
    '</ol></nav>'
  );
}

/** Message affiché quand JavaScript est désactivé : les calculs en dépendent. */
export const AVIS_SANS_JS =
  '<noscript><p class="avis-sans-js">Cette page a besoin de JavaScript pour calculer les résultats : ' +
  'activez-le dans votre navigateur. Le guide ci-dessous reste lisible.</p></noscript>';

/**
 * Écrit le gabarit dans une page. Les emplacements attendus sont vides dans les sources
 * (<header id="entete"></header>, <footer id="pied"></footer>, et sur l'accueil <ul class="cartes" id="cartes"></ul>
 * et <ul class="cartes cartes-compactes" id="guides"></ul>).
 * @param {string} html
 * @param {string} courant chemin de la page servie
 * @param {{ base: string, annee: number, domaine: string }} options
 */
export function appliquerGabarit(html, courant, { base, annee, domaine }) {
  const outil = outilDe(courant);
  let resultat = html
    .replace('<header id="entete"></header>', `<header id="entete">${entete(courant, base)}</header>`)
    .replace('<footer id="pied"></footer>', `<footer id="pied">${pied(courant, base, { annee, domaine })}</footer>`)
    .replace('<ul class="cartes" id="cartes"></ul>', `<ul class="cartes" id="cartes">${cartes(base)}</ul>`)
    .replace(
      '<ul class="cartes cartes-compactes" id="guides"></ul>',
      `<ul class="cartes cartes-compactes" id="guides">${GUIDES.map((g, i) => carteGuide(g, i, base)).join('')}</ul>`,
    );
  const guide = guideDe(courant);

  // Fil d'Ariane sur les outils, les guides et les pages d'information ; ni sur l'accueil ni sur la page 404.
  const titreAriane = outil?.titre ?? guide?.titre ?? PAGES_INFO.find((p) => estCourant(p.chemin, courant))?.titre;
  if (titreAriane) {
    resultat = resultat.replace(
      /<main id="contenu"([^>]*)>/,
      (balise) => `${balise}\n      ${filAriane(titreAriane, base)}`,
    );
  }
  if (outil) {
    resultat = resultat
      .replace(
        /<h1([^>]*)>/,
        `<p class="surtitre">${echapper(outil.badge)}</p>\n      <h1$1><span class="titre-icone" aria-hidden="true">${iconeHTML(outil.icone)}</span>`,
      )
      .replace('</h1>', `</h1>\n      ${AVIS_SANS_JS}`)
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
