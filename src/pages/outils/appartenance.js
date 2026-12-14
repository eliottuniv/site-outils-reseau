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
import { compte, nombre, tr } from '../../i18n/index.js';
import { creer } from '../commun.js';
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
    reseau: tr('Adresse réseau', 'Network address'),
    diffusion: tr('Adresse de diffusion', 'Broadcast address'),
    hote: tr('Hôte', 'Host'),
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
    verdict.textContent = tr(
      'Saisissez une adresse pour savoir à quels réseaux elle appartient.',
      'Enter an address to find out which networks it belongs to.',
    );
    zoneContenants.hidden = true;
    return;
  }
  const ip = formatIPv4(adresse);
  const { contenants, plusSpecifique } = appartenance(adresse, reseaux);

  if (plusSpecifique === null) {
    verdict.className = 'verdict non';
    verdict.textContent =
      reseaux.length === 1
        ? tr(`${ip} n’appartient pas à ${cidr(reseaux[0])}.`, `${ip} is not in ${cidr(reseaux[0])}.`)
        : tr(
            `${ip} n’appartient à aucun des ${nombre(reseaux.length)} réseaux.`,
            `${ip} is in none of the ${nombre(reseaux.length)} networks.`,
          );
    zoneContenants.hidden = true;
    return;
  }

  const role = roleAdresse(adresse, plusSpecifique);
  const avertissement =
    role === 'hote'
      ? ''
      : tr(
          ` Attention : c’est l’${role === 'reseau' ? 'adresse réseau' : 'adresse de diffusion'} de ce bloc, qu’on n’attribue pas à un hôte.`,
          ` Warning: this is the ${role === 'reseau' ? 'network address' : 'broadcast address'} of this block, which is not assigned to a host.`,
        );
  const nom = plusSpecifique.nom ? `${plusSpecifique.nom}, ` : '';
  verdict.className = role === 'hote' ? 'verdict oui' : 'verdict attention';
  verdict.textContent = tr(
    `${ip} appartient à ${compte(contenants.length, ['réseau', 'réseaux'], ['network', 'networks'])} sur ${nombre(reseaux.length)}. ` +
      `Correspondance la plus longue : ${nom}${cidr(plusSpecifique)} (ligne ${plusSpecifique.ligne}).${avertissement}`,
    `${ip} is in ${compte(contenants.length, ['réseau', 'réseaux'], ['network', 'networks'])} out of ${nombre(reseaux.length)}. ` +
      `Longest prefix match: ${nom}${cidr(plusSpecifique)} (line ${plusSpecifique.ligne}).${avertissement}`,
  );

  legendeContenants.textContent = tr(`Réseaux qui contiennent ${ip}`, `Networks that contain ${ip}`);
  corpsContenants.replaceChildren(
    ...contenants.map((r) => {
      const ligne = creer('tr', r === plusSpecifique ? { class: 'retenu' } : {});
      const th = creer('th', { scope: 'row', class: 'nombre' }, String(r.ligne));
      const tdNom = creer('td', {}, r.nom || '—');
      if (r === plusSpecifique)
        tdNom.append(' ', creer('span', { class: 'badge' }, tr('Plus spécifique', 'Most specific')));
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
        ? tr('Un seul réseau : rien à comparer.', 'A single network: nothing to compare.')
        : tr(
            `Aucun chevauchement : les ${nombre(nbReseaux)} réseaux sont disjoints.`,
            `No overlap: the ${nombre(nbReseaux)} networks are disjoint.`,
          );
    zoneChevauchements.hidden = true;
    return;
  }
  resumeChevauchements.className = 'verdict attention';
  const nbChevauchements = compte(total, ['chevauchement', 'chevauchements'], ['overlap', 'overlaps']);
  resumeChevauchements.textContent = tr(
    `${nbChevauchements} entre les ${nombre(nbReseaux)} réseaux.` +
      (total > paires.length ? ` Les ${paires.length} premiers sont détaillés.` : ''),
    `${nbChevauchements} among the ${nombre(nbReseaux)} networks.` +
      (total > paires.length ? ` The first ${paires.length} are listed.` : ''),
  );

  corpsChevauchements.replaceChildren(
    ...paires.map((p) => {
      const ligne = creer('tr');
      ligne.append(
        celluleReseau(p.englobant, 'th'),
        creer('td', {}, p.relation === 'identique' ? tr('identique à', 'identical to') : tr('contient', 'contains')),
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
    creer('span', { class: 'detail' }, `${tr('ligne', 'line')} ${r.ligne}${r.nom ? ` · ${r.nom}` : ''}`),
  );
  return cellule;
}

element('exports', HTMLDivElement).replaceChildren(
  boutonCopier(
    () => (dernierResultat ? rapportChevauchements(dernierResultat) : ''),
    tr('Liste des chevauchements', 'List of overlaps'),
    tr('Copier la liste', 'Copy the list'),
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
      libelle: tr('Plus long préfixe', 'Longest prefix'),
      valeurs: [
        [
          champReseaux,
          tr(
            'Défaut 0.0.0.0/0\nOpérateur 10.0.0.0/8\nSite 10.1.0.0/16\nVLAN 10.1.5.0/24',
            'Default 0.0.0.0/0\nCarrier 10.0.0.0/8\nSite 10.1.0.0/16\nVLAN 10.1.5.0/24',
          ),
        ],
        [champAdresse, '10.1.5.42'],
      ],
    },
    {
      libelle: tr('Doublons et inclusions', 'Duplicates and nesting'),
      valeurs: [
        [
          champReseaux,
          tr(
            'VPN A 172.16.0.0/16\nVPN B 172.16.0.0 255.255.0.0\nBureau 172.16.8.0/22\nDMZ 192.168.50.0/24',
            'VPN A 172.16.0.0/16\nVPN B 172.16.0.0 255.255.0.0\nOffice 172.16.8.0/22\nDMZ 192.168.50.0/24',
          ),
        ],
        [champAdresse, '172.16.9.1'],
      ],
    },
    {
      libelle: tr('Aucun chevauchement', 'No overlap'),
      valeurs: [
        [
          champReseaux,
          tr(
            'Paris 10.1.0.0/16\nLyon 10.2.0.0/16\nLille 10.3.0.0/16',
            'London 10.1.0.0/16\nLeeds 10.2.0.0/16\nBristol 10.3.0.0/16',
          ),
        ],
        [champAdresse, '10.4.0.1'],
      ],
    },
  ],
  synchroniser,
);
formulaireHTML.addEventListener('submit', (e) => e.preventDefault());
recalculer();
