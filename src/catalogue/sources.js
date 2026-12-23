/**
 * Textes de référence de chaque outil et fichier de tests qui couvre ses calculs, affichés sous le guide
 * (src/layouts/fiabilite.js). Les titres des RFC sont ceux de rfc-editor.org.
 */

/** @typedef {import('../i18n/index.js').Langue} Langue */

/**
 * @typedef {object} Source
 * @property {string} nom
 * @property {string} url
 * @property {Record<Langue, string>} objet ce que le texte définit
 */

/**
 * @param {number} numero
 * @param {string} fr
 * @param {string} en
 * @returns {Source}
 */
const rfc = (numero, fr, en) => ({
  nom: `RFC ${numero}`,
  url: `https://www.rfc-editor.org/rfc/rfc${numero}`,
  objet: { fr, en },
});

const CIDR = rfc(4632, 'notation CIDR et agrégation des routes', 'CIDR notation and route aggregation');
const LIAISON_31 = rfc(3021, 'préfixes /31 sur les liaisons point à point', '/31 prefixes on point-to-point links');
const PRIVEES = rfc(1918, 'plages d’adresses IPv4 privées', 'private IPv4 address ranges');
const CGNAT = rfc(6598, 'plage partagée 100.64.0.0/10 des opérateurs', 'shared range 100.64.0.0/10 for providers');
const TEXTE_IPV6 = rfc(5952, 'écriture compressée des adresses IPv6', 'compressed text form of IPv6 addresses');

/**
 * Par chemin français de l'outil.
 * @type {Record<string, { tests: string, sources: Source[] }>}
 */
export const FIABILITE = {
  'outils/sous-reseau.html': { tests: 'ipv4.test.js', sources: [CIDR, LIAISON_31, PRIVEES] },
  'outils/convertisseur.html': {
    tests: 'conversion.test.js',
    sources: [CIDR, rfc(791, 'format de l’adresse IPv4 sur 32 bits', 'format of the 32-bit IPv4 address')],
  },
  'outils/vlsm.html': {
    tests: 'vlsm.test.js',
    sources: [CIDR, rfc(1878, 'table des masques de longueur variable', 'variable-length subnet table'), LIAISON_31],
  },
  'outils/schema-reseau.html': {
    tests: 'schema-reseau.test.js',
    sources: [
      {
        nom: 'IEEE 802.1Q',
        url: 'https://standards.ieee.org/ieee/802.1Q/10323/',
        objet: { fr: 'étiquetage des trames et numéros de VLAN', en: 'frame tagging and VLAN identifiers' },
      },
      PRIVEES,
      CIDR,
    ],
  },
  'outils/entrainement.html': { tests: 'entrainement.test.js', sources: [CIDR, LIAISON_31, TEXTE_IPV6] },
  'outils/ipv6.html': {
    tests: 'ipv6.test.js',
    sources: [
      rfc(4291, 'architecture et types d’adresses IPv6', 'IPv6 addressing architecture and address types'),
      TEXTE_IPV6,
      rfc(6177, 'taille des préfixes attribués aux sites', 'size of the prefixes assigned to end sites'),
      rfc(6164, 'préfixes /127 entre routeurs', '/127 prefixes between routers'),
    ],
  },
  'outils/appartenance.html': { tests: 'appartenance.test.js', sources: [CIDR, PRIVEES] },
  'outils/agregation.html': { tests: 'agregation.test.js', sources: [CIDR] },
  'outils/mon-ip.html': { tests: 'mon-ip.test.js', sources: [PRIVEES, CGNAT] },
  'outils/generateur-mot-de-passe.html': {
    tests: 'mot-de-passe.test.js',
    sources: [
      {
        nom: 'CNIL',
        url: 'https://www.cnil.fr/fr/mots-de-passe-recommandations-pour-maitriser-sa-securite',
        objet: { fr: 'seuils de 50 et 80 bits d’entropie', en: '50-bit and 80-bit entropy thresholds (in French)' },
      },
      {
        nom: 'ANSSI',
        url: 'https://cyber.gouv.fr/publications/recommandations-relatives-lauthentification-multifacteur-et-aux-mots-de-passe',
        objet: {
          fr: 'authentification multifacteur et mots de passe',
          en: 'multi-factor authentication and passwords (in French)',
        },
      },
      {
        nom: 'NIST SP 800-63B',
        url: 'https://pages.nist.gov/800-63-4/sp800-63b.html',
        objet: {
          fr: 'règles d’authentification du gouvernement américain (en anglais)',
          en: 'authentication rules of the US government',
        },
      },
      {
        nom: 'NSA',
        url: 'https://www.nsa.gov/Press-Room/News-Highlights/Article/Article/2938313/nsa-publishes-best-practices-for-selecting-cisco-password-types/',
        objet: { fr: 'types de mots de passe Cisco (en anglais)', en: 'Cisco password types' },
      },
    ],
  },
  'outils/dns-lookup.html': {
    tests: 'dns.test.js',
    sources: [
      rfc(1035, 'fonctionnement du DNS et types d’enregistrements', 'how DNS works and record types'),
      rfc(2308, 'mise en cache des réponses négatives', 'caching of negative answers'),
      rfc(7208, 'SPF : un seul enregistrement, 10 recherches au plus', 'SPF: a single record, 10 lookups at most'),
      rfc(8484, 'DNS-over-HTTPS', 'DNS over HTTPS'),
    ],
  },
};
