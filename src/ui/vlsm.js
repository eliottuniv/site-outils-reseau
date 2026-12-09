import { formatIPv4, parseAdresseEtMasque } from '../lib/ipv4.js';
import { calculerVLSM, cellules, parseBesoins, versCSV, versMarkdown } from '../lib/vlsm.js';
import { creer } from './shared/layout.js';
import { boutonCopier, element, gestionSaisieMultiple, telecharger } from './shared/resultats.js';

const champReseau = element('reseau', HTMLInputElement);
const champBesoins = element('besoins', HTMLTextAreaElement);
const option31 = element('option31', HTMLInputElement);
const corps = element('lignes', HTMLTableSectionElement);
const note = element('note', HTMLParagraphElement);
const resume = element('resume', HTMLParagraphElement);
const libre = element('libre', HTMLUListElement);

const formulaire = gestionSaisieMultiple(
  [champReseau, champBesoins],
  element('erreur', HTMLParagraphElement),
  element('resultat', HTMLElement),
);

const nombre = (/** @type {number} */ n) => n.toLocaleString('fr-FR');

/** @type {import('../lib/vlsm.js').ResultatVLSM | null} */
let dernierResultat = null;

function calculer() {
  const { adresse, prefixe } = formulaire.lire(champReseau, () => parseAdresseEtMasque(champReseau.value));
  const besoins = formulaire.lire(champBesoins, () => parseBesoins(champBesoins.value));
  const r = formulaire.lire(champBesoins, () =>
    calculerVLSM(adresse, prefixe, besoins, { autoriser31: option31.checked }),
  );
  dernierResultat = r;

  const reseau = `${formatIPv4(r.reseau)}/${r.prefixe}`;
  note.textContent = r.normalise
    ? `${formatIPv4(adresse)} n’est pas l’adresse réseau de son /${prefixe} : le découpage part de ${reseau}.`
    : '';
  note.hidden = !r.normalise;

  const taux = Math.round((r.adressesAllouees / r.adressesTotales) * 1000) / 10;
  resume.textContent =
    `${r.sousReseaux.length} sous-réseau${r.sousReseaux.length > 1 ? 'x' : ''} dans ${reseau} : ` +
    `${nombre(r.adressesAllouees)} adresses allouées sur ${nombre(r.adressesTotales)} (${taux.toLocaleString('fr-FR')} %).`;

  corps.replaceChildren(
    ...r.sousReseaux.map((s) => {
      const [nom, ...valeurs] = cellules(s);
      const tr = creer('tr');
      tr.append(creer('th', { scope: 'row' }, nom));
      valeurs.forEach((v, i) => {
        // Colonnes 0 et 1 : nombres d'hôtes, alignés à droite ; les suivantes : adresses.
        tr.append(creer('td', { class: i < 2 ? 'nombre' : 'mono' }, v || '—'));
      });
      return tr;
    }),
  );

  libre.replaceChildren(
    ...(r.espaceLibre.length === 0
      ? [creer('li', {}, 'Aucun : le réseau est entièrement utilisé.')]
      : r.espaceLibre.map((b) => creer('li', {}, `${formatIPv4(b.reseau)}/${b.prefixe}`))),
  );
}

/** Les exports lisent le dernier résultat valide au moment du clic. */
function exporter(/** @type {(r: import('../lib/vlsm.js').ResultatVLSM) => string} */ format) {
  return () => (dernierResultat ? format(dernierResultat) : '');
}

const boutonTelecharger = creer('button', { type: 'button' }, 'Télécharger le CSV');
boutonTelecharger.addEventListener('click', () => {
  if (!dernierResultat) return;
  // BOM UTF-8 : sans lui, Excel ouvre le fichier en Windows-1252 et abîme les accents.
  telecharger(`﻿${versCSV(dernierResultat)}`, 'vlsm.csv', 'text/csv;charset=utf-8');
});
element('exports', HTMLDivElement).replaceChildren(
  boutonCopier(exporter(versCSV), 'tableau en CSV', 'Copier en CSV'),
  boutonCopier(exporter(versMarkdown), 'tableau en Markdown', 'Copier en Markdown'),
  boutonTelecharger,
);

const recalculer = () => formulaire.executer(calculer);
champReseau.addEventListener('input', recalculer);
champBesoins.addEventListener('input', recalculer);
option31.addEventListener('change', recalculer);
element('formulaire', HTMLFormElement).addEventListener('submit', (e) => e.preventDefault());
recalculer();
