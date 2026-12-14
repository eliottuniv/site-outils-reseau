/**
 * Recherche DNS par DNS-over-HTTPS (DoH), API JSON de Cloudflare et de Google Public DNS.
 * Logique sans accès au DOM : lecture de la saisie, construction des requêtes, lecture et mise en
 * forme des réponses. La fonction `fetch` est injectée : les tests tournent hors ligne.
 *
 * Formats relevés sur les deux services (décembre 2026) :
 * - Cloudflare exige l'en-tête « Accept: application/dns-json », renvoie les noms sans point final et
 *   les TXT entre guillemets, découpés en morceaux de 255 octets (« "v=DKIM1; …" "…suite" ») ;
 * - Google renvoie les noms avec un point final (« google.com. ») et les TXT déjà réassemblés, sans
 *   guillemets.
 * Les deux mettent la zone (enregistrement SOA) dans « Authority » quand la réponse est vide.
 */

import { nombre, tr } from '../../i18n/index.js';
import { ErreurSaisie, formatIPv4, parseIPv4 } from '../ipv4/index.js';
import { formatCompresse, nomInverse, parseIPv6 } from '../ipv6/index.js';
import { DELAI_REQUETE, ErreurReseau, recupererJSON } from './http.js';

/** @typedef {import('./http.js').Fetch} Fetch */

// --- Types d'enregistrements et résolveurs --------------------------------------------------------

/** Types d'enregistrements proposés, avec leur numéro (RFC 1035, 3596, 8659). */
export const TYPES = Object.freeze({
  A: 1,
  AAAA: 28,
  CNAME: 5,
  MX: 15,
  TXT: 16,
  NS: 2,
  SOA: 6,
  CAA: 257,
  PTR: 12,
});

/** @typedef {keyof typeof TYPES} TypeDNS */

/** Types interrogés en parallèle par « Tous les principaux », dans l'ordre d'affichage. */
export const TYPES_PRINCIPAUX = /** @type {readonly TypeDNS[]} */ (
  Object.freeze(['A', 'AAAA', 'CNAME', 'MX', 'NS', 'TXT', 'SOA'])
);

/** Valeur du sélecteur pour « Tous les principaux ». */
export const TOUS = 'tous';

/** Numéro → nom du type (« 1 » → « A ») ; un type inconnu s'écrit « TYPE99 » (RFC 3597). */
/** @type {Map<number, string>} */
const NOMS_TYPES = new Map(Object.entries(TYPES).map(([nom, numero]) => [numero, nom]));

/** @param {number} numero */
export function nomType(numero) {
  return NOMS_TYPES.get(numero) ?? `TYPE${numero}`;
}

/**
 * @typedef {object} Resolveur
 * @property {string} nom nom affiché
 * @property {string} url adresse de l'API JSON
 */

/** Résolveurs DoH. Le premier est celui par défaut ; l'autre sert de secours. */
export const RESOLVEURS = Object.freeze({
  cloudflare: { nom: 'Cloudflare (1.1.1.1)', url: 'https://cloudflare-dns.com/dns-query' },
  google: { nom: 'Google Public DNS', url: 'https://dns.google/resolve' },
});

/** @typedef {keyof typeof RESOLVEURS} IdResolveur */

/** Type de réponse demandé : obligatoire chez Cloudflare, accepté par Google. */
export const ACCEPT_DOH = 'application/dns-json';

/** @param {IdResolveur} id */
export const autreResolveur = (id) => /** @type {IdResolveur} */ (id === 'cloudflare' ? 'google' : 'cloudflare');

/**
 * Adresse de la requête DoH.
 * @param {IdResolveur} resolveur
 * @param {string} nom nom de domaine déjà validé (ASCII)
 * @param {TypeDNS} type
 */
export function urlRequete(resolveur, nom, type) {
  const url = new URL(RESOLVEURS[resolveur].url);
  url.searchParams.set('name', nom);
  url.searchParams.set('type', type);
  return url.href;
}

// --- Lecture de la saisie ------------------------------------------------------------------------

/**
 * @typedef {object} Cible ce qu'il faut interroger
 * @property {string} nom nom de domaine en ASCII, en minuscules, sans point final
 * @property {{ adresse: string, version: 4 | 6 } | null} inverse adresse IP saisie (recherche PTR), sinon null
 */

/** Longueur maximale d'un nom de domaine (RFC 1035 : 255 octets sur le réseau, 253 caractères écrits). */
export const LONGUEUR_NOM_MAX = 253;
/** Longueur maximale d'une étiquette (partie entre deux points). */
export const LONGUEUR_ETIQUETTE_MAX = 63;

/**
 * Étiquette valide : lettres, chiffres, tirets (pas en début ni en fin) et soulignés, utilisés par
 * les noms de service (« _dmarc », « selecteur._domainkey »).
 */
const MOTIF_ETIQUETTE = /^[a-z0-9_](?:[a-z0-9_-]*[a-z0-9_])?$/;

/**
 * Lit la saisie : nom de domaine, adresse web, adresse e-mail ou adresse IP.
 *
 * Nettoyage : espaces, schéma (« https:// »), identifiants (« user@ »), port, chemin, requête et
 * ancre sont retirés ; « exemple.fr. » perd son point final ; un nom accentué est converti en
 * Punycode (« bücher.example » → « xn--bcher-kva.example »). Une adresse IPv4 ou IPv6 devient le nom
 * de sa recherche inverse (« 1.1.1.1 » → « 1.1.1.1.in-addr.arpa »).
 * @param {string} texte
 * @returns {Cible}
 * @throws {ErreurSaisie}
 */
export function lireSaisie(texte) {
  // NFKC : chiffres et ponctuation « pleine chasse » (« １.１.１.１ ») ramenés à l'ASCII, comme le fait
  // la conversion IDNA des noms ; sans cela, une adresse IP ainsi écrite serait prise pour un nom.
  let reste = texte.normalize('NFKC').replace(/\s+/g, '');
  if (reste === '')
    throw new ErreurSaisie(
      tr('Saisissez un nom de domaine ou une adresse IP.', 'Enter a domain name or an IP address.'),
    );

  // Schéma (https://, ftp://…), puis tout ce qui suit le nom : chemin, requête, ancre.
  reste = reste.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '');
  reste = reste.split(/[/?#]/)[0];
  // Identifiants d'une adresse web ou partie locale d'une adresse e-mail.
  reste = reste.slice(reste.lastIndexOf('@') + 1);

  // IPv6 entre crochets, éventuellement suivie d'un port : [2001:db8::1]:443.
  const crochets = reste.match(/^\[([^\]]*)\](?::\d+)?$/);
  if (crochets) return cibleIPv6(crochets[1]);
  // Plusieurs « : » : une IPv6 écrite sans crochets.
  if ((reste.match(/:/g) ?? []).length > 1) return cibleIPv6(reste);
  // Un seul « : » : un port (exemple.fr:8080).
  const port = reste.match(/^(.*):(\d*)$/);
  if (port) reste = port[1];

  // « 1.1.1.1. » : le point final d'un nom absolu ne change rien à l'adresse.
  if (/^\d+(\.\d+){3}\.?$/.test(reste)) {
    reste = reste.replace(/\.$/, '');
    const adresse = parseIPv4(reste);
    const octets = formatIPv4(adresse).split('.');
    return { nom: `${octets.reverse().join('.')}.in-addr.arpa`, inverse: { adresse: formatIPv4(adresse), version: 4 } };
  }
  return { nom: nomDeDomaine(reste), inverse: null };
}

/**
 * @param {string} texte
 * @returns {Cible}
 */
function cibleIPv6(texte) {
  let adresse;
  try {
    adresse = parseIPv6(texte);
  } catch (erreur) {
    if (erreur instanceof ErreurSaisie)
      throw new ErreurSaisie(
        tr(`« ${texte} » n’est pas une adresse IPv6 valide.`, `“${texte}” is not a valid IPv6 address.`),
      );
    throw erreur;
  }
  return { nom: nomInverse(adresse), inverse: { adresse: formatCompresse(adresse), version: 6 } };
}

/**
 * Valide un nom de domaine et le met en forme (minuscules, Punycode, sans point final).
 * @param {string} texte
 * @returns {string}
 * @throws {ErreurSaisie}
 */
export function nomDeDomaine(texte) {
  let nom = texte.endsWith('.') && texte !== '.' ? texte.slice(0, -1) : texte;
  if (nom === '' || nom === '.')
    throw new ErreurSaisie(
      tr('Saisissez un nom de domaine, par exemple « exemple.fr ».', 'Enter a domain name, for example “example.com”.'),
    );
  // Nom accentué : conversion en Punycode par l'analyseur d'URL du navigateur (IDNA, RFC 5891).
  if (/[^\x20-\x7e]/.test(nom)) {
    try {
      nom = new URL(`http://${nom}`).hostname;
    } catch {
      throw new ErreurSaisie(
        tr(
          `« ${texte} » contient des caractères impossibles dans un nom de domaine.`,
          `“${texte}” contains characters that cannot appear in a domain name.`,
        ),
      );
    }
  }
  nom = nom.toLowerCase();
  if (nom.length > LONGUEUR_NOM_MAX) {
    throw new ErreurSaisie(
      tr(
        `Nom trop long : ${nom.length} caractères, ${LONGUEUR_NOM_MAX} au plus.`,
        `Name too long: ${nom.length} characters, ${LONGUEUR_NOM_MAX} at most.`,
      ),
    );
  }
  for (const etiquette of nom.split('.')) {
    if (etiquette === '')
      throw new ErreurSaisie(
        tr(
          `« ${texte} » contient deux points consécutifs ou commence par un point.`,
          `“${texte}” contains two consecutive dots or starts with a dot.`,
        ),
      );
    if (etiquette.length > LONGUEUR_ETIQUETTE_MAX) {
      throw new ErreurSaisie(
        tr(
          `« ${etiquette.slice(0, 20)}… » dépasse ${LONGUEUR_ETIQUETTE_MAX} caractères entre deux points.`,
          `“${etiquette.slice(0, 20)}…” is longer than ${LONGUEUR_ETIQUETTE_MAX} characters between two dots.`,
        ),
      );
    }
    if (!MOTIF_ETIQUETTE.test(etiquette)) {
      const interdit = etiquette.match(/[^a-z0-9_-]/)?.[0];
      throw new ErreurSaisie(
        interdit
          ? tr(
              `« ${interdit} » n’est pas permis dans un nom de domaine (lettres, chiffres, « - » et « _ » seulement).`,
              `“${interdit}” is not allowed in a domain name (letters, digits, “-” and “_” only).`,
            )
          : tr(
              `« ${etiquette} » ne peut pas commencer ni finir par un tiret.`,
              `“${etiquette}” cannot start or end with a hyphen.`,
            ),
      );
    }
  }
  return nom;
}

// --- Mise en forme des valeurs -------------------------------------------------------------------

/** Retire le point final d'un nom (« smtp.google.com. » → « smtp.google.com »), sauf pour la racine. */
export function sansPointFinal(/** @type {string} */ nom) {
  return nom.length > 1 && nom.endsWith('.') ? nom.slice(0, -1) : nom;
}

/**
 * Texte d'un enregistrement TXT. Cloudflare le renvoie en chaînes entre guillemets, avec les
 * échappements du format de zone (\" \\ et \DDD en décimal, octet par octet) ; un long texte est
 * découpé en plusieurs chaînes, à recoller sans espace. Google le renvoie déjà décodé.
 * @param {string} donnees
 */
export function decoderTXT(donnees) {
  if (!donnees.startsWith('"')) return donnees;
  /** @type {number[]} */
  const octets = [];
  const encodeur = new TextEncoder();
  let dansChaine = false;
  for (let i = 0; i < donnees.length; i++) {
    const c = donnees[i];
    if (!dansChaine) {
      if (c === '"') dansChaine = true;
      continue; // espaces entre deux chaînes
    }
    if (c === '"') {
      dansChaine = false;
    } else if (c === '\\' && /^\d{3}$/.test(donnees.slice(i + 1, i + 4))) {
      octets.push(Number(donnees.slice(i + 1, i + 4)) & 0xff);
      i += 3;
    } else if (c === '\\' && i + 1 < donnees.length) {
      i++;
      octets.push(...encodeur.encode(donnees[i]));
    } else {
      octets.push(...encodeur.encode(c));
    }
  }
  return new TextDecoder().decode(new Uint8Array(octets));
}

/**
 * Usage reconnu d'un enregistrement TXT, d'après son préfixe de version.
 * @param {string} texte TXT décodé
 * @returns {'SPF' | 'DMARC' | 'DKIM' | 'MTA-STS' | 'TLS-RPT' | 'BIMI' | null}
 */
export function categorieTXT(texte) {
  const t = texte.trim();
  if (/^v=spf1(\s|$)/i.test(t)) return 'SPF';
  if (/^v=DMARC1\s*(;|$)/i.test(t)) return 'DMARC';
  // Une clé DKIM sans « v=DKIM1 » est permise : on la reconnaît à « k=rsa » ou « k=ed25519 » et « p= ».
  if (/^v=DKIM1\s*(;|$)/i.test(t) || (/(^|;)\s*k=(rsa|ed25519)\s*(;|$)/i.test(t) && /(^|;)\s*p=/i.test(t))) {
    return 'DKIM';
  }
  if (/^v=STSv1\s*(;|$)/i.test(t)) return 'MTA-STS';
  if (/^v=TLSRPTv1\s*(;|$)/i.test(t)) return 'TLS-RPT';
  if (/^v=BIMI1\s*(;|$)/i.test(t)) return 'BIMI';
  return null;
}

/**
 * Adresse e-mail du responsable d'une zone, écrite dans le SOA avec un point à la place de « @ »
 * (« dns-admin.google.com. » → « dns-admin@google.com ») ; un point échappé (« john\.doe ») appartient
 * à la partie locale.
 * @param {string} rname
 */
export function contactSOA(rname) {
  const nom = sansPointFinal(rname);
  for (let i = 0; i < nom.length; i++) {
    if (nom[i] === '\\') {
      i++;
    } else if (nom[i] === '.') {
      return `${nom.slice(0, i).replace(/\\\./g, '.')}@${nom.slice(i + 1)}`;
    }
  }
  return nom.replace(/\\\./g, '.');
}

/**
 * @typedef {object} SOA
 * @property {string} serveurPrimaire
 * @property {string} contact adresse e-mail du responsable
 * @property {number} serie numéro de série de la zone
 * @property {number} rafraichissement secondes entre deux vérifications par les serveurs secondaires
 * @property {number} nouvelEssai secondes avant de réessayer après un échec
 * @property {number} expiration secondes après lesquelles un secondaire cesse de répondre sans primaire
 * @property {number} ttlNegatif durée de mise en cache d'une réponse négative (RFC 2308)
 */

/**
 * Décode un SOA : « ns1.google.com. dns-admin.google.com. 1039915564 900 900 1800 60 ».
 * @param {string} donnees
 * @returns {SOA | null} null si le format est inattendu
 */
export function decoderSOA(donnees) {
  const champs = donnees.trim().split(/\s+/);
  if (champs.length !== 7 || !champs.slice(2).every((c) => /^\d+$/.test(c))) return null;
  const [mname, rname, ...nombres] = champs;
  const [serie, rafraichissement, nouvelEssai, expiration, ttlNegatif] = nombres.map(Number);
  return {
    serveurPrimaire: sansPointFinal(mname),
    contact: contactSOA(rname),
    serie,
    rafraichissement,
    nouvelEssai,
    expiration,
    ttlNegatif,
  };
}

/**
 * Données au format générique de la RFC 3597 (« \# 4 0a000001 » ou « \# 4 0a 00 00 01 »), utilisé par
 * certains résolveurs pour un type qu'ils ne savent pas écrire.
 * @param {string} donnees
 * @returns {Uint8Array | null}
 */
export function decoderGenerique(donnees) {
  const m = donnees.trim().match(/^\\#\s+(\d+)((?:\s+[0-9a-f]+)*)$/i);
  if (!m) return null;
  const hex = m[2].replace(/\s+/g, '');
  if (hex.length % 2 !== 0 || hex.length / 2 !== Number(m[1])) return null;
  return Uint8Array.from(hex.match(/../g) ?? [], (o) => Number.parseInt(o, 16));
}

/**
 * @typedef {object} CAA
 * @property {number} drapeau 128 = critique : une autorité qui ne comprend pas l'étiquette doit refuser
 * @property {string} etiquette issue, issuewild, iodef…
 * @property {string} valeur
 */

/**
 * Décode un CAA : « 0 issue "letsencrypt.org" », ou sa forme générique RFC 3597.
 * @param {string} donnees
 * @returns {CAA | null}
 */
export function decoderCAA(donnees) {
  const octets = decoderGenerique(donnees);
  if (octets) {
    if (octets.length < 2 || octets.length < 2 + octets[1]) return null;
    const texte = new TextDecoder();
    return {
      drapeau: octets[0],
      etiquette: texte.decode(octets.slice(2, 2 + octets[1])),
      valeur: texte.decode(octets.slice(2 + octets[1])),
    };
  }
  const m = donnees.trim().match(/^(\d+)\s+([a-z0-9]+)\s+(.*)$/i);
  if (!m) return null;
  return { drapeau: Number(m[1]), etiquette: m[2], valeur: decoderTXT(m[3]) };
}

/**
 * Durée lisible d'un TTL : « 300 s (5 min) », « 90 061 s (1 j 1 h) » (« 90,061 s (1 d 1 h) » en anglais).
 * Les deux plus grandes unités non nulles sont gardées ; en dessous d'une minute, seules les secondes sont
 * écrites.
 * @param {number} secondes
 */
export function formaterTTL(secondes) {
  if (!Number.isInteger(secondes) || secondes < 0) return String(secondes);
  const brut = `${nombre(secondes)} s`;
  if (secondes < 60) return brut;
  const unites = /** @type {[number, string][]} */ ([
    [86_400, tr('j', 'd')],
    [3600, 'h'],
    [60, 'min'],
    [1, 's'],
  ]);
  /** @type {string[]} */
  const morceaux = [];
  let reste = secondes;
  for (const [taille, symbole] of unites) {
    const n = Math.floor(reste / taille);
    reste -= n * taille;
    if (n > 0) morceaux.push(`${nombre(n)} ${symbole}`);
    else if (morceaux.length > 0) break; // « 1 j 0 h 5 min » : on s'arrête à la première unité nulle
    if (morceaux.length === 2) break;
  }
  return `${brut} (${morceaux.join(' ')})`;
}

// --- Enregistrements et statuts ------------------------------------------------------------------

/**
 * @typedef {object} Enregistrement
 * @property {string} type « A », « MX »… (« TYPE99 » pour un type inconnu)
 * @property {string} nom nom interrogé ou atteint par un CNAME, sans point final
 * @property {number} ttl en secondes
 * @property {string} valeur valeur lisible et copiable (MX : « 10 smtp.google.com », TXT : texte décodé)
 * @property {number} [priorite] MX : priorité (la plus basse est essayée d'abord)
 * @property {string} [cible] MX : serveur de messagerie
 * @property {SOA} [soa] SOA : champs décodés
 * @property {CAA} [caa] CAA : champs décodés
 * @property {string | null} [categorie] TXT : SPF, DMARC, DKIM…
 */

/**
 * Lit un enregistrement de la section « Answer ».
 * @param {unknown} brut
 * @returns {Enregistrement | null} null si l'objet n'a pas la forme attendue
 */
export function lireEnregistrement(brut) {
  if (typeof brut !== 'object' || brut === null) return null;
  const { name, type, TTL, data } = /** @type {Record<string, unknown>} */ (brut);
  if (typeof name !== 'string' || typeof type !== 'number' || typeof TTL !== 'number' || typeof data !== 'string') {
    return null;
  }
  const base = { type: nomType(type), nom: sansPointFinal(name) || '.', ttl: TTL };
  switch (base.type) {
    case 'AAAA':
      try {
        return { ...base, valeur: formatCompresse(parseIPv6(data)) };
      } catch {
        return { ...base, valeur: data };
      }
    case 'CNAME':
    case 'NS':
    case 'PTR':
      return { ...base, valeur: sansPointFinal(data) };
    case 'MX': {
      const m = data.trim().match(/^(\d+)\s+(\S+)$/);
      if (!m) return { ...base, valeur: data };
      const cible = sansPointFinal(m[2]);
      return { ...base, valeur: `${m[1]} ${cible}`, priorite: Number(m[1]), cible };
    }
    case 'TXT': {
      const texte = decoderTXT(data);
      return { ...base, valeur: texte, categorie: categorieTXT(texte) };
    }
    case 'SOA': {
      const soa = decoderSOA(data);
      if (!soa) return { ...base, valeur: data };
      const { serveurPrimaire, serie, rafraichissement, nouvelEssai, expiration, ttlNegatif } = soa;
      const rname = sansPointFinal(data.trim().split(/\s+/)[1]);
      return {
        ...base,
        valeur: `${serveurPrimaire} ${rname} ${serie} ${rafraichissement} ${nouvelEssai} ${expiration} ${ttlNegatif}`,
        soa,
      };
    }
    case 'CAA': {
      const caa = decoderCAA(data);
      if (!caa) return { ...base, valeur: data };
      return { ...base, valeur: `${caa.drapeau} ${caa.etiquette} "${caa.valeur}"`, caa };
    }
    default:
      return { ...base, valeur: data };
  }
}

/**
 * @typedef {object} Statut
 * @property {number} code RCODE (RFC 1035, 6895)
 * @property {string} sigle NOERROR, NXDOMAIN…
 * @property {string} explication dans la langue de la page
 */

/** Codes de réponse DNS courants (RCODE) : sigle, explication en français puis en anglais. */
const STATUTS = /** @type {Record<number, [string, string, string]>} */ ({
  0: ['NOERROR', 'La requête a abouti.', 'The query succeeded.'],
  1: ['FORMERR', 'Le serveur n’a pas compris la requête.', 'The server could not understand the query.'],
  2: [
    'SERVFAIL',
    'Le résolveur n’a pas obtenu de réponse fiable : serveurs du domaine injoignables ou signature DNSSEC invalide.',
    'The resolver could not get a reliable answer: the domain’s servers are unreachable or the DNSSEC signature is invalid.',
  ],
  3: ['NXDOMAIN', 'Ce nom de domaine n’existe pas.', 'This domain name does not exist.'],
  4: [
    'NOTIMP',
    'Ce type de requête n’est pas pris en charge par le serveur.',
    'The server does not support this type of query.',
  ],
  5: ['REFUSED', 'Le serveur a refusé de répondre.', 'The server refused to answer.'],
});

/**
 * Traduit un code de réponse DNS.
 * @param {number} code
 * @returns {Statut}
 */
export function traduireStatut(code) {
  const [sigle, fr, en] = STATUTS[code] ?? [
    `RCODE ${code}`,
    'Le serveur a renvoyé une erreur inhabituelle.',
    'The server returned an unusual error.',
  ];
  return { code, sigle, explication: tr(fr, en) };
}

/**
 * @typedef {object} Reponse réponse d'un résolveur pour un type
 * @property {TypeDNS} type type demandé
 * @property {Statut} statut
 * @property {Enregistrement[]} enregistrements section « Answer » (y compris la chaîne de CNAME)
 * @property {string | null} zone zone qui fait autorité (SOA de la section « Authority »), si fournie
 * @property {boolean} dnssec réponse validée par DNSSEC (drapeau AD)
 */

/**
 * Lit la réponse JSON d'un résolveur DoH.
 * @param {unknown} donnees
 * @param {TypeDNS} type type demandé
 * @returns {Reponse}
 * @throws {ErreurReseau} si la réponse n'a pas la forme attendue
 */
export function lireReponse(donnees, type) {
  if (typeof donnees !== 'object' || donnees === null || typeof (/** @type {any} */ (donnees).Status) !== 'number') {
    throw new ErreurReseau(
      'reponse',
      tr('Le résolveur a renvoyé une réponse illisible.', 'The resolver returned an unreadable response.'),
    );
  }
  const { Status, Answer, Authority, AD } = /** @type {Record<string, unknown>} */ (donnees);
  const enregistrements = (Array.isArray(Answer) ? Answer : []).map(lireEnregistrement).filter((e) => e !== null);
  const soa = (Array.isArray(Authority) ? Authority : []).map(lireEnregistrement).find((e) => e?.type === 'SOA');
  return {
    type,
    statut: traduireStatut(/** @type {number} */ (Status)),
    enregistrements,
    zone: soa ? soa.nom : null,
    dnssec: AD === true,
  };
}

// --- Interrogation -------------------------------------------------------------------------------

/**
 * @typedef {object} OptionsRecherche
 * @property {IdResolveur} [resolveur] résolveur à interroger d'abord
 * @property {Fetch} [fetch]
 * @property {number} [delai] délai maximal d'une requête, en millisecondes
 * @property {AbortSignal} [signal]
 */

/**
 * Interroge un type auprès du résolveur choisi ; en cas d'échec réseau (pas d'une réponse DNS
 * négative, qui est une vraie réponse), l'autre résolveur est essayé.
 * @param {string} nom
 * @param {TypeDNS} type
 * @param {OptionsRecherche} [options]
 * @returns {Promise<Reponse & { resolveur: IdResolveur, bascule: boolean }>}
 * @throws {ErreurReseau} si les deux résolveurs échouent (erreur du premier)
 */
export async function interroger(nom, type, { resolveur = 'cloudflare', fetch, delai = DELAI_REQUETE, signal } = {}) {
  /** @param {IdResolveur} id */
  const essayer = async (id) =>
    lireReponse(await recupererJSON(urlRequete(id, nom, type), { fetch, delai, signal, accept: ACCEPT_DOH }), type);
  try {
    return { ...(await essayer(resolveur)), resolveur, bascule: false };
  } catch (erreur) {
    if (!(erreur instanceof ErreurReseau)) throw erreur; // annulation : propagée telle quelle
    const secours = autreResolveur(resolveur);
    try {
      return { ...(await essayer(secours)), resolveur: secours, bascule: true };
    } catch (erreurSecours) {
      if (!(erreurSecours instanceof ErreurReseau)) throw erreurSecours;
      throw erreur;
    }
  }
}

/**
 * @typedef {object} Resultat résultat d'une recherche (un ou plusieurs types)
 * @property {Cible} cible
 * @property {TypeDNS[]} types types interrogés
 * @property {Statut} statut statut global : NOERROR dès qu'un type a répondu sans erreur
 * @property {Enregistrement[]} enregistrements sans doublon, groupés par type
 * @property {{ type: TypeDNS, statut: Statut }[]} echecsDNS types en erreur DNS (SERVFAIL…) alors que d'autres ont répondu
 * @property {{ type: TypeDNS, erreur: ErreurReseau }[]} echecsReseau types restés sans réponse (les deux résolveurs ont échoué)
 * @property {IdResolveur[]} resolveurs résolveurs qui ont effectivement répondu
 * @property {boolean} bascule le résolveur de secours a servi au moins une fois
 * @property {string | null} zone zone qui fait autorité, si un résolveur l'a indiquée
 * @property {boolean} dnssec toutes les réponses sont validées par DNSSEC
 */

/**
 * Types à interroger pour un choix du sélecteur : une adresse IP n'a de sens qu'en PTR.
 * @param {Cible} cible
 * @param {string} choix TOUS ou un type
 * @returns {TypeDNS[]}
 */
export function typesAInterroger(cible, choix) {
  if (cible.inverse) return ['PTR'];
  // Object.hasOwn : « toString » ou « constructor » ne sont pas des types DNS.
  if (Object.hasOwn(TYPES, choix)) return [/** @type {TypeDNS} */ (choix)];
  return [...TYPES_PRINCIPAUX];
}

/**
 * Recherche complète : un ou plusieurs types interrogés en parallèle, réponses fusionnées.
 * @param {Cible} cible
 * @param {string} choix TOUS ou un type
 * @param {OptionsRecherche} [options]
 * @returns {Promise<Resultat>}
 * @throws {ErreurReseau} si aucun type n'a obtenu de réponse
 */
export async function rechercher(cible, choix, options = {}) {
  const types = typesAInterroger(cible, choix);
  const issues = await Promise.allSettled(types.map((type) => interroger(cible.nom, type, options)));

  /** @type {(Reponse & { resolveur: IdResolveur, bascule: boolean })[]} */
  const reponses = [];
  /** @type {{ type: TypeDNS, erreur: ErreurReseau }[]} */
  const echecsReseau = [];
  issues.forEach((issue, i) => {
    if (issue.status === 'fulfilled') reponses.push(issue.value);
    else if (issue.reason instanceof ErreurReseau) echecsReseau.push({ type: types[i], erreur: issue.reason });
    else throw issue.reason; // annulation ou bogue : propagé
  });
  if (reponses.length === 0) throw echecsReseau[0].erreur;

  const reussies = reponses.filter((r) => r.statut.code === 0);
  const statut = reussies.length > 0 ? reussies[0].statut : reponses[0].statut;
  return {
    cible,
    types,
    statut,
    enregistrements: fusionner(reponses, types),
    echecsDNS:
      reussies.length > 0
        ? reponses.filter((r) => r.statut.code !== 0).map(({ type, statut: s }) => ({ type, statut: s }))
        : [],
    echecsReseau,
    resolveurs: [...new Set(reponses.map((r) => r.resolveur))],
    bascule: reponses.some((r) => r.bascule),
    zone: reponses.find((r) => r.zone !== null)?.zone ?? null,
    dnssec: reponses.every((r) => r.dnssec),
  };
}

/**
 * Fusionne les enregistrements de plusieurs réponses : doublons retirés (un CNAME revient dans la
 * réponse A et dans la réponse AAAA), groupés dans l'ordre des types, MX triés par priorité.
 * @param {Reponse[]} reponses
 * @param {TypeDNS[]} types
 * @returns {Enregistrement[]}
 */
export function fusionner(reponses, types) {
  const vus = new Set();
  /** @type {Enregistrement[]} */
  const tous = [];
  for (const { enregistrements } of reponses) {
    for (const e of enregistrements) {
      const cle = `${e.type}|${e.nom}|${e.valeur}`;
      if (vus.has(cle)) continue;
      vus.add(cle);
      tous.push(e);
    }
  }
  const rang = (/** @type {Enregistrement} */ e) => {
    const i = types.indexOf(/** @type {TypeDNS} */ (e.type));
    // Un CNAME rencontré en chemin (réponse A d'un alias) passe avant les autres ; l'inconnu à la fin.
    if (e.type === 'CNAME') return -1;
    return i === -1 ? types.length : i;
  };
  // Tri stable : l'ordre du résolveur est gardé à l'intérieur d'un même type.
  return tous.sort((a, b) => rang(a) - rang(b) || (a.priorite ?? 0) - (b.priorite ?? 0));
}

/** Nom absolu, avec son point final (« exemple.fr » → « exemple.fr. » ; la racine reste « . »). */
const absolu = (/** @type {string} */ nom) => (nom.endsWith('.') ? nom : `${nom}.`);

/**
 * Valeur d'un enregistrement au format d'un fichier de zone. Les noms y sont absolus (point final) :
 * sans lui, ils seraient lus relativement à l'origine de la zone (« ns1.exemple.fr » dans la zone
 * exemple.fr deviendrait « ns1.exemple.fr.exemple.fr »). Un TXT est remis entre guillemets.
 * @param {Enregistrement} e
 */
function valeurZone(e) {
  switch (e.type) {
    case 'TXT':
      return `"${e.valeur.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
    case 'CNAME':
    case 'NS':
    case 'PTR':
      return absolu(e.valeur);
    case 'MX':
      return e.cible === undefined ? e.valeur : `${e.priorite} ${absolu(e.cible)}`;
    case 'SOA': {
      if (!e.soa) return e.valeur;
      const [mname, rname, ...nombres] = e.valeur.split(' ');
      return [absolu(mname), absolu(rname), ...nombres].join(' ');
    }
    default:
      return e.valeur;
  }
}

/**
 * Résultats au format d'un fichier de zone (« nom. TTL IN TYPE valeur »), pour « Copier tous les
 * résultats » : lisible et réutilisable tel quel.
 * @param {Enregistrement[]} enregistrements
 */
export function formatZone(enregistrements) {
  return enregistrements.map((e) => `${absolu(e.nom)}\t${e.ttl}\tIN\t${e.type}\t${valeurZone(e)}`).join('\n');
}

/**
 * Message en français pour une recherche qui n'a obtenu aucune réponse.
 * @param {unknown} erreur
 * @param {{ enLigne?: boolean }} [contexte]
 */
export function messageErreurDNS(erreur, { enLigne = true } = {}) {
  if (!enLigne || (erreur instanceof ErreurReseau && erreur.code === 'hors-ligne')) {
    return tr(
      'Vous semblez hors ligne : la recherche DNS a besoin d’Internet. Reconnectez-vous, puis relancez-la.',
      'You seem to be offline: a DNS lookup needs the Internet. Reconnect, then run it again.',
    );
  }
  const code = erreur instanceof ErreurReseau ? erreur.code : 'reseau';
  switch (code) {
    case 'delai':
      return tr(
        `Ni Cloudflare ni Google n’ont répondu en ${DELAI_REQUETE / 1000} secondes. Réessayez dans un instant.`,
        `Neither Cloudflare nor Google answered within ${DELAI_REQUETE / 1000} seconds. Try again in a moment.`,
      );
    case 'http':
    case 'reponse':
      return tr(
        'Les résolveurs ont renvoyé une réponse inutilisable. Vérifiez le nom saisi, ou réessayez plus tard.',
        'The resolvers returned an unusable response. Check the name you entered, or try again later.',
      );
    default:
      return tr(
        'Cloudflare et Google sont injoignables : un bloqueur de publicités, un pare-feu ou un proxy bloque peut-être le DNS-over-HTTPS.',
        'Cloudflare and Google cannot be reached: an ad blocker, a firewall or a proxy may be blocking DNS-over-HTTPS.',
      );
  }
}
