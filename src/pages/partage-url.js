/**
 * Synchronisation des champs d'un outil avec l'URL, pour partager un résultat par simple lien.
 * Au chargement, les paramètres de l'URL pré-remplissent les champs ; à chaque saisie, l'URL est
 * mise à jour (sans nouvelle entrée d'historique). Un bouton « Copier le lien » est ajouté sous le titre.
 */

import { creer } from '../components/ui/dom.js';
import { boutonCopier } from '../components/ui/resultats.js';
import { ErreurSaisie } from '../core/ipv4/index.js';
import { COCHE, ecrireEtat, lireEtat } from '../core/partage.js';
import { textes } from '../i18n/partage.js';

/** @typedef {HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement} Champ */

/**
 * Délai avant de réécrire l'URL : les navigateurs limitent le nombre d'appels à
 * history.replaceState (Safari lève une erreur au-delà d'une centaine en 30 s).
 */
const DELAI_URL = 300;

const estCase = (/** @type {Champ} */ c) => c instanceof HTMLInputElement && c.type === 'checkbox';
const valeurDe = (/** @type {Champ} */ c) =>
  estCase(c) ? (/** @type {HTMLInputElement} */ (c).checked ? COCHE : '') : c.value;
/** Valeur par défaut : pour une liste, l'option marquée « selected » dans le HTML, sinon la première. */
const defautDe = (/** @type {Champ} */ c) => {
  if (c instanceof HTMLSelectElement)
    return ([...c.options].find((o) => o.defaultSelected) ?? c.options[0])?.value ?? '';
  return estCase(c) ? (/** @type {HTMLInputElement} */ (c).defaultChecked ? COCHE : '') : c.defaultValue;
};

/**
 * Relie des champs à l'URL. À appeler avant le premier calcul de la page, pour que celui-ci
 * porte déjà sur les valeurs partagées.
 *
 * Un « groupe » réunit des champs synchronisés entre eux (ex. décimal, binaire, hexadécimal) :
 * seul le dernier modifié est écrit dans l'URL, et seul le premier présent dans l'URL est restauré.
 * @param {[string, Champ][]} liste paires clé dans l'URL → champ, dans l'ordre voulu dans l'URL
 * @param {{ groupes?: string[][], aide?: string, bouton?: string }} [options] aide : texte affiché à côté
 *   du bouton de copie du lien ; bouton : texte de ce bouton
 * @returns {{ restaures: Set<string>, synchroniser: () => void, lien: () => string }} clés restaurées
 *   depuis l'URL ; fonction qui réécrit l'URL tout de suite (sans attendre la fin de la frappe) ; lien
 *   à partager, construit à partir des champs (lève ErreurSaisie si la saisie est trop longue)
 */
export function partagerParURL(
  liste,
  { groupes = [], aide = textes().lienConserveSaisies, bouton = textes().copierLien } = {},
) {
  const champs = new Map(liste);
  const cles = [...champs.keys()];
  const defauts = new Map(liste.map(([cle, champ]) => [cle, defautDe(champ)]));
  // Dans un groupe, seul le premier champ a une valeur par défaut : un autre champ source est
  // toujours écrit, même vide, sinon le lien rétablirait la valeur par défaut du premier.
  for (const groupe of groupes) for (const cle of groupe.slice(1)) defauts.delete(cle);
  /** Pour chaque groupe, la clé de son champ « source ». */
  const sources = groupes.map((groupe) => groupe[0]);

  // --- Restauration ---
  const etat = lireEtat(window.location.search, cles);
  /** @type {Set<string>} */
  const restaures = new Set();
  for (const [cle, valeur] of etat) {
    const g = groupes.findIndex((groupe) => groupe.includes(cle));
    if (g !== -1) {
      if (groupes[g].some((autre) => restaures.has(autre))) continue;
      sources[g] = cle;
    }
    const champ = /** @type {Champ} */ (champs.get(cle));
    if (estCase(champ)) /** @type {HTMLInputElement} */ (champ).checked = valeur === COCHE;
    else if (champ instanceof HTMLSelectElement && ![...champ.options].some((o) => o.value === valeur)) continue;
    else champ.value = valeur;
    restaures.add(cle);
  }

  // --- Écriture ---
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let minuteur;
  /**
   * URL correspondant aux valeurs actuelles des champs.
   * @throws {ErreurSaisie} si la saisie est trop longue pour tenir dans un lien
   */
  const urlActuelle = () => {
    const paires = /** @type {[string, string][]} */ (
      cles
        .filter((cle) => {
          const g = groupes.findIndex((groupe) => groupe.includes(cle));
          return g === -1 || sources[g] === cle;
        })
        .map((cle) => [cle, valeurDe(/** @type {Champ} */ (champs.get(cle)))])
    );
    const url = new URL(window.location.href);
    url.search = ecrireEtat(paires, defauts);
    return url;
  };

  const reecrireURL = () => {
    clearTimeout(minuteur);
    let url;
    try {
      url = urlActuelle();
    } catch (erreur) {
      if (!(erreur instanceof ErreurSaisie)) throw erreur;
      // Trop long pour un lien : l'URL ne porte plus aucun état, plutôt qu'un état périmé.
      url = new URL(window.location.href);
      url.search = '';
    }
    if (url.href === window.location.href) return;
    try {
      window.history.replaceState(window.history.state, '', url);
    } catch {
      // Limite d'appels atteinte : l'URL sera réécrite à la prochaine saisie.
    }
  };

  const mettreAJour = () => {
    clearTimeout(minuteur);
    minuteur = setTimeout(reecrireURL, DELAI_URL);
  };
  // Départ de la page juste après une frappe : l'URL est réécrite tout de suite, pour qu'un retour
  // par « Précédent » (cache de navigation) ou un favori corresponde aux champs.
  window.addEventListener('pagehide', reecrireURL);

  for (const [cle, champ] of liste) {
    champ.addEventListener(estCase(champ) ? 'change' : 'input', () => {
      const g = groupes.findIndex((groupe) => groupe.includes(cle));
      if (g !== -1) sources[g] = cle;
      mettreAJour();
    });
  }

  const lien = () => {
    const url = urlActuelle();
    url.hash = ''; // pas d'ancre (#contenu du lien d'évitement) dans le lien partagé
    return url.href;
  };
  ajouterBoutonPartage(lien, aide, bouton);
  return { restaures, synchroniser: reecrireURL, lien };
}

/**
 * Bouton « Copier le lien », placé sous le titre de la page. Le lien est construit au moment
 * du clic à partir des champs : il est juste même si l'URL n'a pas encore été réécrite.
 * Si la saisie est trop longue pour un lien, la copie échoue avec un message explicite.
 * @param {() => string} url
 * @param {string} aide
 * @param {string} texte texte du bouton
 */
function ajouterBoutonPartage(url, aide, texte) {
  const titre = document.querySelector('main h1');
  if (!titre) return;
  const bouton = boutonCopier(url, textes().lienVersResultat, texte);
  bouton.setAttribute('aria-describedby', 'aide-partage');
  const zone = creer('div', { class: 'partage' });
  zone.append(bouton, creer('span', { class: 'aide', id: 'aide-partage' }, aide));
  // Le build a réservé la place du bloc sous le titre (src/layouts/reserves.js) : la page ne bouge pas.
  const reserve = document.querySelector('.partage[data-reserve]');
  if (reserve) reserve.replaceWith(zone);
  else titre.after(zone);
}
