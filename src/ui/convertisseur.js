import { convertirAdresse, convertirMasque, parseNombre, versToutesBases } from '../lib/conversion.js';
import { ErreurSaisie } from '../lib/ipv4.js';
import { afficherLignes, element, gestionSaisie } from './shared/resultats.js';
import { partagerParURL } from './shared/url-state.js';

// --- Décimal / binaire / hexadécimal : trois champs synchronisés -----------------------------

/** @typedef {'dec' | 'bin' | 'hex'} Base */

/** @type {Record<Base, HTMLInputElement>} */
const champsBases = {
  dec: element('nombre-dec', HTMLInputElement),
  bin: element('nombre-bin', HTMLInputElement),
  hex: element('nombre-hex', HTMLInputElement),
};
const erreurBases = element('erreur-bases', HTMLParagraphElement);
for (const champ of Object.values(champsBases)) champ.setAttribute('aria-describedby', erreurBases.id);
const champMasque = element('masque', HTMLInputElement);
const champAdresse = element('adresse', HTMLInputElement);

// Partage par URL : un seul des trois champs de base est écrit, celui que l'utilisateur a modifié.
const { restaures } = partagerParURL([...Object.entries(champsBases), ['masque', champMasque], ['ip', champAdresse]], {
  groupes: [['dec', 'bin', 'hex']],
});

/** @param {Base} source le champ que l'utilisateur vient de modifier */
function synchroniserBases(source) {
  const champ = champsBases[source];
  const autres = /** @type {Base[]} */ (Object.keys(champsBases)).filter((b) => b !== source);
  for (const c of Object.values(champsBases)) c.removeAttribute('aria-invalid');
  erreurBases.textContent = '';

  if (champ.value.trim() === '') {
    for (const b of autres) champsBases[b].value = '';
    return;
  }
  try {
    const valeurs = versToutesBases(parseNombre(champ.value, source));
    for (const b of autres) champsBases[b].value = valeurs[b];
  } catch (erreur) {
    if (!(erreur instanceof ErreurSaisie)) throw erreur;
    // Les autres bases ne doivent pas afficher une valeur qui ne correspond plus à la saisie.
    for (const b of autres) champsBases[b].value = '';
    erreurBases.textContent = erreur.message;
    champ.setAttribute('aria-invalid', 'true');
  }
}

for (const [base, champ] of Object.entries(champsBases)) {
  champ.addEventListener('input', () => synchroniserBases(/** @type {Base} */ (base)));
}
synchroniserBases(/** @type {Base[]} */ (['bin', 'hex']).find((b) => restaures.has(b)) ?? 'dec');

// --- Masque ↔ préfixe -------------------------------------------------------------------------

const executerMasque = gestionSaisie(
  champMasque,
  element('erreur-masque', HTMLParagraphElement),
  element('resultat-masque', HTMLDivElement),
);

function calculerMasque() {
  const m = convertirMasque(champMasque.value);
  afficherLignes(element('lignes-masque', HTMLTableSectionElement), [
    { libelle: 'Préfixe CIDR', valeur: m.prefixe },
    { libelle: 'Masque', valeur: m.masque },
    { libelle: 'Masque inversé (wildcard)', valeur: m.wildcard },
    { libelle: 'Binaire', valeur: m.binaire },
    { libelle: 'Nombre d’adresses', valeur: m.nbAdresses.toLocaleString('fr-FR'), copiable: false },
  ]);
}

champMasque.addEventListener('input', () => executerMasque(calculerMasque));
executerMasque(calculerMasque);

// --- Adresse IPv4 en nombre -------------------------------------------------------------------

const executerAdresse = gestionSaisie(
  champAdresse,
  element('erreur-adresse', HTMLParagraphElement),
  element('resultat-adresse', HTMLDivElement),
);

function calculerAdresse() {
  const a = convertirAdresse(champAdresse.value);
  afficherLignes(element('lignes-adresse', HTMLTableSectionElement), [
    { libelle: 'Entier décimal', valeur: a.decimal },
    { libelle: 'Hexadécimal', valeur: a.hex },
    { libelle: 'Binaire', valeur: a.binaire },
  ]);
}

champAdresse.addEventListener('input', () => executerAdresse(calculerAdresse));
executerAdresse(calculerAdresse);

// Aucun formulaire n'est envoyé : la touche Entrée ne doit pas recharger la page.
for (const formulaire of document.querySelectorAll('form')) {
  formulaire.addEventListener('submit', (e) => e.preventDefault());
}
