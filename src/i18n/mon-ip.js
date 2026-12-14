/** Mon adresse IP : connexion, localisation, erreurs. */

import { dictionnaire } from './index.js';

/** @typedef {import('./index.js').Valeur} Valeur */

const fr = {
  serviceRenvoyeAdresseInvalide: 'Le service a renvoyé une adresse invalide.',
  serviceRefuseRequete: (/** @type {Valeur} */ detail) => `Le service a refusé la requête (${detail}).`,
  reponseInattendue: 'Réponse inattendue.',
  aucuneAdresseRenvoyee: 'Le service n’a renvoyé aucune adresse.',
  ipv4Ipv6DoublePile: 'IPv4 et IPv6 (double pile)',
  ipv4Uniquement: 'IPv4 uniquement',
  ipv6Uniquement: 'IPv6 uniquement',
  nonDetermine: 'Non déterminé',
  vousSemblezHorsLigne: 'Vous semblez hors ligne : reconnectez-vous à Internet, puis cliquez sur « Actualiser ».',
  serviceDetectionAdresseIpify: 'Le service de détection d’adresse (ipify)',
  serviceInformationsIpwho: 'Le service d’informations (ipwho.is)',
  reponduSecondesReessayezInstant: (/** @type {Valeur} */ quoi, /** @type {Valeur} */ valeur) =>
    `${quoi} n’a pas répondu en ${valeur} secondes. Réessayez dans un instant.`,
  renvoyeReponseInutilisableReessayez: (/** @type {Valeur} */ quoi) =>
    `${quoi} a renvoyé une réponse inutilisable. Réessayez plus tard.`,
  injoignableBloqueurPublicitesPare: (/** @type {Valeur} */ quoi) =>
    `${quoi} est injoignable : un bloqueur de publicités, un pare-feu ou un proxy l’empêche peut-être.`,
  recherche: 'Recherche…',
  indisponible: 'Indisponible',
  adresseIpv4Publique: 'Adresse IPv4 publique',
  copier: 'Copier',
  adresseIpv6Publique: 'Adresse IPv6 publique',
  detection: 'Détection…',
  nonDetectee: 'Non détectée',
  nonDetecteeReseauIpv4: 'Non détectée (réseau IPv4 uniquement)',
  typeAdresse: 'Type d’adresse',
  adresseAnalysee: 'Adresse analysée',
  operateurFai: 'Opérateur / FAI',
  localisationApproximative: 'Localisation approximative',
  fuseauHoraire: 'Fuseau horaire',
  navigateurUserAgent: 'Navigateur (User-Agent)',
  adresseIpv4AdresseIpv6: (
    /** @type {Valeur} */ valeur,
    /** @type {Valeur} */ valeur2,
    /** @type {Valeur} */ _valeur3,
    /** @type {Valeur} */ _valeur4,
  ) => `Adresse IPv4 : ${valeur}. Adresse IPv6 : ${valeur2}.`,
  detectionImpossible: 'Détection impossible.',
};

/** @type {typeof fr} */
const en = {
  serviceRenvoyeAdresseInvalide: 'The service returned an invalid address.',
  serviceRefuseRequete: (detail) => `The service refused the request (${detail}).`,
  reponseInattendue: 'Unexpected response.',
  aucuneAdresseRenvoyee: 'The service returned no address.',
  ipv4Ipv6DoublePile: 'IPv4 and IPv6 (dual stack)',
  ipv4Uniquement: 'IPv4 only',
  ipv6Uniquement: 'IPv6 only',
  nonDetermine: 'Unknown',
  vousSemblezHorsLigne: 'You seem to be offline: reconnect to the Internet, then click “Refresh”.',
  serviceDetectionAdresseIpify: 'The address detection service (ipify)',
  serviceInformationsIpwho: 'The information service (ipwho.is)',
  reponduSecondesReessayezInstant: (quoi, valeur) =>
    `${quoi} did not answer within ${valeur} seconds. Try again in a moment.`,
  renvoyeReponseInutilisableReessayez: (quoi) => `${quoi} returned an unusable response. Try again later.`,
  injoignableBloqueurPublicitesPare: (quoi) =>
    `${quoi} cannot be reached: an ad blocker, a firewall or a proxy may be blocking it.`,
  recherche: 'Looking up…',
  indisponible: 'Unavailable',
  adresseIpv4Publique: 'Public IPv4 address',
  copier: 'Copy',
  adresseIpv6Publique: 'Public IPv6 address',
  detection: 'Detecting…',
  nonDetectee: 'Not detected',
  nonDetecteeReseauIpv4: 'Not detected (IPv4-only network)',
  typeAdresse: 'Address type',
  adresseAnalysee: 'Address looked up',
  operateurFai: 'Operator / ISP',
  localisationApproximative: 'Approximate location',
  fuseauHoraire: 'Time zone',
  navigateurUserAgent: 'Browser (User-Agent)',
  adresseIpv4AdresseIpv6: (_valeur, _valeur2, valeur3, valeur4) =>
    `IPv4 address: ${valeur3}. IPv6 address: ${valeur4}.`,
  detectionImpossible: 'Detection failed.',
};

/** Textes dans la langue de la page. */
export const textes = dictionnaire(fr, en);
