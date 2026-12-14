import { ajouterExemples } from '../../components/ui/exemples.js';
import '../commun.js';
import { creer } from '../../components/ui/dom.js';
import {
  afficherLignes,
  boutonCopier,
  element,
  gestionSaisie,
  gestionSaisieMultiple,
} from '../../components/ui/resultats.js';
import {
  adresseEUI64,
  calculerPrefixeIPv6,
  decouperPrefixeIPv6,
  formatCompresse,
  formatEtendu,
  formatIdentifiant,
  formatMac,
  identifiantVersMac,
  listerSousReseauxIPv6,
  MAX_SOUS_RESEAUX_LISTES,
  macVersIdentifiant,
  nomInverse,
  parseIPv6,
  parseIPv6AvecPrefixe,
  parseLongueurPrefixe,
  parseMac,
  sousReseauIPv6,
  typeIPv6,
} from '../../core/ipv6/index.js';
import { nombre } from '../../i18n/index.js';
import { textes } from '../../i18n/ipv6.js';
import { partagerParURL } from '../partage-url.js';

/** Grand nombre avec séparateurs de milliers, suivi de sa puissance de 2. */
const puissance = (/** @type {bigint} */ n, /** @type {number} */ exposant) => `${nombre(n)} (2^${exposant})`;

// --- Adresse et préfixe ------------------------------------------------------------------------

const champAdresse = element('adresse', HTMLInputElement);
const noteAdresse = element('note-adresse', HTMLParagraphElement);
const { synchroniser } = partagerParURL([
  ['ip', element('adresse', HTMLInputElement)],
  ['mac', element('mac', HTMLInputElement)],
  ['prefixe', element('prefixe-eui64', HTMLInputElement)],
  ['decoupe', element('prefixe-decoupe', HTMLInputElement)],
  ['longueur', element('longueur-decoupe', HTMLInputElement)],
]);

const executerAdresse = gestionSaisie(
  champAdresse,
  element('erreur-adresse', HTMLParagraphElement),
  element('resultat-adresse', HTMLDivElement),
);

function calculerAdresse() {
  const { adresse, prefixe, prefixeSuppose } = parseIPv6AvecPrefixe(champAdresse.value);
  const r = calculerPrefixeIPv6(adresse, prefixe);
  const mac = identifiantVersMac(adresse);

  afficherLignes(element('lignes-adresse', HTMLTableSectionElement), [
    { libelle: textes().formeCompresseeRfc, valeur: formatCompresse(adresse) },
    { libelle: textes().formeEtendue, valeur: formatEtendu(adresse) },
    { libelle: textes().typeAdresse, valeur: typeIPv6(adresse), copiable: false, mono: false },
    { libelle: textes().prefixe, valeur: `${formatCompresse(r.reseau)}/${prefixe}` },
    { libelle: textes().masque, valeur: formatCompresse(r.masque) },
    { libelle: textes().premiereAdresse, valeur: formatCompresse(r.reseau) },
    { libelle: textes().derniereAdresse, valeur: formatCompresse(r.derniere) },
    {
      libelle: textes().nombreAdresses,
      valeur: puissance(r.nbAdresses, 128 - prefixe),
      copiable: false,
    },
    ...(r.nbSousReseaux64 === null
      ? []
      : [
          {
            libelle: textes().sousReseaux,
            valeur: puissance(r.nbSousReseaux64, 64 - prefixe),
            copiable: false,
          },
        ]),
    { libelle: textes().identifiantInterface, valeur: formatIdentifiant(adresse) },
    ...(mac === null ? [] : [{ libelle: textes().macOrigineEui, valeur: formatMac(mac) }]),
    { libelle: textes().nomInversePtr, valeur: nomInverse(adresse) },
  ]);

  const notes = [];
  if (prefixeSuppose) notes.push(textes().aucunPrefixeIndiqueSuppose);
  if (prefixe === 127) notes.push(textes().liaisonPointPointRfc);
  if (prefixe === 128) notes.push(textes().seuleAdresseRouteHote);
  noteAdresse.textContent = notes.join(' ');
  noteAdresse.hidden = notes.length === 0;
}

champAdresse.addEventListener('input', () => executerAdresse(calculerAdresse));
ajouterExemples(
  element('formulaire-adresse', HTMLFormElement),
  [
    {
      libelle: textes().formeEtendue,
      valeurs: [[champAdresse, '2001:0db8:0000:0000:0008:0800:200c:417a/64']],
    },
    { libelle: textes().lienLocal, valeurs: [[champAdresse, 'fe80::1ff:fe23:4567:890a']] },
    { libelle: textes().ula, valeurs: [[champAdresse, 'fd12:3456:789a::/48']] },
  ],
  synchroniser,
);
element('formulaire-adresse', HTMLFormElement).addEventListener('submit', (e) => e.preventDefault());
executerAdresse(calculerAdresse);

// --- Découpage d'un préfixe ------------------------------------------------------------------

/** Sous-réseaux affichés dans le tableau ; la liste copiée en contient jusqu'à MAX_SOUS_RESEAUX_LISTES. */
const SOUS_RESEAUX_AFFICHES = 256;

/** @typedef {import('../../core/ipv6/index.js').DecoupageIPv6} DecoupageIPv6 */

const champDecoupe = element('prefixe-decoupe', HTMLInputElement);
const champLongueur = element('longueur-decoupe', HTMLInputElement);
const corpsDecoupage = element('lignes-decoupage', HTMLTableSectionElement);
const noteDecoupage = element('note-decoupage', HTMLParagraphElement);
const resumeDecoupage = element('resume-decoupage', HTMLParagraphElement);
const suiteDecoupage = element('suite-decoupage', HTMLParagraphElement);
const formulaireDecoupage = gestionSaisieMultiple(
  [champDecoupe, champLongueur],
  element('erreur-decoupage', HTMLParagraphElement),
  element('resultat-decoupage', HTMLDivElement),
);

/** @type {DecoupageIPv6 | null} */
let dernierDecoupage = null;

/** Sous-réseau en notation CIDR compressée. */
const cidrDe = (/** @type {DecoupageIPv6} */ d, /** @type {bigint} */ reseau) =>
  `${formatCompresse(reseau)}/${d.longueur}`;

/**
 * Adresse qui peut passer à la ligne après chaque « : » (fiches des écrans étroits), jamais au milieu d'un groupe.
 * @param {string} texte
 */
function adresseSecable(texte) {
  const fragment = document.createDocumentFragment();
  const groupes = texte.split(':');
  groupes.forEach((groupe, i) => {
    if (i === groupes.length - 1) fragment.append(groupe);
    else fragment.append(`${groupe}:`, creer('wbr'));
  });
  return fragment;
}

/**
 * Ligne du tableau : numéro, sous-réseau, dernière adresse, copie du sous-réseau.
 * @param {DecoupageIPv6} d
 * @param {{ reseau: bigint, derniere: bigint }} sousReseau
 * @param {number} rang 0 pour le premier
 */
function ligneDecoupage(d, sousReseau, rang) {
  const t = textes();
  const cidr = cidrDe(d, sousReseau.reseau);
  const numero = nombre(rang + 1);
  const reseau = creer('td', { class: 'mono', 'data-libelle': t.colSousReseau });
  reseau.append(adresseSecable(cidr));
  const derniere = creer('td', { class: 'mono', 'data-libelle': t.derniereAdresse });
  derniere.append(adresseSecable(formatCompresse(sousReseau.derniere)));
  const action = creer('td', { class: 'action' });
  action.append(boutonCopier(cidr, t.sousReseauNumero(numero)));
  const ligne = creer('tr');
  ligne.append(
    creer('th', { scope: 'row', class: 'nombre', 'data-libelle': t.colNumero }, numero),
    reseau,
    derniere,
    action,
  );
  return ligne;
}

function calculerDecoupage() {
  const { adresse, prefixe } = formulaireDecoupage.lire(champDecoupe, () => parseIPv6AvecPrefixe(champDecoupe.value));
  const longueur = formulaireDecoupage.lire(champLongueur, () => parseLongueurPrefixe(champLongueur.value));
  const d = formulaireDecoupage.lire(champLongueur, () => decouperPrefixeIPv6(adresse, prefixe, longueur));
  dernierDecoupage = d;
  const t = textes();
  const reseau = `${formatCompresse(d.reseau)}/${prefixe}`;

  noteDecoupage.textContent = d.normalise ? t.decoupageNormalise(formatCompresse(adresse), prefixe, reseau) : '';
  noteDecoupage.hidden = !d.normalise;
  resumeDecoupage.textContent = t.resumeDecoupage(
    puissance(d.nombre, longueur - prefixe),
    longueur,
    reseau,
    puissance(d.taille, 128 - longueur),
  );

  const affiches = listerSousReseauxIPv6(d, SOUS_RESEAUX_AFFICHES);
  corpsDecoupage.replaceChildren(...affiches.map((s, rang) => ligneDecoupage(d, s, rang)));

  const suite = [];
  if (d.nombre > BigInt(affiches.length)) {
    suite.push(t.premiersAffiches(nombre(affiches.length), cidrDe(d, sousReseauIPv6(d, d.nombre - 1n).reseau)));
  }
  if (d.nombre > BigInt(MAX_SOUS_RESEAUX_LISTES)) suite.push(t.copieLimitee(nombre(MAX_SOUS_RESEAUX_LISTES)));
  suiteDecoupage.textContent = suite.join(' ');
  suiteDecoupage.hidden = suite.length === 0;
}

/** Liste copiée : un sous-réseau par ligne, lue au moment du clic sur le dernier découpage valide. */
function listeDecoupage() {
  const d = dernierDecoupage;
  return d
    ? listerSousReseauxIPv6(d)
        .map((s) => cidrDe(d, s.reseau))
        .join('\n')
    : '';
}

element('exports-decoupage', HTMLDivElement).replaceChildren(
  boutonCopier(listeDecoupage, textes().planDecoupage, textes().copierListe),
);
const recalculerDecoupage = () => formulaireDecoupage.executer(calculerDecoupage);
champDecoupe.addEventListener('input', recalculerDecoupage);
champLongueur.addEventListener('input', recalculerDecoupage);
ajouterExemples(
  element('formulaire-decoupage', HTMLFormElement),
  [
    {
      libelle: textes().site48En56,
      valeurs: [
        [champDecoupe, '2001:db8:abcd::/48'],
        [champLongueur, '56'],
      ],
    },
    {
      libelle: textes().site48En64,
      valeurs: [
        [champDecoupe, '2001:db8:abcd::/48'],
        [champLongueur, '64'],
      ],
    },
    {
      libelle: textes().operateur32En48,
      valeurs: [
        [champDecoupe, '2001:db8::/32'],
        [champLongueur, '48'],
      ],
    },
  ],
  synchroniser,
);
element('formulaire-decoupage', HTMLFormElement).addEventListener('submit', (e) => e.preventDefault());
recalculerDecoupage();

// --- MAC → EUI-64 ------------------------------------------------------------------------------

const champMac = element('mac', HTMLInputElement);
const champPrefixe = element('prefixe-eui64', HTMLInputElement);
const formulaireEUI = gestionSaisieMultiple(
  [champMac, champPrefixe],
  element('erreur-eui64', HTMLParagraphElement),
  element('resultat-eui64', HTMLDivElement),
);
const LIEN_LOCAL = parseIPv6('fe80::');

function calculerEUI64() {
  const mac = formulaireEUI.lire(champMac, () => parseMac(champMac.value));
  const identifiant = macVersIdentifiant(mac);
  const lignes = [
    { libelle: textes().identifiantInterface, valeur: formatIdentifiant(identifiant) },
    {
      libelle: textes().adresseLienLocal,
      valeur: formatCompresse(adresseEUI64(LIEN_LOCAL, 64, mac)),
    },
  ];
  if (champPrefixe.value.trim() !== '') {
    const globale = formulaireEUI.lire(champPrefixe, () => {
      const { adresse, prefixe } = parseIPv6AvecPrefixe(champPrefixe.value);
      return adresseEUI64(adresse, prefixe, mac);
    });
    lignes.push({ libelle: textes().adressePrefixe, valeur: formatCompresse(globale) });
  }
  afficherLignes(element('lignes-eui64', HTMLTableSectionElement), lignes);
}

const recalculerEUI = () => formulaireEUI.executer(calculerEUI64);
champMac.addEventListener('input', recalculerEUI);
champPrefixe.addEventListener('input', recalculerEUI);
ajouterExemples(
  element('formulaire-eui64', HTMLFormElement),
  [
    {
      libelle: textes().notationCisco,
      valeurs: [
        [champMac, '001a.2b3c.4d5e'],
        [champPrefixe, '2001:db8:cafe:1::/64'],
      ],
    },
    {
      libelle: textes().prefixe2,
      valeurs: [
        [champMac, '52-54-00-12-34-56'],
        [champPrefixe, ''],
      ],
    },
  ],
  synchroniser,
);
element('formulaire-eui64', HTMLFormElement).addEventListener('submit', (e) => e.preventDefault());
recalculerEUI();
