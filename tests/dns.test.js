import { describe, expect, it, vi } from 'vitest';
import { ErreurSaisie } from '../src/core/ipv4/index.js';
import {
  ACCEPT_DOH,
  autreResolveur,
  categorieTXT,
  contactSOA,
  decoderCAA,
  decoderGenerique,
  decoderSOA,
  decoderTXT,
  formaterTTL,
  formatZone,
  fusionner,
  interroger,
  LONGUEUR_NOM_MAX,
  lireEnregistrement,
  lireReponse,
  lireSaisie,
  messageErreurDNS,
  nomDeDomaine,
  nomType,
  RESOLVEURS,
  rechercher,
  sansPointFinal,
  TOUS,
  TYPES,
  TYPES_PRINCIPAUX,
  traduireStatut,
  typesAInterroger,
  urlRequete,
} from '../src/core/services/dns.js';
import { ErreurReseau } from '../src/core/services/http.js';

/** @typedef {import('../src/core/services/http.js').Fetch} Fetch */

/** Espace fine insécable des nombres formatés en français. */
const ESP = ' ';

// Réponses réelles relevées en décembre 2026 (raccourcies), au format de chaque résolveur.
const CLOUDFLARE_TXT = {
  Status: 0,
  TC: false,
  RD: true,
  RA: true,
  AD: false,
  CD: false,
  Question: [{ name: 'google._domainkey.github.com', type: 16 }],
  Answer: [
    {
      name: 'google._domainkey.github.com',
      type: 16,
      TTL: 2711,
      data: '"v=DKIM1; k=rsa; p=MIIBIjANBgkq" "hkiG9w0BAQEFAAOC"',
    },
  ],
};
const GOOGLE_MX = {
  Status: 0,
  TC: false,
  RD: true,
  RA: true,
  AD: false,
  CD: false,
  Question: [{ name: 'google.com.', type: 15 }],
  Answer: [{ name: 'google.com.', type: 15, TTL: 71, data: '10 smtp.google.com.' }],
};
const NXDOMAIN = {
  Status: 3,
  AD: true,
  Question: [{ name: 'nexistepas.exemple.fr', type: 1 }],
  Authority: [{ name: 'exemple.fr', type: 6, TTL: 1800, data: 'ns1.exemple.fr. hostmaster.exemple.fr. 1 2 3 4 300' }],
};
const VIDE = {
  Status: 0,
  AD: false,
  Authority: [
    { name: 'google.com.', type: 6, TTL: 18, data: 'ns1.google.com. dns-admin.google.com. 1 900 900 1800 60' },
  ],
};

/**
 * Faux `fetch` : répond selon une fonction de l'URL (objet → JSON, Error → rejet, nombre → code HTTP).
 * @param {(url: URL) => unknown} repondre
 */
function fauxFetch(repondre) {
  return /** @type {Fetch & import('vitest').Mock} */ (
    vi.fn(async (/** @type {string} */ url) => {
      const r = repondre(new URL(url));
      if (r instanceof Error) throw r;
      if (typeof r === 'number') return new Response('erreur', { status: r });
      return new Response(JSON.stringify(r), { headers: { 'Content-Type': ACCEPT_DOH } });
    })
  );
}

/**
 * Réponse DoH minimale avec des enregistrements de la section Answer.
 * @param {[string, number, number, string][]} reponses nom, type, TTL, données
 * @param {number} [status]
 */
const reponse = (reponses, status = 0) => ({
  Status: status,
  AD: false,
  Answer: reponses.map(([name, type, TTL, data]) => ({ name, type, TTL, data })),
});

describe('types et résolveurs', () => {
  it('connaît les numéros des types proposés', () => {
    expect(TYPES).toMatchObject({ A: 1, AAAA: 28, CNAME: 5, MX: 15, TXT: 16, NS: 2, SOA: 6, CAA: 257, PTR: 12 });
    expect(TYPES_PRINCIPAUX).toEqual(['A', 'AAAA', 'CNAME', 'MX', 'NS', 'TXT', 'SOA']);
  });

  it('nomme un type par son numéro, ou au format générique', () => {
    expect(nomType(1)).toBe('A');
    expect(nomType(257)).toBe('CAA');
    expect(nomType(99)).toBe('TYPE99');
  });

  it('construit l’URL de chaque résolveur', () => {
    expect(urlRequete('cloudflare', 'exemple.fr', 'MX')).toBe(
      'https://cloudflare-dns.com/dns-query?name=exemple.fr&type=MX',
    );
    expect(urlRequete('google', '_dmarc.exemple.fr', 'TXT')).toBe(
      'https://dns.google/resolve?name=_dmarc.exemple.fr&type=TXT',
    );
  });

  it('désigne l’autre résolveur comme secours', () => {
    expect(autreResolveur('cloudflare')).toBe('google');
    expect(autreResolveur('google')).toBe('cloudflare');
    expect(Object.keys(RESOLVEURS)).toEqual(['cloudflare', 'google']);
  });
});

describe('lireSaisie', () => {
  it('garde un nom de domaine simple, en minuscules', () => {
    expect(lireSaisie('Exemple.FR')).toEqual({ nom: 'exemple.fr', inverse: null });
  });

  it.each([
    ['  wikipedia.org  ', 'wikipedia.org'],
    ['https://www.exemple.fr/chemin/page?x=1#ancre', 'www.exemple.fr'],
    ['http://exemple.fr', 'exemple.fr'],
    ['HTTPS://EXEMPLE.FR/', 'exemple.fr'],
    ['ftp://fichiers.exemple.fr', 'fichiers.exemple.fr'],
    ['exemple.fr:8080/admin', 'exemple.fr'],
    ['https://utilisateur:secret@exemple.fr:443/', 'exemple.fr'],
    ['contact@exemple.fr', 'exemple.fr'],
    ['exemple.fr.', 'exemple.fr'],
    ['www. exemple .fr', 'www.exemple.fr'],
    ['exemple.fr?q=1', 'exemple.fr'],
    ['_dmarc.github.com', '_dmarc.github.com'],
    ['selecteur._domainkey.exemple.fr', 'selecteur._domainkey.exemple.fr'],
    ['localhost', 'localhost'],
  ])('nettoie « %s » en « %s »', (saisie, nom) => {
    expect(lireSaisie(saisie)).toEqual({ nom, inverse: null });
  });

  it('convertit un nom accentué en Punycode', () => {
    expect(lireSaisie('bücher.example').nom).toBe('xn--bcher-kva.example');
    expect(lireSaisie('https://Café.fr/menu').nom).toBe('xn--caf-dma.fr');
  });

  it('convertit une adresse IPv4 en nom in-addr.arpa', () => {
    expect(lireSaisie('1.1.1.1')).toEqual({ nom: '1.1.1.1.in-addr.arpa', inverse: { adresse: '1.1.1.1', version: 4 } });
    expect(lireSaisie('192.168.10.77')).toEqual({
      nom: '77.10.168.192.in-addr.arpa',
      inverse: { adresse: '192.168.10.77', version: 4 },
    });
    expect(lireSaisie('http://8.8.4.4:53/').nom).toBe('4.4.8.8.in-addr.arpa');
    // Chiffres pleine chasse (claviers japonais, chinois) : toujours une adresse IP.
    expect(lireSaisie('１.１.１.１').nom).toBe('1.1.1.1.in-addr.arpa');
    expect(lireSaisie('ＥＸＥＭＰＬＥ．ｆｒ').nom).toBe('exemple.fr');
    // Point final d'un nom absolu : toujours une adresse IP.
    expect(lireSaisie('1.1.1.1.')).toEqual({
      nom: '1.1.1.1.in-addr.arpa',
      inverse: { adresse: '1.1.1.1', version: 4 },
    });
  });

  it('refuse une adresse IPv4 hors limites', () => {
    expect(() => lireSaisie('256.1.1.1')).toThrow(ErreurSaisie);
  });

  it('convertit une adresse IPv6 en nom ip6.arpa (32 chiffres à l’envers)', () => {
    const { nom, inverse } = lireSaisie('2606:4700:4700::1111');
    expect(nom).toBe('1.1.1.1.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.7.4.0.0.7.4.6.0.6.2.ip6.arpa');
    expect(inverse).toEqual({ adresse: '2606:4700:4700::1111', version: 6 });
  });

  it('lit une IPv6 entre crochets, avec ou sans port, et la normalise', () => {
    expect(lireSaisie('[2001:DB8:0:0::1]').inverse).toEqual({ adresse: '2001:db8::1', version: 6 });
    expect(lireSaisie('https://[2001:db8::1]:8443/x').inverse?.adresse).toBe('2001:db8::1');
    expect(lireSaisie('::1').nom).toBe(`1.${'0.'.repeat(31)}ip6.arpa`);
  });

  it('refuse une IPv6 invalide avec un message clair', () => {
    expect(() => lireSaisie('2001:db8::1::2')).toThrow('« 2001:db8::1::2 » n’est pas une adresse IPv6 valide.');
    expect(() => lireSaisie('[zz::1]')).toThrow(ErreurSaisie);
  });

  it('refuse une saisie vide', () => {
    expect(() => lireSaisie('   ')).toThrow('Saisissez un nom de domaine ou une adresse IP.');
    expect(() => lireSaisie('https://')).toThrow(ErreurSaisie);
  });
});

describe('nomDeDomaine', () => {
  it('refuse les noms mal formés', () => {
    expect(() => nomDeDomaine('a..b')).toThrow('deux points consécutifs');
    expect(() => nomDeDomaine('.exemple.fr')).toThrow('deux points consécutifs');
    expect(() => nomDeDomaine('-exemple.fr')).toThrow('« -exemple » ne peut pas commencer ni finir par un tiret.');
    expect(() => nomDeDomaine('exemple-.fr')).toThrow('tiret');
    expect(() => nomDeDomaine('exe$mple.fr')).toThrow('« $ » n’est pas permis');
    expect(() => nomDeDomaine('.')).toThrow(ErreurSaisie);
  });

  it('limite une étiquette à 63 caractères et le nom à 253', () => {
    expect(nomDeDomaine(`${'a'.repeat(63)}.fr`)).toHaveLength(66);
    expect(() => nomDeDomaine(`${'a'.repeat(64)}.fr`)).toThrow('dépasse 63 caractères');
    const long = Array.from({ length: 4 }, () => 'a'.repeat(63)).join('.'); // 255 caractères
    expect(() => nomDeDomaine(long)).toThrow(`Nom trop long : 255 caractères, ${LONGUEUR_NOM_MAX} au plus.`);
    expect(nomDeDomaine(long.slice(0, 253))).toHaveLength(253);
  });

  it('accepte chiffres, tirets internes et soulignés', () => {
    expect(nomDeDomaine('xn--bcher-kva.example')).toBe('xn--bcher-kva.example');
    expect(nomDeDomaine('_sip._tcp.exemple.fr')).toBe('_sip._tcp.exemple.fr');
    expect(nomDeDomaine('123.fr')).toBe('123.fr');
  });

  it('refuse un caractère impossible même après conversion IDNA', () => {
    expect(() => nomDeDomaine('exem ple€.fr')).toThrow(ErreurSaisie);
  });
});

describe('mise en forme des valeurs', () => {
  it('retire le point final, sauf pour la racine', () => {
    expect(sansPointFinal('smtp.google.com.')).toBe('smtp.google.com');
    expect(sansPointFinal('exemple.fr')).toBe('exemple.fr');
    expect(sansPointFinal('.')).toBe('.');
  });

  it('recolle les chaînes TXT de Cloudflare, sans espace', () => {
    expect(decoderTXT('"v=spf1 -all"')).toBe('v=spf1 -all');
    expect(decoderTXT('"v=DKIM1; p=ABC" "DEF"')).toBe('v=DKIM1; p=ABCDEF');
  });

  it('décode les échappements du format de zone', () => {
    expect(decoderTXT('"dit \\"bonjour\\""')).toBe('dit "bonjour"');
    expect(decoderTXT('"a\\\\b"')).toBe('a\\b');
    // \DDD : octets en décimal, ici « é » en UTF-8 (195 169).
    expect(decoderTXT('"caf\\195\\169"')).toBe('café');
  });

  it('laisse tel quel un TXT déjà décodé (Google)', () => {
    expect(decoderTXT('v=spf1 include:_spf.google.com ~all')).toBe('v=spf1 include:_spf.google.com ~all');
    expect(decoderTXT('')).toBe('');
  });

  it.each([
    ['v=spf1 include:_spf.google.com ~all', 'SPF'],
    ['V=SPF1 -all', 'SPF'],
    ['v=spf1', 'SPF'],
    ['v=DMARC1; p=reject; rua=mailto:dmarc@exemple.fr', 'DMARC'],
    ['v=DKIM1; k=rsa; p=MIIBIjAN', 'DKIM'],
    ['k=rsa; p=MIIBIjAN', 'DKIM'],
    ['k=ed25519; p=11qYAYKxCrfVS/7TyWQHOg7hcvPapiMlrwIaaPcHURo=', 'DKIM'],
    ['v=STSv1; id=20261210', 'MTA-STS'],
    ['v=TLSRPTv1; rua=mailto:tls@exemple.fr', 'TLS-RPT'],
    ['v=BIMI1; l=https://exemple.fr/logo.svg', 'BIMI'],
    ['google-site-verification=abc', null],
    ['v=spf10', null],
    ['k=rsa sans clé', null],
  ])('classe le TXT « %s » : %s', (texte, categorie) => {
    expect(categorieTXT(texte)).toBe(categorie);
  });

  it('lit l’adresse du responsable d’une zone', () => {
    expect(contactSOA('dns-admin.google.com.')).toBe('dns-admin@google.com');
    expect(contactSOA('john\\.doe.exemple.fr.')).toBe('john.doe@exemple.fr');
    expect(contactSOA('hostmaster')).toBe('hostmaster');
  });

  it('décode un SOA', () => {
    expect(decoderSOA('ns1.google.com. dns-admin.google.com. 1039915564 900 900 1800 60')).toEqual({
      serveurPrimaire: 'ns1.google.com',
      contact: 'dns-admin@google.com',
      serie: 1039915564,
      rafraichissement: 900,
      nouvelEssai: 900,
      expiration: 1800,
      ttlNegatif: 60,
    });
    expect(decoderSOA('ns1.exemple.fr. hostmaster.exemple.fr. 1 2 3')).toBeNull();
    expect(decoderSOA('a b c d e f g')).toBeNull();
  });

  it('décode le format générique de la RFC 3597', () => {
    expect(decoderGenerique('\\# 4 0a000001')).toEqual(Uint8Array.of(10, 0, 0, 1));
    expect(decoderGenerique('\\# 2 0a 0b')).toEqual(Uint8Array.of(10, 11));
    expect(decoderGenerique('\\# 3 0a00')).toBeNull(); // longueur annoncée fausse
    expect(decoderGenerique('0 issue "x"')).toBeNull();
  });

  it('décode un CAA, en texte ou au format générique', () => {
    expect(decoderCAA('0 issue "pki.goog"')).toEqual({ drapeau: 0, etiquette: 'issue', valeur: 'pki.goog' });
    expect(decoderCAA('128 iodef "mailto:securite@exemple.fr"')).toEqual({
      drapeau: 128,
      etiquette: 'iodef',
      valeur: 'mailto:securite@exemple.fr',
    });
    // 0, longueur 5, « issue », « ca.fr »
    const hex = [0, 5, ...new TextEncoder().encode('issueca.fr')].map((o) => o.toString(16).padStart(2, '0')).join('');
    expect(decoderCAA(`\\# 12 ${hex}`)).toEqual({ drapeau: 0, etiquette: 'issue', valeur: 'ca.fr' });
    expect(decoderCAA('\\# 2 0009')).toBeNull(); // étiquette plus longue que les données
    expect(decoderCAA('n’importe quoi')).toBeNull();
  });

  it.each([
    [0, '0 s'],
    [59, '59 s'],
    [60, '60 s (1 min)'],
    [300, '300 s (5 min)'],
    [3600, `3${ESP}600 s (1 h)`],
    [3661, `3${ESP}661 s (1 h 1 min)`],
    [86_400, `86${ESP}400 s (1 j)`],
    [90_061, `90${ESP}061 s (1 j 1 h)`],
    [86_405, `86${ESP}405 s (1 j)`],
    [2_936, `2${ESP}936 s (48 min 56 s)`],
    [604_800, `604${ESP}800 s (7 j)`],
  ])('formate un TTL de %i s : « %s »', (ttl, texte) => {
    expect(formaterTTL(ttl)).toBe(texte);
  });

  it('écrit tel quel un TTL inattendu', () => {
    expect(formaterTTL(-1)).toBe('-1');
    expect(formaterTTL(1.5)).toBe('1.5');
  });
});

describe('lireEnregistrement', () => {
  it('lit un A et normalise un AAAA', () => {
    expect(lireEnregistrement({ name: 'exemple.fr.', type: 1, TTL: 300, data: '203.0.113.10' })).toEqual({
      type: 'A',
      nom: 'exemple.fr',
      ttl: 300,
      valeur: '203.0.113.10',
    });
    expect(lireEnregistrement({ name: 'exemple.fr', type: 28, TTL: 60, data: '2001:DB8:0:0:0:0:0:1' })?.valeur).toBe(
      '2001:db8::1',
    );
    expect(lireEnregistrement({ name: 'exemple.fr', type: 28, TTL: 60, data: 'pas une ipv6' })?.valeur).toBe(
      'pas une ipv6',
    );
  });

  it('retire le point final des noms cibles (CNAME, NS, PTR)', () => {
    expect(lireEnregistrement({ name: 'www.github.com', type: 5, TTL: 3555, data: 'github.com.' })?.valeur).toBe(
      'github.com',
    );
    expect(lireEnregistrement({ name: 'google.com', type: 2, TTL: 1, data: 'ns1.google.com.' })?.valeur).toBe(
      'ns1.google.com',
    );
    expect(
      lireEnregistrement({ name: '1.1.1.1.in-addr.arpa', type: 12, TTL: 1, data: 'one.one.one.one.' }),
    ).toMatchObject({ type: 'PTR', valeur: 'one.one.one.one' });
  });

  it('sépare la priorité d’un MX', () => {
    expect(lireEnregistrement({ name: 'google.com.', type: 15, TTL: 71, data: '10 smtp.google.com.' })).toEqual({
      type: 'MX',
      nom: 'google.com',
      ttl: 71,
      valeur: '10 smtp.google.com',
      priorite: 10,
      cible: 'smtp.google.com',
    });
    // MX nul (RFC 7505) : le domaine ne reçoit pas de courrier.
    expect(lireEnregistrement({ name: 'exemple.fr', type: 15, TTL: 1, data: '0 .' })).toMatchObject({
      priorite: 0,
      cible: '.',
    });
    expect(lireEnregistrement({ name: 'x.fr', type: 15, TTL: 1, data: 'inattendu' })).toMatchObject({
      valeur: 'inattendu',
    });
  });

  it('décode un TXT et reconnaît son usage', () => {
    expect(lireEnregistrement(CLOUDFLARE_TXT.Answer[0])).toMatchObject({
      type: 'TXT',
      valeur: 'v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0BAQEFAAOC',
      categorie: 'DKIM',
    });
    expect(lireEnregistrement({ name: 'x.fr', type: 16, TTL: 1, data: 'MS=ms123' })).toMatchObject({ categorie: null });
  });

  it('décode un SOA, avec une valeur copiable sans points finals', () => {
    const e = lireEnregistrement(VIDE.Authority[0]);
    expect(e).toMatchObject({
      type: 'SOA',
      nom: 'google.com',
      valeur: 'ns1.google.com dns-admin.google.com 1 900 900 1800 60',
    });
    expect(e?.soa?.contact).toBe('dns-admin@google.com');
    expect(lireEnregistrement({ name: 'x.fr', type: 6, TTL: 1, data: 'incomplet' })).toEqual({
      type: 'SOA',
      nom: 'x.fr',
      ttl: 1,
      valeur: 'incomplet',
    });
  });

  it('décode un CAA', () => {
    expect(lireEnregistrement({ name: 'google.com', type: 257, TTL: 86400, data: '0 issue "pki.goog"' })).toMatchObject(
      {
        valeur: '0 issue "pki.goog"',
        caa: { drapeau: 0, etiquette: 'issue', valeur: 'pki.goog' },
      },
    );
    expect(lireEnregistrement({ name: 'x.fr', type: 257, TTL: 1, data: '???' })).toMatchObject({ valeur: '???' });
  });

  it('garde un type inconnu et la racine', () => {
    expect(lireEnregistrement({ name: '', type: 99, TTL: 1, data: 'brut' })).toEqual({
      type: 'TYPE99',
      nom: '.',
      ttl: 1,
      valeur: 'brut',
    });
  });

  it('ignore un objet mal formé', () => {
    for (const brut of [
      null,
      'texte',
      3,
      {},
      { name: 'x', type: '1', TTL: 1, data: 'a' },
      { name: 'x', type: 1, TTL: 1 },
    ]) {
      expect(lireEnregistrement(brut)).toBeNull();
    }
  });
});

describe('statuts et réponses', () => {
  it.each([
    [0, 'NOERROR'],
    [2, 'SERVFAIL'],
    [3, 'NXDOMAIN'],
    [5, 'REFUSED'],
  ])('traduit le code %i en %s', (code, sigle) => {
    const statut = traduireStatut(code);
    expect(statut.code).toBe(code);
    expect(statut.sigle).toBe(sigle);
    expect(statut.explication).toMatch(/\.$/);
  });

  it('nomme un code inhabituel', () => {
    expect(traduireStatut(9)).toEqual({
      code: 9,
      sigle: 'RCODE 9',
      explication: 'Le serveur a renvoyé une erreur inhabituelle.',
    });
  });

  it('explique NXDOMAIN et SERVFAIL en français', () => {
    expect(traduireStatut(3).explication).toBe('Ce nom de domaine n’existe pas.');
    expect(traduireStatut(2).explication).toContain('DNSSEC');
  });

  it('lit une réponse de Cloudflare', () => {
    expect(lireReponse(CLOUDFLARE_TXT, 'TXT')).toMatchObject({
      type: 'TXT',
      statut: { code: 0, sigle: 'NOERROR' },
      zone: null,
      dnssec: false,
      enregistrements: [{ type: 'TXT', categorie: 'DKIM' }],
    });
  });

  it('lit une réponse de Google', () => {
    expect(lireReponse(GOOGLE_MX, 'MX').enregistrements).toEqual([
      { type: 'MX', nom: 'google.com', ttl: 71, valeur: '10 smtp.google.com', priorite: 10, cible: 'smtp.google.com' },
    ]);
  });

  it('lit une réponse négative et la zone qui fait autorité', () => {
    expect(lireReponse(NXDOMAIN, 'A')).toMatchObject({
      statut: { sigle: 'NXDOMAIN' },
      enregistrements: [],
      zone: 'exemple.fr',
      dnssec: true,
    });
    expect(lireReponse(VIDE, 'CNAME')).toMatchObject({ statut: { code: 0 }, enregistrements: [], zone: 'google.com' });
    // Racine : nom vide chez Cloudflare, « . » chez Google.
    expect(
      lireReponse({ Status: 3, Authority: [{ name: '', type: 6, TTL: 1, data: 'a. b. 1 2 3 4 5' }] }, 'A').zone,
    ).toBe('.');
  });

  it('ignore les enregistrements mal formés', () => {
    const r = lireReponse({ Status: 0, Answer: [null, { name: 'x.fr', type: 1, TTL: 1, data: '192.0.2.1' }, 5] }, 'A');
    expect(r.enregistrements).toHaveLength(1);
  });

  it('refuse une réponse illisible', () => {
    for (const donnees of [null, 'texte', {}, { error: 'Invalid query name' }, { Status: '0' }]) {
      expect(() => lireReponse(donnees, 'A')).toThrow(ErreurReseau);
    }
  });
});

describe('interroger', () => {
  it('interroge Cloudflare par défaut, avec l’en-tête application/dns-json', async () => {
    const fetch = fauxFetch(() => GOOGLE_MX);
    const r = await interroger('google.com', 'MX', { fetch });
    expect(r).toMatchObject({ resolveur: 'cloudflare', bascule: false, statut: { code: 0 } });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe('https://cloudflare-dns.com/dns-query?name=google.com&type=MX');
    expect(init?.headers).toEqual({ Accept: ACCEPT_DOH });
    expect(init).toMatchObject({ credentials: 'omit', referrerPolicy: 'no-referrer' });
  });

  it('interroge Google si on le choisit', async () => {
    const fetch = fauxFetch(() => GOOGLE_MX);
    await interroger('google.com', 'MX', { fetch, resolveur: 'google' });
    expect(fetch.mock.calls[0][0]).toBe('https://dns.google/resolve?name=google.com&type=MX');
  });

  it.each([
    ['réseau', new TypeError('Failed to fetch')],
    ['HTTP', 503],
    ['réponse illisible', { error: 'oups' }],
  ])('bascule sur l’autre résolveur après une erreur %s', async (_cas, panne) => {
    const fetch = fauxFetch((url) => (url.hostname === 'cloudflare-dns.com' ? panne : GOOGLE_MX));
    const r = await interroger('google.com', 'MX', { fetch });
    expect(r).toMatchObject({ resolveur: 'google', bascule: true });
    expect(r.enregistrements).toHaveLength(1);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('ne bascule pas sur une réponse DNS négative (c’est une vraie réponse)', async () => {
    const fetch = fauxFetch(() => NXDOMAIN);
    const r = await interroger('nexistepas.exemple.fr', 'A', { fetch });
    expect(r).toMatchObject({ resolveur: 'cloudflare', bascule: false, statut: { sigle: 'NXDOMAIN' } });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('rejette avec l’erreur du premier résolveur si les deux échouent', async () => {
    const fetch = fauxFetch((url) => (url.hostname === 'cloudflare-dns.com' ? 500 : new TypeError('x')));
    await expect(interroger('exemple.fr', 'A', { fetch })).rejects.toMatchObject({ code: 'http' });
  });

  it('signale un délai dépassé', async () => {
    vi.useFakeTimers();
    try {
      const fetch = /** @type {Fetch} */ (
        (_url, init) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => reject(new DOMException('annulée', 'AbortError')));
          })
      );
      const promesse = interroger('exemple.fr', 'A', { fetch, delai: 1000 });
      const verification = expect(promesse).rejects.toMatchObject({ code: 'delai' });
      await vi.advanceTimersByTimeAsync(2100);
      await verification;
    } finally {
      vi.useRealTimers();
    }
  });

  it('propage une annulation sans essayer l’autre résolveur', async () => {
    const controleur = new AbortController();
    controleur.abort();
    const fetch = fauxFetch(() => GOOGLE_MX);
    await expect(interroger('exemple.fr', 'A', { fetch, signal: controleur.signal })).rejects.toThrow(DOMException);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('typesAInterroger', () => {
  const domaine = { nom: 'exemple.fr', inverse: null };
  const ip = lireSaisie('1.1.1.1');

  it('interroge les sept types principaux, ou le type choisi', () => {
    expect(typesAInterroger(domaine, TOUS)).toEqual(TYPES_PRINCIPAUX);
    expect(typesAInterroger(domaine, 'CAA')).toEqual(['CAA']);
    expect(typesAInterroger(domaine, 'PTR')).toEqual(['PTR']);
    expect(typesAInterroger(domaine, 'inconnu')).toEqual(TYPES_PRINCIPAUX);
    // Propriétés héritées de l'objet : ce ne sont pas des types.
    for (const piege of ['toString', 'constructor', '__proto__', 'hasOwnProperty']) {
      expect(typesAInterroger(domaine, piege)).toEqual(TYPES_PRINCIPAUX);
    }
  });

  it('n’interroge qu’en PTR pour une adresse IP', () => {
    expect(typesAInterroger(ip, TOUS)).toEqual(['PTR']);
    expect(typesAInterroger(ip, 'MX')).toEqual(['PTR']);
  });
});

describe('rechercher', () => {
  /** Zone fictive : www est un alias de exemple.fr. */
  const zone = /** @type {Record<string, object>} */ ({
    'www.exemple.fr|A': reponse([
      ['www.exemple.fr', 5, 3600, 'exemple.fr.'],
      ['exemple.fr', 1, 300, '203.0.113.10'],
    ]),
    'www.exemple.fr|AAAA': reponse([
      ['www.exemple.fr', 5, 3600, 'exemple.fr.'],
      ['exemple.fr', 28, 300, '2001:db8::10'],
    ]),
    'www.exemple.fr|CNAME': reponse([['www.exemple.fr', 5, 3600, 'exemple.fr.']]),
    'www.exemple.fr|MX': reponse([
      ['www.exemple.fr', 5, 3600, 'exemple.fr.'],
      ['exemple.fr', 15, 300, '20 mx2.exemple.fr.'],
      ['exemple.fr', 15, 300, '10 mx1.exemple.fr.'],
    ]),
    'www.exemple.fr|NS': reponse([['www.exemple.fr', 5, 3600, 'exemple.fr.']]),
    'www.exemple.fr|TXT': reponse([
      ['www.exemple.fr', 5, 3600, 'exemple.fr.'],
      ['exemple.fr', 16, 300, '"v=spf1 mx -all"'],
    ]),
    'www.exemple.fr|SOA': reponse([['www.exemple.fr', 5, 3600, 'exemple.fr.']]),
  });
  const fetchZone = () =>
    fauxFetch((url) => zone[`${url.searchParams.get('name')}|${url.searchParams.get('type')}`] ?? reponse([]));

  it('interroge les sept types en parallèle et fusionne sans doublon', async () => {
    const fetch = fetchZone();
    const r = await rechercher(lireSaisie('https://www.exemple.fr/'), TOUS, { fetch });
    expect(fetch).toHaveBeenCalledTimes(7);
    expect(r.statut.sigle).toBe('NOERROR');
    expect(r.enregistrements.map((e) => `${e.type} ${e.valeur}`)).toEqual([
      'CNAME exemple.fr',
      'A 203.0.113.10',
      'AAAA 2001:db8::10',
      'MX 10 mx1.exemple.fr',
      'MX 20 mx2.exemple.fr',
      'TXT v=spf1 mx -all',
    ]);
    expect(r).toMatchObject({ echecsDNS: [], echecsReseau: [], resolveurs: ['cloudflare'], bascule: false });
  });

  it('interroge un seul type', async () => {
    const fetch = fetchZone();
    const r = await rechercher(lireSaisie('www.exemple.fr'), 'MX', { fetch });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(r.types).toEqual(['MX']);
    expect(r.enregistrements.map((e) => e.type)).toEqual(['CNAME', 'MX', 'MX']);
  });

  it('cherche le PTR d’une adresse IP', async () => {
    const fetch = fauxFetch(() => reponse([['1.1.1.1.in-addr.arpa', 12, 1019, 'one.one.one.one.']]));
    const r = await rechercher(lireSaisie('1.1.1.1'), TOUS, { fetch });
    expect(r.types).toEqual(['PTR']);
    expect(r.enregistrements).toEqual([
      { type: 'PTR', nom: '1.1.1.1.in-addr.arpa', ttl: 1019, valeur: 'one.one.one.one' },
    ]);
  });

  it('renvoie NXDOMAIN quand le nom n’existe pas', async () => {
    const r = await rechercher(lireSaisie('nexistepas.exemple.fr'), TOUS, { fetch: fauxFetch(() => NXDOMAIN) });
    expect(r).toMatchObject({ statut: { sigle: 'NXDOMAIN' }, enregistrements: [], echecsDNS: [], zone: 'exemple.fr' });
  });

  it('renvoie NOERROR sans enregistrement pour un type absent', async () => {
    const r = await rechercher(lireSaisie('google.com'), 'CAA', { fetch: fauxFetch(() => VIDE) });
    expect(r).toMatchObject({ statut: { code: 0 }, enregistrements: [], zone: 'google.com' });
  });

  it('signale les types en erreur DNS quand d’autres ont répondu', async () => {
    const fetch = fauxFetch((url) =>
      url.searchParams.get('type') === 'TXT' ? reponse([], 2) : reponse([['exemple.fr', 1, 60, '192.0.2.1']]),
    );
    const r = await rechercher(lireSaisie('exemple.fr'), TOUS, { fetch });
    expect(r.statut.code).toBe(0);
    expect(r.echecsDNS).toEqual([{ type: 'TXT', statut: traduireStatut(2) }]);
  });

  it('renvoie SERVFAIL quand tous les types échouent', async () => {
    const r = await rechercher(lireSaisie('dnssec-failed.org'), TOUS, { fetch: fauxFetch(() => reponse([], 2)) });
    expect(r.statut.sigle).toBe('SERVFAIL');
    expect(r.echecsDNS).toEqual([]);
  });

  it('garde les réponses obtenues quand certains types restent sans réponse', async () => {
    const fetch = fauxFetch((url) =>
      url.searchParams.get('type') === 'MX' ? new TypeError('bloqué') : reponse([['exemple.fr', 1, 60, '192.0.2.1']]),
    );
    const r = await rechercher(lireSaisie('exemple.fr'), TOUS, { fetch });
    expect(r.echecsReseau.map((e) => e.type)).toEqual(['MX']);
    expect(r.echecsReseau[0].erreur.code).toBe('reseau');
    expect(r.enregistrements.length).toBeGreaterThan(0);
  });

  it('indique la bascule et les résolveurs qui ont répondu', async () => {
    const fetch = fauxFetch((url) =>
      url.hostname === 'cloudflare-dns.com' && url.searchParams.get('type') === 'A'
        ? 503
        : reponse([['exemple.fr', 1, 60, '192.0.2.1']]),
    );
    const r = await rechercher(lireSaisie('exemple.fr'), TOUS, { fetch });
    expect(r.bascule).toBe(true);
    expect(r.resolveurs.sort()).toEqual(['cloudflare', 'google']);
  });

  it('ne déclare DNSSEC que si toutes les réponses sont validées', async () => {
    const valide = { ...reponse([['exemple.fr', 1, 60, '192.0.2.1']]), AD: true };
    expect((await rechercher(lireSaisie('exemple.fr'), 'A', { fetch: fauxFetch(() => valide) })).dnssec).toBe(true);
    const mixte = fauxFetch((url) => (url.searchParams.get('type') === 'MX' ? reponse([]) : valide));
    expect((await rechercher(lireSaisie('exemple.fr'), TOUS, { fetch: mixte })).dnssec).toBe(false);
  });

  it('rejette si aucun type n’a obtenu de réponse', async () => {
    const fetch = fauxFetch(() => new TypeError('hors ligne'));
    await expect(rechercher(lireSaisie('exemple.fr'), TOUS, { fetch })).rejects.toMatchObject({ code: 'reseau' });
  });

  it('propage une annulation', async () => {
    const controleur = new AbortController();
    controleur.abort();
    await expect(
      rechercher(lireSaisie('exemple.fr'), TOUS, { fetch: fetchZone(), signal: controleur.signal }),
    ).rejects.toThrow(DOMException);
  });
});

describe('fusionner et formatZone', () => {
  it('trie par type demandé, CNAME en tête, MX par priorité, inconnus à la fin', () => {
    /** @param {string} type @param {string} valeur @param {number} [priorite] */
    const e = (type, valeur, priorite) => ({
      type,
      nom: 'x.fr',
      ttl: 1,
      valeur,
      ...(priorite === undefined ? {} : { priorite }),
    });
    const types = /** @type {import('../src/core/services/dns.js').TypeDNS[]} */ (['A', 'MX']);
    const r = fusionner(
      [
        {
          type: 'MX',
          statut: traduireStatut(0),
          zone: null,
          dnssec: false,
          enregistrements: [e('MX', '30 c', 30), e('TYPE99', 'z')],
        },
        {
          type: 'A',
          statut: traduireStatut(0),
          zone: null,
          dnssec: false,
          enregistrements: [e('A', '2'), e('CNAME', 'y'), e('A', '1')],
        },
        {
          type: 'MX',
          statut: traduireStatut(0),
          zone: null,
          dnssec: false,
          enregistrements: [e('MX', '5 a', 5), e('A', '2')],
        },
      ],
      types,
    );
    expect(r.map((x) => x.valeur)).toEqual(['y', '2', '1', '5 a', '30 c', 'z']);
  });

  it('écrit les résultats au format d’un fichier de zone', () => {
    expect(
      formatZone([
        { type: 'A', nom: 'exemple.fr', ttl: 300, valeur: '203.0.113.10' },
        { type: 'MX', nom: 'exemple.fr', ttl: 300, valeur: '10 mx1.exemple.fr', priorite: 10, cible: 'mx1.exemple.fr' },
        { type: 'TXT', nom: 'exemple.fr', ttl: 60, valeur: 'dit "oui" \\ fin', categorie: null },
        { type: 'TYPE99', nom: '.', ttl: 1, valeur: 'brut' },
      ]),
    ).toBe(
      [
        'exemple.fr.\t300\tIN\tA\t203.0.113.10',
        'exemple.fr.\t300\tIN\tMX\t10 mx1.exemple.fr.',
        'exemple.fr.\t60\tIN\tTXT\t"dit \\"oui\\" \\\\ fin"',
        '.\t1\tIN\tTYPE99\tbrut',
      ].join('\n'),
    );
    expect(formatZone([])).toBe('');
  });

  it('écrit les noms cibles en absolu (point final), comme dans un vrai fichier de zone', () => {
    const lus = /** @type {import('../src/core/services/dns.js').Enregistrement[]} */ (
      [
        { name: 'www.github.com', type: 5, TTL: 60, data: 'github.com.' },
        { name: 'github.com', type: 2, TTL: 60, data: 'dns1.p08.nsone.net.' },
        { name: '1.1.1.1.in-addr.arpa', type: 12, TTL: 60, data: 'one.one.one.one.' },
        { name: 'exemple.fr', type: 15, TTL: 60, data: '0 .' },
        { name: 'google.com', type: 6, TTL: 60, data: 'ns1.google.com. dns-admin.google.com. 1 900 900 1800 60' },
        { name: 'x.fr', type: 6, TTL: 60, data: 'illisible' },
      ].map(lireEnregistrement)
    );
    expect(formatZone(lus).split('\n')).toEqual([
      'www.github.com.\t60\tIN\tCNAME\tgithub.com.',
      'github.com.\t60\tIN\tNS\tdns1.p08.nsone.net.',
      '1.1.1.1.in-addr.arpa.\t60\tIN\tPTR\tone.one.one.one.',
      'exemple.fr.\t60\tIN\tMX\t0 .',
      'google.com.\t60\tIN\tSOA\tns1.google.com. dns-admin.google.com. 1 900 900 1800 60',
      'x.fr.\t60\tIN\tSOA\tillisible',
    ]);
  });
});

describe('messageErreurDNS', () => {
  it('signale l’absence de connexion en premier', () => {
    expect(messageErreurDNS(new ErreurReseau('delai', ''), { enLigne: false })).toContain('hors ligne');
    expect(messageErreurDNS(new ErreurReseau('hors-ligne', ''))).toContain('hors ligne');
  });

  it('explique chaque cause', () => {
    expect(messageErreurDNS(new ErreurReseau('delai', ''))).toBe(
      'Ni Cloudflare ni Google n’ont répondu en 5 secondes. Réessayez dans un instant.',
    );
    expect(messageErreurDNS(new ErreurReseau('http', ''))).toContain('réponse inutilisable');
    expect(messageErreurDNS(new ErreurReseau('reponse', ''))).toContain('réponse inutilisable');
    expect(messageErreurDNS(new ErreurReseau('reseau', ''))).toContain('bloqueur');
    expect(messageErreurDNS(new Error('autre'))).toContain('injoignables');
  });
});
