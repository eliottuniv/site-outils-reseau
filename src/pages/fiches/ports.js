/**
 * Guide des ports : filtre instantané du tableau, par recherche libre, transport et catégorie.
 * Le tableau est écrit dans la page : sans JavaScript, il reste entier et lisible.
 */

import '../commun.js';
import { element } from '../../components/ui/resultats.js';
import { compteLignes, correspond, lirePlages, normaliser } from '../../core/ports.js';

/** @typedef {import('../../core/ports.js').EntreePort} EntreePort */

const filtres = element('filtres', HTMLFormElement);
const recherche = element('recherche', HTMLInputElement);
const transport = element('transport', HTMLSelectElement);
const categorie = element('categorie', HTMLSelectElement);
const compte = element('compte-ports', HTMLParagraphElement);
const aucun = element('aucun-port', HTMLTableSectionElement);

/** Un groupe par catégorie : son corps de tableau et ses lignes, lues une fois pour toutes. */
const groupes = [...document.querySelectorAll('.tableau-ports tbody[data-categorie]')].map((corps) => {
  const cat = corps instanceof HTMLElement ? (corps.dataset.categorie ?? '') : '';
  return {
    corps: /** @type {HTMLElement} */ (corps),
    lignes: [...corps.querySelectorAll('tr[data-ports]')].map((tr) => {
      const ligne = /** @type {HTMLTableRowElement} */ (tr);
      /** @type {EntreePort} */
      const entree = {
        plages: lirePlages(ligne.dataset.ports ?? ''),
        transports: (ligne.dataset.transport ?? '').split(' '),
        categorie: cat,
        texte: normaliser(`${ligne.textContent} ${ligne.dataset.mots ?? ''}`),
      };
      return { ligne, entree };
    }),
  };
});
const total = groupes.reduce((n, g) => n + g.lignes.length, 0);

/** Délai avant de mettre à jour le compte, lu par les lecteurs d'écran : une annonce par mot, pas par lettre. */
const DELAI_COMPTE = 400;
/** @type {ReturnType<typeof setTimeout> | undefined} */
let minuteur;

/** @param {boolean} [immediat] */
function filtrer(immediat = false) {
  const filtre = { recherche: recherche.value, transport: transport.value, categorie: categorie.value };
  let affichees = 0;
  for (const { corps, lignes } of groupes) {
    let visibles = 0;
    for (const { ligne, entree } of lignes) {
      const retenue = correspond(entree, filtre);
      ligne.hidden = !retenue;
      if (retenue) visibles++;
    }
    corps.hidden = visibles === 0;
    affichees += visibles;
  }
  aucun.hidden = affichees > 0;
  clearTimeout(minuteur);
  const ecrire = () => {
    compte.textContent = compteLignes(affichees, total);
  };
  if (immediat) ecrire();
  else minuteur = setTimeout(ecrire, DELAI_COMPTE);
}

/** Choisit l'option de valeur `valeur` si elle existe. @param {HTMLSelectElement} liste @param {string | null} valeur */
function choisir(liste, valeur) {
  if (valeur !== null && [...liste.options].some((o) => o.value === valeur)) liste.value = valeur;
}

// Lien vers une recherche toute faite : ?q=vpn, ?transport=udp, ?categorie=messagerie.
const params = new URLSearchParams(location.search);
recherche.value = (params.get('q') ?? '').slice(0, 100);
choisir(transport, params.get('transport'));
choisir(categorie, params.get('categorie'));

filtres.hidden = false;
filtres.addEventListener('submit', (e) => e.preventDefault());
filtres.addEventListener('input', () => filtrer());
// L'évènement « reset » précède la remise à zéro des champs : on filtre au tour suivant.
filtres.addEventListener('reset', () => setTimeout(() => filtrer(true)));
filtrer(true);
