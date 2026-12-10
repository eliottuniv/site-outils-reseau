import {
  calculerSousReseau,
  classeAdresse,
  enBinaire,
  formatIPv4,
  parseAdresseEtMasque,
  typeAdresse,
} from '../lib/ipv4.js';
import { ajouterExemples } from './shared/exemples.js';
import { creer } from './shared/layout.js';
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
 * Une ligne de 32 bits, colorés selon qu'ils appartiennent à la partie réseau ou hôte.
 * Les lecteurs d'écran lisent une description textuelle à la place des 32 chiffres.
 * @param {string} libelle
 * @param {number} valeur
 * @param {number} prefixe
 */
function ligneBinaire(libelle, valeur, prefixe) {
  const bits = enBinaire(valeur);
  // role="img" : un paragraphe ne peut pas porter d'aria-label, une image si.
  const ligne = creer('div', { class: 'ligne-binaire', role: 'img' });
  // Chiffres séparés par des espaces : sinon « 11000000 » serait lu « onze millions ».
  const octets = (bits.match(/.{8}/g) ?? []).map((octet) => [...octet].join(' '));
  const partieReseau =
    prefixe === 0
      ? 'Aucun bit ne forme la partie réseau.'
      : prefixe === 1
        ? 'Le premier bit forme la partie réseau.'
        : `Les ${prefixe} premiers bits forment la partie réseau.`;
  ligne.setAttribute('aria-label', `${libelle} en binaire : ${octets.join(', point, ')}. ${partieReseau}`);

  ligne.append(creer('span', { class: 'libelle', 'aria-hidden': 'true' }, libelle));
  const chiffres = creer('span', { class: 'bits mono', 'aria-hidden': 'true' });
  [...bits].forEach((bit, i) => {
    if (i > 0 && i % 8 === 0) chiffres.append(creer('span', { class: 'point' }, '.'));
    chiffres.append(creer('span', { class: i < prefixe ? 'reseau' : 'hote' }, bit));
  });
  ligne.append(chiffres);
  return ligne;
}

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
