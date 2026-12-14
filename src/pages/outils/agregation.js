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
import { textes } from '../../i18n/agregation.js';
import { compte, nombre } from '../../i18n/index.js';
import '../commun.js';
import { creer } from '../../components/ui/dom.js';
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
const prefixes = (/** @type {number} */ n) => compte(n, textes().prefixes);
const blocsCIDR = (/** @type {number} */ n) => compte(n, textes().blocs);
const adressesDe = (/** @type {number} */ n) => compte(n, textes().adresses);
const autres = (/** @type {number} */ n) => textes().texte3(compte(n, textes().autres), nombre(n));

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
  const dontRedondants = n > 0 ? textes().dontAutre(compte(n, textes().dejaCouverts), nombre(n)) : '';
  if (nbReseaux === 1) {
    verdictExact.className = 'verdict non';
    verdictExact.textContent = textes().seulPrefixePropreResume(cidr(blocs[0].bloc));
  } else if (blocs.length === 1) {
    verdictExact.className = 'verdict oui';
    verdictExact.textContent = textes().prefixesResumentExactementSeul(
      nombre(nbReseaux),
      dontRedondants,
      cidr(blocs[0].bloc),
    );
  } else if (blocs.length < utiles) {
    verdictExact.className = 'verdict oui';
    verdictExact.textContent = textes().resumentAucuneAdresseTrop(
      prefixes(nbReseaux),
      dontRedondants,
      blocsCIDR(blocs.length),
      adressesDe(adresses),
    );
  } else {
    verdictExact.className = 'verdict non';
    // Des préfixes contigus mais non alignés (10.0.1.0/24 et 10.0.2.0/24) ne se regroupent pas non plus.
    const raison = textes().aucunGroupePrefixesRemplit;
    if (n === 0) {
      verdictExact.textContent = textes().aucuneAgregationExactePossible(raison);
    } else {
      verdictExact.textContent =
        n > 1 ? textes().seulsPrefixesDejaCouverts(nombre(n), raison) : textes().seulPrefixeDejaCouvert(raison);
    }
  }

  corpsExact.replaceChildren(
    ...blocs.map(({ bloc, origines }) => {
      const ligne = creer('tr');
      const regroupes = creer('td');
      if (origines.length === 1 && origines[0].prefixe === bloc.prefixe) {
        regroupes.append(creer('span', { class: 'detail' }, `${textes().inchange} · ${detailOrigine(origines[0])}`));
      } else {
        const cites = origines.slice(0, MAX_ORIGINES_CITEES).map(detailOrigine);
        const reste = origines.length - cites.length;
        regroupes.append(
          `${prefixes(origines.length)} `,
          creer(
            'span',
            { class: 'detail' },
            `${cites.join(textes().texte2)}${reste > 0 ? `${textes().texte2}${autres(reste)}` : ''}`,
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
  const suite = reste > 0 ? `${textes().texte2}${autres(reste)}` : '';
  noteRedondants.textContent = textes().autreListeInutileResume(n > 1, cites.join(' ; '), suite, cites.join('; '));
}

/** « ligne 2 · Agence Lille · 172.16.1.0/24 » : un préfixe saisi, dans la cellule de son bloc. */
function detailOrigine(/** @type {Reseau} */ r) {
  return [`${textes().ligne} ${r.ligne}`, r.nom, cidr(r)].filter(Boolean).join(' · ');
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
      exact.blocs.length === 1 ? textes().couvreExactementListeAucune(nom) : textes().couvreExactementListe(nom);
  } else {
    verdictSuper.className = 'verdict attention';
    const plusieurs = enTrop > 1;
    verdictSuper.textContent =
      textes().contientTouteListeMais(nom, adressesDe(enTrop), plusieurs, pourcentage(enTrop, adresses)) +
      (bloc.prefixe === 0 ? textes().cRouteDefautCouvre : '');
  }

  afficherLignes(corpsSuper, [
    { libelle: textes().superReseau, valeur: nom },
    { libelle: textes().masque, valeur: masquePointe(bloc) },
    {
      libelle: textes().masqueInverseWildcard,
      valeur: formatIPv4(~prefixeVersMasque(bloc.prefixe) >>> 0),
    },
    { libelle: textes().plage, valeur: plage(bloc) },
    { libelle: textes().adressesCouvertes, valeur: nombre(adresses), copiable: false },
    {
      libelle: textes().adressesTrop,
      valeur: enTrop === 0 ? textes().aucune : `${nombre(enTrop)} (${pourcentage(enTrop, adresses)})`,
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
  resumeEnTrop.textContent = textes().superReseauPartieAucun(
    blocsCIDR(totalBlocsEnTrop),
    totalBlocsEnTrop > 1,
    tronque,
    nombre(blocsEnTrop.length),
    totalBlocsEnTrop === 1,
  );
  listeEnTrop.replaceChildren(...blocsEnTrop.map((b) => creer('li', {}, cidr(b))));
}

element('exports-exact', HTMLDivElement).replaceChildren(
  boutonCopier(
    () => (dernierExact ? listeBlocs(dernierExact.blocs.map((b) => b.bloc)) : ''),
    textes().resumeExact,
    textes().copierBlocs,
  ),
  boutonCopier(
    () =>
      dernierExact
        ? listeBlocs(
            dernierExact.blocs.map((b) => b.bloc),
            'masque',
          )
        : '',
    textes().resumeExactMasques,
    textes().copierMasques,
  ),
);
element('exports-en-trop', HTMLDivElement).replaceChildren(
  boutonCopier(
    // Liste complète, même au-delà des blocs affichés.
    () => listeBlocs(superReseau(derniersReseaux, Number.POSITIVE_INFINITY).blocsEnTrop),
    textes().ensembleBlocsTrop,
    textes().copierBlocsTrop,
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
      libelle: textes().quatreContigus,
      valeurs: [[champReseaux, '172.16.0.0/24\n172.16.1.0/24\n172.16.2.0/24\n172.16.3.0/24']],
    },
    {
      libelle: textes().prefixesNonAlignes,
      valeurs: [[champReseaux, '10.0.1.0/24\n10.0.2.0/24']],
    },
    {
      libelle: textes().redondances,
      valeurs: [[champReseaux, '192.168.0.0/24\n192.168.1.0/24\n192.168.1.128/25\n192.168.2.0/23']],
    },
  ],
  synchroniser,
);
element('formulaire', HTMLFormElement).addEventListener('submit', (e) => e.preventDefault());
recalculer();
