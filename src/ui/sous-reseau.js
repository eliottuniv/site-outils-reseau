import {
  calculerSousReseau,
  classeAdresse,
  enBinaire,
  formatIPv4,
  parseAdresseEtMasque,
  typeAdresse,
} from '../lib/ipv4.js';
import { ligneChiffres } from './shared/binaire.js';
import { ajouterExemples } from './shared/exemples.js';
import { afficherLignes, element, gestionSaisie } from './shared/resultats.js';
import { partagerParURL } from './shared/url-state.js';

const champ = element('saisie', HTMLInputElement);
const corps = element('lignes', HTMLTableSectionElement);
const note = element('note', HTMLParagraphElement);
const binaire = element('binaire', HTMLDivElement);
const executer = gestionSaisie(champ, element('erreur', HTMLParagraphElement), element('resultat', HTMLElement));

const nombre = (/** @type {number} */ n) => n.toLocaleString('fr-FR');

function calculer() {
  const { adresse, prefixe } = parseAdresseEtMasque(champ.value);
  const r = calculerSousReseau(adresse, prefixe);

  afficherLignes(corps, [
    { libelle: 'Adresse', valeur: formatIPv4(r.adresse) },
    { libelle: 'Masque', valeur: formatIPv4(r.masque) },
    { libelle: 'Préfixe CIDR', valeur: `/${r.prefixe}` },
    { libelle: 'Masque inversé (wildcard)', valeur: formatIPv4(r.wildcard) },
    { libelle: 'Adresse réseau', valeur: `${formatIPv4(r.reseau)}/${r.prefixe}` },
    {
      libelle: 'Adresse de diffusion',
      valeur: r.broadcast === null ? 'Aucune' : formatIPv4(r.broadcast),
      copiable: r.broadcast !== null,
    },
    { libelle: 'Premier hôte', valeur: formatIPv4(r.premierHote) },
    { libelle: 'Dernier hôte', valeur: formatIPv4(r.dernierHote) },
    { libelle: 'Nombre d’adresses', valeur: nombre(r.nbAdresses), copiable: false },
    { libelle: 'Hôtes utilisables', valeur: nombre(r.nbHotes), copiable: false },
    { libelle: 'Type d’adresse', valeur: typeAdresse(r.adresse), copiable: false, mono: false },
    { libelle: 'Classe historique', valeur: classeAdresse(r.adresse), copiable: false, mono: false },
  ]);

  const notes = {
    31: '/31 : liaison point à point (RFC 3021). Les deux adresses sont utilisables, sans adresse réseau ni de diffusion.',
    32: '/32 : une seule adresse, qui désigne un hôte unique (route hôte, interface de bouclage…).',
  };
  note.textContent = notes[/** @type {31 | 32} */ (r.prefixe)] ?? '';
  note.hidden = !note.textContent;

  binaire.replaceChildren(
    ligneBinaire('Adresse', r.adresse, r.prefixe),
    ligneBinaire('Masque', r.masque, r.prefixe),
    ligneBinaire('Réseau', r.reseau, r.prefixe),
  );
}

/**
 * Les 32 bits d'une valeur, colorés selon qu'ils appartiennent à la partie réseau ou hôte.
 * @param {string} libelle
 * @param {number} valeur
 * @param {number} prefixe
 */
const ligneBinaire = (libelle, valeur, prefixe) => ligneChiffres(`${libelle} en binaire`, enBinaire(valeur), prefixe);

const { synchroniser } = partagerParURL([['ip', champ]]);
ajouterExemples(
  element('formulaire', HTMLFormElement),
  [
    { libelle: 'LAN en /26', valeurs: [[champ, '192.168.10.77/26']] },
    { libelle: 'Masque pointé /20', valeurs: [[champ, '172.16.45.200 255.255.240.0']] },
    { libelle: 'Liaison /31', valeurs: [[champ, '10.0.0.0/31']] },
  ],
  synchroniser,
);
champ.addEventListener('input', () => executer(calculer));
element('formulaire', HTMLFormElement).addEventListener('submit', (e) => e.preventDefault());
executer(calculer);
