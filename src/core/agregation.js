/**
 * Agrégation de routes IPv4 (supernetting) : résumé d'une liste de réseaux. Logique pure, sans DOM.
 *
 * Deux résumés sont calculés :
 * - le résumé **exact** : le plus petit nombre de blocs CIDR qui couvrent exactement les mêmes
 *   adresses que la liste (ni plus, ni moins) ;
 * - le **super-réseau minimal** : le plus petit bloc CIDR unique qui contient toute la liste, au
 *   prix d'adresses couvertes « en trop », qui sont détaillées.
 *
 * Les adresses sont des entiers non signés de 0 à 2^32 - 1 ; les calculs de bornes se font en
 * arithmétique ordinaire (un bloc /0 compte 2^32 adresses, au-delà des opérations bit à bit).
 */

import { textes } from '../i18n/agregation.js';
import { nombre } from '../i18n/index.js';
import { cidr } from './appartenance.js';
import { formatIPv4, prefixeVersMasque } from './ipv4/index.js';

/** @typedef {import('./appartenance.js').Reseau} Reseau */

/**
 * @typedef {object} Bloc
 * @property {number} reseau adresse réseau (= debut)
 * @property {number} prefixe
 * @property {number} debut
 * @property {number} fin
 */

/** @typedef {{ debut: number, fin: number }} Plage */

/** Nombre maximal de blocs « en trop » détaillés ; au-delà, seul leur nombre est donné. */
export const MAX_BLOCS_EN_TROP = 200;

const TOTAL = 2 ** 32;

/**
 * Bloc CIDR de préfixe donné qui contient une adresse.
 * @param {number} adresse
 * @param {number} prefixe 0 à 32
 * @returns {Bloc}
 */
export function blocContenant(adresse, prefixe) {
  const taille = 2 ** (32 - prefixe);
  const debut = Math.floor(adresse / taille) * taille;
  return { reseau: debut, prefixe, debut, fin: debut + taille - 1 };
}

/**
 * Découpe une plage d'adresses en blocs CIDR, du début à la fin : à chaque pas, le plus grand bloc
 * aligné sur l'adresse courante qui tient dans la plage. Le résultat est l'unique ensemble des blocs
 * maximaux contenus dans la plage : c'est le découpage en blocs le moins nombreux possible.
 * @param {number} debut
 * @param {number} fin incluse, >= debut
 * @param {number} [max] nombre de blocs à renvoyer au plus (les suivants sont seulement comptés)
 * @returns {{ blocs: Bloc[], total: number }}
 */
export function decouperPlage(debut, fin, max = Number.POSITIVE_INFINITY) {
  /** @type {Bloc[]} */
  const blocs = [];
  let total = 0;
  let courant = debut;
  while (courant <= fin) {
    // Plus grand bloc aligné sur `courant` : son bit de poids faible (2^32 pour 0.0.0.0, et
    // `& -courant` reste juste au-delà de 2^31 en complément à deux), réduit jusqu'à tenir dans la plage.
    let taille = courant === 0 ? TOTAL : (courant & -courant) >>> 0;
    while (courant + taille - 1 > fin) taille /= 2;
    if (blocs.length < max) {
      blocs.push({ reseau: courant, prefixe: 32 - Math.log2(taille), debut: courant, fin: courant + taille - 1 });
    }
    total++;
    courant += taille;
  }
  return { blocs, total };
}

/**
 * Tri commun : début croissant, puis du plus grand bloc au plus petit, puis ordre de saisie.
 * Ainsi, un bloc qui en contient d'autres les précède.
 * @param {Reseau[]} reseaux
 */
function trier(reseaux) {
  return [...reseaux].sort((a, b) => a.debut - b.debut || a.prefixe - b.prefixe || a.ligne - b.ligne);
}

/**
 * Union des réseaux en plages disjointes, triées et non contiguës : deux plages qui se touchent
 * (10.0.0.0/24 et 10.0.1.0/24) sont fusionnées.
 * @param {Reseau[]} reseaux
 * @returns {Plage[]}
 */
export function union(reseaux) {
  return unionTriee(trier(reseaux));
}

/**
 * Union de réseaux déjà triés par début croissant.
 * @param {Reseau[]} tries
 * @returns {Plage[]}
 */
function unionTriee(tries) {
  /** @type {Plage[]} */
  const plages = [];
  for (const r of tries) {
    const derniere = plages[plages.length - 1];
    if (derniere && r.debut <= derniere.fin + 1) derniere.fin = Math.max(derniere.fin, r.fin);
    else plages.push({ debut: r.debut, fin: r.fin });
  }
  return plages;
}

/**
 * @typedef {object} BlocResume
 * @property {Bloc} bloc
 * @property {Reseau[]} origines réseaux saisis contenus dans ce bloc, par adresse croissante
 */

/**
 * @typedef {object} ResumeExact
 * @property {BlocResume[]} blocs par adresse croissante
 * @property {Reseau[]} redondants réseaux contenus dans un autre réseau saisi (doublons compris),
 *   inutiles au résumé ; par adresse croissante
 * @property {number} adresses nombre d'adresses couvertes par la liste
 */

/**
 * Résumé exact : les blocs maximaux de l'union. Chaque réseau saisi tient dans un seul d'entre eux
 * (un bloc aligné contenu dans une plage est contenu dans l'un des blocs maximaux de celle-ci).
 * Une liste vide donne un résumé vide.
 * @param {Reseau[]} reseaux
 * @returns {ResumeExact}
 */
export function resumeExact(reseaux) {
  const tries = trier(reseaux);
  /** @type {Reseau[]} */
  const redondants = [];
  let finMax = -1;
  for (const r of tries) {
    // Un bloc précédent commence avant (ou en même temps) et finit après : il contient celui-ci.
    if (r.fin <= finMax) redondants.push(r);
    finMax = Math.max(finMax, r.fin);
  }

  /** @type {BlocResume[]} */
  const blocs = [];
  let adresses = 0;
  for (const plage of unionTriee(tries)) {
    adresses += plage.fin - plage.debut + 1;
    for (const bloc of decouperPlage(plage.debut, plage.fin).blocs) blocs.push({ bloc, origines: [] });
  }
  // Les blocs et les réseaux triés avancent dans le même ordre : un seul parcours suffit.
  let i = 0;
  for (const r of tries) {
    while (blocs[i].bloc.fin < r.debut) i++;
    blocs[i].origines.push(r);
  }
  return { blocs, redondants, adresses };
}

/**
 * @typedef {object} SuperReseau
 * @property {Bloc} bloc plus petit bloc CIDR qui contient tous les réseaux
 * @property {number} adresses taille du bloc
 * @property {number} enTrop adresses du bloc qui ne sont dans aucun réseau saisi
 * @property {Bloc[]} blocsEnTrop ces adresses en blocs CIDR, par adresse croissante
 *   (`maxBlocs` au plus)
 * @property {number} totalBlocsEnTrop nombre total de ces blocs
 */

/**
 * Super-réseau minimal : le préfixe commun le plus long de la plus petite et de la plus grande
 * adresse couvertes. Les « trous » de la liste dans ce bloc sont découpés en blocs CIDR.
 * @param {Reseau[]} reseaux non vide
 * @param {number} [maxBlocs] nombre de blocs en trop détaillés au plus
 * @returns {SuperReseau}
 * @throws {RangeError} si la liste est vide (parseReseaux ne renvoie jamais de liste vide)
 */
export function superReseau(reseaux, maxBlocs = MAX_BLOCS_EN_TROP) {
  if (reseaux.length === 0) throw new RangeError('superReseau : liste de réseaux vide.');
  const plages = union(reseaux);
  const min = plages[0].debut;
  const max = plages[plages.length - 1].fin;
  let prefixe = 32;
  while (blocContenant(min, prefixe).fin < max) prefixe--;
  const bloc = blocContenant(min, prefixe);

  /** @type {Plage[]} */
  const trous = [];
  for (let i = 1; i < plages.length; i++) {
    trous.push({ debut: plages[i - 1].fin + 1, fin: plages[i].debut - 1 });
  }
  if (bloc.debut < min) trous.unshift({ debut: bloc.debut, fin: min - 1 });
  if (max < bloc.fin) trous.push({ debut: max + 1, fin: bloc.fin });

  /** @type {Bloc[]} */
  const blocsEnTrop = [];
  let totalBlocsEnTrop = 0;
  let enTrop = 0;
  for (const trou of trous) {
    enTrop += trou.fin - trou.debut + 1;
    const decoupe = decouperPlage(trou.debut, trou.fin, maxBlocs - blocsEnTrop.length);
    blocsEnTrop.push(...decoupe.blocs);
    totalBlocsEnTrop += decoupe.total;
  }
  return { bloc, adresses: bloc.fin - bloc.debut + 1, enTrop, blocsEnTrop, totalBlocsEnTrop };
}

/**
 * Masque pointé d'un bloc : `255.255.252.0`.
 * @param {Pick<Bloc, 'prefixe'>} bloc
 */
export function masquePointe(bloc) {
  return formatIPv4(prefixeVersMasque(bloc.prefixe));
}

/**
 * Liste de blocs à copier, un par ligne : `10.0.0.0/22`, ou `10.0.0.0 255.255.252.0`
 * (format attendu par de nombreuses commandes de routeur).
 * @param {Pick<Bloc, 'reseau' | 'prefixe'>[]} blocs
 * @param {'cidr' | 'masque'} [format]
 */
export function listeBlocs(blocs, format = 'cidr') {
  return blocs.map((b) => (format === 'cidr' ? cidr(b) : `${formatIPv4(b.reseau)} ${masquePointe(b)}`)).join('\n');
}

/**
 * Part d'adresses en trop, arrondie au dixième, à la manière de la langue : « 56,3 % » ou « 56.3% ». Une part
 * non nulle n'est jamais affichée « 0 % » ni une part incomplète « 100 % ».
 * @param {number} enTrop
 * @param {number} total
 */
export function pourcentage(enTrop, total) {
  const brut = (enTrop / total) * 100;
  let arrondi = Math.round(brut * 10) / 10;
  if (enTrop > 0 && arrondi === 0) arrondi = 0.1;
  if (enTrop < total && arrondi === 100) arrondi = 99.9;
  return textes().texte(nombre(arrondi));
}
