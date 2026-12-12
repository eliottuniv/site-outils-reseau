/**
 * Catalogue du site : outils et pages d'information, avec leurs titres et descriptions.
 * Données pures, sans DOM : lues par la navigation (src/ui/shared/layout.js) et par le build, qui écrit
 * l'en-tête, le pied de page, le fil d'Ariane et les cartes de l'accueil directement dans le HTML
 * (scripts/gabarit.js) : le contenu et les liens sont lisibles sans JavaScript, par les moteurs aussi.
 */

/** Nom du site, affiché dans le logo et repris par le référencement. */
export const NOM_SITE = 'Outils réseau';

/**
 * @typedef {object} Outil
 * @property {string} chemin
 * @property {string} titre
 * @property {string} court libellé court de la barre de navigation horizontale
 * @property {string} description
 * @property {import('../ui/shared/icones.js').NomIcone} icone
 * @property {string} badge famille de l'outil, affichée en surtitre
 * @property {string[]} etiquettes notions couvertes, affichées sur la carte d'accueil
 * @property {string[]} lies chemins des outils proposés en « Voir aussi » sous l'outil
 * @property {string} [externe] l'outil interroge un service externe : phrase qui le signale dans le pied de page
 */

/** @type {Outil[]} Liens de navigation : ajouter ici chaque nouvel outil. */
export const OUTILS = [
  {
    chemin: 'outils/sous-reseau.html',
    titre: 'Calculateur de sous-réseau',
    court: 'Sous-réseau',
    description: 'Réseau, diffusion, plage d’hôtes, masque inversé et type d’une adresse IPv4.',
    icone: 'sous-reseau',
    badge: 'IPv4',
    etiquettes: ['CIDR', 'Wildcard', 'Binaire'],
    lies: ['outils/vlsm.html', 'outils/convertisseur.html', 'outils/appartenance.html'],
  },
  {
    chemin: 'outils/convertisseur.html',
    titre: 'Convertisseur',
    court: 'Convertisseur',
    description: 'Décimal, binaire, hexadécimal ; masque ↔ préfixe CIDR ; adresse IPv4 en entier.',
    icone: 'convertisseur',
    badge: 'Bases',
    etiquettes: ['Bin', 'Hex', 'Masques'],
    lies: ['outils/sous-reseau.html', 'outils/ipv6.html', 'outils/vlsm.html'],
  },
  {
    chemin: 'outils/vlsm.html',
    titre: 'Découpage VLSM',
    court: 'VLSM',
    description: 'Répartition d’un réseau IPv4 en sous-réseaux de tailles variables, export CSV et Markdown.',
    icone: 'vlsm',
    badge: 'IPv4',
    etiquettes: ['VLSM', 'RFC 3021', 'CSV'],
    lies: ['outils/sous-reseau.html', 'outils/agregation.html', 'outils/appartenance.html'],
  },
  {
    chemin: 'outils/ipv6.html',
    titre: 'Calculateur IPv6',
    court: 'IPv6',
    description: 'Forme compressée (RFC 5952) et étendue, préfixe, plage, type d’adresse, MAC ↔ EUI-64.',
    icone: 'ipv6',
    badge: 'IPv6',
    etiquettes: ['RFC 5952', 'EUI-64', 'PTR'],
    lies: ['outils/convertisseur.html', 'outils/dns-lookup.html', 'outils/mon-ip.html'],
  },
  {
    chemin: 'outils/appartenance.html',
    titre: 'Appartenance et chevauchement',
    court: 'Appartenance',
    description: 'Une adresse est-elle dans un réseau ? Quels réseaux d’une liste se chevauchent ?',
    icone: 'appartenance',
    badge: 'IPv4',
    etiquettes: ['CIDR', 'Plus long préfixe', 'Doublons'],
    lies: ['outils/agregation.html', 'outils/sous-reseau.html', 'outils/vlsm.html'],
  },
  {
    chemin: 'outils/agregation.html',
    titre: 'Agrégation de routes',
    court: 'Agrégation',
    description: 'Résumé de plusieurs préfixes IPv4 : blocs CIDR exacts et super-réseau minimal.',
    icone: 'agregation',
    badge: 'IPv4',
    etiquettes: ['Supernet', 'Résumé', 'CIDR'],
    lies: ['outils/appartenance.html', 'outils/vlsm.html', 'outils/sous-reseau.html'],
  },
  {
    chemin: 'outils/mon-ip.html',
    titre: 'Mon adresse IP publique',
    court: 'Mon IP',
    description: 'Votre adresse IP publique IPv4 et IPv6, avec l’opérateur, l’ASN et la localisation approximative.',
    icone: 'mon-ip',
    badge: 'IPv4 · IPv6',
    etiquettes: ['IP publique', 'FAI', 'ASN'],
    lies: ['outils/dns-lookup.html', 'outils/ipv6.html', 'outils/sous-reseau.html'],
    externe: 'Pour connaître votre adresse publique, cette page interroge ipify et ipwho.is.',
  },
  {
    chemin: 'outils/generateur-mot-de-passe.html',
    titre: 'Générateur de mots de passe',
    court: 'Mots de passe',
    description: 'Mots de passe et phrases secrètes aléatoires, entropie en bits et test de robustesse.',
    icone: 'cadenas',
    badge: 'Sécurité',
    etiquettes: ['Entropie', 'Phrase secrète', '100 % local'],
    lies: ['outils/dns-lookup.html', 'outils/mon-ip.html', 'outils/convertisseur.html'],
  },
  {
    chemin: 'outils/dns-lookup.html',
    titre: 'Recherche DNS',
    court: 'DNS',
    description: 'Enregistrements A, AAAA, MX, TXT, NS, SOA, CAA et PTR d’un domaine, par DNS-over-HTTPS.',
    icone: 'dns',
    badge: 'DNS',
    etiquettes: ['MX', 'SPF · DMARC', 'PTR'],
    lies: ['outils/mon-ip.html', 'outils/ipv6.html', 'outils/generateur-mot-de-passe.html'],
    externe: 'Pour interroger le DNS, cette page envoie le nom recherché à Cloudflare ou à Google (DNS-over-HTTPS).',
  },
];

/** Pages d'information liées depuis le pied de page de chaque page. */
export const PAGES_INFO = [
  { chemin: 'a-propos.html', titre: 'À propos' },
  { chemin: 'contact.html', titre: 'Contact' },
  { chemin: 'mentions-legales.html', titre: 'Mentions légales' },
  { chemin: 'politique-confidentialite.html', titre: 'Politique de confidentialité' },
];

/** Phrase du pied de page des pages qui n'interrogent aucun service externe. */
export const PIED_LOCAL = 'Tous les calculs sont faits dans votre navigateur : aucune valeur saisie n’est envoyée.';

/** Seconde phrase du pied de page, commune à toutes les pages. */
export const PIED_HORS_LIGNE =
  'Le site fonctionne aussi hors ligne après une première visite, et s’installe comme une application.';

/**
 * Normalise un chemin pour comparer deux adresses de page : « / » et « /index.html », ou « outils/vlsm »
 * et « outils/vlsm.html » (GitHub Pages sert aussi les pages sans extension) ; la barre initiale est ignorée.
 * @param {string} chemin
 */
export function normaliserChemin(chemin) {
  return chemin
    .split(/[?#]/)[0]
    .replace(/^\/+/, '')
    .replace(/index\.html$/, '')
    .replace(/\.html$/, '');
}

/**
 * Outil servi à ce chemin, s'il y en a un.
 * @param {string} chemin
 */
export function outilDe(chemin) {
  const cle = normaliserChemin(chemin);
  return OUTILS.find((o) => normaliserChemin(o.chemin) === cle);
}
