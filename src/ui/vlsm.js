import { ErreurSaisie, formatIPv4, parseAdresseEtMasque } from '../lib/ipv4.js';
import { calculerVLSM, cellules, parseBesoins, versCSV, versMarkdown } from '../lib/vlsm.js';
import { lignesDepuisVLSM } from '../lib/vlsm-vers-schema.js';
import { ajouterExemples } from './shared/exemples.js';
import { icone } from './shared/icones.js';
import { creer } from './shared/layout.js';
import { boutonCopier, element, gestionSaisieMultiple, telecharger } from './shared/resultats.js';
import { partagerParURL } from './shared/url-state.js';

/** @typedef {import('../lib/vlsm.js').ResultatVLSM} ResultatVLSM */

const champReseau = element('reseau', HTMLInputElement);
const champBesoins = element('besoins', HTMLTextAreaElement);
const option31 = element('option31', HTMLInputElement);
const corps = element('lignes', HTMLTableSectionElement);
const note = element('note', HTMLParagraphElement);
const resume = element('resume', HTMLParagraphElement);
const barre = element('occupation', HTMLDivElement);
const libre = element('libre', HTMLUListElement);
const zoneSchema = element('zone-schema', HTMLParagraphElement);
const lienSchema = element('lien-schema', HTMLAnchorElement);
/** Adresse de l'outil de schéma, telle qu'écrite dans la page (préfixe de base compris). */
const adresseSchema = lienSchema.getAttribute('href') ?? '';
lienSchema.prepend(icone('schema'));

const formulaire = gestionSaisieMultiple(
  [champReseau, champBesoins],
  element('erreur', HTMLParagraphElement),
  element('resultat', HTMLElement),
);

/** Nombre de couleurs de la palette des sous-réseaux (classes seg-0 à seg-7 dans main.css). */
const NB_COULEURS = 8;

const nombre = (/** @type {number} */ n) => n.toLocaleString('fr-FR');

/** @type {ResultatVLSM | null} */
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

  const taux = (Math.round((r.adressesAllouees / r.adressesTotales) * 1000) / 10).toLocaleString('fr-FR');
  resume.textContent =
    `${r.sousReseaux.length} sous-réseau${r.sousReseaux.length > 1 ? 'x' : ''} dans ${reseau} : ` +
    `${nombre(r.adressesAllouees)} adresses allouées sur ${nombre(r.adressesTotales)} (${taux} %).`;

  afficherOccupation(r, taux);

  corps.replaceChildren(
    ...r.sousReseaux.map((s, i) => {
      const [nom, ...valeurs] = cellules(s);
      const tr = creer('tr');
      const th = creer('th', { scope: 'row' });
      // Même couleur que le segment de la barre d'occupation.
      th.append(creer('span', { class: `pastille-seg seg-${i % NB_COULEURS}`, 'aria-hidden': 'true' }), nom);
      tr.append(th);
      valeurs.forEach((v, j) => {
        // Colonnes 0 et 1 : nombres d'hôtes, alignés à droite ; les suivantes : adresses.
        tr.append(creer('td', { class: j < 2 ? 'nombre' : 'mono' }, v || '—'));
      });
      return tr;
    }),
  );

  afficherLienSchema(r, reseau);

  libre.replaceChildren(
    ...(r.espaceLibre.length === 0
      ? [creer('li', { class: 'vide' }, 'Aucun : le réseau est entièrement utilisé.')]
      : r.espaceLibre.map((b) => creer('li', {}, `${formatIPv4(b.reseau)}/${b.prefixe}`))),
  );
}

/**
 * Barre d'occupation : un segment coloré par sous-réseau, proportionnel à sa taille ; le fond
 * hachuré représente l'espace libre. Les segments existants sont réutilisés pour que leur largeur
 * s'anime d'un calcul à l'autre (transition CSS sur --part).
 * @param {ResultatVLSM} r
 * @param {string} taux pourcentage déjà formaté
 */
function afficherOccupation(r, taux) {
  const existants = [...barre.children];
  r.sousReseaux.forEach((s, i) => {
    const segment = existants[i] ?? barre.appendChild(creer('span'));
    segment.className = `segment seg-${i % NB_COULEURS}`;
    segment.setAttribute('style', `--part: ${(s.taille / r.adressesTotales) * 100}%`);
    segment.setAttribute('title', `${s.nom} : ${formatIPv4(s.reseau)}/${s.prefixe}`);
  });
  for (const segment of existants.slice(r.sousReseaux.length)) segment.remove();
  barre.setAttribute(
    'aria-label',
    `Occupation du réseau : ${taux} % des adresses allouées à ${r.sousReseaux.length} sous-réseau${r.sousReseaux.length > 1 ? 'x' : ''}.`,
  );
}

/**
 * Lien « Dessiner le schéma de ce plan » : l'outil de schéma s'ouvre avec ce découpage (VLAN 10, 20…),
 * sans lien WAN. Masqué si le découpage compte plus de sous-réseaux qu'un schéma n'en accepte.
 * @param {ResultatVLSM} r
 * @param {string} reseau réseau découpé, en notation CIDR
 */
function afficherLienSchema(r, reseau) {
  try {
    const parametres = new URLSearchParams({ titre: `Plan VLSM · ${reseau}`, wan: '', reseaux: lignesDepuisVLSM(r) });
    lienSchema.href = `${adresseSchema}?${parametres}`;
    zoneSchema.hidden = false;
  } catch (erreur) {
    if (!(erreur instanceof ErreurSaisie)) throw erreur;
    zoneSchema.hidden = true;
  }
}

/** Les exports lisent le dernier résultat valide au moment du clic. */
function exporter(/** @type {(r: ResultatVLSM) => string} */ format) {
  return () => (dernierResultat ? format(dernierResultat) : '');
}

const boutonTelecharger = creer('button', { type: 'button', class: 'bouton-secondaire' });
boutonTelecharger.append(icone('telecharger'), creer('span', {}, 'Télécharger le CSV'));
boutonTelecharger.addEventListener('click', () => {
  if (!dernierResultat) return;
  // BOM UTF-8 : sans lui, Excel ouvre le fichier en Windows-1252 et abîme les accents.
  telecharger(`﻿${versCSV(dernierResultat)}`, 'vlsm.csv', 'text/csv;charset=utf-8');
});
element('exports', HTMLDivElement).replaceChildren(
  boutonCopier(exporter(versCSV), 'Tableau en CSV', 'Copier en CSV'),
  boutonCopier(exporter(versMarkdown), 'Tableau en Markdown', 'Copier en Markdown'),
  boutonTelecharger,
);

const { synchroniser } = partagerParURL([
  ['reseau', champReseau],
  ['besoins', champBesoins],
  ['slash31', option31],
]);
const recalculer = () => formulaire.executer(calculer);
champReseau.addEventListener('input', recalculer);
champBesoins.addEventListener('input', recalculer);
option31.addEventListener('change', recalculer);
ajouterExemples(
  element('formulaire', HTMLFormElement),
  [
    {
      libelle: 'PME en /24',
      valeurs: [
        [champReseau, '192.168.10.0/24'],
        [champBesoins, 'Bureaux 60\nProduction 28\nVoIP 12\nWAN 2'],
        [option31, false],
      ],
    },
    {
      libelle: 'Campus en /16',
      valeurs: [
        [champReseau, '10.10.0.0/16'],
        [champBesoins, 'Étudiants 4000\nWi-Fi 2000\nPersonnel 1000\nServeurs 250\nGestion 50'],
        [option31, false],
      ],
    },
    {
      libelle: 'Liaisons en /31',
      valeurs: [
        [champReseau, '172.16.0.0/27'],
        [champBesoins, 'LAN 10\nRouteur A-B 2\nRouteur B-C 2\nRouteur C-A 2'],
        [option31, true],
      ],
    },
  ],
  synchroniser,
);
element('formulaire', HTMLFormElement).addEventListener('submit', (e) => e.preventDefault());
recalculer();
