/** Agrégation de routes : résumé exact et super-réseau. */

import { dictionnaire } from './index.js';

/** @typedef {import('./index.js').Valeur} Valeur */

const fr = {
  texte: (/** @type {Valeur} */ arrondi) => `${arrondi} %`,
  prefixes: ['préfixe', 'préfixes'],
  blocs: ['bloc', 'blocs'],
  adresses: ['adresse', 'adresses'],
  autres: ['autre', 'autres'],
  dejaCouverts: ['déjà couvert', 'déjà couverts'],
  seulPrefixePropreResume: (/** @type {Valeur} */ bloc) => `Un seul préfixe : il est son propre résumé, ${bloc}.`,
  prefixesResumentExactementSeul: (
    /** @type {Valeur} */ nbReseaux,
    /** @type {Valeur} */ dontRedondants,
    /** @type {Valeur} */ bloc,
  ) => `Les ${nbReseaux} préfixes${dontRedondants} se résument exactement en un seul bloc : ${bloc}.`,
  resumentAucuneAdresseTrop: (
    /** @type {Valeur} */ nbReseaux,
    /** @type {Valeur} */ dontRedondants,
    /** @type {Valeur} */ length,
    /** @type {Valeur} */ adresses,
  ) => `${nbReseaux}${dontRedondants} se résument en ${length}, sans aucune adresse en trop (${adresses}).`,
  aucunGroupePrefixesRemplit: 'aucun groupe de préfixes ne remplit exactement un bloc CIDR plus grand.',
  aucuneAgregationExactePossible: (/** @type {Valeur} */ raison) => `Aucune agrégation exacte possible : ${raison}`,
  seulsPrefixesDejaCouverts: (/** @type {Valeur} */ n, /** @type {Valeur} */ raison) =>
    `Seuls les ${n} préfixes déjà couverts par un autre disparaissent : ${raison}`,
  seulPrefixeDejaCouvert: (/** @type {Valeur} */ raison) =>
    `Seul le préfixe déjà couvert par un autre disparaît : ${raison}`,
  inchange: 'inchangé',
  texte2: ' ; ',
  autreListeInutileResume: (
    /** @type {unknown} */ plusieurs,
    /** @type {Valeur} */ valeur,
    /** @type {Valeur} */ suite,
    /** @type {Valeur} */ _valeur2,
  ) =>
    `${plusieurs ? `Préfixes déjà couverts` : `Préfixe déjà couvert`} par un autre de la liste, inutile${plusieurs ? `s` : ``} dans le résumé : ${valeur}${suite}.`,
  ligne: 'ligne',
  couvreExactementListeAucune: (/** @type {Valeur} */ nom) =>
    `${nom} couvre exactement la liste : aucune adresse en trop.`,
  couvreExactementListe: (/** @type {Valeur} */ nom) => `${nom} couvre exactement la liste.`,
  contientTouteListeMais: (
    /** @type {Valeur} */ nom,
    /** @type {Valeur} */ enTrop,
    /** @type {unknown} */ plusieurs,
    /** @type {Valeur} */ enTrop2,
  ) =>
    `${nom} contient toute la liste, mais aussi ${enTrop} qui n’y ${plusieurs ? `sont` : `est`} pas (${enTrop2} du bloc). Annoncé comme route, ce résumé attirerait aussi le trafic destiné à ${plusieurs ? `ces adresses` : `cette adresse`}.`,
  cRouteDefautCouvre: ' C’est la route par défaut : elle couvre tout l’espace IPv4.',
  superReseau: 'Super-réseau',
  masque: 'Masque',
  masqueInverseWildcard: 'Masque inversé (wildcard)',
  plage: 'Plage',
  adressesCouvertes: 'Adresses couvertes',
  adressesTrop: 'Adresses en trop',
  aucune: 'Aucune',
  superReseauPartieAucun: (
    /** @type {Valeur} */ totalBlocsEnTrop,
    /** @type {unknown} */ plusieurs,
    /** @type {unknown} */ tronque,
    /** @type {Valeur} */ length,
    /** @type {unknown} */ _seul,
  ) =>
    `${totalBlocsEnTrop} du super-réseau ne ${plusieurs ? `font` : `fait`} partie d’aucun préfixe saisi${tronque ? ` ; les ${length} premiers sont affichés.` : `.`}`,
  resumeExact: 'Résumé exact',
  copierBlocs: 'Copier les blocs',
  resumeExactMasques: 'Résumé exact avec les masques',
  copierMasques: 'Copier avec les masques',
  ensembleBlocsTrop: 'Ensemble des blocs en trop',
  copierBlocsTrop: 'Copier les blocs en trop',
  quatreContigus: 'Quatre /24 contigus',
  prefixesNonAlignes: 'Préfixes non alignés',
  redondances: 'Avec redondances',
  texte3: (/** @type {Valeur} */ n, /** @type {Valeur} */ _n2) => `et ${n}`,
  dontAutre: (/** @type {Valeur} */ n, /** @type {Valeur} */ _n2) => ` (dont ${n} par un autre)`,
};

/** @type {typeof fr} */
const en = {
  texte: (arrondi) => `${arrondi}%`,
  prefixes: ['prefix', 'prefixes'],
  blocs: ['block', 'blocks'],
  adresses: ['address', 'addresses'],
  autres: ['', ''],
  dejaCouverts: ['', ''],
  seulPrefixePropreResume: (bloc) => `A single prefix: it is its own summary, ${bloc}.`,
  prefixesResumentExactementSeul: (nbReseaux, dontRedondants, bloc) =>
    `The ${nbReseaux} prefixes${dontRedondants} summarize exactly into a single block: ${bloc}.`,
  resumentAucuneAdresseTrop: (nbReseaux, dontRedondants, length, adresses) =>
    `${nbReseaux}${dontRedondants} summarize into ${length}, without a single extra address (${adresses}).`,
  aucunGroupePrefixesRemplit: 'no group of prefixes fills a larger CIDR block exactly.',
  aucuneAgregationExactePossible: (raison) => `No exact summarization is possible: ${raison}`,
  seulsPrefixesDejaCouverts: (n, raison) => `Only the ${n} prefixes already covered by another one go away: ${raison}`,
  seulPrefixeDejaCouvert: (raison) => `Only the prefix already covered by another one goes away: ${raison}`,
  inchange: 'unchanged',
  texte2: '; ',
  autreListeInutileResume: (plusieurs, _valeur, suite, valeur2) =>
    `${plusieurs ? `Prefixes` : `Prefix`} already covered by another one in the list, not needed in the summary: ${valeur2}${suite}.`,
  ligne: 'line',
  couvreExactementListeAucune: (nom) => `${nom} covers the list exactly: no extra address.`,
  couvreExactementListe: (nom) => `${nom} covers the list exactly.`,
  contientTouteListeMais: (nom, enTrop, plusieurs, enTrop2) =>
    `${nom} contains the whole list, but also ${enTrop} that ${plusieurs ? `are` : `is`} not in it (${enTrop2} of the block). Advertised as a route, this summary would also attract the traffic meant for ${plusieurs ? `those addresses` : `that address`}.`,
  cRouteDefautCouvre: ' This is the default route: it covers the whole IPv4 space.',
  superReseau: 'Supernet',
  masque: 'Subnet mask',
  masqueInverseWildcard: 'Wildcard mask',
  plage: 'Range',
  adressesCouvertes: 'Addresses covered',
  adressesTrop: 'Extra addresses',
  aucune: 'None',
  superReseauPartieAucun: (totalBlocsEnTrop, _plusieurs, tronque, length, seul) =>
    `${totalBlocsEnTrop} of the supernet ${seul ? `is` : `are`} not part of any prefix entered${tronque ? `; the first ${length} are shown.` : `.`}`,
  resumeExact: 'Exact summary',
  copierBlocs: 'Copy the blocks',
  resumeExactMasques: 'Exact summary with masks',
  copierMasques: 'Copy with masks',
  ensembleBlocsTrop: 'All the extra blocks',
  copierBlocsTrop: 'Copy the extra blocks',
  quatreContigus: 'Four contiguous /24s',
  prefixesNonAlignes: 'Unaligned prefixes',
  redondances: 'With redundant prefixes',
  texte3: (_n, n2) => `and ${n2} more`,
  dontAutre: (_n, n2) => ` (${n2} of them already covered by another)`,
};

/** Textes dans la langue de la page. */
export const textes = dictionnaire(fr, en);
