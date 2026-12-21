/**
 * Catalogue du site : outils, guides et pages d'information, en français et en anglais, avec leurs chemins,
 * titres et descriptions. Données pures, sans DOM : lues par le build, qui écrit l'en-tête, le pied de page,
 * le fil d'Ariane, les cartes de l'accueil et les balises hreflang directement dans le HTML
 * (build/gabarit.js, build/seo.js) : le contenu et les liens sont lisibles sans JavaScript.
 *
 * Chaque page française a son équivalent anglais sous /en/ (table ROUTES) : le sélecteur de langue et les
 * balises hreflang relient les deux versions d'une même page.
 */

/** @typedef {import('../i18n/index.js').Langue} Langue */
/** @typedef {import('../components/ui/icones.js').NomIcone} NomIcone */

/** Nom du site, affiché dans le logo et repris par le référencement. @type {Record<Langue, string>} */
export const NOMS_SITE = { fr: 'Outils réseau', en: 'Network Tools' };

/** Nom du site français, langue par défaut. */
export const NOM_SITE = NOMS_SITE.fr;

/**
 * Textes d'un outil dans une langue.
 * @typedef {object} TexteOutil
 * @property {string} chemin
 * @property {string} titre
 * @property {string} court libellé court de la barre de navigation horizontale
 * @property {string} description
 * @property {string} badge famille de l'outil, affichée en surtitre
 * @property {string[]} etiquettes notions couvertes, affichées sur la carte d'accueil
 * @property {string} [externe] l'outil interroge un service externe : phrase qui le signale dans le pied de page
 * @property {string} saisie ce que l'on saisit (grille comparative de l'accueil)
 * @property {string} resultat ce que l'outil produit (grille comparative de l'accueil)
 */

/**
 * @typedef {object} FicheOutil
 * @property {TexteOutil} fr
 * @property {TexteOutil} en
 * @property {NomIcone} icone
 * @property {string[]} lies chemins français des outils proposés en « Voir aussi » sous l'outil
 * @property {Famille} famille groupe de l'outil dans le menu « Outils réseau » et le pied de page
 * @property {Coque} coque disposition de la page : saisie et résultat côte à côte (résultat compact), ou
 *   empilés (tableau large)
 */

/** @typedef {'adressage' | 'conception' | 'diagnostic'} Famille */
/** @typedef {'cote' | 'empilee'} Coque */

/** Familles d'outils, dans l'ordre du menu. @type {readonly Famille[]} */
export const FAMILLES = ['adressage', 'conception', 'diagnostic'];

/**
 * Un outil vu dans une langue : ses textes, et les chemins de ses outils liés dans cette même langue.
 * @typedef {TexteOutil & { langue: Langue, icone: NomIcone, lies: string[], famille: Famille, coque: Coque }} Outil
 */

/** @type {FicheOutil[]} Outils : ajouter ici chaque nouvel outil, dans les deux langues. */
const FICHES_OUTILS = [
  {
    fr: {
      chemin: 'outils/sous-reseau.html',
      titre: 'Calculateur de sous-réseau',
      court: 'Sous-réseau',
      description: 'Réseau, diffusion, plage d’hôtes, masque inversé et type d’une adresse IPv4.',
      badge: 'IPv4',
      etiquettes: ['CIDR', 'Wildcard', 'Binaire'],
      saisie: 'Adresse et masque',
      resultat: 'Réseau, diffusion, plage d’hôtes, binaire',
    },
    en: {
      chemin: 'en/tools/subnet-calculator.html',
      titre: 'Subnet calculator',
      court: 'Subnet',
      description: 'Network, broadcast, usable host range, wildcard mask and type of an IPv4 address.',
      badge: 'IPv4',
      etiquettes: ['CIDR', 'Wildcard', 'Binary'],
      saisie: 'Address and mask',
      resultat: 'Network, broadcast, host range, binary',
    },
    icone: 'sous-reseau',
    lies: ['outils/vlsm.html', 'outils/entrainement.html', 'outils/appartenance.html'],
    famille: 'adressage',
    coque: 'cote',
  },
  {
    fr: {
      chemin: 'outils/convertisseur.html',
      titre: 'Convertisseur',
      court: 'Convertisseur',
      description: 'Décimal, binaire, hexadécimal ; masque ↔ préfixe CIDR ; adresse IPv4 en entier.',
      badge: 'Bases',
      etiquettes: ['Bin', 'Hex', 'Masques'],
      saisie: 'Nombre, masque ou adresse',
      resultat: 'Décimal, binaire, hexadécimal, CIDR',
    },
    en: {
      chemin: 'en/tools/converter.html',
      titre: 'Number and mask converter',
      court: 'Converter',
      description: 'Decimal, binary, hexadecimal; subnet mask ↔ CIDR prefix; IPv4 address as an integer.',
      badge: 'Number bases',
      etiquettes: ['Bin', 'Hex', 'Masks'],
      saisie: 'Number, mask or address',
      resultat: 'Decimal, binary, hexadecimal, CIDR',
    },
    icone: 'convertisseur',
    lies: ['outils/sous-reseau.html', 'outils/entrainement.html', 'outils/ipv6.html'],
    famille: 'adressage',
    coque: 'cote',
  },
  {
    fr: {
      chemin: 'outils/vlsm.html',
      titre: 'Découpage VLSM',
      court: 'VLSM',
      description: 'Répartition d’un réseau IPv4 en sous-réseaux de tailles variables, export CSV et Markdown.',
      badge: 'IPv4',
      etiquettes: ['VLSM', 'RFC 3021', 'CSV'],
      saisie: 'Réseau et besoins en hôtes',
      resultat: 'Plan d’adressage, export CSV et Markdown',
    },
    en: {
      chemin: 'en/tools/vlsm-calculator.html',
      titre: 'VLSM subnet calculator',
      court: 'VLSM',
      description: 'Split an IPv4 network into variable-length subnets, with CSV and Markdown export.',
      badge: 'IPv4',
      etiquettes: ['VLSM', 'RFC 3021', 'CSV'],
      saisie: 'Network and host counts',
      resultat: 'Addressing plan, CSV and Markdown export',
    },
    icone: 'vlsm',
    lies: ['outils/schema-reseau.html', 'outils/sous-reseau.html', 'outils/agregation.html'],
    famille: 'adressage',
    coque: 'empilee',
  },
  {
    fr: {
      chemin: 'outils/schema-reseau.html',
      titre: 'Schéma réseau et plan d’adressage',
      court: 'Schéma',
      description:
        'Topologie de vos VLAN dessinée automatiquement, plan d’adressage et configuration Cisco, export PNG et SVG.',
      badge: 'Conception',
      etiquettes: ['VLAN', 'Inter-VLAN', 'PNG · SVG'],
      saisie: 'Liste de sous-réseaux',
      resultat: 'Schéma SVG, plan, configuration Cisco IOS',
    },
    en: {
      chemin: 'en/tools/network-diagram.html',
      titre: 'Network diagram and IP addressing plan',
      court: 'Diagram',
      description:
        'Your VLAN topology drawn automatically, with the addressing plan, Cisco configuration and PNG or SVG export.',
      badge: 'Design',
      etiquettes: ['VLAN', 'Inter-VLAN', 'PNG · SVG'],
      saisie: 'List of subnets',
      resultat: 'SVG diagram, plan, Cisco IOS configuration',
    },
    icone: 'schema',
    lies: ['outils/vlsm.html', 'outils/sous-reseau.html', 'outils/appartenance.html'],
    famille: 'conception',
    coque: 'empilee',
  },
  {
    fr: {
      chemin: 'outils/entrainement.html',
      titre: 'Entraînement et défi réseau',
      court: 'Entraînement',
      description:
        'Exercices corrigés bit à bit à l’infini : réseau, diffusion, masques, binaire, IPv6. Trois niveaux, score à partager.',
      badge: 'Révisions',
      etiquettes: ['Quiz', 'Bit à bit', 'Défi'],
      saisie: 'Niveau ou code de défi',
      resultat: 'Dix questions corrigées, bilan partageable',
    },
    en: {
      chemin: 'en/tools/subnetting-practice.html',
      titre: 'Subnetting practice and challenge',
      court: 'Practice',
      description:
        'Endless exercises corrected bit by bit: network, broadcast, masks, binary, IPv6. Three levels, a score to share.',
      badge: 'Exam prep',
      etiquettes: ['Quiz', 'Bit by bit', 'Challenge'],
      saisie: 'Level or challenge code',
      resultat: 'Ten corrected questions, shareable score',
    },
    icone: 'entrainement',
    lies: ['outils/sous-reseau.html', 'outils/convertisseur.html', 'outils/ipv6.html'],
    famille: 'conception',
    coque: 'empilee',
  },
  {
    fr: {
      chemin: 'outils/ipv6.html',
      titre: 'Calculateur IPv6',
      court: 'IPv6',
      description:
        'Forme compressée (RFC 5952) et étendue, préfixe, plage, type, découpage en sous-réseaux, MAC ↔ EUI-64.',
      badge: 'IPv6',
      etiquettes: ['RFC 5952', 'EUI-64', 'PTR'],
      saisie: 'Adresse IPv6, préfixe, MAC',
      resultat: 'Formes compressée et complète, type, sous-réseaux, EUI-64',
    },
    en: {
      chemin: 'en/tools/ipv6-calculator.html',
      titre: 'IPv6 calculator',
      court: 'IPv6',
      description: 'Compressed (RFC 5952) and expanded forms, prefix, range, type, subnet splitting, MAC ↔ EUI-64.',
      badge: 'IPv6',
      etiquettes: ['RFC 5952', 'EUI-64', 'PTR'],
      saisie: 'IPv6 address, prefix, MAC',
      resultat: 'Compressed and full forms, type, subnets, EUI-64',
    },
    icone: 'ipv6',
    lies: ['outils/convertisseur.html', 'outils/dns-lookup.html', 'outils/mon-ip.html'],
    famille: 'adressage',
    coque: 'cote',
  },
  {
    fr: {
      chemin: 'outils/appartenance.html',
      titre: 'Appartenance et chevauchement',
      court: 'Appartenance',
      description: 'Une adresse est-elle dans un réseau ? Quels réseaux d’une liste se chevauchent ?',
      badge: 'IPv4',
      etiquettes: ['CIDR', 'Plus long préfixe', 'Doublons'],
      saisie: 'Adresse et liste de réseaux',
      resultat: 'Réseau qui la contient, chevauchements',
    },
    en: {
      chemin: 'en/tools/ip-in-subnet-overlap.html',
      titre: 'IP in subnet and overlap checker',
      court: 'IP in subnet',
      description: 'Is an address inside a network? Which networks in a list overlap each other?',
      badge: 'IPv4',
      etiquettes: ['CIDR', 'Longest prefix match', 'Duplicates'],
      saisie: 'Address and network list',
      resultat: 'Matching network, overlaps',
    },
    icone: 'appartenance',
    lies: ['outils/agregation.html', 'outils/sous-reseau.html', 'outils/vlsm.html'],
    famille: 'adressage',
    coque: 'empilee',
  },
  {
    fr: {
      chemin: 'outils/agregation.html',
      titre: 'Agrégation de routes',
      court: 'Agrégation',
      description: 'Résumé de plusieurs préfixes IPv4 : blocs CIDR exacts et super-réseau minimal.',
      badge: 'IPv4',
      etiquettes: ['Supernet', 'Résumé', 'CIDR'],
      saisie: 'Liste de préfixes',
      resultat: 'Résumé exact, super-réseau',
    },
    en: {
      chemin: 'en/tools/route-summarization.html',
      titre: 'Route summarization',
      court: 'Summarization',
      description: 'Summarize several IPv4 prefixes: exact CIDR blocks and the smallest supernet.',
      badge: 'IPv4',
      etiquettes: ['Supernet', 'Summary route', 'CIDR'],
      saisie: 'List of prefixes',
      resultat: 'Exact summary, supernet',
    },
    icone: 'agregation',
    lies: ['outils/appartenance.html', 'outils/vlsm.html', 'outils/sous-reseau.html'],
    famille: 'adressage',
    coque: 'empilee',
  },
  {
    fr: {
      chemin: 'outils/mon-ip.html',
      titre: 'Mon adresse IP publique',
      court: 'Mon IP',
      description: 'Votre adresse IP publique IPv4 et IPv6, avec l’opérateur, l’ASN et la localisation approximative.',
      badge: 'IPv4 · IPv6',
      etiquettes: ['IP publique', 'FAI', 'ASN'],
      saisie: 'Rien à saisir',
      resultat: 'Adresses IPv4 et IPv6, opérateur',
      externe: 'Pour connaître votre adresse publique, cette page interroge ipify et ipwho.is.',
    },
    en: {
      chemin: 'en/tools/what-is-my-ip.html',
      titre: 'What is my public IP address',
      court: 'My IP',
      description: 'Your public IPv4 and IPv6 address, with your ISP, ASN and approximate location.',
      badge: 'IPv4 · IPv6',
      etiquettes: ['Public IP', 'ISP', 'ASN'],
      saisie: 'Nothing to type',
      resultat: 'IPv4 and IPv6 addresses, provider',
      externe: 'To find your public address, this page queries ipify and ipwho.is.',
    },
    icone: 'mon-ip',
    lies: ['outils/dns-lookup.html', 'outils/ipv6.html', 'outils/sous-reseau.html'],
    famille: 'diagnostic',
    coque: 'cote',
  },
  {
    fr: {
      chemin: 'outils/generateur-mot-de-passe.html',
      titre: 'Générateur de mots de passe',
      court: 'Mots de passe',
      description: 'Mots de passe et phrases secrètes aléatoires, entropie en bits et test de robustesse.',
      badge: 'Sécurité',
      etiquettes: ['Entropie', 'Phrase secrète', '100 % local'],
      saisie: 'Longueur et options',
      resultat: 'Mot de passe, phrase secrète, robustesse',
    },
    en: {
      chemin: 'en/tools/password-generator.html',
      titre: 'Password generator',
      court: 'Passwords',
      description: 'Random passwords and passphrases, entropy in bits and a password strength test.',
      badge: 'Security',
      etiquettes: ['Entropy', 'Passphrase', '100% local'],
      saisie: 'Length and options',
      resultat: 'Password, passphrase, strength',
    },
    icone: 'cadenas',
    lies: ['outils/dns-lookup.html', 'outils/mon-ip.html', 'outils/convertisseur.html'],
    famille: 'diagnostic',
    coque: 'cote',
  },
  {
    fr: {
      chemin: 'outils/dns-lookup.html',
      titre: 'Recherche DNS',
      court: 'DNS',
      description: 'Enregistrements A, AAAA, MX, TXT, NS, SOA, CAA et PTR d’un domaine, par DNS-over-HTTPS.',
      badge: 'DNS',
      etiquettes: ['MX', 'SPF · DMARC', 'PTR'],
      saisie: 'Nom de domaine ou adresse IP',
      resultat: 'Enregistrements A, AAAA, MX, TXT, NS, SOA, CAA',
      externe: 'Pour interroger le DNS, cette page envoie le nom recherché à Cloudflare ou à Google (DNS-over-HTTPS).',
    },
    en: {
      chemin: 'en/tools/dns-lookup.html',
      titre: 'DNS lookup',
      court: 'DNS',
      description: 'A, AAAA, MX, TXT, NS, SOA, CAA and PTR records of a domain, over DNS-over-HTTPS.',
      badge: 'DNS',
      etiquettes: ['MX', 'SPF · DMARC', 'PTR'],
      saisie: 'Domain name or IP address',
      resultat: 'A, AAAA, MX, TXT, NS, SOA, CAA records',
      externe: 'To query DNS, this page sends the name you look up to Cloudflare or Google (DNS-over-HTTPS).',
    },
    icone: 'dns',
    lies: ['outils/mon-ip.html', 'outils/ipv6.html', 'outils/generateur-mot-de-passe.html'],
    famille: 'diagnostic',
    coque: 'empilee',
  },
];

/**
 * Textes d'un guide dans une langue.
 * @typedef {object} TexteGuide
 * @property {string} chemin
 * @property {string} titre titre court, affiché dans le fil d'Ariane, les cartes et le pied de page
 * @property {string} description
 * @property {string} badge nature du guide sur sa carte
 */

/**
 * @typedef {object} FicheGuide cours et exercices corrigés (dossiers guides/ et en/guides/)
 * @property {TexteGuide} fr
 * @property {TexteGuide} en
 * @property {NomIcone} icone
 * @property {string[]} outils chemins français des outils mis en pratique, proposés en « Voir aussi » sous le
 *   guide ; chacun de ces outils renvoie à son tour vers le guide
 */

/**
 * Un guide vu dans une langue : ses textes, et les chemins de ses outils dans cette même langue.
 * @typedef {TexteGuide & { langue: Langue, icone: NomIcone, outils: string[] }} Guide
 */

/** @type {FicheGuide[]} Guides pédagogiques : ajouter ici chaque nouveau guide, dans les deux langues. */
const FICHES_GUIDES = [
  {
    fr: {
      chemin: 'guides/calculer-masque-vlsm-etape-par-etape.html',
      titre: 'Calculer un plan VLSM pas à pas',
      description:
        'Exercice corrigé : découper un /22 pour 4 services, tailles de blocs, masques, plages et pièges d’examen.',
      badge: 'Cours · exercices',
    },
    en: {
      chemin: 'en/guides/vlsm-subnetting-step-by-step.html',
      titre: 'VLSM subnetting step by step',
      description:
        'Worked example: split a /22 for 4 departments, with block sizes, masks, host ranges and exam pitfalls.',
      badge: 'Course · exercises',
    },
    icone: 'vlsm',
    outils: ['outils/vlsm.html', 'outils/sous-reseau.html', 'outils/agregation.html'],
  },
  {
    fr: {
      chemin: 'guides/comprendre-notation-cidr-et-sous-reseaux-ipv4.html',
      titre: 'Comprendre la notation CIDR',
      description: 'Tableau des préfixes /8 à /32, calcul mental du masque et de la plage d’hôtes, exercices corrigés.',
      badge: 'Cours · exercices',
    },
    en: {
      chemin: 'en/guides/cidr-notation-explained.html',
      titre: 'Understanding CIDR notation',
      description: 'Table of prefixes /8 to /32, mental math for the subnet mask and host range, worked exercises.',
      badge: 'Course · exercises',
    },
    icone: 'sous-reseau',
    outils: ['outils/sous-reseau.html', 'outils/appartenance.html', 'outils/convertisseur.html'],
  },
  {
    fr: {
      chemin: 'guides/ports-tcp-udp-essentiels.html',
      titre: 'Ports TCP et UDP essentiels',
      description:
        'Tableau filtrable des ports à connaître (HTTP, SSH, DNS, DHCP, BGP, SNMP, LDAP, RDP, WireGuard…), couche OSI et usage.',
      badge: 'Mémo · tableau',
    },
    en: {
      chemin: 'en/guides/common-tcp-udp-ports.html',
      titre: 'Common TCP and UDP ports',
      description:
        'Filterable table of the ports to know (HTTP, SSH, DNS, DHCP, BGP, SNMP, LDAP, RDP, WireGuard…), OSI layer and use.',
      badge: 'Cheat sheet · table',
    },
    icone: 'ports',
    outils: ['outils/dns-lookup.html', 'outils/mon-ip.html', 'outils/appartenance.html'],
  },
  {
    fr: {
      chemin: 'guides/adresses-ip-privees-et-reservees.html',
      titre: 'Adresses IP privées et réservées',
      description:
        'RFC 1918, CGNAT, APIPA, bouclage, multicast, TEST-NET, ULA et lien local : les plages IPv4 et IPv6 spéciales.',
      badge: 'Mémo · plages',
    },
    en: {
      chemin: 'en/guides/private-and-reserved-ip-addresses.html',
      titre: 'Private and reserved IP addresses',
      description:
        'RFC 1918, CGNAT, APIPA, loopback, multicast, TEST-NET, ULA and link-local: the special IPv4 and IPv6 ranges.',
      badge: 'Cheat sheet · ranges',
    },
    icone: 'adresses',
    outils: ['outils/appartenance.html', 'outils/sous-reseau.html', 'outils/ipv6.html'],
  },
];

/** @typedef {{ chemin: string, titre: string }} PageInfo */

/** Pages d'information liées depuis le pied de page de chaque page. @type {Record<Langue, PageInfo>[]} */
const FICHES_INFO = [
  { fr: { chemin: 'a-propos.html', titre: 'À propos' }, en: { chemin: 'en/about.html', titre: 'About' } },
  { fr: { chemin: 'contact.html', titre: 'Contact' }, en: { chemin: 'en/contact.html', titre: 'Contact' } },
  {
    fr: { chemin: 'mentions-legales.html', titre: 'Mentions légales' },
    en: { chemin: 'en/legal-notice.html', titre: 'Legal notice' },
  },
  {
    fr: { chemin: 'politique-confidentialite.html', titre: 'Politique de confidentialité' },
    en: { chemin: 'en/privacy-policy.html', titre: 'Privacy policy' },
  },
];

/**
 * Table de correspondance des routes : chaque page française et son équivalent anglais. Elle pilote le
 * sélecteur de langue, les balises hreflang et le sitemap ; les tests vérifient qu'elle est bijective.
 * @type {readonly Record<Langue, string>[]}
 */
export const ROUTES = [
  { fr: 'index.html', en: 'en/index.html' },
  ...FICHES_OUTILS.map((f) => ({ fr: f.fr.chemin, en: f.en.chemin })),
  ...FICHES_GUIDES.map((f) => ({ fr: f.fr.chemin, en: f.en.chemin })),
  ...FICHES_INFO.map((f) => ({ fr: f.fr.chemin, en: f.en.chemin })),
];

/**
 * Normalise un chemin pour comparer deux adresses de page : « / » et « /index.html », « /en/ » et « /en »,
 * ou « outils/vlsm » et « outils/vlsm.html » (GitHub Pages sert aussi les pages sans extension) ; la barre
 * initiale est ignorée.
 * @param {string} chemin
 */
export function normaliserChemin(chemin) {
  return chemin
    .split(/[?#]/)[0]
    .replace(/^\/+/, '')
    .replace(/index\.html$/, '')
    .replace(/\.html$/, '')
    .replace(/\/$/, '');
}

/**
 * Langue d'une page d'après son chemin : les pages anglaises sont sous /en/.
 * @param {string} chemin
 * @returns {Langue}
 */
export const langueDe = (chemin) => (/^en(\/|$)/.test(normaliserChemin(chemin)) ? 'en' : 'fr');

/**
 * Chemin de la même page dans une langue, ou undefined pour une page hors de la table (404).
 * @param {string} chemin chemin d'une page, dans l'une ou l'autre langue
 * @param {Langue} langue
 */
export function equivalent(chemin, langue) {
  const cle = normaliserChemin(chemin);
  return ROUTES.find((r) => normaliserChemin(r.fr) === cle || normaliserChemin(r.en) === cle)?.[langue];
}

/**
 * @param {Langue} langue
 * @param {string} cheminFr
 */
const traduireChemin = (langue, cheminFr) => /** @type {string} */ (equivalent(cheminFr, langue));

/**
 * Outils, guides et pages d'information d'une langue, calculés une fois : les comparaisons d'identité
 * (outil courant, guide courant) restent valables.
 * @param {Langue} langue
 */
function vue(langue) {
  /** @type {Outil[]} */
  const outils = FICHES_OUTILS.map((f) => ({
    ...f[langue],
    langue,
    icone: f.icone,
    lies: f.lies.map((c) => traduireChemin(langue, c)),
    famille: f.famille,
    coque: f.coque,
  }));
  /** @type {Guide[]} */
  const guides = FICHES_GUIDES.map((f) => ({
    ...f[langue],
    langue,
    icone: f.icone,
    outils: f.outils.map((c) => traduireChemin(langue, c)),
  }));
  return { outils, guides, info: FICHES_INFO.map((f) => f[langue]) };
}

const VUES = { fr: vue('fr'), en: vue('en') };

/** Outils d'une langue, dans l'ordre de la navigation. @param {Langue} langue */
export const outils = (langue) => VUES[langue].outils;

/** Guides d'une langue. @param {Langue} langue */
export const guides = (langue) => VUES[langue].guides;

/** Pages d'information d'une langue, liées depuis le pied de page. @param {Langue} langue */
export const pagesInfo = (langue) => VUES[langue].info;

/**
 * Conditions d'utilisation : section des mentions légales, liée à part dans le pied de page pour être trouvée sans
 * être une route (ni hreflang ni sitemap). @type {Record<Langue, PageInfo>}
 */
export const CONDITIONS = {
  fr: { chemin: 'mentions-legales.html#titre-cgu', titre: 'Conditions d’utilisation' },
  en: { chemin: 'en/legal-notice.html#titre-cgu', titre: 'Terms of use' },
};

/** Liens de la colonne « Informations » du pied : les pages d'information, conditions après les mentions. @param {Langue} langue */
export const liensPiedInfo = (langue) =>
  pagesInfo(langue).flatMap((p) =>
    p.chemin === CONDITIONS[langue].chemin.split('#')[0] ? [p, CONDITIONS[langue]] : [p],
  );

/** Outils, guides et pages d'information en français (langue par défaut). */
export const OUTILS = outils('fr');
export const GUIDES = guides('fr');
export const PAGES_INFO = pagesInfo('fr');

/**
 * Phrase du pied de page des pages qui n'interrogent aucun service externe.
 * @type {Record<Langue, string>}
 */
export const PIEDS_LOCAL = {
  fr: 'Tous les calculs sont faits dans votre navigateur : aucune valeur saisie n’est envoyée.',
  en: 'All calculations run in your browser: nothing you type is sent anywhere.',
};
export const PIED_LOCAL = PIEDS_LOCAL.fr;

/** Seconde phrase du pied de page, commune à toutes les pages. @type {Record<Langue, string>} */
export const PIEDS_HORS_LIGNE = {
  fr: 'Le site fonctionne aussi hors ligne après une première visite, et s’installe comme une application.',
  en: 'The site also works offline after a first visit, and can be installed as an app.',
};

/**
 * Outil servi à ce chemin (dans sa langue), s'il y en a un.
 * @param {string} chemin
 */
export function outilDe(chemin) {
  const cle = normaliserChemin(chemin);
  return outils(langueDe(chemin)).find((o) => normaliserChemin(o.chemin) === cle);
}

/**
 * Guide servi à ce chemin (dans sa langue), s'il y en a un.
 * @param {string} chemin
 */
export function guideDe(chemin) {
  const cle = normaliserChemin(chemin);
  return guides(langueDe(chemin)).find((g) => normaliserChemin(g.chemin) === cle);
}

/**
 * Guides qui mettent en pratique un outil (dans la langue de l'outil).
 * @param {string} chemin chemin de l'outil
 */
export function guidesDe(chemin) {
  const cle = normaliserChemin(chemin);
  return guides(langueDe(chemin)).filter((g) => g.outils.some((o) => normaliserChemin(o) === cle));
}
