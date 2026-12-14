import { ajouterExemples } from '../../components/ui/exemples.js';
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
import { nombre, tr } from '../../i18n/index.js';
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
    { libelle: tr('Forme compressée (RFC 5952)', 'Compressed form (RFC 5952)'), valeur: formatCompresse(adresse) },
    { libelle: tr('Forme étendue', 'Expanded form'), valeur: formatEtendu(adresse) },
    { libelle: tr('Type d’adresse', 'Address type'), valeur: typeIPv6(adresse), copiable: false, mono: false },
    { libelle: tr('Préfixe', 'Prefix'), valeur: `${formatCompresse(r.reseau)}/${prefixe}` },
    { libelle: tr('Masque', 'Mask'), valeur: formatCompresse(r.masque) },
    { libelle: tr('Première adresse', 'First address'), valeur: formatCompresse(r.reseau) },
    { libelle: tr('Dernière adresse', 'Last address'), valeur: formatCompresse(r.derniere) },
    {
      libelle: tr('Nombre d’adresses', 'Total addresses'),
      valeur: puissance(r.nbAdresses, 128 - prefixe),
      copiable: false,
    },
    ...(r.nbSousReseaux64 === null
      ? []
      : [
          {
            libelle: tr('Sous-réseaux /64', '/64 subnets'),
            valeur: puissance(r.nbSousReseaux64, 64 - prefixe),
            copiable: false,
          },
        ]),
    { libelle: tr('Identifiant d’interface', 'Interface identifier'), valeur: formatIdentifiant(adresse) },
    ...(mac === null
      ? []
      : [{ libelle: tr('MAC d’origine (EUI-64)', 'Original MAC (EUI-64)'), valeur: formatMac(mac) }]),
    { libelle: tr('Nom inverse (PTR)', 'Reverse DNS name (PTR)'), valeur: nomInverse(adresse) },
  ]);

  const notes = [];
  if (prefixeSuppose)
    notes.push(
      tr(
        'Aucun préfixe indiqué : /64 est supposé, la taille standard d’un sous-réseau.',
        'No prefix given: /64 is assumed, the standard size of a subnet.',
      ),
    );
  if (prefixe === 127)
    notes.push(
      tr(
        '/127 : liaison point à point (RFC 6164), deux adresses utilisables.',
        '/127: point-to-point link (RFC 6164), two usable addresses.',
      ),
    );
  if (prefixe === 128)
    notes.push(
      tr(
        '/128 : une seule adresse (route hôte, interface de bouclage…).',
        '/128: a single address (host route, loopback interface…).',
      ),
    );
  noteAdresse.textContent = notes.join(' ');
  noteAdresse.hidden = notes.length === 0;
}

champAdresse.addEventListener('input', () => executerAdresse(calculerAdresse));
ajouterExemples(
  element('formulaire-adresse', HTMLFormElement),
  [
    {
      libelle: tr('Forme étendue', 'Expanded form'),
      valeurs: [[champAdresse, '2001:0db8:0000:0000:0008:0800:200c:417a/64']],
    },
    { libelle: tr('Lien local', 'Link-local'), valeurs: [[champAdresse, 'fe80::1ff:fe23:4567:890a']] },
    { libelle: tr('ULA en /48', '/48 ULA'), valeurs: [[champAdresse, 'fd12:3456:789a::/48']] },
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
    { libelle: tr('Identifiant d’interface', 'Interface identifier'), valeur: formatIdentifiant(identifiant) },
    {
      libelle: tr('Adresse lien local', 'Link-local address'),
      valeur: formatCompresse(adresseEUI64(LIEN_LOCAL, 64, mac)),
    },
  ];
  if (champPrefixe.value.trim() !== '') {
    const globale = formulaireEUI.lire(champPrefixe, () => {
      const { adresse, prefixe } = parseIPv6AvecPrefixe(champPrefixe.value);
      return adresseEUI64(adresse, prefixe, mac);
    });
    lignes.push({ libelle: tr('Adresse dans le préfixe', 'Address in the prefix'), valeur: formatCompresse(globale) });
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
      libelle: tr('Notation Cisco', 'Cisco notation'),
      valeurs: [
        [champMac, '001a.2b3c.4d5e'],
        [champPrefixe, '2001:db8:cafe:1::/64'],
      ],
    },
    {
      libelle: tr('Sans préfixe', 'Without prefix'),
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
