import { ajouterExemples } from '../../components/ui/exemples.js';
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
import { nombre, tr } from '../../i18n/index.js';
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
    { libelle: tr('Adresse', 'Address'), valeur: formatIPv4(r.adresse) },
    { libelle: tr('Masque', 'Subnet mask'), valeur: formatIPv4(r.masque) },
    { libelle: tr('Préfixe CIDR', 'CIDR prefix'), valeur: `/${r.prefixe}` },
    { libelle: tr('Masque inversé (wildcard)', 'Wildcard mask'), valeur: formatIPv4(r.wildcard) },
    { libelle: tr('Adresse réseau', 'Network address'), valeur: `${formatIPv4(r.reseau)}/${r.prefixe}` },
    {
      libelle: tr('Adresse de diffusion', 'Broadcast address'),
      valeur: r.broadcast === null ? tr('Aucune', 'None') : formatIPv4(r.broadcast),
      copiable: r.broadcast !== null,
    },
    { libelle: tr('Premier hôte', 'First usable host'), valeur: formatIPv4(r.premierHote) },
    { libelle: tr('Dernier hôte', 'Last usable host'), valeur: formatIPv4(r.dernierHote) },
    { libelle: tr('Nombre d’adresses', 'Total addresses'), valeur: nombre(r.nbAdresses), copiable: false },
    { libelle: tr('Hôtes utilisables', 'Usable hosts'), valeur: nombre(r.nbHotes), copiable: false },
    { libelle: tr('Type d’adresse', 'Address type'), valeur: typeAdresse(r.adresse), copiable: false, mono: false },
    {
      libelle: tr('Classe historique', 'Classful network class'),
      valeur: classeAdresse(r.adresse),
      copiable: false,
      mono: false,
    },
  ]);

  const notes = {
    31: tr(
      '/31 : liaison point à point (RFC 3021). Les deux adresses sont utilisables, sans adresse réseau ni de diffusion.',
      '/31: point-to-point link (RFC 3021). Both addresses are usable, with no network or broadcast address.',
    ),
    32: tr(
      '/32 : une seule adresse, qui désigne un hôte unique (route hôte, interface de bouclage…).',
      '/32: a single address that identifies one host (host route, loopback interface…).',
    ),
  };
  note.textContent = notes[/** @type {31 | 32} */ (r.prefixe)] ?? '';
  note.hidden = !note.textContent;

  binaire.replaceChildren(
    ligneBinaire(tr('Adresse', 'Address'), r.adresse, r.prefixe),
    ligneBinaire(tr('Masque', 'Mask'), r.masque, r.prefixe),
    ligneBinaire(tr('Réseau', 'Network'), r.reseau, r.prefixe),
  );
}

/**
 * Les 32 bits d'une valeur, colorés selon qu'ils appartiennent à la partie réseau ou hôte.
 * @param {string} libelle
 * @param {number} valeur
 * @param {number} prefixe
 */
const ligneBinaire = (libelle, valeur, prefixe) =>
  ligneChiffres(tr(`${libelle} en binaire`, `${libelle} in binary`), enBinaire(valeur), prefixe);

const { synchroniser } = partagerParURL([['ip', champ]]);
ajouterExemples(
  element('formulaire', HTMLFormElement),
  [
    { libelle: tr('LAN en /26', '/26 LAN'), valeurs: [[champ, '192.168.10.77/26']] },
    { libelle: tr('Masque pointé /20', 'Dotted /20 mask'), valeurs: [[champ, '172.16.45.200 255.255.240.0']] },
    { libelle: tr('Liaison /31', '/31 link'), valeurs: [[champ, '10.0.0.0/31']] },
  ],
  synchroniser,
);
champ.addEventListener('input', () => executer(calculer));
element('formulaire', HTMLFormElement).addEventListener('submit', (e) => e.preventDefault());
executer(calculer);
