/**
 * En-tête, navigation, pied de page et bascule de thème, communs à toutes les pages.
 * Chaque page contient <header id="entete"></header> et <footer id="pied"></footer>.
 */

import '../../styles/main.css';
import { icone } from './icones.js';

const BASE = import.meta.env.BASE_URL;

/**
 * @typedef {object} Outil
 * @property {string} chemin
 * @property {string} titre
 * @property {string} court libellé court de la barre de navigation horizontale
 * @property {string} description
 * @property {import('./icones.js').NomIcone} icone
 * @property {string} badge famille de l'outil, affichée en surtitre
 * @property {string[]} etiquettes notions couvertes, affichées sur la carte d'accueil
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
  },
  {
    chemin: 'outils/convertisseur.html',
    titre: 'Convertisseur',
    court: 'Convertisseur',
    description: 'Décimal, binaire, hexadécimal ; masque ↔ préfixe CIDR ; adresse IPv4 en entier.',
    icone: 'convertisseur',
    badge: 'Bases',
    etiquettes: ['Bin', 'Hex', 'Masques'],
  },
  {
    chemin: 'outils/vlsm.html',
    titre: 'Découpage VLSM',
    court: 'VLSM',
    description: 'Répartition d’un réseau IPv4 en sous-réseaux de tailles variables, export CSV et Markdown.',
    icone: 'vlsm',
    badge: 'IPv4',
    etiquettes: ['VLSM', 'RFC 3021', 'CSV'],
  },
  {
    chemin: 'outils/ipv6.html',
    titre: 'Calculateur IPv6',
    court: 'IPv6',
    description: 'Forme compressée (RFC 5952) et étendue, préfixe, plage, type d’adresse, MAC ↔ EUI-64.',
    icone: 'ipv6',
    badge: 'IPv6',
    etiquettes: ['RFC 5952', 'EUI-64', 'PTR'],
  },
  {
    chemin: 'outils/appartenance.html',
    titre: 'Appartenance et chevauchement',
    court: 'Appartenance',
    description: 'Une adresse est-elle dans un réseau ? Quels réseaux d’une liste se chevauchent ?',
    icone: 'appartenance',
    badge: 'IPv4',
    etiquettes: ['CIDR', 'Plus long préfixe', 'Doublons'],
  },
  {
    chemin: 'outils/agregation.html',
    titre: 'Agrégation de routes',
    court: 'Agrégation',
    description: 'Résumé de plusieurs préfixes IPv4 : blocs CIDR exacts et super-réseau minimal.',
    icone: 'agregation',
    badge: 'IPv4',
    etiquettes: ['Supernet', 'Résumé', 'CIDR'],
  },
  {
    chemin: 'outils/mon-ip.html',
    titre: 'Mon adresse IP publique',
    court: 'Mon IP',
    description: 'Votre adresse IP publique IPv4 et IPv6, avec l’opérateur, l’ASN et la localisation approximative.',
    icone: 'mon-ip',
    badge: 'IPv4 · IPv6',
    etiquettes: ['IP publique', 'FAI', 'ASN'],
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
  },
  {
    chemin: 'outils/dns-lookup.html',
    titre: 'Recherche DNS',
    court: 'DNS',
    description: 'Enregistrements A, AAAA, MX, TXT, NS, SOA, CAA et PTR d’un domaine, par DNS-over-HTTPS.',
    icone: 'dns',
    badge: 'DNS',
    etiquettes: ['MX', 'SPF · DMARC', 'PTR'],
    externe: 'Pour interroger le DNS, cette page envoie le nom recherché à Cloudflare ou à Google (DNS-over-HTTPS).',
  },
];

/**
 * Crée un élément avec ses attributs et son texte (jamais de HTML injecté).
 * @template {keyof HTMLElementTagNameMap} K
 * @param {K} balise
 * @param {Record<string, string>} [attributs]
 * @param {string} [texte]
 * @returns {HTMLElementTagNameMap[K]}
 */
export function creer(balise, attributs = {}, texte = '') {
  const el = document.createElement(balise);
  for (const [nom, valeur] of Object.entries(attributs)) el.setAttribute(nom, valeur);
  if (texte) el.textContent = texte;
  return el;
}

/** Vrai si l'utilisateur a demandé de réduire les animations. */
export const mouvementReduit = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Zone lue par les lecteurs d'écran pour les confirmations (copie…). */
const zoneAnnonce = creer('p', { class: 'visuellement-cache', 'aria-live': 'polite', role: 'status' });

/**
 * Annonce un message aux lecteurs d'écran sans l'afficher.
 * @param {string} message
 */
export function annoncer(message) {
  // Vider puis remplir au tour suivant : un message identique au précédent est ainsi relu.
  zoneAnnonce.textContent = '';
  setTimeout(() => {
    zoneAnnonce.textContent = message;
  }, 50);
}

/**
 * Normalise un chemin pour comparer la page courante aux liens : « / » et « /index.html »,
 * ou « outils/vlsm » et « outils/vlsm.html » (GitHub Pages sert aussi les pages sans extension).
 */
function normaliser(/** @type {string} */ chemin) {
  return chemin.replace(/index\.html$/, '').replace(/\.html$/, '');
}

const courant = normaliser(window.location.pathname);
const outilCourant = OUTILS.find((o) => normaliser(BASE + o.chemin) === courant);

function construireEntete() {
  const entete = document.getElementById('entete');
  if (!entete) return;

  const lienAccueil = creer('a', { href: BASE, class: 'logo' });
  lienAccueil.append(icone('logo', 'icone logo-icone'), creer('span', {}, 'Outils réseau'));

  const liste = creer('ul');
  for (const outil of OUTILS) {
    const href = BASE + outil.chemin;
    const lien = creer('a', { href });
    // Libellé court dans la barre horizontale, titre complet dans le menu déroulant (voir main.css).
    lien.append(
      icone(outil.icone),
      creer('span', { class: 'libelle-court' }, outil.court),
      creer('span', { class: 'libelle-long' }, outil.titre),
    );
    if (outil === outilCourant) lien.setAttribute('aria-current', 'page');
    const item = creer('li');
    item.append(lien);
    liste.append(item);
  }
  const nav = creer('nav', { id: 'navigation', 'aria-label': 'Outils' });
  nav.append(liste);

  entete.append(
    creer('a', { href: '#contenu', class: 'lien-evitement' }, 'Aller au contenu'),
    lienAccueil,
    boutonMenu(entete, nav),
    nav,
    boutonTheme(),
    zoneAnnonce,
  );
}

/**
 * Bouton « menu » affiché sur mobile : ouvre et ferme la navigation.
 * @param {HTMLElement} entete
 * @param {HTMLElement} nav
 */
function boutonMenu(entete, nav) {
  const bouton = creer('button', {
    type: 'button',
    class: 'bouton-icone bouton-menu',
    'aria-controls': nav.id,
    'aria-expanded': 'false',
    'aria-label': 'Menu des outils',
  });
  bouton.append(icone('menu', 'icone icone-ouvrir'), icone('fermer', 'icone icone-fermer'));
  const basculer = (/** @type {boolean} */ ouvert) => {
    bouton.setAttribute('aria-expanded', String(ouvert));
    entete.classList.toggle('menu-ouvert', ouvert);
  };
  bouton.addEventListener('click', () => basculer(bouton.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && entete.classList.contains('menu-ouvert')) {
      basculer(false);
      bouton.focus();
    }
  });
  return bouton;
}

/** Bouton qui alterne thème clair et sombre ; le choix est mémorisé. */
function boutonTheme() {
  const racine = document.documentElement;
  const bouton = creer('button', { type: 'button', class: 'bouton-icone bouton-theme' });
  bouton.append(icone('lune', 'icone icone-lune'), icone('soleil', 'icone icone-soleil'));
  const estSombre = () =>
    racine.dataset.theme
      ? racine.dataset.theme === 'sombre'
      : window.matchMedia('(prefers-color-scheme: dark)').matches;
  const actualiser = () => {
    // Le bouton est un interrupteur « thème sombre » : aria-pressed indique s'il est actif.
    bouton.setAttribute('aria-label', 'Thème sombre');
    bouton.setAttribute('aria-pressed', String(estSombre()));
    bouton.title = estSombre() ? 'Passer au thème clair' : 'Passer au thème sombre';
  };
  const appliquer = (/** @type {string} */ theme) => {
    racine.dataset.theme = theme;
    try {
      localStorage.setItem('theme', theme);
    } catch {
      // Stockage indisponible (navigation privée stricte) : le thème vaut pour la page seulement.
    }
    actualiser();
  };

  bouton.addEventListener('click', () => {
    const theme = estSombre() ? 'clair' : 'sombre';
    if (mouvementReduit()) {
      appliquer(theme);
      return;
    }
    if (!document.startViewTransition) {
      // Repli : fondu des couleurs le temps du changement.
      racine.classList.add('theme-en-transition');
      appliquer(theme);
      setTimeout(() => racine.classList.remove('theme-en-transition'), 400);
      return;
    }
    // Le nouveau thème se dévoile en cercle depuis le bouton (voir ::view-transition-new dans main.css).
    const { left, top, width, height } = bouton.getBoundingClientRect();
    racine.style.setProperty('--vt-x', `${left + width / 2}px`);
    racine.style.setProperty('--vt-y', `${top + height / 2}px`);
    document.startViewTransition(() => appliquer(theme));
  });
  // Sans thème mémorisé, la page suit le système : s'il change (passage automatique au sombre le
  // soir), l'état annoncé du bouton et son infobulle doivent suivre.
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', actualiser);
  actualiser();
  return bouton;
}

/** Ajoute l'icône de l'outil devant le titre de la page. */
function decorerTitre() {
  const titre = document.querySelector('main h1');
  if (!titre || !outilCourant) return;
  const pastille = creer('span', { class: 'titre-icone', 'aria-hidden': 'true' });
  pastille.append(icone(outilCourant.icone));
  const surtitre = creer('span', { class: 'surtitre' }, outilCourant.badge);
  titre.prepend(pastille);
  titre.before(surtitre);
}

function construirePied() {
  const pied = document.getElementById('pied');
  if (!pied) return;
  pied.append(
    creer(
      'p',
      {},
      outilCourant?.externe ?? 'Tous les calculs sont faits dans votre navigateur : aucune donnée n’est envoyée.',
    ),
    creer(
      'p',
      {},
      'Le site fonctionne aussi hors ligne après une première visite, et s’installe comme une application.',
    ),
    liensInfo(),
  );
}

/** Pages d'information liées depuis le pied de page de chaque page. */
export const PAGES_INFO = [
  { chemin: 'a-propos.html', titre: 'À propos' },
  { chemin: 'contact.html', titre: 'Contact' },
  { chemin: 'mentions-legales.html', titre: 'Mentions légales' },
  { chemin: 'politique-confidentialite.html', titre: 'Politique de confidentialité' },
];

/** Liens du pied de page vers les pages d'information ; la page courante est marquée aria-current. */
function liensInfo() {
  const liste = creer('ul');
  for (const { chemin, titre } of PAGES_INFO) {
    const href = BASE + chemin;
    const lien = creer('a', { href }, titre);
    if (normaliser(href) === courant) lien.setAttribute('aria-current', 'page');
    const item = creer('li');
    item.append(lien);
    liste.append(item);
  }
  const nav = creer('nav', { class: 'liens-pied', 'aria-label': 'Informations sur le site' });
  nav.append(liste);
  return nav;
}

/**
 * Mode hors ligne : enregistre le service worker généré par vite-plugin-pwa (build seulement),
 * qui met tout le site en cache. La page n'en dépend pas : un échec d'enregistrement est sans effet.
 */
function enregistrerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const enregistrer = async () => {
    try {
      const enregistrement = await navigator.serviceWorker.register(`${BASE}sw.js`, { scope: BASE });
      // Application installée restée ouverte : cherche une nouvelle version à chaque retour au premier
      // plan. Elle s'installe en arrière-plan et sert à la page suivante, sans recharger celle-ci.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && navigator.onLine) enregistrement.update().catch(() => {});
      });
    } catch {
      // Service worker refusé (navigation privée, réglages) : le site marche, sans hors ligne.
    }
  };
  if (document.readyState === 'complete') enregistrer();
  else window.addEventListener('load', enregistrer);
}

construireEntete();
decorerTitre();
construirePied();
enregistrerServiceWorker();
