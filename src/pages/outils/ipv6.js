import { ajouterExemples } from '../../components/ui/exemples.js';
import '../commun.js';
import { afficherLignes, element, gestionSaisie, gestionSaisieMultiple } from '../../components/ui/resultats.js';
import {
  adresseEUI64,
  calculerPrefixeIPv6,
  formatCompresse,
  formatEtendu,
  formatIdentifiant,
  formatMac,
  identifiantVersMac,
  macVersIdentifiant,
  nomInverse,
  parseIPv6,
  parseIPv6AvecPrefixe,
  parseMac,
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
