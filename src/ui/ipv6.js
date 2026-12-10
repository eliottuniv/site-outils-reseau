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
} from '../lib/ipv6.js';
import { ajouterExemples } from './shared/exemples.js';
import { afficherLignes, element, gestionSaisie, gestionSaisieMultiple } from './shared/resultats.js';
import { partagerParURL } from './shared/url-state.js';

/** Grand nombre avec séparateurs de milliers, suivi de sa puissance de 2. */
const puissance = (/** @type {bigint} */ n, /** @type {number} */ exposant) =>
  `${n.toLocaleString('fr-FR')} (2^${exposant})`;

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
    { libelle: 'Forme compressée (RFC 5952)', valeur: formatCompresse(adresse) },
    { libelle: 'Forme étendue', valeur: formatEtendu(adresse) },
    { libelle: 'Type d’adresse', valeur: typeIPv6(adresse), copiable: false, mono: false },
    { libelle: 'Préfixe', valeur: `${formatCompresse(r.reseau)}/${prefixe}` },
    { libelle: 'Masque', valeur: formatCompresse(r.masque) },
    { libelle: 'Première adresse', valeur: formatCompresse(r.reseau) },
    { libelle: 'Dernière adresse', valeur: formatCompresse(r.derniere) },
    { libelle: 'Nombre d’adresses', valeur: puissance(r.nbAdresses, 128 - prefixe), copiable: false },
    ...(r.nbSousReseaux64 === null
      ? []
      : [{ libelle: 'Sous-réseaux /64', valeur: puissance(r.nbSousReseaux64, 64 - prefixe), copiable: false }]),
    { libelle: 'Identifiant d’interface', valeur: formatIdentifiant(adresse) },
    ...(mac === null ? [] : [{ libelle: 'MAC d’origine (EUI-64)', valeur: formatMac(mac) }]),
    { libelle: 'Nom inverse (PTR)', valeur: nomInverse(adresse) },
  ]);

  const notes = [];
  if (prefixeSuppose) notes.push('Aucun préfixe indiqué : /64 est supposé, la taille standard d’un sous-réseau.');
  if (prefixe === 127) notes.push('/127 : liaison point à point (RFC 6164), deux adresses utilisables.');
  if (prefixe === 128) notes.push('/128 : une seule adresse (route hôte, interface de bouclage…).');
  noteAdresse.textContent = notes.join(' ');
  noteAdresse.hidden = notes.length === 0;
}

champAdresse.addEventListener('input', () => executerAdresse(calculerAdresse));
ajouterExemples(
  element('formulaire-adresse', HTMLFormElement),
  [
    { libelle: 'Forme étendue', valeurs: [[champAdresse, '2001:0db8:0000:0000:0008:0800:200c:417a/64']] },
    { libelle: 'Lien local', valeurs: [[champAdresse, 'fe80::1ff:fe23:4567:890a']] },
    { libelle: 'ULA en /48', valeurs: [[champAdresse, 'fd12:3456:789a::/48']] },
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
    { libelle: 'Identifiant d’interface', valeur: formatIdentifiant(identifiant) },
    { libelle: 'Adresse lien local', valeur: formatCompresse(adresseEUI64(LIEN_LOCAL, 64, mac)) },
  ];
  if (champPrefixe.value.trim() !== '') {
    const globale = formulaireEUI.lire(champPrefixe, () => {
      const { adresse, prefixe } = parseIPv6AvecPrefixe(champPrefixe.value);
      return adresseEUI64(adresse, prefixe, mac);
    });
    lignes.push({ libelle: 'Adresse dans le préfixe', valeur: formatCompresse(globale) });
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
      libelle: 'Notation Cisco',
      valeurs: [
        [champMac, '001a.2b3c.4d5e'],
        [champPrefixe, '2001:db8:cafe:1::/64'],
      ],
    },
    {
      libelle: 'Sans préfixe',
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
