import { ajouterExemples } from '../../components/ui/exemples.js';
import { icone } from '../../components/ui/icones.js';
import { boutonCopier, element, gestionSaisieMultiple, telecharger } from '../../components/ui/resultats.js';
import { ErreurSaisie, formatIPv4, parseAdresseEtMasque } from '../../core/ipv4/index.js';
import { lignesDepuisVLSM } from '../../core/schema/depuis-vlsm.js';
import { calculerVLSM, cellules, parseBesoins, versCSV, versMarkdown } from '../../core/vlsm.js';
import { compte, nombre, tr } from '../../i18n/index.js';
import { creer } from '../commun.js';
import { partagerParURL } from '../partage-url.js';

/** @typedef {import('../../core/vlsm.js').ResultatVLSM} ResultatVLSM */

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

/** Nombre de sous-réseaux, accordé. @param {number} n */
const sousReseaux = (n) => compte(n, ['sous-réseau', 'sous-réseaux'], ['subnet', 'subnets']);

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
    ? tr(
        `${formatIPv4(adresse)} n’est pas l’adresse réseau de son /${prefixe} : le découpage part de ${reseau}.`,
        `${formatIPv4(adresse)} is not the network address of its /${prefixe}: the split starts from ${reseau}.`,
      )
    : '';
  note.hidden = !r.normalise;

  const taux = tr(
    `${nombre(Math.round((r.adressesAllouees / r.adressesTotales) * 1000) / 10)} %`,
    `${nombre(Math.round((r.adressesAllouees / r.adressesTotales) * 1000) / 10)}%`,
  );
  resume.textContent = tr(
    `${sousReseaux(r.sousReseaux.length)} dans ${reseau} : ` +
      `${nombre(r.adressesAllouees)} adresses allouées sur ${nombre(r.adressesTotales)} (${taux}).`,
    `${sousReseaux(r.sousReseaux.length)} in ${reseau}: ` +
      `${nombre(r.adressesAllouees)} of ${nombre(r.adressesTotales)} addresses allocated (${taux}).`,
  );

  afficherOccupation(r, taux);

  corps.replaceChildren(
    ...r.sousReseaux.map((s, i) => {
      const [nom, ...valeurs] = cellules(s);
      const ligne = creer('tr');
      const th = creer('th', { scope: 'row' });
      // Même couleur que le segment de la barre d'occupation.
      th.append(creer('span', { class: `pastille-seg seg-${i % NB_COULEURS}`, 'aria-hidden': 'true' }), nom);
      ligne.append(th);
      valeurs.forEach((v, j) => {
        // Colonnes 0 et 1 : nombres d'hôtes, alignés à droite ; les suivantes : adresses.
        ligne.append(creer('td', { class: j < 2 ? 'nombre' : 'mono' }, v || '—'));
      });
      return ligne;
    }),
  );

  afficherLienSchema(r, reseau);

  libre.replaceChildren(
    ...(r.espaceLibre.length === 0
      ? [
          creer(
            'li',
            { class: 'vide' },
            tr('Aucun : le réseau est entièrement utilisé.', 'None: the network is fully used.'),
          ),
        ]
      : r.espaceLibre.map((b) => creer('li', {}, `${formatIPv4(b.reseau)}/${b.prefixe}`))),
  );
}

/**
 * Barre d'occupation : un segment coloré par sous-réseau, proportionnel à sa taille ; le fond
 * hachuré représente l'espace libre. Les segments existants sont réutilisés pour que leur largeur
 * s'anime d'un calcul à l'autre (transition CSS sur --part).
 * @param {ResultatVLSM} r
 * @param {string} taux pourcentage déjà formaté (« 56,3 % »)
 */
function afficherOccupation(r, taux) {
  const existants = [...barre.children];
  r.sousReseaux.forEach((s, i) => {
    const segment = existants[i] ?? barre.appendChild(creer('span'));
    segment.className = `segment seg-${i % NB_COULEURS}`;
    segment.setAttribute('style', `--part: ${(s.taille / r.adressesTotales) * 100}%`);
    segment.setAttribute('title', `${s.nom}${tr(' : ', ': ')}${formatIPv4(s.reseau)}/${s.prefixe}`);
  });
  for (const segment of existants.slice(r.sousReseaux.length)) segment.remove();
  barre.setAttribute(
    'aria-label',
    tr(
      `Occupation du réseau : ${taux} des adresses allouées à ${sousReseaux(r.sousReseaux.length)}.`,
      `Network usage: ${taux} of the addresses allocated to ${sousReseaux(r.sousReseaux.length)}.`,
    ),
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
    const parametres = new URLSearchParams({
      titre: tr(`Plan VLSM · ${reseau}`, `VLSM plan · ${reseau}`),
      wan: '',
      reseaux: lignesDepuisVLSM(r),
    });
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
boutonTelecharger.append(icone('telecharger'), creer('span', {}, tr('Télécharger le CSV', 'Download CSV')));
boutonTelecharger.addEventListener('click', () => {
  if (!dernierResultat) return;
  // BOM UTF-8 : sans lui, Excel ouvre le fichier en Windows-1252 et abîme les accents.
  telecharger(`﻿${versCSV(dernierResultat)}`, 'vlsm.csv', 'text/csv;charset=utf-8');
});
element('exports', HTMLDivElement).replaceChildren(
  boutonCopier(exporter(versCSV), tr('Tableau en CSV', 'CSV table'), tr('Copier en CSV', 'Copy as CSV')),
  boutonCopier(
    exporter(versMarkdown),
    tr('Tableau en Markdown', 'Markdown table'),
    tr('Copier en Markdown', 'Copy as Markdown'),
  ),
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
      libelle: tr('PME en /24', 'Small business /24'),
      valeurs: [
        [champReseau, '192.168.10.0/24'],
        [champBesoins, tr('Bureaux 60\nProduction 28\nVoIP 12\nWAN 2', 'Offices 60\nProduction 28\nVoIP 12\nWAN 2')],
        [option31, false],
      ],
    },
    {
      libelle: tr('Campus en /16', 'Campus /16'),
      valeurs: [
        [champReseau, '10.10.0.0/16'],
        [
          champBesoins,
          tr(
            'Étudiants 4000\nWi-Fi 2000\nPersonnel 1000\nServeurs 250\nGestion 50',
            'Students 4000\nWi-Fi 2000\nStaff 1000\nServers 250\nManagement 50',
          ),
        ],
        [option31, false],
      ],
    },
    {
      libelle: tr('Liaisons en /31', '/31 links'),
      valeurs: [
        [champReseau, '172.16.0.0/27'],
        [
          champBesoins,
          tr('LAN 10\nRouteur A-B 2\nRouteur B-C 2\nRouteur C-A 2', 'LAN 10\nRouter A-B 2\nRouter B-C 2\nRouter C-A 2'),
        ],
        [option31, true],
      ],
    },
  ],
  synchroniser,
);
element('formulaire', HTMLFormElement).addEventListener('submit', (e) => e.preventDefault());
recalculer();
