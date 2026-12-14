import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  adresseDepuisReponse,
  DELAI_REQUETE,
  detecterAdresses,
  ErreurReseau,
  formaterASN,
  formaterFuseau,
  formaterLocalisation,
  formaterOperateur,
  lireAdresse,
  lireInfos,
  messageErreur,
  recupererInfos,
  recupererJSON,
  typeConnexion,
  URL_IPV4,
  URL_IPV64,
  urlInfos,
} from '../src/core/services/mon-ip.js';

const URL_INFOS_FR = urlInfos();

/** @typedef {import('../src/core/services/mon-ip.js').Fetch} Fetch */
/** @typedef {import('../src/core/services/mon-ip.js').InfosConnexion} InfosConnexion */

/** Réponse JSON simulée. */
const json = (/** @type {unknown} */ corps, statut = 200) =>
  new Response(JSON.stringify(corps), { status: statut, headers: { 'Content-Type': 'application/json' } });

/**
 * Faux fetch : chaque URL renvoie sa réponse, ou rejette si la valeur est une erreur
 * (TypeError = requête bloquée par une extension ou réseau coupé).
 * @param {Record<string, unknown>} routes
 */
function fauxFetch(routes) {
  return /** @type {Fetch & import('vitest').Mock} */ (
    vi.fn(async (/** @type {string} */ url) => {
      if (!(url in routes)) throw new TypeError('Failed to fetch');
      const r = routes[url];
      if (r instanceof Error) throw r;
      return r instanceof Response ? r : json(r);
    })
  );
}

/** Fetch qui ne répond jamais, mais rejette comme un vrai fetch quand sa requête est annulée. */
const fetchSuspendu = /** @type {Fetch} */ (
  (_url, init) =>
    new Promise((_, rejeter) => {
      init?.signal?.addEventListener('abort', () => rejeter(new DOMException('Annulée', 'AbortError')));
    })
);

/** Réponse réelle d'ipwho.is (valeurs de documentation). */
const IPWHOIS = {
  ip: '203.0.113.45',
  success: true,
  type: 'IPv4',
  country: 'France',
  country_code: 'FR',
  region: 'Île-de-France',
  city: 'Paris',
  connection: { asn: 3215, org: 'Orange S.A.', isp: 'Orange', domain: 'orange.fr' },
  timezone: { id: 'Europe/Paris', abbr: 'CET', is_dst: false, offset: 3600, utc: '+01:00' },
};

afterEach(() => {
  vi.useRealTimers();
});

describe('lireAdresse', () => {
  it('accepte une IPv4 et la normalise', () => {
    expect(lireAdresse('203.0.113.45')).toEqual({ version: 4, texte: '203.0.113.45' });
    expect(lireAdresse(' 203.0.113.45\n')).toEqual({ version: 4, texte: '203.0.113.45' });
  });
  it('compresse une IPv6 selon la RFC 5952', () => {
    expect(lireAdresse('2001:0DB8:0000:0000:0000:0000:0000:0001')).toEqual({ version: 6, texte: '2001:db8::1' });
  });
  it('ramène une IPv4-mappée à son IPv4', () => {
    expect(lireAdresse('::ffff:203.0.113.45')).toEqual({ version: 4, texte: '203.0.113.45' });
    expect(lireAdresse('::ffff:cb00:712d')).toEqual({ version: 4, texte: '203.0.113.45' });
  });
  it('refuse tout ce qui n’est pas une adresse IP', () => {
    for (const valeur of [
      undefined,
      null,
      42,
      '',
      'localhost',
      '256.0.0.1',
      '010.0.0.1',
      '1.2.3',
      '2001:db8::1::2',
      'fe80::1%eth0',
      '<img src=x onerror=alert(1)>',
      `1.1.1.1${' '.repeat(60)}x`,
    ]) {
      expect(lireAdresse(valeur)).toBeNull();
    }
  });
});

describe('adresseDepuisReponse', () => {
  it('lit le champ ip d’ipify', () => {
    expect(adresseDepuisReponse({ ip: '198.51.100.7' })).toEqual({ version: 4, texte: '198.51.100.7' });
  });
  it('lève une ErreurReseau « reponse » sur une réponse inattendue', () => {
    for (const donnees of [null, 'texte', {}, { ip: 'pas une ip' }, { ip: 12 }]) {
      expect(() => adresseDepuisReponse(donnees)).toThrow(ErreurReseau);
      try {
        adresseDepuisReponse(donnees);
      } catch (erreur) {
        expect(/** @type {ErreurReseau} */ (erreur).code).toBe('reponse');
      }
    }
  });
});

describe('recupererJSON', () => {
  it('renvoie le JSON et n’envoie ni cookie ni référent, sans cache', async () => {
    const fetch = fauxFetch({ [URL_IPV4]: { ip: '198.51.100.7' } });
    await expect(recupererJSON(URL_IPV4, { fetch })).resolves.toEqual({ ip: '198.51.100.7' });
    expect(fetch).toHaveBeenCalledWith(
      URL_IPV4,
      expect.objectContaining({ cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }),
    );
  });
  it('signale un service injoignable (bloqueur de publicités, réseau coupé)', async () => {
    await expect(recupererJSON(URL_INFOS_FR, { fetch: fauxFetch({}) })).rejects.toMatchObject({
      name: 'ErreurReseau',
      code: 'reseau',
    });
  });
  it('signale un code HTTP d’erreur', async () => {
    const fetch = fauxFetch({ [URL_INFOS_FR]: json({ message: 'Too many requests' }, 429) });
    await expect(recupererJSON(URL_INFOS_FR, { fetch })).rejects.toMatchObject({ code: 'http', message: /429/ });
  });
  it('signale une réponse qui n’est pas du JSON', async () => {
    const fetch = fauxFetch({ [URL_INFOS_FR]: new Response('<html>Bloqué</html>', { status: 200 }) });
    await expect(recupererJSON(URL_INFOS_FR, { fetch })).rejects.toMatchObject({ code: 'reponse' });
  });
  it(`abandonne après ${DELAI_REQUETE / 1000} s par défaut`, async () => {
    vi.useFakeTimers();
    const promesse = recupererJSON(URL_INFOS_FR, { fetch: fetchSuspendu });
    const verification = expect(promesse).rejects.toMatchObject({ code: 'delai', message: 'Pas de réponse en 5 s.' });
    await vi.advanceTimersByTimeAsync(DELAI_REQUETE - 1);
    await vi.advanceTimersByTimeAsync(1);
    await verification;
  });
  it('n’abandonne pas une réponse arrivée à temps', async () => {
    vi.useFakeTimers();
    const fetch = /** @type {Fetch} */ (
      () => new Promise((resoudre) => setTimeout(() => resoudre(json({ ip: '198.51.100.7' })), 4900))
    );
    const promesse = recupererJSON(URL_IPV4, { fetch });
    await vi.advanceTimersByTimeAsync(4900);
    await expect(promesse).resolves.toEqual({ ip: '198.51.100.7' });
  });
  it('propage l’annulation demandée par l’appelant sans la confondre avec un délai', async () => {
    const controleur = new AbortController();
    const promesse = recupererJSON(URL_INFOS_FR, { fetch: fetchSuspendu, signal: controleur.signal });
    controleur.abort();
    await expect(promesse).rejects.toMatchObject({ name: 'AbortError' });
  });
  it('n’appelle pas fetch si la requête est déjà annulée', async () => {
    const fetch = fauxFetch({});
    await expect(recupererJSON(URL_INFOS_FR, { fetch, signal: AbortSignal.abort() })).rejects.toMatchObject({
      name: 'AbortError',
    });
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('detecterAdresses', () => {
  it('double pile : IPv4 et IPv6', async () => {
    const fetch = fauxFetch({ [URL_IPV4]: { ip: '203.0.113.45' }, [URL_IPV64]: { ip: '2001:DB8:0:0::45' } });
    await expect(detecterAdresses({ fetch })).resolves.toEqual({
      ipv4: '203.0.113.45',
      ipv6: '2001:db8::45',
      erreur: null,
    });
  });
  it('réseau IPv4 uniquement : api64 renvoie la même IPv4', async () => {
    const fetch = fauxFetch({ [URL_IPV4]: { ip: '203.0.113.45' }, [URL_IPV64]: { ip: '203.0.113.45' } });
    await expect(detecterAdresses({ fetch })).resolves.toEqual({ ipv4: '203.0.113.45', ipv6: null, erreur: null });
  });
  it('IPv6 indisponible : l’échec d’api64 ne masque pas l’IPv4', async () => {
    const fetch = fauxFetch({ [URL_IPV4]: { ip: '203.0.113.45' } });
    await expect(detecterAdresses({ fetch })).resolves.toEqual({ ipv4: '203.0.113.45', ipv6: null, erreur: null });
  });
  it('api.ipify.org en échec : l’IPv4 vue par api64 est reprise', async () => {
    const fetch = fauxFetch({ [URL_IPV4]: json({}, 503), [URL_IPV64]: { ip: '203.0.113.45' } });
    await expect(detecterAdresses({ fetch })).resolves.toEqual({ ipv4: '203.0.113.45', ipv6: null, erreur: null });
  });
  it('réseau IPv6 uniquement', async () => {
    const fetch = fauxFetch({ [URL_IPV64]: { ip: '2001:db8::45' } });
    await expect(detecterAdresses({ fetch })).resolves.toEqual({ ipv4: null, ipv6: '2001:db8::45', erreur: null });
  });
  it('ignore une réponse falsifiée ou invalide', async () => {
    const fetch = fauxFetch({ [URL_IPV4]: { ip: '<script>' }, [URL_IPV64]: { ip: '2001:db8::45' } });
    await expect(detecterAdresses({ fetch })).resolves.toEqual({ ipv4: null, ipv6: '2001:db8::45', erreur: null });
  });
  it('rapporte la cause quand aucun service ne répond, sans rejeter', async () => {
    const resultat = await detecterAdresses({ fetch: fauxFetch({}) });
    expect(resultat).toMatchObject({ ipv4: null, ipv6: null });
    expect(resultat.erreur).toBeInstanceOf(ErreurReseau);
    expect(resultat.erreur?.code).toBe('reseau');
  });
  it('rapporte un délai dépassé sur les deux services', async () => {
    vi.useFakeTimers();
    const promesse = detecterAdresses({ fetch: fetchSuspendu, delai: 1000 });
    await vi.advanceTimersByTimeAsync(1000);
    expect((await promesse).erreur?.code).toBe('delai');
  });
  it('interroge les deux services en parallèle', async () => {
    const fetch = fauxFetch({ [URL_IPV4]: { ip: '203.0.113.45' }, [URL_IPV64]: { ip: '2001:db8::45' } });
    await detecterAdresses({ fetch });
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([URL_IPV4, URL_IPV64]);
  });
  it('rejette si l’appelant annule (nouvelle actualisation)', async () => {
    const controleur = new AbortController();
    const promesse = detecterAdresses({ fetch: fetchSuspendu, signal: controleur.signal });
    controleur.abort();
    await expect(promesse).rejects.toMatchObject({ name: 'AbortError' });
  });
});

describe('lireInfos', () => {
  it('extrait opérateur, ASN, localisation et fuseau', () => {
    expect(lireInfos(IPWHOIS)).toEqual({
      ip: '203.0.113.45',
      version: 4,
      fai: 'Orange',
      organisation: 'Orange S.A.',
      asn: 3215,
      ville: 'Paris',
      region: 'Île-de-France',
      pays: 'France',
      codePays: 'FR',
      fuseau: 'Europe/Paris',
      decalageUTC: '+01:00',
    });
  });
  it('omet l’organisation quand elle est identique au FAI', () => {
    const infos = lireInfos({
      ...IPWHOIS,
      connection: { asn: 5410, isp: 'Bouygues Telecom SA', org: 'BOUYGUES TELECOM SA' },
    });
    expect(infos.organisation).toBeNull();
    expect(infos.fai).toBe('Bouygues Telecom SA');
  });
  it('reprend l’organisation quand le FAI manque', () => {
    expect(lireInfos({ ...IPWHOIS, connection: { org: 'Hébergeur' } })).toMatchObject({
      fai: 'Hébergeur',
      organisation: null,
      asn: null,
    });
  });
  it('ignore les champs absents ou mal typés', () => {
    const infos = lireInfos({
      success: true,
      ip: 'n’importe quoi',
      city: 42,
      region: '   ',
      country_code: 'FRA',
      connection: { asn: '3215', isp: ['Orange'] },
      timezone: { id: 'Europe/Paris', utc: 'UTC+1' },
    });
    expect(infos).toEqual({
      ip: null,
      version: null,
      fai: null,
      organisation: null,
      asn: null,
      ville: null,
      region: null,
      pays: null,
      codePays: null,
      fuseau: 'Europe/Paris',
      decalageUTC: null,
    });
  });
  it('refuse un ASN hors bornes', () => {
    for (const asn of [0, -1, 2 ** 32, 3.5, Number.NaN]) {
      expect(lireInfos({ ...IPWHOIS, connection: { asn } }).asn).toBeNull();
    }
  });
  it('lit une réponse en IPv6', () => {
    expect(lireInfos({ ...IPWHOIS, ip: '2001:0db8::0045', type: 'IPv6' })).toMatchObject({
      ip: '2001:db8::45',
      version: 6,
    });
  });
  it('lève une ErreurReseau quand le service signale un échec', () => {
    expect(() => lireInfos({ success: false, message: 'You’ve hit the monthly limit' })).toThrow(
      /refusé la requête \(You’ve hit the monthly limit\)/,
    );
    expect(() => lireInfos(null)).toThrow(ErreurReseau);
    expect(() => lireInfos({ ip: '1.1.1.1' })).toThrow('Réponse inattendue.');
  });
});

describe('recupererInfos', () => {
  it('interroge ipwho.is et met en forme sa réponse', async () => {
    const fetch = fauxFetch({ [URL_INFOS_FR]: IPWHOIS });
    await expect(recupererInfos({ fetch })).resolves.toMatchObject({ fai: 'Orange', asn: 3215 });
  });
  it('rejette proprement si ipwho.is est bloqué', async () => {
    await expect(recupererInfos({ fetch: fauxFetch({}) })).rejects.toMatchObject({ code: 'reseau' });
  });
  it('rejette proprement après le délai', async () => {
    vi.useFakeTimers();
    const promesse = recupererInfos({ fetch: fetchSuspendu });
    const verification = expect(promesse).rejects.toMatchObject({ code: 'delai' });
    await vi.advanceTimersByTimeAsync(DELAI_REQUETE);
    await verification;
  });
});

describe('mise en forme', () => {
  /** @type {InfosConnexion} */
  const infos = lireInfos(IPWHOIS);

  it('type de connexion', () => {
    expect(typeConnexion('203.0.113.45', '2001:db8::45')).toBe('IPv4 et IPv6 (double pile)');
    expect(typeConnexion('203.0.113.45', null)).toBe('IPv4 uniquement');
    expect(typeConnexion(null, '2001:db8::45')).toBe('IPv6 uniquement');
    expect(typeConnexion(null, null)).toBe('Non déterminé');
  });
  it('ASN', () => {
    expect(formaterASN(3215)).toBe('AS3215');
    expect(formaterASN(null)).toBeNull();
  });
  it('opérateur, avec le titulaire du bloc s’il diffère', () => {
    expect(formaterOperateur(infos)).toBe('Orange (Orange S.A.)');
    expect(formaterOperateur({ ...infos, organisation: null })).toBe('Orange');
    expect(formaterOperateur({ ...infos, fai: null })).toBeNull();
  });
  it('localisation sans doublon ni partie vide', () => {
    expect(formaterLocalisation(infos)).toBe('Paris, Île-de-France, France (FR)');
    expect(formaterLocalisation({ ...infos, ville: 'Monaco', region: 'Monaco', pays: 'Monaco', codePays: 'MC' })).toBe(
      'Monaco (MC)',
    );
    expect(formaterLocalisation({ ...infos, ville: null, region: null })).toBe('France (FR)');
    expect(formaterLocalisation({ ...infos, pays: null })).toBe('Paris, Île-de-France');
    expect(formaterLocalisation({ ...infos, ville: null, region: null, pays: null })).toBeNull();
  });
  it('fuseau horaire', () => {
    expect(formaterFuseau(infos)).toBe('Europe/Paris (UTC+01:00)');
    expect(formaterFuseau({ ...infos, decalageUTC: null })).toBe('Europe/Paris');
    expect(formaterFuseau({ ...infos, fuseau: null })).toBe('UTC+01:00');
    expect(formaterFuseau({ ...infos, fuseau: null, decalageUTC: null })).toBeNull();
  });
});

describe('messageErreur', () => {
  it('hors ligne : invite à se reconnecter, quel que soit le service', () => {
    expect(messageErreur(new ErreurReseau('reseau', ''), { service: 'adresse', enLigne: false })).toMatch(
      /hors ligne.*Actualiser/,
    );
    expect(messageErreur(new ErreurReseau('hors-ligne', ''), { service: 'infos' })).toMatch(/hors ligne/);
  });
  it('service bloqué : évoque un bloqueur de publicités et nomme le service', () => {
    expect(messageErreur(new ErreurReseau('reseau', ''), { service: 'infos' })).toMatch(/ipwho\.is.*bloqueur/);
    expect(messageErreur(new TypeError('Failed to fetch'), { service: 'adresse' })).toMatch(/ipify.*injoignable/);
  });
  it('délai et réponse inutilisable', () => {
    expect(messageErreur(new ErreurReseau('delai', ''), { service: 'infos' })).toMatch(/5 secondes/);
    expect(messageErreur(new ErreurReseau('http', ''), { service: 'adresse' })).toMatch(/inutilisable/);
    expect(messageErreur(new ErreurReseau('reponse', ''), { service: 'adresse' })).toMatch(/inutilisable/);
  });
});
