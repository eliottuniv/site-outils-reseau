import {
  appartenance,
  chevauchements,
  cidr,
  parseAdresseSeule,
  parseReseaux,
  rapportChevauchements,
  roleAdresse,
} from '../lib/appartenance.js';
import { formatIPv4 } from '../lib/ipv4.js';
import { annoncer, creer } from './shared/layout.js';
import { boutonCopier, element, gestionSaisieMultiple } from './shared/resultats.js';
import { partagerParURL } from './shared/url-state.js';

/** @typedef {import('../lib/appartenance.js').Reseau} Reseau */
/** @typedef {import('../lib/appartenance.js').ResultatChevauchements} ResultatChevauchements */

const champReseaux = element('reseaux', HTMLTextAreaElement);
const champAdresse = element('adresse', HTMLInputElement);
const note = element('note', HTMLParagraphElement);
const verdict = element('verdict', HTMLParagraphElement);
const zoneContenants = element('zone-contenants', HTMLDivElement);
const legendeContenants = element('legende-contenants', HTMLTableCaptionElement);
const corpsContenants = element('contenants', HTMLTableSectionElement);
const resumeChevauchements = element('resume-chevauchements', HTMLParagraphElement);
const zoneChevauchements = element('zone-chevauchements', HTMLDivElement);
const corpsChevauchements = element('chevauchements', HTMLTableSectionElement);

const formulaire = gestionSaisieMultiple(
  [champReseaux, champAdresse],
  element('erreur', HTMLParagraphElement),
  element('resultat', HTMLElement),
);

/** Nombre de lignes normalisées citées dans la note ; les autres sont seulement comptées. */
const MAX_LIGNES_NOTE = 5;

const ROLES = { reseau: 'Adresse réseau', diffusion: 'Adresse de diffusion', hote: 'Hôte' };

const pluriel = (/** @type {number} */ n, /** @type {string} */ mot) =>
  `${n.toLocaleString('fr-FR')} ${mot}${n > 1 ? 's' : ''}`;

/** @type {ResultatChevauchements | null} */
let dernierResultat = null;

/**
 * Délai avant d'annoncer les conclusions aux lecteurs d'écran : le calcul suit chaque frappe,
 * l'annonce attend une pause pour ne pas interrompre la saisie.
 */
const DELAI_ANNONCE = 1000;
/** @type {ReturnType<typeof setTimeout> | undefined} */
let minuteurAnnonce;
/** @type {string | null} dernières conclusions annoncées ; null au chargement, où la page est lue en entier */
let derniereAnnonce = null;

/** Annonce les verdicts après une pause dans la frappe, s'ils ont changé depuis la dernière annonce. */
function programmerAnnonce() {
  clearTimeout(minuteurAnnonce);
  const message = `${verdict.textContent} ${resumeChevauchements.textContent}`;
  if (derniereAnnonce === null) {
    derniereAnnonce = message;
    return;
  }
  minuteurAnnonce = setTimeout(() => {
    if (message === derniereAnnonce) return;
    derniereAnnonce = message;
    annoncer(message);
  }, DELAI_ANNONCE);
}

function calculer() {
  const reseaux = formulaire.lire(champReseaux, () => parseReseaux(champReseaux.value));
  const texteAdresse = champAdresse.value.trim();
  const adresse = texteAdresse === '' ? null : formulaire.lire(champAdresse, () => parseAdresseSeule(texteAdresse));

  afficherNote(reseaux);
  afficherAppartenance(adresse, reseaux);
  dernierResultat = chevauchements(reseaux);
  afficherChevauchements(dernierResultat, reseaux.length);
  programmerAnnonce();
}

/**
 * Signale les lignes dont l'adresse n'était pas l'adresse réseau : elles ont été ramenées au bloc.
 * @param {Reseau[]} reseaux
 */
function afficherNote(reseaux) {
  const normalises = reseaux.filter((r) => r.saisie !== null);
  note.hidden = normalises.length === 0;
  if (note.hidden) return;
  const exemples = normalises
    .slice(0, MAX_LIGNES_NOTE)
    .map((r) => `ligne ${r.ligne} : ${formatIPv4(/** @type {number} */ (r.saisie))}/${r.prefixe} → ${cidr(r)}`);
  const reste = normalises.length - exemples.length;
  note.textContent =
    `${normalises.length > 1 ? 'Ces adresses ne sont pas des adresses réseau' : 'Cette adresse n’est pas une adresse réseau'} ` +
    `et ${normalises.length > 1 ? 'ont été ramenées' : 'a été ramenée'} au bloc qui la contient : ${exemples.join(' ; ')}` +
    `${reste > 0 ? ` ; et ${pluriel(reste, 'autre')}` : ''}.`;
}

/**
 * @param {number | null} adresse null si aucune adresse n'est saisie
 * @param {Reseau[]} reseaux
 */
function afficherAppartenance(adresse, reseaux) {
  if (adresse === null) {
    verdict.className = 'verdict invite';
    verdict.textContent = 'Saisissez une adresse pour savoir à quels réseaux elle appartient.';
    zoneContenants.hidden = true;
    return;
  }
  const ip = formatIPv4(adresse);
  const { contenants, plusSpecifique } = appartenance(adresse, reseaux);

  if (plusSpecifique === null) {
    verdict.className = 'verdict non';
    verdict.textContent =
      reseaux.length === 1
        ? `${ip} n’appartient pas à ${cidr(reseaux[0])}.`
        : `${ip} n’appartient à aucun des ${reseaux.length.toLocaleString('fr-FR')} réseaux.`;
    zoneContenants.hidden = true;
    return;
  }

  const role = roleAdresse(adresse, plusSpecifique);
  const avertissement =
    role === 'hote'
      ? ''
      : ` Attention : c’est l’${role === 'reseau' ? 'adresse réseau' : 'adresse de diffusion'} de ce bloc, qu’on n’attribue pas à un hôte.`;
  const nom = plusSpecifique.nom ? `${plusSpecifique.nom}, ` : '';
  verdict.className = role === 'hote' ? 'verdict oui' : 'verdict attention';
  verdict.textContent =
    `${ip} appartient à ${contenants.length.toLocaleString('fr-FR')} ${contenants.length > 1 ? 'réseaux' : 'réseau'} sur ${reseaux.length.toLocaleString('fr-FR')}. ` +
    `Correspondance la plus longue : ${nom}${cidr(plusSpecifique)} (ligne ${plusSpecifique.ligne}).${avertissement}`;

  legendeContenants.textContent = `Réseaux qui contiennent ${ip}`;
  corpsContenants.replaceChildren(
    ...contenants.map((r) => {
      const tr = creer('tr', r === plusSpecifique ? { class: 'retenu' } : {});
      const th = creer('th', { scope: 'row', class: 'nombre' }, String(r.ligne));
      const tdNom = creer('td', {}, r.nom || '—');
      if (r === plusSpecifique) tdNom.append(' ', creer('span', { class: 'badge' }, 'Plus spécifique'));
      tr.append(
        th,
        tdNom,
        creer('td', { class: 'mono' }, cidr(r)),
        creer('td', { class: 'mono' }, `${formatIPv4(r.debut)} – ${formatIPv4(r.fin)}`),
        creer('td', {}, ROLES[roleAdresse(adresse, r)]),
      );
      return tr;
    }),
  );
  zoneContenants.hidden = false;
}

/**
 * @param {ResultatChevauchements} resultat
 * @param {number} nbReseaux
 */
function afficherChevauchements({ paires, total }, nbReseaux) {
  if (total === 0) {
    resumeChevauchements.className = 'verdict oui';
    resumeChevauchements.textContent =
      nbReseaux === 1
        ? 'Un seul réseau : rien à comparer.'
        : `Aucun chevauchement : les ${nbReseaux.toLocaleString('fr-FR')} réseaux sont disjoints.`;
    zoneChevauchements.hidden = true;
    return;
  }
  resumeChevauchements.className = 'verdict attention';
  resumeChevauchements.textContent =
    `${pluriel(total, 'chevauchement')} entre les ${nbReseaux.toLocaleString('fr-FR')} réseaux.` +
    (total > paires.length ? ` Les ${paires.length} premiers sont détaillés.` : '');

  corpsChevauchements.replaceChildren(
    ...paires.map((p) => {
      const tr = creer('tr');
      tr.append(
        celluleReseau(p.englobant, 'th'),
        creer('td', {}, p.relation === 'identique' ? 'identique à' : 'contient'),
        celluleReseau(p.inclus, 'td'),
      );
      return tr;
    }),
  );
  zoneChevauchements.hidden = false;
}

/**
 * Cellule « 10.0.0.0/16 » avec, en dessous, « ligne 1 · LAN ».
 * @param {Reseau} r
 * @param {'th' | 'td'} balise
 */
function celluleReseau(r, balise) {
  const cellule = creer(balise, balise === 'th' ? { scope: 'row' } : {});
  cellule.append(
    creer('span', { class: 'mono' }, cidr(r)),
    ' ',
    creer('span', { class: 'detail' }, `ligne ${r.ligne}${r.nom ? ` · ${r.nom}` : ''}`),
  );
  return cellule;
}

element('exports', HTMLDivElement).replaceChildren(
  boutonCopier(
    () => (dernierResultat ? rapportChevauchements(dernierResultat) : ''),
    'Liste des chevauchements',
    'Copier la liste',
  ),
);

partagerParURL([
  ['reseaux', champReseaux],
  ['ip', champAdresse],
]);
// Une saisie en cours annule l'annonce en attente : elle pourrait ne plus correspondre (ex. erreur).
const recalculer = () => {
  clearTimeout(minuteurAnnonce);
  formulaire.executer(calculer);
};
champReseaux.addEventListener('input', recalculer);
champAdresse.addEventListener('input', recalculer);
element('formulaire', HTMLFormElement).addEventListener('submit', (e) => e.preventDefault());
recalculer();
