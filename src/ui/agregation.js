import { listeBlocs, masquePointe, pourcentage, resumeExact, superReseau } from '../lib/agregation.js';
import { cidr, designation, noteNormalisation, parseReseaux } from '../lib/appartenance.js';
import { formatIPv4, prefixeVersMasque } from '../lib/ipv4.js';
import { ajouterExemples } from './shared/exemples.js';
import { creer } from './shared/layout.js';
import { afficherLignes, annonceDifferee, boutonCopier, element, gestionSaisieMultiple } from './shared/resultats.js';
import { partagerParURL } from './shared/url-state.js';

/** @typedef {import('../lib/appartenance.js').Reseau} Reseau */
/** @typedef {import('../lib/agregation.js').Bloc} Bloc */
/** @typedef {import('../lib/agregation.js').ResumeExact} ResumeExact */
/** @typedef {import('../lib/agregation.js').SuperReseau} SuperReseau */

const champReseaux = element('reseaux', HTMLTextAreaElement);
const note = element('note', HTMLParagraphElement);
const verdictExact = element('verdict-exact', HTMLParagraphElement);
const corpsExact = element('blocs-exacts', HTMLTableSectionElement);
const noteRedondants = element('redondants', HTMLParagraphElement);
const verdictSuper = element('verdict-super', HTMLParagraphElement);
const corpsSuper = element('super-reseau', HTMLTableSectionElement);
const zoneEnTrop = element('zone-en-trop', HTMLDivElement);
const resumeEnTrop = element('resume-en-trop', HTMLParagraphElement);
const listeEnTrop = element('blocs-en-trop', HTMLUListElement);

const formulaire = gestionSaisieMultiple(
  [champReseaux],
  element('erreur', HTMLParagraphElement),
  element('resultat', HTMLElement),
);
const annonce = annonceDifferee();

/** Nombre de préfixes redondants cités dans la note ; les autres sont seulement comptés. */
const MAX_REDONDANTS_CITES = 5;

/** Nombre de préfixes détaillés dans la cellule d'un bloc ; les autres sont seulement comptés. */
const MAX_ORIGINES_CITEES = 10;

const nombre = (/** @type {number} */ n) => n.toLocaleString('fr-FR');
const pluriel = (/** @type {number} */ n, /** @type {string} */ singulier, formePluriel = `${singulier}s`) =>
  `${nombre(n)} ${n > 1 ? formePluriel : singulier}`;
const plage = (/** @type {Bloc} */ b) => `${formatIPv4(b.debut)} – ${formatIPv4(b.fin)}`;

/** Derniers préfixes lus, pour les boutons de copie (calcul refait au clic, sans limite de blocs). */
/** @type {Reseau[]} */
let derniersReseaux = [];
/** @type {ResumeExact | null} */
let dernierExact = null;

function calculer() {
  const reseaux = formulaire.lire(champReseaux, () => parseReseaux(champReseaux.value));
  derniersReseaux = reseaux;

  const texteNote = noteNormalisation(reseaux);
  note.hidden = texteNote === null;
  note.textContent = texteNote ?? '';

  dernierExact = resumeExact(reseaux);
  afficherExact(dernierExact, reseaux.length);
  afficherSuper(superReseau(reseaux), dernierExact);
  annonce.programmer(`${verdictExact.textContent} ${verdictSuper.textContent}`);
}

/**
 * @param {ResumeExact} resume
 * @param {number} nbReseaux
 */
function afficherExact({ blocs, redondants, adresses }, nbReseaux) {
  const utiles = nbReseaux - redondants.length;
  const dontRedondants =
    redondants.length > 0 ? ` (dont ${pluriel(redondants.length, 'déjà couvert', 'déjà couverts')} par un autre)` : '';
  if (nbReseaux === 1) {
    verdictExact.className = 'verdict non';
    verdictExact.textContent = `Un seul préfixe : il est son propre résumé, ${cidr(blocs[0].bloc)}.`;
  } else if (blocs.length === 1) {
    verdictExact.className = 'verdict oui';
    verdictExact.textContent = `Les ${nombre(nbReseaux)} préfixes${dontRedondants} se résument exactement en un seul bloc : ${cidr(blocs[0].bloc)}.`;
  } else if (blocs.length < utiles) {
    verdictExact.className = 'verdict oui';
    verdictExact.textContent = `${pluriel(nbReseaux, 'préfixe')}${dontRedondants} se résument en ${pluriel(blocs.length, 'bloc')}, sans aucune adresse en trop (${pluriel(adresses, 'adresse')}).`;
  } else {
    verdictExact.className = 'verdict non';
    // Des préfixes contigus mais non alignés (10.0.1.0/24 et 10.0.2.0/24) ne se regroupent pas non plus.
    const raison = 'aucun groupe de préfixes ne remplit exactement un bloc CIDR plus grand.';
    if (redondants.length === 0) {
      verdictExact.textContent = `Aucune agrégation exacte possible : ${raison}`;
    } else {
      verdictExact.textContent =
        redondants.length > 1
          ? `Seuls les ${nombre(redondants.length)} préfixes déjà couverts par un autre disparaissent : ${raison}`
          : `Seul le préfixe déjà couvert par un autre disparaît : ${raison}`;
    }
  }

  corpsExact.replaceChildren(
    ...blocs.map(({ bloc, origines }) => {
      const tr = creer('tr');
      const regroupes = creer('td');
      if (origines.length === 1 && origines[0].prefixe === bloc.prefixe) {
        regroupes.append(creer('span', { class: 'detail' }, `inchangé · ${detailOrigine(origines[0])}`));
      } else {
        const cites = origines.slice(0, MAX_ORIGINES_CITEES).map(detailOrigine);
        const reste = origines.length - cites.length;
        regroupes.append(
          `${pluriel(origines.length, 'préfixe')} `,
          creer(
            'span',
            { class: 'detail' },
            `${cites.join(' ; ')}${reste > 0 ? ` ; et ${pluriel(reste, 'autre')}` : ''}`,
          ),
        );
      }
      tr.append(
        creer('th', { scope: 'row', class: 'mono' }, cidr(bloc)),
        creer('td', { class: 'mono' }, masquePointe(bloc)),
        creer('td', { class: 'mono' }, plage(bloc)),
        creer('td', { class: 'nombre' }, nombre(bloc.fin - bloc.debut + 1)),
        regroupes,
      );
      return tr;
    }),
  );

  noteRedondants.hidden = redondants.length === 0;
  if (noteRedondants.hidden) {
    noteRedondants.textContent = '';
    return;
  }
  const cites = redondants.slice(0, MAX_REDONDANTS_CITES).map(designation);
  const reste = redondants.length - cites.length;
  noteRedondants.textContent =
    `${redondants.length > 1 ? 'Préfixes déjà couverts' : 'Préfixe déjà couvert'} par un autre de la liste, ` +
    `inutile${redondants.length > 1 ? 's' : ''} dans le résumé : ${cites.join(' ; ')}${reste > 0 ? ` ; et ${pluriel(reste, 'autre')}` : ''}.`;
}

/** « ligne 2 · Agence Lille · 172.16.1.0/24 » : un préfixe saisi, dans la cellule de son bloc. */
function detailOrigine(/** @type {Reseau} */ r) {
  return [`ligne ${r.ligne}`, r.nom, cidr(r)].filter(Boolean).join(' · ');
}

/**
 * @param {SuperReseau} resultat
 * @param {ResumeExact} exact
 */
function afficherSuper({ bloc, adresses, enTrop, blocsEnTrop, totalBlocsEnTrop }, exact) {
  const nom = cidr(bloc);
  if (enTrop === 0) {
    verdictSuper.className = 'verdict oui';
    verdictSuper.textContent =
      exact.blocs.length === 1
        ? `${nom} couvre exactement la liste : aucune adresse en trop.`
        : `${nom} couvre exactement la liste.`;
  } else {
    verdictSuper.className = 'verdict attention';
    verdictSuper.textContent =
      `${nom} contient toute la liste, mais aussi ${pluriel(enTrop, 'adresse')} qui n’y ${enTrop > 1 ? 'sont' : 'est'} pas ` +
      `(${pourcentage(enTrop, adresses)} du bloc). Annoncé comme route, ce résumé attirerait aussi le trafic destiné à ${enTrop > 1 ? 'ces adresses' : 'cette adresse'}.` +
      (bloc.prefixe === 0 ? ' C’est la route par défaut : elle couvre tout l’espace IPv4.' : '');
  }

  afficherLignes(corpsSuper, [
    { libelle: 'Super-réseau', valeur: nom },
    { libelle: 'Masque', valeur: masquePointe(bloc) },
    { libelle: 'Masque inversé (wildcard)', valeur: formatIPv4(~prefixeVersMasque(bloc.prefixe) >>> 0) },
    { libelle: 'Plage', valeur: plage(bloc) },
    { libelle: 'Adresses couvertes', valeur: nombre(adresses), copiable: false },
    {
      libelle: 'Adresses en trop',
      valeur: enTrop === 0 ? 'Aucune' : `${nombre(enTrop)} (${pourcentage(enTrop, adresses)})`,
      copiable: false,
    },
  ]);

  zoneEnTrop.hidden = enTrop === 0;
  if (zoneEnTrop.hidden) {
    resumeEnTrop.textContent = '';
    listeEnTrop.replaceChildren();
    return;
  }
  resumeEnTrop.textContent =
    `${pluriel(totalBlocsEnTrop, 'bloc')} du super-réseau ne ${totalBlocsEnTrop > 1 ? 'font' : 'fait'} partie d’aucun préfixe saisi` +
    (totalBlocsEnTrop > blocsEnTrop.length ? ` ; les ${nombre(blocsEnTrop.length)} premiers sont affichés.` : '.');
  listeEnTrop.replaceChildren(...blocsEnTrop.map((b) => creer('li', {}, cidr(b))));
}

element('exports-exact', HTMLDivElement).replaceChildren(
  boutonCopier(
    () => (dernierExact ? listeBlocs(dernierExact.blocs.map((b) => b.bloc)) : ''),
    'Résumé exact',
    'Copier les blocs',
  ),
  boutonCopier(
    () =>
      dernierExact
        ? listeBlocs(
            dernierExact.blocs.map((b) => b.bloc),
            'masque',
          )
        : '',
    'Résumé exact avec les masques',
    'Copier avec les masques',
  ),
);
element('exports-en-trop', HTMLDivElement).replaceChildren(
  boutonCopier(
    // Liste complète, même au-delà des blocs affichés.
    () => listeBlocs(superReseau(derniersReseaux, Number.POSITIVE_INFINITY).blocsEnTrop),
    'Ensemble des blocs en trop',
    'Copier les blocs en trop',
  ),
);

const { synchroniser } = partagerParURL([['reseaux', champReseaux]]);
const resultat = element('resultat', HTMLElement);
const recalculer = () => {
  annonce.annuler();
  formulaire.executer(calculer);
  // Saisie invalide (résultat masqué) : le prochain résultat valide sera annoncé, même identique.
  if (resultat.hidden) annonce.invalider();
};
champReseaux.addEventListener('input', recalculer);
ajouterExemples(
  element('formulaire', HTMLFormElement),
  [
    {
      libelle: 'Quatre /24 contigus',
      valeurs: [[champReseaux, '172.16.0.0/24\n172.16.1.0/24\n172.16.2.0/24\n172.16.3.0/24']],
    },
    { libelle: 'Préfixes non alignés', valeurs: [[champReseaux, '10.0.1.0/24\n10.0.2.0/24']] },
    {
      libelle: 'Avec redondances',
      valeurs: [[champReseaux, '192.168.0.0/24\n192.168.1.0/24\n192.168.1.128/25\n192.168.2.0/23']],
    },
  ],
  synchroniser,
);
element('formulaire', HTMLFormElement).addEventListener('submit', (e) => e.preventDefault());
recalculer();
