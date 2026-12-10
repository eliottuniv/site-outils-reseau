import {
  analyserMotDePasse,
  entropieMotDePasse,
  entropiePhrase,
  formaterDuree,
  genererMotDePasse,
  genererPhrase,
  jeuxDeCaracteres,
  LONGUEUR_ANALYSE_MAX,
  niveauForce,
  tempsDeCassage,
} from '../lib/mot-de-passe.js';
import { MOTS } from '../lib/mots-francais.js';
import { ajouterExemples } from './shared/exemples.js';
import { icone } from './shared/icones.js';
import { annoncer, creer } from './shared/layout.js';
import { afficherLignes, annonceDifferee, boutonCopier, element, gestionSaisieMultiple } from './shared/resultats.js';
import { partagerParURL } from './shared/url-state.js';

/** @typedef {import('../lib/mot-de-passe.js').Options} Options */
/** @typedef {import('../lib/mot-de-passe.js').Motif} Motif */
/** @typedef {'mdp' | 'phrase'} Mode */

// --- Éléments ---------------------------------------------------------------------------------

const formulaireHTML = element('formulaire', HTMLFormElement);
const champMode = element('mode', HTMLInputElement);
const ongletMdp = element('onglet-mdp', HTMLButtonElement);
const ongletPhrase = element('onglet-phrase', HTMLButtonElement);
const panneauMdp = element('panneau-mdp', HTMLDivElement);
const panneauPhrase = element('panneau-phrase', HTMLDivElement);
const champLongueur = element('longueur', HTMLInputElement);
const valeurLongueur = element('valeur-longueur', HTMLOutputElement);
const champMots = element('mots', HTMLInputElement);
const valeurMots = element('valeur-mots', HTMLOutputElement);
const cases = {
  majuscules: element('majuscules', HTMLInputElement),
  minuscules: element('minuscules', HTMLInputElement),
  chiffres: element('chiffres', HTMLInputElement),
  symboles: element('symboles', HTMLInputElement),
};
const caseAmbigus = element('ambigus', HTMLInputElement);

const libelleSecret = element('libelle-secret', HTMLParagraphElement);
const zoneSecret = element('secret', HTMLParagraphElement);
const forceGeneree = element('force-generee', HTMLDivElement);
const detailsGeneres = element('details-generes', HTMLTableSectionElement);

const champTest = element('test', HTMLInputElement);
const boutonAfficher = element('afficher', HTMLButtonElement);
const inviteTest = element('invite-test', HTMLParagraphElement);
const forceTestee = element('force-testee', HTMLDivElement);
const zoneDetailsTestes = element('zone-details-testes', HTMLDivElement);
const detailsTestes = element('details-testes', HTMLTableSectionElement);
const listeRemarques = element('remarques', HTMLUListElement);

const formulaire = gestionSaisieMultiple(
  [...Object.values(cases), caseAmbigus],
  element('erreur', HTMLParagraphElement),
  element('resultat', HTMLElement),
);
const annonce = annonceDifferee();
const annonceTest = annonceDifferee();

// --- Mise en forme ----------------------------------------------------------------------------

const nombre = (/** @type {number} */ n) => n.toLocaleString('fr-FR');
const bits = (/** @type {number} */ n) => `${n.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} bits`;

/** Chiffres en exposant. */
const EXPOSANTS = '⁰¹²³⁴⁵⁶⁷⁸⁹';

/**
 * Nombre de combinaisons 2^bits en notation scientifique : « ≈ 9,1 × 10³⁰ ».
 * @param {number} entropie
 */
function combinaisons(entropie) {
  const exposant10 = entropie * Math.log10(2);
  if (exposant10 < 6) return nombre(Math.round(2 ** entropie));
  let exposant = Math.floor(exposant10);
  let mantisse = Number((10 ** (exposant10 - exposant)).toFixed(1));
  // 9,96 s'arrondit à 10 : on écrit alors 1 × 10 puissance suivante.
  if (mantisse >= 10) {
    mantisse = 1;
    exposant++;
  }
  const puissance = Array.from(String(exposant), (c) => EXPOSANTS[Number(c)]).join('');
  return `≈ ${mantisse.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} × 10${puissance}`;
}

/**
 * Barre de force (4 segments) et son texte : la couleur souligne, le texte porte le sens.
 * @param {HTMLElement} zone élément .force
 * @param {number} entropie
 * @param {string} [precision] texte ajouté après l'entropie
 */
function afficherForce(zone, entropie, precision = '') {
  const { nom, rang } = niveauForce(entropie);
  zone.dataset.niveau = String(rang);
  const texte = /** @type {HTMLElement} */ (zone.querySelector('.force-texte'));
  texte.replaceChildren(creer('strong', {}, nom), ` · ${bits(entropie)}${precision}`);
  return nom;
}

/**
 * Affiche le secret caractère par caractère : chiffres et symboles ressortent en couleur, pour les
 * recopier sans erreur. Le texte reste un seul mot pour les lecteurs d'écran et la sélection.
 * @param {string} secret
 */
function afficherSecret(secret) {
  zoneSecret.replaceChildren(
    ...Array.from(secret, (c) => {
      if (c >= '0' && c <= '9') return creer('span', { class: 'car-chiffre' }, c);
      if (/[^A-Za-z]/.test(c)) return creer('span', { class: 'car-symbole' }, c);
      return c;
    }),
  );
  // Rejoue l'animation d'apparition à chaque tirage.
  zoneSecret.classList.remove('nouveau');
  void zoneSecret.offsetWidth;
  zoneSecret.classList.add('nouveau');
}

// --- Générateur -------------------------------------------------------------------------------

/** Dernier secret généré, lu par le bouton « Copier ». */
let secret = '';

/** @returns {Mode} */
const modeActuel = () => (champMode.value === 'phrase' ? 'phrase' : 'mdp');

/** @returns {Options} */
const optionsActuelles = () => ({
  majuscules: cases.majuscules.checked,
  minuscules: cases.minuscules.checked,
  chiffres: cases.chiffres.checked,
  symboles: cases.symboles.checked,
  exclureAmbigus: caseAmbigus.checked,
});

function generer() {
  let entropie;
  /** @type {import('./shared/resultats.js').Ligne[]} */
  let lignes;
  if (modeActuel() === 'phrase') {
    const nbMots = Number(champMots.value);
    secret = genererPhrase(nbMots);
    entropie = entropiePhrase(nbMots);
    lignes = [{ libelle: 'Liste de mots', valeur: `${nombre(MOTS.length)} mots français courants` }];
  } else {
    const longueur = Number(champLongueur.value);
    const options = optionsActuelles();
    secret = formulaire.lire(cases.majuscules, () => genererMotDePasse(longueur, options));
    entropie = entropieMotDePasse(longueur, options);
    const taille = jeuxDeCaracteres(options).join('').length;
    lignes = [{ libelle: 'Alphabet', valeur: `${nombre(taille)} caractères` }];
  }
  afficherSecret(secret);
  const nom = afficherForce(forceGeneree, entropie);
  afficherLignes(
    detailsGeneres,
    [
      { libelle: 'Entropie', valeur: bits(entropie) },
      { libelle: 'Temps moyen de cassage', valeur: formaterDuree(tempsDeCassage(entropie)) },
      ...lignes,
      { libelle: 'Combinaisons possibles', valeur: combinaisons(entropie) },
    ].map((ligne) => ({ ...ligne, copiable: false, mono: false })),
  );
  annonce.programmer(`${libelleSecret.textContent} : ${nom}, ${bits(entropie)}.`);
}

const resultat = element('resultat', HTMLElement);
function regenerer() {
  annonce.annuler();
  formulaire.executer(generer);
  if (resultat.hidden) {
    secret = '';
    annonce.invalider();
  }
}

/** Affiche le panneau du mode choisi et met à jour les onglets. */
function appliquerMode() {
  const phrase = modeActuel() === 'phrase';
  for (const [onglet, actif] of [
    [ongletMdp, !phrase],
    [ongletPhrase, phrase],
  ]) {
    const bouton = /** @type {HTMLButtonElement} */ (onglet);
    bouton.setAttribute('aria-selected', String(actif));
    bouton.tabIndex = actif ? 0 : -1;
  }
  panneauMdp.hidden = phrase;
  panneauPhrase.hidden = !phrase;
  libelleSecret.textContent = phrase ? 'Phrase secrète générée' : 'Mot de passe généré';
}

/**
 * Change de mode comme une saisie : l'événement input met à jour l'URL partageable et relance le tirage.
 * @param {Mode} mode
 */
function choisirMode(mode) {
  if (modeActuel() === mode) return;
  champMode.value = mode;
  champMode.dispatchEvent(new Event('input', { bubbles: true }));
}

function afficherValeursCurseurs() {
  const longueur = Number(champLongueur.value);
  const nbMots = Number(champMots.value);
  valeurLongueur.value = `${longueur} caractères`;
  valeurMots.value = `${nbMots} mots`;
}

// Onglets : clic, et flèches / Début / Fin au clavier (motif ARIA « tabs » à activation automatique).
const onglets = /** @type {[HTMLButtonElement, Mode][]} */ ([
  [ongletMdp, 'mdp'],
  [ongletPhrase, 'phrase'],
]);
for (const [onglet, mode] of onglets) {
  onglet.addEventListener('click', () => choisirMode(mode));
  onglet.addEventListener('keydown', (e) => {
    const index = onglets.findIndex(([o]) => o === onglet);
    /** @type {Record<string, number>} */
    const cibles = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: onglets.length - 1 };
    if (!(e.key in cibles)) return;
    e.preventDefault();
    const [cible, modeCible] = onglets[(cibles[e.key] + onglets.length) % onglets.length];
    cible.focus();
    choisirMode(modeCible);
  });
}

const { synchroniser } = partagerParURL(
  [
    ['mode', champMode],
    ['longueur', champLongueur],
    ['majuscules', cases.majuscules],
    ['minuscules', cases.minuscules],
    ['chiffres', cases.chiffres],
    ['symboles', cases.symboles],
    ['ambigus', caseAmbigus],
    ['mots', champMots],
  ],
  { aide: 'Le lien conserve les réglages, jamais le mot de passe.' },
);

champMode.addEventListener('input', () => {
  appliquerMode();
  regenerer();
});
for (const curseur of [champLongueur, champMots]) {
  curseur.addEventListener('input', () => {
    afficherValeursCurseurs();
    regenerer();
  });
}
for (const caseACocher of [...Object.values(cases), caseAmbigus]) caseACocher.addEventListener('change', regenerer);

const boutonRegenerer = element('regenerer', HTMLButtonElement);
boutonRegenerer.prepend(icone('regenerer'));
boutonRegenerer.addEventListener('click', () => {
  regenerer();
  if (!resultat.hidden) annoncer(`Nouveau tirage : ${zoneSecret.textContent}`);
});
boutonRegenerer.before(boutonCopier(() => secret, 'Secret généré', 'Copier'));

ajouterExemples(
  formulaireHTML,
  [
    {
      libelle: 'Compte en ligne',
      valeurs: [
        [champMode, 'mdp'],
        [champLongueur, '16'],
        [cases.majuscules, true],
        [cases.minuscules, true],
        [cases.chiffres, true],
        [cases.symboles, true],
        [caseAmbigus, false],
      ],
    },
    {
      libelle: 'Clé Wi-Fi à recopier',
      valeurs: [
        [champMode, 'mdp'],
        [champLongueur, '20'],
        [cases.majuscules, true],
        [cases.minuscules, true],
        [cases.chiffres, true],
        [cases.symboles, false],
        [caseAmbigus, true],
      ],
    },
    {
      libelle: 'Coffre-fort (32 caractères)',
      valeurs: [
        [champMode, 'mdp'],
        [champLongueur, '32'],
        [cases.majuscules, true],
        [cases.minuscules, true],
        [cases.chiffres, true],
        [cases.symboles, true],
        [caseAmbigus, false],
      ],
    },
    {
      libelle: 'Phrase secrète de 8 mots',
      valeurs: [
        [champMode, 'phrase'],
        [champMots, '8'],
      ],
    },
  ],
  synchroniser,
);
formulaireHTML.addEventListener('submit', (e) => e.preventDefault());

// --- Testeur ----------------------------------------------------------------------------------

/** Libellés des familles détectées dans un mot de passe saisi. */
const NOMS_FAMILLES = {
  minuscules: 'minuscules',
  majuscules: 'majuscules',
  chiffres: 'chiffres',
  symboles: 'symboles',
  autres: 'autres caractères',
};

/**
 * Explication d'un motif. Tant que le champ est masqué, le motif n'est pas recopié en clair :
 * seule sa longueur est donnée.
 * @param {Motif} motif
 * @param {boolean} visible
 */
function expliquer({ type, texte }, visible) {
  const longueur = Array.from(texte).length;
  const extrait = visible ? `« ${texte} »` : `Un groupe de ${longueur} caractères`;
  switch (type) {
    case 'courant':
      return `${extrait} fait partie des mots de passe les plus courants.`;
    case 'mot':
      return `${extrait} est un mot du dictionnaire.`;
    case 'repetition':
      return `${extrait} répète le même caractère.`;
    case 'suite':
      return `${extrait} est une suite de caractères consécutifs.`;
    case 'clavier':
      return `${extrait} suit une rangée du clavier.`;
    case 'annee':
      return `${extrait} ressemble à une année.`;
    default:
      return null; // séparateur répété : détail du calcul, pas un conseil utile
  }
}

function analyser() {
  annonceTest.annuler();
  const vide = champTest.value === '';
  inviteTest.hidden = !vide;
  forceTestee.hidden = vide;
  zoneDetailsTestes.hidden = vide;
  if (vide) {
    listeRemarques.hidden = true;
    listeRemarques.replaceChildren();
    annonceTest.invalider();
    return;
  }

  const analyse = analyserMotDePasse(champTest.value);
  const nom = afficherForce(forceTestee, analyse.entropie, ' (estimation)');
  /** @type {import('./shared/resultats.js').Ligne[]} */
  const lignes = [
    { libelle: 'Longueur', valeur: `${nombre(analyse.longueur)} caractère${analyse.longueur > 1 ? 's' : ''}` },
    {
      libelle: 'Familles de caractères',
      valeur: `${analyse.familles.map((f) => NOMS_FAMILLES[f]).join(', ')} (alphabet de ${nombre(analyse.alphabet)})`,
    },
    { libelle: 'Entropie estimée', valeur: bits(analyse.entropie) },
  ];
  if (analyse.entropie < analyse.entropieBrute) {
    lignes.push({ libelle: 'Entropie si tout était aléatoire', valeur: bits(analyse.entropieBrute) });
  }
  lignes.push({ libelle: 'Temps moyen de cassage', valeur: formaterDuree(tempsDeCassage(analyse.entropie)) });
  afficherLignes(
    detailsTestes,
    lignes.map((ligne) => ({ ...ligne, copiable: false, mono: false })),
  );

  const visible = champTest.type === 'text';
  const remarques = [...new Set(analyse.motifs.map((m) => expliquer(m, visible)).filter((r) => r !== null))];
  if (analyse.tronque) remarques.push(`Seuls les ${LONGUEUR_ANALYSE_MAX} premiers caractères sont analysés.`);
  if (analyse.longueur < 12) remarques.push('Moins de 12 caractères : allongez-le, c’est le plus efficace.');
  if (analyse.familles.length === 1 && analyse.longueur < 20) {
    remarques.push('Une seule famille de caractères : mélangez lettres, chiffres et symboles, ou allongez-le.');
  }
  listeRemarques.hidden = remarques.length === 0;
  listeRemarques.replaceChildren(...remarques.map((r) => creer('li', {}, /** @type {string} */ (r))));

  annonceTest.programmer(`Force estimée : ${nom}, ${bits(analyse.entropie)}.`);
}

champTest.addEventListener('input', analyser);
boutonAfficher.addEventListener('click', () => {
  const afficher = champTest.type === 'password';
  champTest.type = afficher ? 'text' : 'password';
  boutonAfficher.setAttribute('aria-pressed', String(afficher));
  boutonAfficher.textContent = afficher ? 'Masquer' : 'Afficher';
  // Les motifs sont recopiés en clair seulement quand le mot de passe est visible.
  if (champTest.value !== '') analyser();
});

// --- Démarrage --------------------------------------------------------------------------------

appliquerMode();
afficherValeursCurseurs();
regenerer();
// Un mot de passe restauré par le navigateur (retour arrière) est analysé tout de suite.
analyser();
