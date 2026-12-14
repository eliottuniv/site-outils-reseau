import { ajouterExemples } from '../../components/ui/exemples.js';
import { icone } from '../../components/ui/icones.js';
import { boutonCopier, element, gestionSaisieMultiple, telecharger } from '../../components/ui/resultats.js';
import { ErreurSaisie, formatIPv4, parseAdresseEtMasque } from '../../core/ipv4/index.js';
import { lignesDepuisVLSM } from '../../core/schema/depuis-vlsm.js';
import { calculerVLSM, parseBesoins, versCSV, versMarkdown } from '../../core/vlsm.js';
import { compte, nombre } from '../../i18n/index.js';
import { textes } from '../../i18n/vlsm.js';
import '../commun.js';
import { creer } from '../../components/ui/dom.js';
import { partagerParURL } from '../partage-url.js';

/** @typedef {import('../../core/vlsm.js').ResultatVLSM} ResultatVLSM */
/** @typedef {import('../../core/vlsm.js').SousReseauVLSM} SousReseauVLSM */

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

/** Nombre de couleurs de la palette des sous-réseaux (classes seg-0 à seg-7, styles/pages/vlsm.css). */
const NB_COULEURS = 8;

/** Nombre de sous-réseaux, accordé. @param {number} n */
const sousReseaux = (n) => compte(n, textes().sousReseaux);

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
  note.textContent = r.normalise ? textes().adresseReseauDecoupagePart(formatIPv4(adresse), prefixe, reseau) : '';
  note.hidden = !r.normalise;

  const taux = textes().texte(nombre(Math.round((r.adressesAllouees / r.adressesTotales) * 1000) / 10));
  resume.textContent = textes().adressesAllouees(
    sousReseaux(r.sousReseaux.length),
    reseau,
    nombre(r.adressesAllouees),
    nombre(r.adressesTotales),
    taux,
  );

  afficherOccupation(r, taux);

  corps.replaceChildren(...r.sousReseaux.map(ligneSousReseau));

  afficherLienSchema(r, reseau);

  libre.replaceChildren(
    ...(r.espaceLibre.length === 0
      ? [creer('li', { class: 'vide' }, textes().aucunReseauEntierementUtilise)]
      : r.espaceLibre.map((b) => creer('li', {}, `${formatIPv4(b.reseau)}/${b.prefixe}`))),
  );
}

/**
 * Cellule à valeur principale et précision secondaire (« 126 » et « 100 demandés »).
 * @param {string} libelle libellé de la colonne, repris en fiche sous 640 px
 * @param {string} classe
 * @param {string} principale
 * @param {string} secondaire
 * @param {boolean} [secondaireMono] la précision est une adresse (masque) plutôt qu'un texte
 */
function cellule(libelle, classe, principale, secondaire, secondaireMono = false) {
  const td = creer('td', { class: classe, 'data-libelle': libelle });
  td.append(
    creer('span', { class: 'mono' }, principale),
    creer('span', { class: secondaireMono ? 'secondaire mono' : 'secondaire' }, secondaire),
  );
  return td;
}

/**
 * Une ligne du plan : nom (jamais coupé dans un mot), hôtes disponibles sur demandés, réseau et masque,
 * plage d'hôtes d'un seul tenant, diffusion, copie du réseau. L'export garde une colonne par valeur.
 * @param {SousReseauVLSM} s
 * @param {number} i rang, pour la couleur du segment de la barre d'occupation
 */
function ligneSousReseau(s, i) {
  const t = textes();
  const cidr = `${formatIPv4(s.reseau)}/${s.prefixe}`;
  const th = creer('th', { scope: 'row', class: 'nom' });
  th.append(creer('span', { class: `pastille-seg seg-${i % NB_COULEURS}`, 'aria-hidden': 'true' }), s.nom);
  const plage = creer('td', { class: 'plage', 'data-libelle': t.plageHotes });
  plage.append(
    creer('span', { class: 'mono' }, formatIPv4(s.premierHote)),
    creer('span', { class: 'tiret', 'aria-hidden': 'true' }, ' – '),
    creer('span', { class: 'mono' }, formatIPv4(s.dernierHote)),
  );
  const action = creer('td', { class: 'action' });
  action.append(boutonCopier(cidr, t.reseauDe(s.nom)));
  const ligne = creer('tr');
  ligne.append(
    th,
    cellule(t.hotes, 'nombre', nombre(s.hotesDisponibles), compte(s.hotesDemandes, t.demandes)),
    cellule(t.reseau, 'reseau', cidr, formatIPv4(s.masque), true),
    plage,
    creer('td', { class: 'mono', 'data-libelle': t.diffusion }, s.broadcast === null ? '—' : formatIPv4(s.broadcast)),
    action,
  );
  return ligne;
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
    segment.setAttribute('title', `${s.nom}${textes().texte2}${formatIPv4(s.reseau)}/${s.prefixe}`);
  });
  for (const segment of existants.slice(r.sousReseaux.length)) segment.remove();
  barre.setAttribute('aria-label', textes().occupationReseauAdressesAllouees(taux, sousReseaux(r.sousReseaux.length)));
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
      titre: textes().planVlsm(reseau),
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
boutonTelecharger.append(icone('telecharger'), creer('span', {}, textes().telechargerCsv));
boutonTelecharger.addEventListener('click', () => {
  if (!dernierResultat) return;
  // BOM UTF-8 : sans lui, Excel ouvre le fichier en Windows-1252 et abîme les accents.
  telecharger(`﻿${versCSV(dernierResultat)}`, 'vlsm.csv', 'text/csv;charset=utf-8');
});
element('exports', HTMLDivElement).replaceChildren(
  boutonCopier(exporter(versCSV), textes().tableauCsv, textes().copierCsv),
  boutonCopier(exporter(versMarkdown), textes().tableauMarkdown, textes().copierMarkdown),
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
      libelle: textes().pme,
      valeurs: [
        [champReseau, '192.168.10.0/24'],
        [champBesoins, textes().bureauxProductionVoipWan],
        [option31, false],
      ],
    },
    {
      libelle: textes().campus,
      valeurs: [
        [champReseau, '10.10.0.0/16'],
        [champBesoins, textes().etudiantsWiFiPersonnel],
        [option31, false],
      ],
    },
    {
      libelle: textes().liaisons,
      valeurs: [
        [champReseau, '172.16.0.0/27'],
        [champBesoins, textes().lanRouteurBRouteur],
        [option31, true],
      ],
    },
  ],
  synchroniser,
);
element('formulaire', HTMLFormElement).addEventListener('submit', (e) => e.preventDefault());
recalculer();
