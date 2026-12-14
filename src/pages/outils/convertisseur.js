import { ajouterExemples } from '../../components/ui/exemples.js';
import { afficherLignes, element, gestionSaisie } from '../../components/ui/resultats.js';
import { convertirAdresse, convertirMasque, parseNombre, versToutesBases } from '../../core/conversion.js';
import { ErreurSaisie } from '../../core/ipv4/index.js';
import { nombre, tr } from '../../i18n/index.js';
import { partagerParURL } from '../partage-url.js';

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
const { restaures, synchroniser } = partagerParURL(
  [...Object.entries(champsBases), ['masque', champMasque], ['ip', champAdresse]],
  {
    groupes: [['dec', 'bin', 'hex']],
  },
);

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
ajouterExemples(
  element('formulaire-bases', HTMLFormElement),
  [
    { libelle: tr('Octet plein 255', 'Full octet 255'), valeurs: [[champsBases.dec, '255']] },
    { libelle: tr('Binaire 11000000', 'Binary 11000000'), valeurs: [[champsBases.bin, '11000000']] },
    { libelle: tr('Hexadécimal C0A8', 'Hexadecimal C0A8'), valeurs: [[champsBases.hex, 'C0A8']] },
  ],
  synchroniser,
);

// --- Masque ↔ préfixe -------------------------------------------------------------------------

const executerMasque = gestionSaisie(
  champMasque,
  element('erreur-masque', HTMLParagraphElement),
  element('resultat-masque', HTMLDivElement),
);

function calculerMasque() {
  const m = convertirMasque(champMasque.value);
  afficherLignes(element('lignes-masque', HTMLTableSectionElement), [
    { libelle: tr('Préfixe CIDR', 'CIDR prefix'), valeur: m.prefixe },
    { libelle: tr('Masque', 'Subnet mask'), valeur: m.masque },
    { libelle: tr('Masque inversé (wildcard)', 'Wildcard mask'), valeur: m.wildcard },
    { libelle: tr('Binaire', 'Binary'), valeur: m.binaire },
    { libelle: tr('Nombre d’adresses', 'Total addresses'), valeur: nombre(m.nbAdresses), copiable: false },
  ]);
}

champMasque.addEventListener('input', () => executerMasque(calculerMasque));
ajouterExemples(
  element('formulaire-masque', HTMLFormElement),
  [
    { libelle: tr('Masque 255.255.240.0', 'Mask 255.255.240.0'), valeurs: [[champMasque, '255.255.240.0']] },
    { libelle: tr('Préfixe /30', 'Prefix /30'), valeurs: [[champMasque, '/30']] },
  ],
  synchroniser,
);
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
    { libelle: tr('Entier décimal', 'Decimal integer'), valeur: a.decimal },
    { libelle: tr('Hexadécimal', 'Hexadecimal'), valeur: a.hex },
    { libelle: tr('Binaire', 'Binary'), valeur: a.binaire },
  ]);
}

champAdresse.addEventListener('input', () => executerAdresse(calculerAdresse));
ajouterExemples(
  element('formulaire-adresse', HTMLFormElement),
  [
    { libelle: '10.0.0.1', valeurs: [[champAdresse, '10.0.0.1']] },
    {
      libelle: tr('Diffusion 255.255.255.255', 'Broadcast 255.255.255.255'),
      valeurs: [[champAdresse, '255.255.255.255']],
    },
  ],
  synchroniser,
);
executerAdresse(calculerAdresse);

// Aucun formulaire n'est envoyé : la touche Entrée ne doit pas recharger la page.
for (const formulaire of document.querySelectorAll('form')) {
  formulaire.addEventListener('submit', (e) => e.preventDefault());
}
