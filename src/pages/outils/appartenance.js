import { ajouterExemples } from '../../components/ui/exemples.js';
import { annonceDifferee, boutonCopier, element, gestionSaisieMultiple } from '../../components/ui/resultats.js';
import {
  appartenance,
  chevauchements,
  cidr,
  noteNormalisation,
  parseAdresseSeule,
  parseReseaux,
  rapportChevauchements,
  roleAdresse,
} from '../../core/appartenance.js';
import { formatIPv4 } from '../../core/ipv4/index.js';
import { textes } from '../../i18n/appartenance.js';
import { compte, nombre } from '../../i18n/index.js';
import '../commun.js';
import { creer } from '../../components/ui/dom.js';
import { partagerParURL } from '../partage-url.js';

/** @typedef {import('../../core/appartenance.js').Reseau} Reseau */
/** @typedef {import('../../core/appartenance.js').ResultatChevauchements} ResultatChevauchements */

const champReseaux = element('reseaux', HTMLTextAreaElement);
const champAdresse = element('adresse', HTMLInputElement);
const formulaireHTML = element('formulaire', HTMLFormElement);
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

/** Rôle d'une adresse dans un bloc. @param {'reseau' | 'diffusion' | 'hote'} role */
const nomRole = (role) =>
  ({
    reseau: textes().adresseReseau,
    diffusion: textes().adresseDiffusion,
    hote: textes().hote,
  })[role];

/** @type {ResultatChevauchements | null} */
let dernierResultat = null;

const annonce = annonceDifferee();

function calculer() {
  const reseaux = formulaire.lire(champReseaux, () => parseReseaux(champReseaux.value));
  const texteAdresse = champAdresse.value.trim();
  const adresse = texteAdresse === '' ? null : formulaire.lire(champAdresse, () => parseAdresseSeule(texteAdresse));

  afficherNote(reseaux);
  afficherAppartenance(adresse, reseaux);
  dernierResultat = chevauchements(reseaux);
  afficherChevauchements(dernierResultat, reseaux.length);
  annonce.programmer(`${verdict.textContent} ${resumeChevauchements.textContent}`);
}

/**
 * Signale les lignes dont l'adresse n'était pas l'adresse réseau : elles ont été ramenées au bloc.
 * @param {Reseau[]} reseaux
 */
function afficherNote(reseaux) {
  const texte = noteNormalisation(reseaux);
  note.hidden = texte === null;
  note.textContent = texte ?? '';
}

/**
 * @param {number | null} adresse null si aucune adresse n'est saisie
 * @param {Reseau[]} reseaux
 */
function afficherAppartenance(adresse, reseaux) {
  if (adresse === null) {
    verdict.className = 'verdict invite';
    verdict.textContent = textes().saisissezAdresseSavoirQuels;
    zoneContenants.hidden = true;
    return;
  }
  const ip = formatIPv4(adresse);
  const { contenants, plusSpecifique } = appartenance(adresse, reseaux);

  if (plusSpecifique === null) {
    verdict.className = 'verdict non';
    verdict.textContent =
      reseaux.length === 1
        ? textes().appartient(ip, cidr(reseaux[0]))
        : textes().appartientAucunReseaux(ip, nombre(reseaux.length));
    zoneContenants.hidden = true;
    return;
  }

  const role = roleAdresse(adresse, plusSpecifique);
  const avertissement = role === 'hote' ? '' : textes().attentionCBlocAttribue(role === 'reseau');
  const nom = plusSpecifique.nom ? `${plusSpecifique.nom}, ` : '';
  verdict.className = role === 'hote' ? 'verdict oui' : 'verdict attention';
  verdict.textContent = textes().appartientCorrespondanceLongueLigne(
    ip,
    compte(contenants.length, textes().reseaux),
    nombre(reseaux.length),
    nom,
    cidr(plusSpecifique),
    plusSpecifique.ligne,
    avertissement,
  );

  legendeContenants.textContent = textes().reseauxContiennent(ip);
  corpsContenants.replaceChildren(
    ...contenants.map((r) => {
      const ligne = creer('tr', r === plusSpecifique ? { class: 'retenu' } : {});
      const th = creer('th', { scope: 'row', class: 'nombre' }, String(r.ligne));
      const tdNom = creer('td', {}, r.nom || '—');
      if (r === plusSpecifique) tdNom.append(' ', creer('span', { class: 'badge' }, textes().specifique));
      ligne.append(
        th,
        tdNom,
        creer('td', { class: 'mono' }, cidr(r)),
        creer('td', { class: 'mono' }, `${formatIPv4(r.debut)} – ${formatIPv4(r.fin)}`),
        creer('td', {}, nomRole(roleAdresse(adresse, r))),
      );
      return ligne;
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
        ? textes().seulReseauRienComparer
        : textes().aucunChevauchementReseauxDisjoints(nombre(nbReseaux));
    zoneChevauchements.hidden = true;
    return;
  }
  resumeChevauchements.className = 'verdict attention';
  const nbChevauchements = compte(total, textes().chevauchements);
  resumeChevauchements.textContent = textes().entreReseaux(
    nbChevauchements,
    nombre(nbReseaux),
    total > paires.length,
    paires.length,
  );

  corpsChevauchements.replaceChildren(
    ...paires.map((p) => {
      const ligne = creer('tr');
      ligne.append(
        celluleReseau(p.englobant, 'th'),
        creer('td', {}, p.relation === 'identique' ? textes().identique2 : textes().contient),
        celluleReseau(p.inclus, 'td'),
      );
      return ligne;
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
    creer('span', { class: 'detail' }, `${textes().ligne2} ${r.ligne}${r.nom ? ` · ${r.nom}` : ''}`),
  );
  return cellule;
}

element('exports', HTMLDivElement).replaceChildren(
  boutonCopier(
    () => (dernierResultat ? rapportChevauchements(dernierResultat) : ''),
    textes().listeChevauchements,
    textes().copierListe,
  ),
);

const { synchroniser } = partagerParURL([
  ['reseaux', champReseaux],
  ['ip', champAdresse],
]);
// Une saisie en cours annule l'annonce en attente : elle pourrait ne plus correspondre (ex. erreur).
const resultat = element('resultat', HTMLElement);
const recalculer = () => {
  annonce.annuler();
  formulaire.executer(calculer);
  // Saisie invalide (résultat masqué) : le prochain résultat valide sera annoncé, même identique.
  if (resultat.hidden) annonce.invalider();
};
champReseaux.addEventListener('input', recalculer);
champAdresse.addEventListener('input', recalculer);
ajouterExemples(
  formulaireHTML,
  [
    {
      libelle: textes().longPrefixe,
      valeurs: [
        [champReseaux, textes().defautOperateurSiteVlan],
        [champAdresse, '10.1.5.42'],
      ],
    },
    {
      libelle: textes().doublonsInclusions,
      valeurs: [
        [champReseaux, textes().vpnVpnBBureau],
        [champAdresse, '172.16.9.1'],
      ],
    },
    {
      libelle: textes().aucunChevauchement2,
      valeurs: [
        [champReseaux, textes().parisLyonLille],
        [champAdresse, '10.4.0.1'],
      ],
    },
  ],
  synchroniser,
);
formulaireHTML.addEventListener('submit', (e) => e.preventDefault());
recalculer();
