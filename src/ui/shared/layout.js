/**
 * En-tête, navigation, pied de page et bascule de thème, communs à toutes les pages.
 * Chaque page contient <header id="entete"></header> et <footer id="pied"></footer>.
 */

import '../../styles/main.css';

const BASE = import.meta.env.BASE_URL;

/** Liens de navigation : ajouter ici chaque nouvel outil. */
export const OUTILS = [
  {
    chemin: 'outils/sous-reseau.html',
    titre: 'Calculateur de sous-réseau',
    description: 'Réseau, diffusion, plage d’hôtes, masque inversé et type d’une adresse IPv4.',
  },
  {
    chemin: 'outils/convertisseur.html',
    titre: 'Convertisseur',
    description: 'Décimal, binaire, hexadécimal ; masque ↔ préfixe CIDR ; adresse IPv4 en entier.',
  },
  {
    chemin: 'outils/vlsm.html',
    titre: 'Découpage VLSM',
    description: 'Répartition d’un réseau IPv4 en sous-réseaux de tailles variables, export CSV et Markdown.',
  },
  {
    chemin: 'outils/ipv6.html',
    titre: 'Calculateur IPv6',
    description: 'Forme compressée (RFC 5952) et étendue, préfixe, plage, type d’adresse, MAC ↔ EUI-64.',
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

/** Normalise un chemin pour comparer la page courante aux liens (« / » et « /index.html »). */
function normaliser(/** @type {string} */ chemin) {
  return chemin.replace(/index\.html$/, '');
}

function construireEntete() {
  const entete = document.getElementById('entete');
  if (!entete) return;

  const lienAccueil = creer('a', { href: BASE, class: 'logo' }, 'Outils réseau');
  const liste = creer('ul');
  const courant = normaliser(window.location.pathname);
  for (const outil of OUTILS) {
    const href = BASE + outil.chemin;
    const lien = creer('a', { href }, outil.titre);
    if (normaliser(href) === courant) lien.setAttribute('aria-current', 'page');
    const item = creer('li');
    item.append(lien);
    liste.append(item);
  }
  const nav = creer('nav', { 'aria-label': 'Outils' });
  nav.append(liste);

  entete.append(creer('a', { href: '#contenu', class: 'lien-evitement' }, 'Aller au contenu'), lienAccueil, nav);
  entete.append(boutonTheme());
}

/** Bouton qui alterne thème clair et sombre ; le choix est mémorisé. */
function boutonTheme() {
  const racine = document.documentElement;
  const bouton = creer('button', { type: 'button', class: 'bouton-theme' });
  const estSombre = () =>
    racine.dataset.theme
      ? racine.dataset.theme === 'sombre'
      : window.matchMedia('(prefers-color-scheme: dark)').matches;
  const actualiser = () => {
    const sombre = estSombre();
    bouton.textContent = sombre ? '☀ Thème clair' : '☾ Thème sombre';
    bouton.setAttribute('aria-pressed', String(sombre));
  };
  bouton.addEventListener('click', () => {
    const theme = estSombre() ? 'clair' : 'sombre';
    racine.dataset.theme = theme;
    try {
      localStorage.setItem('theme', theme);
    } catch {
      // Stockage indisponible (navigation privée stricte) : le thème vaut pour la page seulement.
    }
    actualiser();
  });
  actualiser();
  return bouton;
}

function construirePied() {
  const pied = document.getElementById('pied');
  if (!pied) return;
  pied.append(creer('p', {}, 'Tous les calculs sont faits dans votre navigateur : aucune donnée n’est envoyée.'));
}

construireEntete();
construirePied();
