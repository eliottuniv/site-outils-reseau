/**
 * Détection de l'adresse IP publique. Logique sans accès au DOM : la fonction `fetch` est injectée,
 * ce qui permet de tester chaque cas (réponse valide, invalide, délai dépassé, service bloqué).
 *
 * Seul outil du site qui fait des appels réseau : une page web ne peut pas connaître l'adresse
 * publique de son visiteur sans demander à un serveur « quelle adresse vois-tu ? ».
 * Les réponses des services tiers sont validées avant affichage : une adresse mal formée est refusée.
 */

import { formatIPv4, parseIPv4 } from './ipv4.js';
import { formatCompresse, parseIPv6 } from './ipv6.js';

/** Service qui ne répond qu'en IPv4. */
export const URL_IPV4 = 'https://api.ipify.org?format=json';
/** Service joignable en IPv4 et en IPv6 : il répond avec l'adresse que le navigateur a utilisée (IPv6 si possible). */
export const URL_IPV64 = 'https://api64.ipify.org?format=json';
/** Informations sur l'adresse utilisée pour le joindre : opérateur, ASN, localisation, fuseau. */
export const URL_INFOS = 'https://ipwho.is/?lang=fr';

/** Délai maximal d'une requête, en millisecondes : au-delà, le service est considéré injoignable. */
export const DELAI_REQUETE = 5000;

/** @typedef {'hors-ligne' | 'delai' | 'reseau' | 'http' | 'reponse'} CodeErreur */

/** Échec d'un appel à un service externe, avec une cause exploitable par l'interface. */
export class ErreurReseau extends Error {
  /**
   * @param {CodeErreur} code
   * @param {string} message
   */
  constructor(code, message) {
    super(message);
    this.name = 'ErreurReseau';
    this.code = code;
  }
}

/**
 * @typedef {(url: string, init?: RequestInit) => Promise<Response>} Fetch
 */

/**
 * @typedef {object} OptionsRequete
 * @property {Fetch} [fetch] fonction fetch (celle du navigateur par défaut)
 * @property {number} [delai] délai maximal en millisecondes
 * @property {AbortSignal} [signal] annulation par l'appelant (ex. nouvelle actualisation)
 */

/**
 * Lit une réponse JSON, avec un délai maximal. Les cookies et le référent ne sont pas transmis,
 * et le cache HTTP est contourné pour qu'« Actualiser » interroge vraiment le service.
 * @param {string} url
 * @param {OptionsRequete} [options]
 * @returns {Promise<unknown>}
 * @throws {ErreurReseau}
 */
export async function recupererJSON(url, { fetch = globalThis.fetch, delai = DELAI_REQUETE, signal } = {}) {
  const controleur = new AbortController();
  let delaiDepasse = false;
  const minuteur = setTimeout(() => {
    delaiDepasse = true;
    controleur.abort();
  }, delai);
  const relayer = () => controleur.abort();
  signal?.addEventListener('abort', relayer);
  try {
    if (signal?.aborted) throw new DOMException('Requête annulée.', 'AbortError');
    let reponse;
    try {
      reponse = await fetch(url, {
        signal: controleur.signal,
        cache: 'no-store',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        headers: { Accept: 'application/json' },
      });
    } catch (erreur) {
      if (delaiDepasse) throw new ErreurReseau('delai', `Pas de réponse en ${delai / 1000} s.`);
      // Annulation par l'appelant : l'erreur d'origine (AbortError) est propagée telle quelle.
      if (signal?.aborted) throw erreur;
      // fetch rejette avec une TypeError : réseau coupé, DNS, CORS ou requête bloquée par une extension.
      throw new ErreurReseau('reseau', 'Le service est injoignable.');
    }
    if (!reponse.ok) throw new ErreurReseau('http', `Le service a répondu avec le code ${reponse.status}.`);
    try {
      return await reponse.json();
    } catch (erreur) {
      if (delaiDepasse) throw new ErreurReseau('delai', `Pas de réponse en ${delai / 1000} s.`);
      if (signal?.aborted) throw erreur;
      throw new ErreurReseau('reponse', 'Le service a renvoyé une réponse illisible.');
    }
  } finally {
    clearTimeout(minuteur);
    signal?.removeEventListener('abort', relayer);
  }
}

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
  if (!adresse) throw new ErreurReseau('reponse', 'Le service a renvoyé une adresse invalide.');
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
    throw new ErreurReseau('reponse', detail ? `Le service a refusé la requête (${detail}).` : 'Réponse inattendue.');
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
  return lireInfos(await recupererJSON(URL_INFOS, options));
}

/* ---------- Mise en forme ---------------------------------------------------------------- */

/**
 * Type de connexion selon les adresses détectées.
 * @param {string | null} ipv4
 * @param {string | null} ipv6
 */
export function typeConnexion(ipv4, ipv6) {
  if (ipv4 && ipv6) return 'IPv4 et IPv6 (double pile)';
  if (ipv4) return 'IPv4 uniquement';
  if (ipv6) return 'IPv6 uniquement';
  return 'Non déterminé';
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
 * Message en français expliquant un échec, selon le service concerné.
 * @param {unknown} erreur
 * @param {{ service: 'adresse' | 'infos', enLigne?: boolean }} contexte
 */
export function messageErreur(erreur, { service, enLigne = true }) {
  if (!enLigne || (erreur instanceof ErreurReseau && erreur.code === 'hors-ligne')) {
    return 'Vous semblez hors ligne : reconnectez-vous à Internet, puis cliquez sur « Actualiser ».';
  }
  const quoi =
    service === 'adresse' ? 'Le service de détection d’adresse (ipify)' : 'Le service d’informations (ipwho.is)';
  const code = erreur instanceof ErreurReseau ? erreur.code : 'reseau';
  switch (code) {
    case 'delai':
      return `${quoi} n’a pas répondu en ${DELAI_REQUETE / 1000} secondes. Réessayez dans un instant.`;
    case 'http':
    case 'reponse':
      return `${quoi} a renvoyé une réponse inutilisable. Réessayez plus tard.`;
    default:
      return `${quoi} est injoignable : un bloqueur de publicités, un pare-feu ou un proxy l’empêche peut-être.`;
  }
}
