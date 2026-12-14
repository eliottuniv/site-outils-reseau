/** Découpage VLSM : besoins, plan, exports, et page du calculateur. */

import { dictionnaire } from './index.js';

/** @typedef {import('./index.js').Valeur} Valeur */

const fr = {
  ligneNombreHotesEntier: (/** @type {Valeur} */ numero, /** @type {Valeur} */ quantite) =>
    `Ligne ${numero} : « ${quantite} » n'est pas un nombre d'hôtes (entier positif, séparé du nom par une espace ou « : »).`,
  ligneSousReseauDoit: (/** @type {Valeur} */ numero) =>
    `Ligne ${numero} : un sous-réseau doit contenir au moins 1 hôte.`,
  ligneHotesCEspace: (/** @type {Valeur} */ numero, /** @type {Valeur} */ quantite, /** @type {Valeur} */ MAX_HOTES) =>
    `Ligne ${numero} : ${quantite} hôtes, c'est plus que l'espace IPv4 entier (${MAX_HOTES}).`,
  sousReseau: (/** @type {Valeur} */ valeur) => `Sous-réseau ${valeur}`,
  indiquezMoinsBesoinExemple: 'Indiquez au moins un besoin, par exemple « LAN 50 ».',
  tropBesoinsMaximum: (/** @type {Valeur} */ length, /** @type {Valeur} */ MAX_BESOINS) =>
    `Trop de besoins (${length}) : ${MAX_BESOINS} au maximum.`,
  nombreHotesValideEntier: (/** @type {Valeur} */ hotes, /** @type {Valeur} */ MAX_HOTES) =>
    `${hotes} n'est pas un nombre d'hôtes valide (entier de 1 à ${MAX_HOTES}).`,
  hotesDemandeGrandReseau: (
    /** @type {Valeur} */ nom,
    /** @type {Valeur} */ hotes,
    /** @type {Valeur} */ prefixe,
    /** @type {Valeur} */ prefixe2,
  ) => `« ${nom} » (${hotes} hôtes) demande un /${prefixe}, plus grand que le réseau /${prefixe2}.`,
  besoinsTiennentFautAdresses: (
    /** @type {Valeur} */ adressesAllouees,
    /** @type {Valeur} */ prefixe,
    /** @type {Valeur} */ adressesTotales,
  ) =>
    `Les besoins ne tiennent pas : il faut ${adressesAllouees} adresses, le réseau /${prefixe} n'en a que ${adressesTotales}.`,
  nom: 'Nom',
  hotesDemandes: 'Hôtes demandés',
  hotesDisponibles: 'Hôtes disponibles',
  reseau: 'Réseau',
  masque: 'Masque',
  premierHote: 'Premier hôte',
  dernierHote: 'Dernier hôte',
  diffusion: 'Diffusion',
  hotes: 'Hôtes',
  plageHotes: 'Plage d’hôtes',
  demandes: ['demandé', 'demandés'],
  reseauDe: (/** @type {Valeur} */ nom) => `Réseau « ${nom} »`,
  sousReseaux: ['sous-réseau', 'sous-réseaux'],
  adresseReseauDecoupagePart: (
    /** @type {Valeur} */ adresse,
    /** @type {Valeur} */ prefixe,
    /** @type {Valeur} */ reseau,
  ) => `${adresse} n’est pas l’adresse réseau de son /${prefixe} : le découpage part de ${reseau}.`,
  texte: (/** @type {Valeur} */ valeur) => `${valeur} %`,
  adressesAllouees: (
    /** @type {Valeur} */ length,
    /** @type {Valeur} */ reseau,
    /** @type {Valeur} */ adressesAllouees,
    /** @type {Valeur} */ adressesTotales,
    /** @type {Valeur} */ taux,
  ) => `${length} dans ${reseau} : ${adressesAllouees} adresses allouées sur ${adressesTotales} (${taux}).`,
  aucunReseauEntierementUtilise: 'Aucun : le réseau est entièrement utilisé.',
  texte2: ' : ',
  occupationReseauAdressesAllouees: (/** @type {Valeur} */ taux, /** @type {Valeur} */ length) =>
    `Occupation du réseau : ${taux} des adresses allouées à ${length}.`,
  planVlsm: (/** @type {Valeur} */ reseau) => `Plan VLSM · ${reseau}`,
  telechargerCsv: 'Télécharger le CSV',
  tableauCsv: 'Tableau en CSV',
  copierCsv: 'Copier en CSV',
  tableauMarkdown: 'Tableau en Markdown',
  copierMarkdown: 'Copier en Markdown',
  pme: 'PME en /24',
  bureauxProductionVoipWan: 'Bureaux 60\nProduction 28\nVoIP 12\nWAN 2',
  campus: 'Campus en /16',
  etudiantsWiFiPersonnel: 'Étudiants 4000\nWi-Fi 2000\nPersonnel 1000\nServeurs 250\nGestion 50',
  liaisons: 'Liaisons en /31',
  lanRouteurBRouteur: 'LAN 10\nRouteur A-B 2\nRouteur B-C 2\nRouteur C-A 2',
  schemaAccepteSousReseaux: (/** @type {Valeur} */ MAX_SOUS_RESEAUX, /** @type {Valeur} */ length) =>
    `Le schéma accepte ${MAX_SOUS_RESEAUX} sous-réseaux au plus : ce découpage en compte ${length}.`,
};

/** @type {typeof fr} */
const en = {
  ligneNombreHotesEntier: (numero, quantite) =>
    `Line ${numero}: “${quantite}” is not a number of hosts (a positive integer, separated from the name by a space or “:”).`,
  ligneSousReseauDoit: (numero) => `Line ${numero}: a subnet needs at least 1 host.`,
  ligneHotesCEspace: (numero, quantite, MAX_HOTES) =>
    `Line ${numero}: ${quantite} hosts is more than the whole IPv4 space (${MAX_HOTES}).`,
  sousReseau: (valeur) => `Subnet ${valeur}`,
  indiquezMoinsBesoinExemple: 'Enter at least one requirement, for example “LAN 50”.',
  tropBesoinsMaximum: (length, MAX_BESOINS) => `Too many requirements (${length}): ${MAX_BESOINS} at most.`,
  nombreHotesValideEntier: (hotes, MAX_HOTES) =>
    `${hotes} is not a valid number of hosts (an integer from 1 to ${MAX_HOTES}).`,
  hotesDemandeGrandReseau: (nom, hotes, prefixe, prefixe2) =>
    `“${nom}” (${hotes} hosts) needs a /${prefixe}, larger than the /${prefixe2} network.`,
  besoinsTiennentFautAdresses: (adressesAllouees, prefixe, adressesTotales) =>
    `The requirements do not fit: they need ${adressesAllouees} addresses, and the /${prefixe} network only has ${adressesTotales}.`,
  nom: 'Name',
  hotesDemandes: 'Hosts needed',
  hotesDisponibles: 'Usable hosts',
  reseau: 'Network',
  masque: 'Subnet mask',
  premierHote: 'First host',
  dernierHote: 'Last host',
  diffusion: 'Broadcast',
  hotes: 'Hosts',
  plageHotes: 'Host range',
  demandes: ['requested', 'requested'],
  reseauDe: (nom) => `Network “${nom}”`,
  sousReseaux: ['subnet', 'subnets'],
  adresseReseauDecoupagePart: (adresse, prefixe, reseau) =>
    `${adresse} is not the network address of its /${prefixe}: the split starts from ${reseau}.`,
  texte: (valeur) => `${valeur}%`,
  adressesAllouees: (length, reseau, adressesAllouees, adressesTotales, taux) =>
    `${length} in ${reseau}: ${adressesAllouees} of ${adressesTotales} addresses allocated (${taux}).`,
  aucunReseauEntierementUtilise: 'None: the network is fully used.',
  texte2: ': ',
  occupationReseauAdressesAllouees: (taux, length) => `Network usage: ${taux} of the addresses allocated to ${length}.`,
  planVlsm: (reseau) => `VLSM plan · ${reseau}`,
  telechargerCsv: 'Download CSV',
  tableauCsv: 'CSV table',
  copierCsv: 'Copy as CSV',
  tableauMarkdown: 'Markdown table',
  copierMarkdown: 'Copy as Markdown',
  pme: 'Small business /24',
  bureauxProductionVoipWan: 'Offices 60\nProduction 28\nVoIP 12\nWAN 2',
  campus: 'Campus /16',
  etudiantsWiFiPersonnel: 'Students 4000\nWi-Fi 2000\nStaff 1000\nServers 250\nManagement 50',
  liaisons: '/31 links',
  lanRouteurBRouteur: 'LAN 10\nRouter A-B 2\nRouter B-C 2\nRouter C-A 2',
  schemaAccepteSousReseaux: (MAX_SOUS_RESEAUX, length) =>
    `The diagram accepts at most ${MAX_SOUS_RESEAUX} subnets: this plan has ${length}.`,
};

/** Textes dans la langue de la page. */
export const textes = dictionnaire(fr, en);
