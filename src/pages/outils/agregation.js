import { ajouterExemples } from '../../components/ui/exemples.js';
import {
  afficherLignes,
  annonceDifferee,
  boutonCopier,
  element,
  gestionSaisieMultiple,
} from '../../components/ui/resultats.js';
import { listeBlocs, masquePointe, pourcentage, resumeExact, superReseau } from '../../core/agregation.js';
import { cidr, designation, noteNormalisation, parseReseaux } from '../../core/appartenance.js';
import { formatIPv4, prefixeVersMasque } from '../../core/ipv4/index.js';
import { compte, nombre, tr } from '../../i18n/index.js';
import { creer } from '../commun.js';
import { partagerParURL } from '../partage-url.js';

/** @typedef {import('../../core/appartenance.js').Reseau} Reseau */
/** @typedef {import('../../core/agregation.js').Bloc} Bloc */
/** @typedef {import('../../core/agregation.js').ResumeExact} ResumeExact */
/** @typedef {import('../../core/agregation.js').SuperReseau} SuperReseau */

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

const plage = (/** @type {Bloc} */ b) => `${formatIPv4(b.debut)} – ${formatIPv4(b.fin)}`;
const prefixes = (/** @type {number} */ n) => compte(n, ['préfixe', 'préfixes'], ['prefix', 'prefixes']);
const blocsCIDR = (/** @type {number} */ n) => compte(n, ['bloc', 'blocs'], ['block', 'blocks']);
const adressesDe = (/** @type {number} */ n) => compte(n, ['adresse', 'adresses'], ['address', 'addresses']);
const autres = (/** @type {number} */ n) =>
  tr(`et ${compte(n, ['autre', 'autres'], ['', ''])}`, `and ${nombre(n)} more`);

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
  const n = redondants.length;
  const dontRedondants =
    n > 0
      ? tr(
          ` (dont ${compte(n, ['déjà couvert', 'déjà couverts'], ['', ''])} par un autre)`,
          ` (${nombre(n)} of them already covered by another)`,
        )
      : '';
  if (nbReseaux === 1) {
    verdictExact.className = 'verdict non';
    verdictExact.textContent = tr(
      `Un seul préfixe : il est son propre résumé, ${cidr(blocs[0].bloc)}.`,
      `A single prefix: it is its own summary, ${cidr(blocs[0].bloc)}.`,
    );
  } else if (blocs.length === 1) {
    verdictExact.className = 'verdict oui';
    verdictExact.textContent = tr(
      `Les ${nombre(nbReseaux)} préfixes${dontRedondants} se résument exactement en un seul bloc : ${cidr(blocs[0].bloc)}.`,
      `The ${nombre(nbReseaux)} prefixes${dontRedondants} summarize exactly into a single block: ${cidr(blocs[0].bloc)}.`,
    );
  } else if (blocs.length < utiles) {
    verdictExact.className = 'verdict oui';
    verdictExact.textContent = tr(
      `${prefixes(nbReseaux)}${dontRedondants} se résument en ${blocsCIDR(blocs.length)}, sans aucune adresse en trop (${adressesDe(adresses)}).`,
      `${prefixes(nbReseaux)}${dontRedondants} summarize into ${blocsCIDR(blocs.length)}, without a single extra address (${adressesDe(adresses)}).`,
    );
  } else {
    verdictExact.className = 'verdict non';
    // Des préfixes contigus mais non alignés (10.0.1.0/24 et 10.0.2.0/24) ne se regroupent pas non plus.
    const raison = tr(
      'aucun groupe de préfixes ne remplit exactement un bloc CIDR plus grand.',
      'no group of prefixes fills a larger CIDR block exactly.',
    );
    if (n === 0) {
      verdictExact.textContent = tr(
        `Aucune agrégation exacte possible : ${raison}`,
        `No exact summarization is possible: ${raison}`,
      );
    } else {
      verdictExact.textContent =
        n > 1
          ? tr(
              `Seuls les ${nombre(n)} préfixes déjà couverts par un autre disparaissent : ${raison}`,
              `Only the ${nombre(n)} prefixes already covered by another one go away: ${raison}`,
            )
          : tr(
              `Seul le préfixe déjà couvert par un autre disparaît : ${raison}`,
              `Only the prefix already covered by another one goes away: ${raison}`,
            );
    }
  }

  corpsExact.replaceChildren(
    ...blocs.map(({ bloc, origines }) => {
      const ligne = creer('tr');
      const regroupes = creer('td');
      if (origines.length === 1 && origines[0].prefixe === bloc.prefixe) {
        regroupes.append(
          creer('span', { class: 'detail' }, `${tr('inchangé', 'unchanged')} · ${detailOrigine(origines[0])}`),
        );
      } else {
        const cites = origines.slice(0, MAX_ORIGINES_CITEES).map(detailOrigine);
        const reste = origines.length - cites.length;
        regroupes.append(
          `${prefixes(origines.length)} `,
          creer(
            'span',
            { class: 'detail' },
            `${cites.join(tr(' ; ', '; '))}${reste > 0 ? `${tr(' ; ', '; ')}${autres(reste)}` : ''}`,
          ),
        );
      }
      ligne.append(
        creer('th', { scope: 'row', class: 'mono' }, cidr(bloc)),
        creer('td', { class: 'mono' }, masquePointe(bloc)),
        creer('td', { class: 'mono' }, plage(bloc)),
        creer('td', { class: 'nombre' }, nombre(bloc.fin - bloc.debut + 1)),
        regroupes,
      );
      return ligne;
    }),
  );

  noteRedondants.hidden = redondants.length === 0;
  if (noteRedondants.hidden) {
    noteRedondants.textContent = '';
    return;
  }
  const cites = redondants.slice(0, MAX_REDONDANTS_CITES).map(designation);
  const reste = redondants.length - cites.length;
  const suite = reste > 0 ? `${tr(' ; ', '; ')}${autres(reste)}` : '';
  noteRedondants.textContent = tr(
    `${n > 1 ? 'Préfixes déjà couverts' : 'Préfixe déjà couvert'} par un autre de la liste, ` +
      `inutile${n > 1 ? 's' : ''} dans le résumé : ${cites.join(' ; ')}${suite}.`,
    `${n > 1 ? 'Prefixes' : 'Prefix'} already covered by another one in the list, ` +
      `not needed in the summary: ${cites.join('; ')}${suite}.`,
  );
}

/** « ligne 2 · Agence Lille · 172.16.1.0/24 » : un préfixe saisi, dans la cellule de son bloc. */
function detailOrigine(/** @type {Reseau} */ r) {
  return [`${tr('ligne', 'line')} ${r.ligne}`, r.nom, cidr(r)].filter(Boolean).join(' · ');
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
        ? tr(
            `${nom} couvre exactement la liste : aucune adresse en trop.`,
            `${nom} covers the list exactly: no extra address.`,
          )
        : tr(`${nom} couvre exactement la liste.`, `${nom} covers the list exactly.`);
  } else {
    verdictSuper.className = 'verdict attention';
    const plusieurs = enTrop > 1;
    verdictSuper.textContent =
      tr(
        `${nom} contient toute la liste, mais aussi ${adressesDe(enTrop)} qui n’y ${plusieurs ? 'sont' : 'est'} pas ` +
          `(${pourcentage(enTrop, adresses)} du bloc). Annoncé comme route, ce résumé attirerait aussi le trafic destiné à ${plusieurs ? 'ces adresses' : 'cette adresse'}.`,
        `${nom} contains the whole list, but also ${adressesDe(enTrop)} that ${plusieurs ? 'are' : 'is'} not in it ` +
          `(${pourcentage(enTrop, adresses)} of the block). Advertised as a route, this summary would also attract the traffic meant for ${plusieurs ? 'those addresses' : 'that address'}.`,
      ) +
      (bloc.prefixe === 0
        ? tr(
            ' C’est la route par défaut : elle couvre tout l’espace IPv4.',
            ' This is the default route: it covers the whole IPv4 space.',
          )
        : '');
  }

  afficherLignes(corpsSuper, [
    { libelle: tr('Super-réseau', 'Supernet'), valeur: nom },
    { libelle: tr('Masque', 'Subnet mask'), valeur: masquePointe(bloc) },
    {
      libelle: tr('Masque inversé (wildcard)', 'Wildcard mask'),
      valeur: formatIPv4(~prefixeVersMasque(bloc.prefixe) >>> 0),
    },
    { libelle: tr('Plage', 'Range'), valeur: plage(bloc) },
    { libelle: tr('Adresses couvertes', 'Addresses covered'), valeur: nombre(adresses), copiable: false },
    {
      libelle: tr('Adresses en trop', 'Extra addresses'),
      valeur: enTrop === 0 ? tr('Aucune', 'None') : `${nombre(enTrop)} (${pourcentage(enTrop, adresses)})`,
      copiable: false,
    },
  ]);

  zoneEnTrop.hidden = enTrop === 0;
  if (zoneEnTrop.hidden) {
    resumeEnTrop.textContent = '';
    listeEnTrop.replaceChildren();
    return;
  }
  const tronque = totalBlocsEnTrop > blocsEnTrop.length;
  resumeEnTrop.textContent = tr(
    `${blocsCIDR(totalBlocsEnTrop)} du super-réseau ne ${totalBlocsEnTrop > 1 ? 'font' : 'fait'} partie d’aucun préfixe saisi` +
      (tronque ? ` ; les ${nombre(blocsEnTrop.length)} premiers sont affichés.` : '.'),
    `${blocsCIDR(totalBlocsEnTrop)} of the supernet ${totalBlocsEnTrop === 1 ? 'is' : 'are'} not part of any prefix entered` +
      (tronque ? `; the first ${nombre(blocsEnTrop.length)} are shown.` : '.'),
  );
  listeEnTrop.replaceChildren(...blocsEnTrop.map((b) => creer('li', {}, cidr(b))));
}

element('exports-exact', HTMLDivElement).replaceChildren(
  boutonCopier(
    () => (dernierExact ? listeBlocs(dernierExact.blocs.map((b) => b.bloc)) : ''),
    tr('Résumé exact', 'Exact summary'),
    tr('Copier les blocs', 'Copy the blocks'),
  ),
  boutonCopier(
    () =>
      dernierExact
        ? listeBlocs(
            dernierExact.blocs.map((b) => b.bloc),
            'masque',
          )
        : '',
    tr('Résumé exact avec les masques', 'Exact summary with masks'),
    tr('Copier avec les masques', 'Copy with masks'),
  ),
);
element('exports-en-trop', HTMLDivElement).replaceChildren(
  boutonCopier(
    // Liste complète, même au-delà des blocs affichés.
    () => listeBlocs(superReseau(derniersReseaux, Number.POSITIVE_INFINITY).blocsEnTrop),
    tr('Ensemble des blocs en trop', 'All the extra blocks'),
    tr('Copier les blocs en trop', 'Copy the extra blocks'),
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
      libelle: tr('Quatre /24 contigus', 'Four contiguous /24s'),
      valeurs: [[champReseaux, '172.16.0.0/24\n172.16.1.0/24\n172.16.2.0/24\n172.16.3.0/24']],
    },
    {
      libelle: tr('Préfixes non alignés', 'Unaligned prefixes'),
      valeurs: [[champReseaux, '10.0.1.0/24\n10.0.2.0/24']],
    },
    {
      libelle: tr('Avec redondances', 'With redundant prefixes'),
      valeurs: [[champReseaux, '192.168.0.0/24\n192.168.1.0/24\n192.168.1.128/25\n192.168.2.0/23']],
    },
  ],
  synchroniser,
);
element('formulaire', HTMLFormElement).addEventListener('submit', (e) => e.preventDefault());
recalculer();
