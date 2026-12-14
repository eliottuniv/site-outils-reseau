/**
 * Blocs de l'accueil (et de la page 404) remplis au build à partir du catalogue : chiffres clés, liste des
 * fiches de révision, grille comparative des outils, liste des outils par famille.
 */

import { FAMILLES, guides, outils } from '../catalogue/index.js';
import { iconeHTML } from '../components/ui/icones.js';
import { SAISIE_APERCU, valeursApercu } from '../core/apercu.js';
import { formatIPv4, parseAdresseEtMasque } from '../core/ipv4/index.js';
import { formatCompresse, formatEtendu, parseIPv6AvecPrefixe, typeIPv6 } from '../core/ipv6/index.js';
import { calculerVLSM, parseBesoins } from '../core/vlsm.js';
import { textes as textesAccueil } from '../i18n/accueil.js';
import { textes } from '../i18n/gabarit.js';
import { definirLangue, langue as langueCourante } from '../i18n/index.js';
import { echapper } from './html.js';

/** @typedef {import('../i18n/index.js').Langue} Langue */
/** @typedef {{ ports: number, plages: number }} Mesures chiffres lus hors du catalogue */

/** @param {Langue} langue */
const localeDe = (langue) => (langue === 'en' ? 'en-US' : 'fr-FR');

/**
 * Exécute un calcul de src/core/ dans une langue (ses textes et ses nombres), puis rétablit la langue.
 * @template T
 * @param {Langue} langue
 * @param {() => T} calcul
 * @returns {T}
 */
function dans(langue, calcul) {
  const avant = langueCourante();
  definirLangue(langue);
  try {
    return calcul();
  } finally {
    definirLangue(avant);
  }
}

/**
 * Chiffres clés : chacun est écrit en toutes lettres dans le HTML (lu sans JavaScript) ; data-valeur sert
 * au compteur animé.
 * @param {Langue} langue
 * @param {Mesures} mesures
 */
export function chiffres(langue, { ports, plages }) {
  const t = textes(langue).chiffres;
  const valeurs = /** @type {const} */ ([
    ['outils', outils(langue).length],
    ['fiches', guides(langue).length],
    ['ports', ports],
    ['plages', plages],
  ]);
  const locale = langue === 'en' ? 'en-US' : 'fr-FR';
  return valeurs
    .map(
      ([cle, n]) =>
        `<li class="chiffre"><data class="chiffre-valeur mono" value="${n}" data-valeur="${n}">${n.toLocaleString(locale)}</data>` +
        `<span class="chiffre-libelle">${echapper(t[cle])}</span></li>`,
    )
    .join('');
}

/**
 * Fiches de révision de l'accueil : titre lié, nature, description.
 * @param {Langue} langue
 * @param {string} base
 */
export const listeFiches = (langue, base) =>
  guides(langue)
    .map(
      (g) =>
        `<li class="fiche-lien"><span class="fiche-icone" aria-hidden="true">${iconeHTML(g.icone)}</span>` +
        `<span class="fiche-texte"><a href="${echapper(base + g.chemin)}">${echapper(g.titre)}</a>` +
        `<span class="fiche-nature">${echapper(g.badge)}</span><span class="fiche-description">${echapper(g.description)}</span></span>` +
        `${iconeHTML('fleche', 'icone fiche-fleche')}</li>`,
    )
    .join('');

/**
 * Grille comparative : un outil par ligne, rangés par famille. Sous 640 px, chaque ligne devient une fiche
 * (libellés de data-libelle).
 * @param {Langue} langue
 * @param {string} base
 */
export function comparatif(langue, base) {
  const t = textes(langue);
  const [outil, saisie, resultat, horsLigne] = t.colonnesComparatif;
  const corps = FAMILLES.map((famille) => {
    const lignes = outils(langue)
      .filter((o) => o.famille === famille)
      .map(
        (o) =>
          '<tr>' +
          `<th scope="row"><a href="${echapper(base + o.chemin)}">${iconeHTML(o.icone)}<span>${echapper(o.titre)}</span></a></th>` +
          `<td data-libelle="${echapper(saisie)}">${echapper(o.saisie)}</td>` +
          `<td data-libelle="${echapper(resultat)}">${echapper(o.resultat)}</td>` +
          `<td data-libelle="${echapper(horsLigne)}" class="${o.externe ? 'en-ligne' : 'hors-ligne'}">` +
          `${echapper(o.externe ? t.enLigne : t.horsLigne)}</td></tr>`,
      )
      .join('');
    return (
      `<tbody><tr class="comparatif-famille"><th scope="colgroup" colspan="4">${echapper(t.familles[famille])}</th></tr>` +
      `${lignes}</tbody>`
    );
  }).join('');
  const entete = [outil, saisie, resultat, horsLigne].map((c) => `<th scope="col">${echapper(c)}</th>`).join('');
  return `<table class="resultats tableau-fiches tableau-comparatif"><thead><tr>${entete}</tr></thead>${corps}</table>`;
}

/**
 * Aperçu du calculateur de sous-réseau, calculé pour la saisie initiale du champ.
 * @param {Langue} langue
 */
export function apercuSousReseau(langue) {
  const t = textesAccueil(langue).apercu;
  return valeursApercu(SAISIE_APERCU, localeDe(langue))
    .map(
      ([cle, valeur]) =>
        `<div><dt>${echapper(t[cle])}</dt><dd class="mono" data-cle="${cle}">${echapper(valeur)}</dd></div>`,
    )
    .join('');
}

/**
 * Vitrine VLSM : un plan d'adressage calculé par src/core/vlsm.js.
 * @param {Langue} langue
 */
export function vitrineVlsm(langue) {
  const t = textesAccueil(langue);
  const { adresse, prefixe } = parseAdresseEtMasque('192.168.1.0/24');
  const plan = dans(langue, () => calculerVLSM(adresse, prefixe, parseBesoins(t.besoinsVlsm)));
  const total = 2 ** (32 - prefixe);
  const segments = plan.sousReseaux
    .map((r, i) => `<span class="segment seg-${i}" style="--part: ${((r.taille / total) * 100).toFixed(3)}%"></span>`)
    .join('');
  const lignes = plan.sousReseaux
    .map(
      (r, i) =>
        `<tr><th scope="row"><span class="pastille-seg seg-${i}" aria-hidden="true"></span>${echapper(r.nom)}</th>` +
        `<td class="mono">${formatIPv4(r.reseau)}/${r.prefixe}</td>` +
        `<td class="mono nombre">${r.hotesDisponibles.toLocaleString(localeDe(langue))}</td></tr>`,
    )
    .join('');
  const [colNom, colReseau, colHotes] = t.colonnesVlsm;
  return (
    `<div class="vitrine-barre" aria-hidden="true">${segments}</div>` +
    `<table class="vitrine-tableau"><thead><tr><th scope="col">${colNom}</th><th scope="col">${colReseau}</th>` +
    `<th scope="col" class="nombre">${colHotes}</th></tr></thead><tbody>${lignes}</tbody></table>` +
    `<figcaption>${echapper(t.legendeVlsm('192.168.1.0/24'))}</figcaption>`
  );
}

/**
 * Vitrine IPv6 : une adresse de documentation sous ses deux écritures, avec son type.
 * @param {Langue} langue
 */
export function vitrineIpv6(langue) {
  const t = textesAccueil(langue);
  const { adresse, prefixe } = parseIPv6AvecPrefixe('2001:0db8:85a3:0000:0000:8a2e:0370:7334/64');
  const reseau = formatCompresse(adresse & ~((1n << BigInt(128 - prefixe)) - 1n));
  const type = dans(langue, () => typeIPv6(adresse));
  const ligne = (/** @type {string} */ libelle, /** @type {string} */ valeur, classe = '') =>
    `<div class="${classe}"><dt>${echapper(libelle)}</dt><dd class="mono">${echapper(valeur)}</dd></div>`;
  return (
    `<dl class="vitrine-ipv6">${ligne(t.compressee, formatCompresse(adresse), 'mise-en-avant')}` +
    `${ligne(t.complete, formatEtendu(adresse))}${ligne(t.prefixe, `${reseau}/${prefixe}`)}${ligne(t.type, type)}</dl>` +
    `<figcaption>${echapper(t.legendeIpv6)}</figcaption>`
  );
}

/**
 * Tous les outils par famille, en liste simple (page 404).
 * @param {Langue} langue
 * @param {string} base
 */
export const listeOutils = (langue, base) =>
  FAMILLES.map(
    (famille) =>
      `<li><p class="liste-famille">${echapper(textes(langue).familles[famille])}</p><ul>` +
      outils(langue)
        .filter((o) => o.famille === famille)
        .map(
          (o) =>
            `<li><a href="${echapper(base + o.chemin)}">${iconeHTML(o.icone)}<span>${echapper(o.titre)}</span></a></li>`,
        )
        .join('') +
      '</ul></li>',
  ).join('');
