/**
 * Accueil : compteurs des chiffres clés, aperçu en direct du calculateur de sous-réseau, mot géant qui
 * glisse au défilement quand le navigateur n'a pas les animations liées au défilement (CSS).
 * Le contenu est déjà dans le HTML (build/gabarit.js) : ce script ne fait que l'animer et le recalculer.
 */
import './commun.js';
import { mouvementReduit } from '../components/ui/dom.js';
import { annonceDifferee, element, gestionSaisie } from '../components/ui/resultats.js';
import { valeursApercu } from '../core/apercu.js';
import { locale } from '../i18n/index.js';

/** Durée du décompte des chiffres clés, en millisecondes. */
const DUREE_COMPTEUR = 900;

/** Décélération forte (équivalent de --ease-out) : le chiffre file puis se pose. */
const decelerer = (/** @type {number} */ t) => 1 - (1 - t) ** 4;

/**
 * Fait défiler un chiffre de 0 à sa valeur. Le texte final est celui du HTML : seule l'animation
 * écrit des valeurs intermédiaires, et un lecteur d'écran ne lit que la valeur (aria-hidden pendant le décompte).
 * @param {HTMLDataElement} chiffre
 */
function decompter(chiffre) {
  const cible = Number(chiffre.value);
  const final = chiffre.textContent;
  const formateur = new Intl.NumberFormat(locale());
  const debut = performance.now();
  chiffre.setAttribute('aria-hidden', 'true');
  const image = (/** @type {number} */ maintenant) => {
    const t = Math.min((maintenant - debut) / DUREE_COMPTEUR, 1);
    chiffre.textContent = t < 1 ? formateur.format(Math.round(cible * decelerer(t))) : final;
    if (t < 1) requestAnimationFrame(image);
    else chiffre.removeAttribute('aria-hidden');
  };
  requestAnimationFrame(image);
}

/** Lance chaque compteur la première fois qu'il entre à l'écran. */
function brancherCompteurs() {
  if (mouvementReduit() || !('IntersectionObserver' in window)) return;
  const observateur = new IntersectionObserver(
    (entrees) => {
      for (const entree of entrees) {
        if (!entree.isIntersecting || !(entree.target instanceof HTMLDataElement)) continue;
        observateur.unobserve(entree.target);
        decompter(entree.target);
      }
    },
    { threshold: 0.6 },
  );
  for (const chiffre of document.querySelectorAll('.chiffre-valeur')) observateur.observe(chiffre);
}

/** Aperçu en direct : les valeurs du sous-réseau suivent la frappe ; le lien ouvre l'outil complet. */
function brancherApercu() {
  const champ = element('apercu-ip', HTMLInputElement);
  const resultat = element('apercu-resultat', HTMLElement);
  const lien = element('apercu-lien', HTMLAnchorElement);
  const executer = gestionSaisie(champ, element('apercu-erreur', HTMLElement), resultat);
  const annonce = annonceDifferee();
  const lignes = Array.from(resultat.querySelectorAll('div'), (ligne) => ({
    libelle: ligne.querySelector('dt')?.textContent ?? '',
    valeur: ligne.querySelector('dd'),
  }));
  const calculer = () => {
    annonce.annuler();
    executer(() => {
      const valeurs = Object.fromEntries(valeursApercu(champ.value, locale()));
      for (const { valeur } of lignes) {
        if (valeur) valeur.textContent = valeurs[valeur.dataset.cle ?? ''] ?? '';
      }
      const adresse = new URL(lien.href);
      adresse.searchParams.set('ip', champ.value.trim());
      lien.href = adresse.pathname + adresse.search;
      // Annonce après une pause dans la frappe : « Réseau 192.168.1.0/24 ; Masque … ».
      annonce.programmer(resume());
    });
    if (resultat.hidden) annonce.invalider();
  };
  const resume = () => lignes.map(({ libelle, valeur }) => `${libelle} ${valeur?.textContent}`).join(' ; ');
  annonce.programmer(resume());
  champ.addEventListener('input', calculer);
  // Entrée dans le champ : la page reste en place, l'aperçu est déjà à jour.
  element('apercu', HTMLFormElement).addEventListener('submit', (evenement) => evenement.preventDefault());
}

/**
 * Mot géant de la scène : sans animation liée au défilement (CSS animation-timeline), il glisse en
 * transform selon le défilement, une fois par image au plus.
 */
function brancherFond() {
  const fond = document.querySelector('.scene-fond');
  if (!(fond instanceof HTMLElement) || mouvementReduit() || CSS.supports('animation-timeline: view()')) return;
  let attente = false;
  const placer = () => {
    attente = false;
    const decalage = Math.min(window.scrollY, window.innerHeight) * 0.25;
    fond.style.transform = `translate3d(${-decalage}px, 0, 0)`;
  };
  window.addEventListener(
    'scroll',
    () => {
      if (attente) return;
      attente = true;
      requestAnimationFrame(placer);
    },
    { passive: true },
  );
}

brancherCompteurs();
brancherApercu();
brancherFond();
