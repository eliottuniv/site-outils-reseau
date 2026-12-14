/**
 * Appels aux services externes, communs aux outils qui en ont besoin (« Mon adresse IP », « Recherche
 * DNS ») : délai maximal, annulation, et erreurs typées que l'interface explique à l'utilisateur.
 * La fonction `fetch` est injectable : les tests simulent chaque cas sans réseau.
 */

import { tr } from '../../i18n/index.js';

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
 * @property {string} [accept] type de réponse demandé (en-tête Accept)
 */

/** @param {number} delai en millisecondes */
const pasDeReponse = (delai) => tr(`Pas de réponse en ${delai / 1000} s.`, `No response within ${delai / 1000} s.`);

/**
 * Lit une réponse JSON, avec un délai maximal. Les cookies et le référent ne sont pas transmis,
 * et le cache HTTP est contourné pour qu'« Actualiser » interroge vraiment le service.
 * @param {string} url
 * @param {OptionsRequete} [options]
 * @returns {Promise<unknown>}
 * @throws {ErreurReseau}
 */
export async function recupererJSON(
  url,
  { fetch = globalThis.fetch, delai = DELAI_REQUETE, signal, accept = 'application/json' } = {},
) {
  const controleur = new AbortController();
  let delaiDepasse = false;
  const minuteur = setTimeout(() => {
    delaiDepasse = true;
    controleur.abort();
  }, delai);
  const relayer = () => controleur.abort();
  signal?.addEventListener('abort', relayer);
  try {
    if (signal?.aborted) throw new DOMException(tr('Requête annulée.', 'Request aborted.'), 'AbortError');
    let reponse;
    try {
      reponse = await fetch(url, {
        signal: controleur.signal,
        cache: 'no-store',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        headers: { Accept: accept },
      });
    } catch (erreur) {
      if (delaiDepasse) throw new ErreurReseau('delai', pasDeReponse(delai));
      // Annulation par l'appelant : l'erreur d'origine (AbortError) est propagée telle quelle.
      if (signal?.aborted) throw erreur;
      // fetch rejette avec une TypeError : réseau coupé, DNS, CORS ou requête bloquée par une extension.
      throw new ErreurReseau('reseau', tr('Le service est injoignable.', 'The service cannot be reached.'));
    }
    if (!reponse.ok)
      throw new ErreurReseau(
        'http',
        tr(
          `Le service a répondu avec le code ${reponse.status}.`,
          `The service answered with status code ${reponse.status}.`,
        ),
      );
    try {
      return await reponse.json();
    } catch (erreur) {
      if (delaiDepasse) throw new ErreurReseau('delai', pasDeReponse(delai));
      if (signal?.aborted) throw erreur;
      throw new ErreurReseau(
        'reponse',
        tr('Le service a renvoyé une réponse illisible.', 'The service returned an unreadable response.'),
      );
    }
  } finally {
    clearTimeout(minuteur);
    signal?.removeEventListener('abort', relayer);
  }
}
