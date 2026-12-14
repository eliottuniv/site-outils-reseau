/**
 * Détection de l'adresse IP publique. Logique sans accès au DOM : la fonction `fetch` est injectée,
 * ce qui permet de tester chaque cas (réponse valide, invalide, délai dépassé, service bloqué).
 *
 * Comme la recherche DNS, cet outil fait des appels réseau : une page web ne peut pas connaître l'adresse
 * publique de son visiteur sans demander à un serveur « quelle adresse vois-tu ? ».
 * Les réponses des services tiers sont validées avant affichage : une adresse mal formée est refusée.
 */

import { langue, tr } from '../../i18n/index.js';
import { formatIPv4, parseIPv4 } from '../ipv4/index.js';
import { formatCompresse, parseIPv6 } from '../ipv6/index.js';
import { DELAI_REQUETE, ErreurReseau, recupererJSON } from './http.js';

// Réexportés pour les modules et les tests qui les importaient d'ici.
export { DELAI_REQUETE, ErreurReseau, recupererJSON };
/** @typedef {import('./http.js').Fetch} Fetch */
/** @typedef {import('./http.js').OptionsRequete} OptionsRequete */
/** @typedef {import('./http.js').CodeErreur} CodeErreur */

/** Service qui ne répond qu'en IPv4. */
export const URL_IPV4 = 'https://api.ipify.org?format=json';
/** Service joignable en IPv4 et en IPv6 : il répond avec l'adresse que le navigateur a utilisée (IPv6 si possible). */
export const URL_IPV64 = 'https://api64.ipify.org?format=json';
/**
 * Informations sur l'adresse utilisée pour le joindre : opérateur, ASN, localisation, fuseau. Les noms de
 * pays et de villes sont demandés dans la langue de la page.
 */
export const urlInfos = () => `https://ipwho.is/?lang=${langue()}`;

/**
 * @typedef {object} Adresse
 * @property {4 | 6} version
 * @property {string} texte forme normalisée (IPv6 compressée selon la RFC 5952)
 */

/**
 * Valide une adresse renvoyée par un service et la normalise.
 * Une IPv6 « IPv4-mappée » (::ffff:a.b.c.d) est ramenée à l'IPv4 qu'elle représente.
 * @param {unknown} texte
 * @returns {Adresse | null} null si ce n'est pas une adresse IP valide
 */
export function lireAdresse(texte) {
  if (typeof texte !== 'string') return null;
  const brut = texte.trim();
  if (brut.length === 0 || brut.length > 45) return null;
  try {
    if (!brut.includes(':')) return { version: 4, texte: formatIPv4(parseIPv4(brut)) };
    const valeur = parseIPv6(brut);
    if (valeur >> 32n === 0xffffn) return { version: 4, texte: formatIPv4(Number(valeur & 0xffffffffn)) };
    return { version: 6, texte: formatCompresse(valeur) };
  } catch {
    return null;
  }
}

/**
 * Adresse contenue dans une réponse d'ipify ({ "ip": "…" }).
 * @param {unknown} donnees
 * @returns {Adresse}
 * @throws {ErreurReseau} si la réponse ne contient pas d'adresse valide
 */
export function adresseDepuisReponse(donnees) {
  const ip = donnees && typeof donnees === 'object' && 'ip' in donnees ? donnees.ip : undefined;
  const adresse = lireAdresse(ip);
  if (!adresse)
    throw new ErreurReseau(
      'reponse',
      tr('Le service a renvoyé une adresse invalide.', 'The service returned an invalid address.'),
    );
  return adresse;
}

/**
 * @typedef {object} Adresses
 * @property {string | null} ipv4
 * @property {string | null} ipv6
 * @property {ErreurReseau | null} erreur cause de l'échec quand aucune adresse n'a été obtenue
 */

/**
 * Détecte les adresses publiques IPv4 et IPv6 en interrogeant les deux services en parallèle.
 * - ipv4 : réponse d'api.ipify.org, ou à défaut celle d'api64 si elle est en IPv4.
 * - ipv6 : réponse d'api64 seulement si elle est en IPv6 ; sinon le réseau est en IPv4 seulement.
 * Ne rejette pas (sauf annulation par l'appelant) : un échec est rapporté dans `erreur`.
 * @param {OptionsRequete} [options]
 * @returns {Promise<Adresses>}
 */
export async function detecterAdresses(options = {}) {
  const [v4, v64] = await Promise.allSettled([
    recupererJSON(URL_IPV4, options).then(adresseDepuisReponse),
    recupererJSON(URL_IPV64, options).then(adresseDepuisReponse),
  ]);
  if (options.signal?.aborted) throw new DOMException('Requête annulée.', 'AbortError');
  for (const resultat of [v4, v64]) {
    if (resultat.status === 'rejected' && !(resultat.reason instanceof ErreurReseau)) throw resultat.reason;
  }
  const a4 = v4.status === 'fulfilled' && v4.value.version === 4 ? v4.value.texte : null;
  const a64 = v64.status === 'fulfilled' ? v64.value : null;
  const ipv4 = a4 ?? (a64?.version === 4 ? a64.texte : null);
  const ipv6 = a64?.version === 6 ? a64.texte : null;
  const echec = v4.status === 'rejected' ? v4.reason : v64.status === 'rejected' ? v64.reason : null;
  return { ipv4, ipv6, erreur: ipv4 || ipv6 ? null : (echec ?? new ErreurReseau('reponse', 'Aucune adresse.')) };
}

/**
 * @typedef {object} InfosConnexion
 * @property {string | null} ip adresse décrite (celle que le service a vue)
 * @property {4 | 6 | null} version
 * @property {string | null} fai fournisseur d'accès
 * @property {string | null} organisation titulaire du bloc d'adresses, s'il diffère du FAI
 * @property {number | null} asn numéro de système autonome
 * @property {string | null} ville
 * @property {string | null} region
 * @property {string | null} pays
 * @property {string | null} codePays code ISO 3166-1 alpha-2
 * @property {string | null} fuseau identifiant IANA (Europe/Paris)
 * @property {string | null} decalageUTC ex. +01:00
 */

/** Chaîne non vide et raisonnable, sinon null. @param {unknown} valeur */
function texte(valeur) {
  if (typeof valeur !== 'string') return null;
  const propre = valeur.trim();
  return propre && propre.length <= 200 ? propre : null;
}

/** Objet imbriqué d'une réponse, ou objet vide. @param {unknown} valeur */
function objet(valeur) {
  return valeur && typeof valeur === 'object' ? /** @type {Record<string, unknown>} */ (valeur) : {};
}

/**
 * Extrait les informations utiles d'une réponse d'ipwho.is, en ignorant tout champ mal typé.
 * @param {unknown} donnees
 * @returns {InfosConnexion}
 * @throws {ErreurReseau} si le service signale un échec (`success: false`, ex. quota dépassé)
 */
export function lireInfos(donnees) {
  const d = objet(donnees);
  if (d.success !== true) {
    const detail = texte(d.message);
    throw new ErreurReseau(
      'reponse',
      detail
        ? tr(`Le service a refusé la requête (${detail}).`, `The service refused the request (${detail}).`)
        : tr('Réponse inattendue.', 'Unexpected response.'),
    );
  }
  const connexion = objet(d.connection);
  const fuseau = objet(d.timezone);
  const adresse = lireAdresse(d.ip);
  const fai = texte(connexion.isp);
  const organisation = texte(connexion.org);
  const asn = connexion.asn;
  const codePays = texte(d.country_code);
  const decalage = texte(fuseau.utc);
  return {
    ip: adresse?.texte ?? null,
    version: adresse?.version ?? null,
    fai: fai ?? organisation,
    organisation: organisation && fai && organisation.toLowerCase() !== fai.toLowerCase() ? organisation : null,
    asn:
      Number.isInteger(asn) && /** @type {number} */ (asn) > 0 && /** @type {number} */ (asn) < 2 ** 32
        ? /** @type {number} */ (asn)
        : null,
    ville: texte(d.city),
    region: texte(d.region),
    pays: texte(d.country),
    codePays: codePays && /^[A-Z]{2}$/i.test(codePays) ? codePays.toUpperCase() : null,
    fuseau: texte(fuseau.id),
    decalageUTC: decalage && /^[+-]\d{2}:\d{2}$/.test(decalage) ? decalage : null,
  };
}

/**
 * Interroge ipwho.is. Rejette avec une ErreurReseau en cas d'échec (service bloqué, délai, refus).
 * @param {OptionsRequete} [options]
 * @returns {Promise<InfosConnexion>}
 */
export async function recupererInfos(options = {}) {
  return lireInfos(await recupererJSON(urlInfos(), options));
}

/* ---------- Mise en forme ---------------------------------------------------------------- */

/**
 * Type de connexion selon les adresses détectées.
 * @param {string | null} ipv4
 * @param {string | null} ipv6
 */
export function typeConnexion(ipv4, ipv6) {
  if (ipv4 && ipv6) return tr('IPv4 et IPv6 (double pile)', 'IPv4 and IPv6 (dual stack)');
  if (ipv4) return tr('IPv4 uniquement', 'IPv4 only');
  if (ipv6) return tr('IPv6 uniquement', 'IPv6 only');
  return tr('Non déterminé', 'Unknown');
}

/** @param {number | null} asn */
export function formaterASN(asn) {
  return asn === null ? null : `AS${asn}`;
}

/**
 * Opérateur affiché : FAI, suivi du titulaire du bloc s'il diffère (hébergeur, entreprise, VPN…).
 * @param {InfosConnexion} infos
 */
export function formaterOperateur({ fai, organisation }) {
  if (!fai) return null;
  return organisation ? `${fai} (${organisation})` : fai;
}

/**
 * Localisation approximative : « Ville, Région, Pays (FR) », sans répétition ni partie vide.
 * @param {InfosConnexion} infos
 */
export function formaterLocalisation({ ville, region, pays, codePays }) {
  /** @type {string[]} */
  const parties = [];
  for (const partie of [ville, region, pays]) {
    if (partie && !parties.some((p) => p.toLowerCase() === partie.toLowerCase())) parties.push(partie);
  }
  if (parties.length === 0) return null;
  return codePays && pays ? `${parties.join(', ')} (${codePays})` : parties.join(', ');
}

/**
 * Fuseau horaire : « Europe/Paris (UTC+01:00) ».
 * @param {InfosConnexion} infos
 */
export function formaterFuseau({ fuseau, decalageUTC }) {
  if (fuseau && decalageUTC) return `${fuseau} (UTC${decalageUTC})`;
  return fuseau ?? (decalageUTC ? `UTC${decalageUTC}` : null);
}

/**
 * Message expliquant un échec, selon le service concerné, dans la langue de la page.
 * @param {unknown} erreur
 * @param {{ service: 'adresse' | 'infos', enLigne?: boolean }} contexte
 */
export function messageErreur(erreur, { service, enLigne = true }) {
  if (!enLigne || (erreur instanceof ErreurReseau && erreur.code === 'hors-ligne')) {
    return tr(
      'Vous semblez hors ligne : reconnectez-vous à Internet, puis cliquez sur « Actualiser ».',
      'You seem to be offline: reconnect to the Internet, then click “Refresh”.',
    );
  }
  const quoi =
    service === 'adresse'
      ? tr('Le service de détection d’adresse (ipify)', 'The address detection service (ipify)')
      : tr('Le service d’informations (ipwho.is)', 'The information service (ipwho.is)');
  const code = erreur instanceof ErreurReseau ? erreur.code : 'reseau';
  switch (code) {
    case 'delai':
      return tr(
        `${quoi} n’a pas répondu en ${DELAI_REQUETE / 1000} secondes. Réessayez dans un instant.`,
        `${quoi} did not answer within ${DELAI_REQUETE / 1000} seconds. Try again in a moment.`,
      );
    case 'http':
    case 'reponse':
      return tr(
        `${quoi} a renvoyé une réponse inutilisable. Réessayez plus tard.`,
        `${quoi} returned an unusable response. Try again later.`,
      );
    default:
      return tr(
        `${quoi} est injoignable : un bloqueur de publicités, un pare-feu ou un proxy l’empêche peut-être.`,
        `${quoi} cannot be reached: an ad blocker, a firewall or a proxy may be blocking it.`,
      );
  }
}
