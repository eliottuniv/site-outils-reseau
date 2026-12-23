/**
 * Plugin Vite du gabarit : écrit dans chaque page, au build comme en développement, les blocs des mises en
 * page de src/layouts/ (balises communes de <head>, en-tête, fil d'Ariane, « Voir aussi », blocs de
 * l'accueil, pied de page), puis la mesure d'audience.
 *
 * Le HTML servi contient ainsi tous les liens et le texte, sans attendre JavaScript : les moteurs de
 * recherche les lisent directement, et la page ne bouge pas au chargement. La langue d'une page vient de
 * son chemin (les pages anglaises sont sous /en/). Toutes les valeurs écrites sont échappées.
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { guideDe, langueDe, outilDe, pagesInfo } from '../src/catalogue/index.js';
import { NB_PLAGES_SPECIALES as PLAGES_IPV4 } from '../src/core/ipv4/index.js';
import { NB_PLAGES_SPECIALES as PLAGES_IPV6 } from '../src/core/ipv6/index.js';
import {
  apercuSousReseau,
  chiffres,
  comparatif,
  listeFiches,
  listeOutils,
  vitrineIpv6,
  vitrineVlsm,
} from '../src/layouts/accueil.js';
import { avisSansJS, filAriane, voirAussi, voirAussiGuide } from '../src/layouts/contenu.js';
import { entete } from '../src/layouts/entete.js';
import { fiabilite } from '../src/layouts/fiabilite.js';
import { echapper, estCourant } from '../src/layouts/html.js';
import { pied } from '../src/layouts/pied.js';
import { reserverPlaces } from '../src/layouts/reserves.js';
import { baliseTete } from '../src/layouts/tete.js';

/** @typedef {import('../src/layouts/accueil.js').Mesures} Mesures */

/**
 * Chiffres clés de l'accueil lus dans le site : lignes du mémo des ports, plages spéciales reconnues par
 * les calculateurs IPv4 et IPv6.
 * @returns {Mesures}
 */
export function mesurer() {
  const memo = readFileSync(resolve(import.meta.dirname, '../routes/guides/ports-tcp-udp-essentiels.html'), 'utf8');
  return { ports: memo.match(/<tr data-ports=/g)?.length ?? 0, plages: PLAGES_IPV4 + PLAGES_IPV6 };
}

/**
 * Remplit un emplacement vide (élément sans contenu repéré par son id), s'il est dans la page.
 * @param {string} html
 * @param {string} id
 * @param {() => string} contenu
 */
function remplir(html, id, contenu) {
  const motif = new RegExp(`(<([a-z]+)[^>]* id="${id}"[^>]*>)(</\\2>)`);
  return motif.test(html)
    ? html.replace(motif, (_, ouvrante, _b, fermante) => `${ouvrante}${contenu()}${fermante}`)
    : html;
}

/**
 * Écrit le gabarit dans une page. Les emplacements attendus sont vides dans les sources :
 * <header id="entete"></header>, <footer id="pied"></footer>, et sur l'accueil #chiffres, #fiches-accueil,
 * #comparatif, #apercu-resultat, #vitrine-vlsm et #vitrine-ipv6 ; sur la 404, la liste #liste-outils.
 * @param {string} html
 * @param {string} courant chemin de la page servie
 * @param {{ base: string, annee: number, domaine: string, mesures?: Mesures }} options
 */
export function appliquerGabarit(html, courant, { base, annee, domaine, mesures }) {
  const langue = langueDe(courant);
  const outil = outilDe(courant);
  const guide = guideDe(courant);
  let resultat = html
    .replace(/(<meta name="viewport"[^>]*>)/, `$1\n    ${baliseTete()}`)
    .replace('<header id="entete"></header>', `<header id="entete">${entete(courant, base)}</header>`)
    .replace('<footer id="pied"></footer>', `<footer id="pied">${pied(courant, base, { annee, domaine })}</footer>`);
  resultat = remplir(resultat, 'chiffres', () => chiffres(langue, mesures ?? mesurer()));
  resultat = remplir(resultat, 'fiches-accueil', () => listeFiches(langue, base));
  resultat = remplir(resultat, 'comparatif', () => comparatif(langue, base));
  resultat = remplir(resultat, 'apercu-resultat', () => apercuSousReseau(langue));
  resultat = remplir(resultat, 'vitrine-vlsm', () => vitrineVlsm(langue));
  resultat = remplir(resultat, 'vitrine-ipv6', () => vitrineIpv6(langue));
  resultat = remplir(resultat, 'liste-outils', () => listeOutils(langue, base));

  // Fil d'Ariane sur les outils, les fiches et les pages d'information ; ni sur l'accueil ni sur la 404.
  const titreAriane =
    outil?.titre ?? guide?.titre ?? pagesInfo(langue).find((p) => estCourant(p.chemin, courant))?.titre;
  if (titreAriane) {
    resultat = resultat.replace(
      /<main id="contenu"([^>]*)>/,
      (balise) => `${balise}\n      ${filAriane(titreAriane, base, langue)}`,
    );
  }
  if (outil) {
    // Disposition de la page d'outil : saisie et résultat côte à côte, ou empilés pour un tableau large.
    resultat = resultat
      .replace('<main id="contenu">', `<main id="contenu" class="outil outil-${outil.coque}">`)
      .replace('</h1>', `</h1>\n      ${avisSansJS(langue)}`)
      .replace('</main>', `  ${fiabilite(outil.chemin, base, langue)}\n      ${voirAussi(outil, base)}\n    </main>`);
    resultat = reserverPlaces(resultat, courant, langue);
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
        const options = { base, annee: new Date().getFullYear(), domaine, mesures: mesurer() };
        return appliquerGabarit(html, path.split('?')[0], options);
      },
    },
  };
}
