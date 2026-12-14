/** Recherche DNS : saisie, types, réponses, erreurs. */

import { dictionnaire } from './index.js';

/** @typedef {import('./index.js').Valeur} Valeur */

const fr = {
  saisissezNomDomaineAdresse: 'Saisissez un nom de domaine ou une adresse IP.',
  adresseIpv6Valide: (/** @type {Valeur} */ texte) => `« ${texte} » n’est pas une adresse IPv6 valide.`,
  saisissezNomDomaineExemple: 'Saisissez un nom de domaine, par exemple « exemple.fr ».',
  contientCaracteresImpossiblesNom: (/** @type {Valeur} */ texte) =>
    `« ${texte} » contient des caractères impossibles dans un nom de domaine.`,
  nomTropLongCaracteres: (/** @type {Valeur} */ length, /** @type {Valeur} */ LONGUEUR_NOM_MAX) =>
    `Nom trop long : ${length} caractères, ${LONGUEUR_NOM_MAX} au plus.`,
  contientDeuxPointsConsecutifs: (/** @type {Valeur} */ texte) =>
    `« ${texte} » contient deux points consécutifs ou commence par un point.`,
  depasseCaracteresEntreDeux: (/** @type {Valeur} */ valeur, /** @type {Valeur} */ LONGUEUR_ETIQUETTE_MAX) =>
    `« ${valeur}… » dépasse ${LONGUEUR_ETIQUETTE_MAX} caractères entre deux points.`,
  permisNomDomaineLettres: (/** @type {Valeur} */ interdit) =>
    `« ${interdit} » n’est pas permis dans un nom de domaine (lettres, chiffres, « - » et « _ » seulement).`,
  peutCommencerNiFinir: (/** @type {Valeur} */ etiquette) =>
    `« ${etiquette} » ne peut pas commencer ni finir par un tiret.`,
  j: 'j',
  resolveurRenvoyeReponseIllisible: 'Le résolveur a renvoyé une réponse illisible.',
  vousSemblezHorsLigne:
    'Vous semblez hors ligne : la recherche DNS a besoin d’Internet. Reconnectez-vous, puis relancez-la.',
  niCloudflareNiGoogle: (/** @type {Valeur} */ valeur) =>
    `Ni Cloudflare ni Google n’ont répondu en ${valeur} secondes. Réessayez dans un instant.`,
  resolveursOntRenvoyeReponse:
    'Les résolveurs ont renvoyé une réponse inutilisable. Vérifiez le nom saisi, ou réessayez plus tard.',
  cloudflareGoogleInjoignablesBloqueur:
    'Cloudflare et Google sont injoignables : un bloqueur de publicités, un pare-feu ou un proxy bloque peut-être le DNS-over-HTTPS.',
  tousResultats: 'Tous les résultats',
  copierTousResultats: 'Copier tous les résultats',
  mxGmailCom: 'MX de gmail.com',
  dmarcGithubCom: 'DMARC de github.com',
  caaGoogleCom: 'CAA de google.com',
  prioriteBasseEssayeeAbord: 'Priorité : la plus basse est essayée d’abord',
  priorite: (/** @type {Valeur} */ priorite) => `priorité ${priorite}`,
  serveurPrimaire: 'Serveur primaire',
  contact: 'Contact',
  numeroSerie: 'Numéro de série',
  rafraichissement: 'Rafraîchissement',
  nouvelEssai: 'Nouvel essai',
  expiration: 'Expiration',
  cacheNegatif: 'Cache négatif',
  emissionAutorisee: 'émission autorisée',
  certificatsGeneriques: 'certificats génériques (*.)',
  signalementRefus: 'signalement des refus',
  valeur: (/** @type {Valeur} */ type, /** @type {Valeur} */ valeur) => `Valeur ${type} ${valeur}`,
  texte: ' et ',
  enregistrements: ['enregistrement', 'enregistrements'],
  selon: (
    /** @type {Valeur} */ nombre,
    /** @type {Valeur} */ nom,
    /** @type {Valeur} */ sigle,
    /** @type {Valeur} */ source,
    /** @type {unknown} */ dnssec,
  ) => `${nombre} pour ${nom} (${sigle}), selon ${source}${dnssec ? `, réponse validée par DNSSEC` : ``}.`,
  aucunEnregistrementNoerrorNom: (/** @type {Valeur} */ valeur, /** @type {Valeur} */ nom) =>
    `Aucun enregistrement ${valeur} pour ${nom} (NOERROR) : le nom existe, mais sans enregistrement de ce type.`,
  aucunEnregistrementPrincipalNoerror: (/** @type {Valeur} */ nom) =>
    `Aucun enregistrement principal pour ${nom} (NOERROR) : le nom existe, mais ne porte aucun de ces types.`,
  texte2: (/** @type {Valeur} */ sigle, /** @type {Valeur} */ explication) => `${sigle} : ${explication}`,
  enregistrementsDns: (/** @type {Valeur} */ nom) => `Enregistrements DNS de ${nom}`,
  rechercheInverseAdresseIpv: (
    /** @type {Valeur} */ version,
    /** @type {Valeur} */ adresse,
    /** @type {Valeur} */ nom,
  ) => `Recherche inverse de l’adresse IPv${version} ${adresse} : le nom interrogé est ${nom}.`,
  adresseIpRecherchePtr: (/** @type {Valeur} */ choix) =>
    `Une adresse IP ne se recherche qu’en PTR : le type ${choix} a été ignoré.`,
  reponduReponsesViennentAutre: (/** @type {Valeur} */ prefere) =>
    `${prefere} n’a pas répondu : les réponses viennent de l’autre résolveur.`,
  texte3: (/** @type {Valeur} */ type, /** @type {Valeur} */ sigle, /** @type {Valeur} */ valeur) =>
    `${type} : ${sigle}, ${valeur}`,
  aucuneReponseResultatPeut: (/** @type {Valeur} */ types) =>
    `Aucune réponse pour ${types} : résultat peut-être incomplet.`,
  aliasCnameAutresEnregistrements: (/** @type {Valeur} */ nom) =>
    `${nom} est un alias (CNAME) : les autres enregistrements sont ceux du nom qu’il désigne.`,
  zoneExisteMaisNom: (/** @type {Valeur} */ zone) => `La zone ${zone} existe, mais pas ce nom.`,
  interrogation: (/** @type {Valeur} */ nom, /** @type {unknown} */ plusieurs, /** @type {Valeur} */ nbTypes) =>
    `Interrogation de ${nom} (${plusieurs ? `${nbTypes} types` : `un type`})…`,
  statuts: /** @type {Record<number, string>} */ ({
    0: 'La requête a abouti.',
    1: 'Le serveur n’a pas compris la requête.',
    2: 'Le résolveur n’a pas obtenu de réponse fiable : serveurs du domaine injoignables ou signature DNSSEC invalide.',
    3: 'Ce nom de domaine n’existe pas.',
    4: 'Ce type de requête n’est pas pris en charge par le serveur.',
    5: 'Le serveur a refusé de répondre.',
  }),
  statutInhabituel: 'Le serveur a renvoyé une erreur inhabituelle.',
};

/** @type {typeof fr} */
const en = {
  saisissezNomDomaineAdresse: 'Enter a domain name or an IP address.',
  adresseIpv6Valide: (texte) => `“${texte}” is not a valid IPv6 address.`,
  saisissezNomDomaineExemple: 'Enter a domain name, for example “example.com”.',
  contientCaracteresImpossiblesNom: (texte) => `“${texte}” contains characters that cannot appear in a domain name.`,
  nomTropLongCaracteres: (length, LONGUEUR_NOM_MAX) =>
    `Name too long: ${length} characters, ${LONGUEUR_NOM_MAX} at most.`,
  contientDeuxPointsConsecutifs: (texte) => `“${texte}” contains two consecutive dots or starts with a dot.`,
  depasseCaracteresEntreDeux: (valeur, LONGUEUR_ETIQUETTE_MAX) =>
    `“${valeur}…” is longer than ${LONGUEUR_ETIQUETTE_MAX} characters between two dots.`,
  permisNomDomaineLettres: (interdit) =>
    `“${interdit}” is not allowed in a domain name (letters, digits, “-” and “_” only).`,
  peutCommencerNiFinir: (etiquette) => `“${etiquette}” cannot start or end with a hyphen.`,
  j: 'd',
  resolveurRenvoyeReponseIllisible: 'The resolver returned an unreadable response.',
  vousSemblezHorsLigne: 'You seem to be offline: a DNS lookup needs the Internet. Reconnect, then run it again.',
  niCloudflareNiGoogle: (valeur) =>
    `Neither Cloudflare nor Google answered within ${valeur} seconds. Try again in a moment.`,
  resolveursOntRenvoyeReponse:
    'The resolvers returned an unusable response. Check the name you entered, or try again later.',
  cloudflareGoogleInjoignablesBloqueur:
    'Cloudflare and Google cannot be reached: an ad blocker, a firewall or a proxy may be blocking DNS-over-HTTPS.',
  tousResultats: 'All results',
  copierTousResultats: 'Copy all results',
  mxGmailCom: 'gmail.com MX',
  dmarcGithubCom: 'github.com DMARC',
  caaGoogleCom: 'google.com CAA',
  prioriteBasseEssayeeAbord: 'Priority: the lowest one is tried first',
  priorite: (priorite) => `priority ${priorite}`,
  serveurPrimaire: 'Primary server',
  contact: 'Contact',
  numeroSerie: 'Serial number',
  rafraichissement: 'Refresh',
  nouvelEssai: 'Retry',
  expiration: 'Expire',
  cacheNegatif: 'Negative cache TTL',
  emissionAutorisee: 'issuance allowed',
  certificatsGeneriques: 'wildcard certificates (*.)',
  signalementRefus: 'violation reports',
  valeur: (type, valeur) => `${type} value ${valeur}`,
  texte: ' and ',
  enregistrements: ['record', 'records'],
  selon: (nombre, nom, sigle, source, dnssec) =>
    `${nombre} for ${nom} (${sigle}), according to ${source}${dnssec ? `, answer validated by DNSSEC` : ``}.`,
  aucunEnregistrementNoerrorNom: (valeur, nom) =>
    `No ${valeur} record for ${nom} (NOERROR): the name exists, but has no record of this type.`,
  aucunEnregistrementPrincipalNoerror: (nom) =>
    `No main record for ${nom} (NOERROR): the name exists, but has none of these types.`,
  texte2: (sigle, explication) => `${sigle}: ${explication}`,
  enregistrementsDns: (nom) => `DNS records for ${nom}`,
  rechercheInverseAdresseIpv: (version, adresse, nom) =>
    `Reverse lookup of the IPv${version} address ${adresse}: the name queried is ${nom}.`,
  adresseIpRecherchePtr: (choix) => `An IP address can only be looked up as PTR: the ${choix} type was ignored.`,
  reponduReponsesViennentAutre: (prefere) => `${prefere} did not answer: the answers come from the other resolver.`,
  texte3: (type, sigle, valeur) => `${type}: ${sigle}, ${valeur}`,
  aucuneReponseResultatPeut: (types) => `No answer for ${types}: the result may be incomplete.`,
  aliasCnameAutresEnregistrements: (nom) =>
    `${nom} is an alias (CNAME): the other records belong to the name it points to.`,
  zoneExisteMaisNom: (zone) => `The ${zone} zone exists, but not this name.`,
  interrogation: (nom, plusieurs, nbTypes) => `Querying ${nom} (${plusieurs ? `${nbTypes} types` : `one type`})…`,
  statuts: {
    0: 'The query succeeded.',
    1: 'The server could not understand the query.',
    2: 'The resolver could not get a reliable answer: the domain’s servers are unreachable or the DNSSEC signature is invalid.',
    3: 'This domain name does not exist.',
    4: 'The server does not support this type of query.',
    5: 'The server refused to answer.',
  },
  statutInhabituel: 'The server returned an unusual error.',
};

/** Textes dans la langue de la page. */
export const textes = dictionnaire(fr, en);
