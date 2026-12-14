import { ajouterExemples } from '../../components/ui/exemples.js';
import '../commun.js';
import { ligneChiffres } from '../../components/ui/ligne-binaire.js';
import { afficherLignes, element, gestionSaisie } from '../../components/ui/resultats.js';
import {
  calculerSousReseau,
  classeAdresse,
  enBinaire,
  formatIPv4,
  parseAdresseEtMasque,
  typeAdresse,
} from '../../core/ipv4/index.js';
import { nombre } from '../../i18n/index.js';
import { textes } from '../../i18n/ipv4.js';
import { partagerParURL } from '../partage-url.js';

const champ = element('saisie', HTMLInputElement);
const corps = element('lignes', HTMLTableSectionElement);
const note = element('note', HTMLParagraphElement);
const binaire = element('binaire', HTMLDivElement);
const executer = gestionSaisie(champ, element('erreur', HTMLParagraphElement), element('resultat', HTMLElement));

function calculer() {
  const { adresse, prefixe } = parseAdresseEtMasque(champ.value);
  const r = calculerSousReseau(adresse, prefixe);

  afficherLignes(corps, [
    { libelle: textes().adresse, valeur: formatIPv4(r.adresse) },
    { libelle: textes().masque, valeur: formatIPv4(r.masque) },
    { libelle: textes().prefixeCidr, valeur: `/${r.prefixe}` },
    { libelle: textes().masqueInverseWildcard, valeur: formatIPv4(r.wildcard) },
    { libelle: textes().adresseReseau, valeur: `${formatIPv4(r.reseau)}/${r.prefixe}` },
    {
      libelle: textes().adresseDiffusion,
      valeur: r.broadcast === null ? textes().aucune : formatIPv4(r.broadcast),
      copiable: r.broadcast !== null,
    },
    { libelle: textes().premierHote, valeur: formatIPv4(r.premierHote) },
    { libelle: textes().dernierHote, valeur: formatIPv4(r.dernierHote) },
    { libelle: textes().nombreAdresses, valeur: nombre(r.nbAdresses), copiable: false },
    { libelle: textes().hotesUtilisables, valeur: nombre(r.nbHotes), copiable: false },
    { libelle: textes().typeAdresse, valeur: typeAdresse(r.adresse), copiable: false, mono: false },
    {
      libelle: textes().classeHistorique,
      valeur: classeAdresse(r.adresse),
      copiable: false,
      mono: false,
    },
  ]);

  const notes = {
    31: textes().liaisonPointPointRfc,
    32: textes().seuleAdresseDesigneHote,
  };
  note.textContent = notes[/** @type {31 | 32} */ (r.prefixe)] ?? '';
  note.hidden = !note.textContent;

  binaire.replaceChildren(
    ligneBinaire(textes().adresse, r.adresse, r.prefixe),
    ligneBinaire(textes().masque2, r.masque, r.prefixe),
    ligneBinaire(textes().reseau, r.reseau, r.prefixe),
  );
}

/**
 * Les 32 bits d'une valeur, colorés selon qu'ils appartiennent à la partie réseau ou hôte.
 * @param {string} libelle
 * @param {number} valeur
 * @param {number} prefixe
 */
const ligneBinaire = (libelle, valeur, prefixe) => ligneChiffres(textes().binaire(libelle), enBinaire(valeur), prefixe);

const { synchroniser } = partagerParURL([['ip', champ]]);
ajouterExemples(
  element('formulaire', HTMLFormElement),
  [
    { libelle: textes().lan, valeurs: [[champ, '192.168.10.77/26']] },
    { libelle: textes().masquePointe, valeurs: [[champ, '172.16.45.200 255.255.240.0']] },
    { libelle: textes().liaison, valeurs: [[champ, '10.0.0.0/31']] },
  ],
  synchroniser,
);
champ.addEventListener('input', () => executer(calculer));
element('formulaire', HTMLFormElement).addEventListener('submit', (e) => e.preventDefault());
executer(calculer);
