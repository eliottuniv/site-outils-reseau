import { ajouterExemples } from '../../components/ui/exemples.js';
import { icone } from '../../components/ui/icones.js';
import {
  afficherLignes,
  annonceDifferee,
  boutonCopier,
  element,
  gestionSaisieMultiple,
} from '../../components/ui/resultats.js';
import {
  analyserMotDePasse,
  entropieMotDePasse,
  entropiePhrase,
  formaterDuree,
  genererMotDePasse,
  genererPhrase,
  jeuxDeCaracteres,
  LONGUEUR_ANALYSE_MAX,
  motsPhrase,
  niveauForce,
  tempsDeCassage,
} from '../../core/mot-de-passe.js';
import { compte, nombre, tr } from '../../i18n/index.js';
import { annoncer, creer } from '../commun.js';
import { partagerParURL } from '../partage-url.js';

/** @typedef {import('../../core/mot-de-passe.js').Options} Options */
/** @typedef {import('../../core/mot-de-passe.js').Motif} Motif */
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

const bits = (/** @type {number} */ n) => `${nombre(n, { maximumFractionDigits: 1 })} bits`;

/** Chiffres en exposant. */
const EXPOSANTS = '⁰¹²³⁴⁵⁶⁷⁸⁹';

/**
 * Nombre de combinaisons 2^bits en notation scientifique : « ≈ 9,1 × 10³⁰ » (« ≈ 9.1 × 10³⁰ » en anglais).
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
  return `≈ ${nombre(mantisse, { maximumFractionDigits: 1 })} × 10${puissance}`;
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
  /** @type {import('../../components/ui/resultats.js').Ligne[]} */
  let lignes;
  if (modeActuel() === 'phrase') {
    const nbMots = Number(champMots.value);
    secret = genererPhrase(nbMots);
    entropie = entropiePhrase(nbMots);
    const taille = nombre(motsPhrase().length);
    lignes = [
      {
        libelle: tr('Liste de mots', 'Word list'),
        valeur: tr(`${taille} mots français courants`, `${taille} common English words`),
      },
    ];
  } else {
    const longueur = Number(champLongueur.value);
    const options = optionsActuelles();
    secret = formulaire.lire(cases.majuscules, () => genererMotDePasse(longueur, options));
    entropie = entropieMotDePasse(longueur, options);
    const taille = jeuxDeCaracteres(options).join('').length;
    lignes = [
      {
        libelle: tr('Alphabet', 'Character set'),
        valeur: compte(taille, ['caractère', 'caractères'], ['character', 'characters']),
      },
    ];
  }
  afficherSecret(secret);
  const nom = afficherForce(forceGeneree, entropie);
  afficherLignes(
    detailsGeneres,
    [
      { libelle: tr('Entropie', 'Entropy'), valeur: bits(entropie) },
      { libelle: tempsMoyen(), valeur: formaterDuree(tempsDeCassage(entropie)) },
      ...lignes,
      { libelle: tr('Combinaisons possibles', 'Possible combinations'), valeur: combinaisons(entropie) },
    ].map((ligne) => ({ ...ligne, copiable: false, mono: false })),
  );
  annonce.programmer(
    tr(
      `${libelleSecret.textContent} : ${nom}, ${bits(entropie)}.`,
      `${libelleSecret.textContent}: ${nom}, ${bits(entropie)}.`,
    ),
  );
}

/** Libellé de la ligne « temps moyen de cassage », commun au générateur et au testeur. */
const tempsMoyen = () => tr('Temps moyen de cassage', 'Average time to crack');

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
  libelleSecret.textContent = phrase
    ? tr('Phrase secrète générée', 'Generated passphrase')
    : tr('Mot de passe généré', 'Generated password');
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
  valeurLongueur.value = compte(longueur, ['caractère', 'caractères'], ['character', 'characters']);
  valeurMots.value = compte(nbMots, ['mot', 'mots'], ['word', 'words']);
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
  {
    aide: tr(
      'Le lien conserve les réglages, jamais le mot de passe.',
      'The link keeps the settings, never the password.',
    ),
  },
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
  if (!resultat.hidden)
    annoncer(tr(`Nouveau tirage : ${zoneSecret.textContent}`, `New draw: ${zoneSecret.textContent}`));
});
boutonRegenerer.before(boutonCopier(() => secret, tr('Secret généré', 'Generated secret'), tr('Copier', 'Copy')));

ajouterExemples(
  formulaireHTML,
  [
    {
      libelle: tr('Compte en ligne', 'Online account'),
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
      libelle: tr('Clé Wi-Fi à recopier', 'Wi-Fi key to type in'),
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
      libelle: tr('Coffre-fort (32 caractères)', 'Password vault (32 characters)'),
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
      libelle: tr('Phrase secrète de 8 mots', '8-word passphrase'),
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

/**
 * Libellés des familles détectées dans un mot de passe saisi, en français et en anglais.
 * @type {Record<import('../../core/mot-de-passe.js').FamilleSaisie, [string, string]>}
 */
const NOMS_FAMILLES = {
  minuscules: ['minuscules', 'lowercase'],
  majuscules: ['majuscules', 'uppercase'],
  chiffres: ['chiffres', 'digits'],
  symboles: ['symboles', 'symbols'],
  autres: ['autres caractères', 'other characters'],
};

/**
 * Explication d'un motif. Tant que le champ est masqué, le motif n'est pas recopié en clair :
 * seule sa longueur est donnée.
 * @param {Motif} motif
 * @param {boolean} visible
 */
function expliquer({ type, texte }, visible) {
  const longueur = Array.from(texte).length;
  const extrait = visible
    ? tr(`« ${texte} »`, `“${texte}”`)
    : tr(`Un groupe de ${longueur} caractères`, `A group of ${longueur} characters`);
  switch (type) {
    case 'courant':
      return tr(
        `${extrait} fait partie des mots de passe les plus courants.`,
        `${extrait} is one of the most common passwords.`,
      );
    case 'mot':
      return tr(`${extrait} est un mot du dictionnaire.`, `${extrait} is a dictionary word.`);
    case 'repetition':
      return tr(`${extrait} répète le même caractère.`, `${extrait} repeats the same character.`);
    case 'suite':
      return tr(
        `${extrait} est une suite de caractères consécutifs.`,
        `${extrait} is a sequence of consecutive characters.`,
      );
    case 'clavier':
      return tr(`${extrait} suit une rangée du clavier.`, `${extrait} follows a keyboard row.`);
    case 'annee':
      return tr(`${extrait} ressemble à une année.`, `${extrait} looks like a year.`);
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
  const nom = afficherForce(forceTestee, analyse.entropie, tr(' (estimation)', ' (estimate)'));
  const familles = analyse.familles.map((f) => tr(...NOMS_FAMILLES[f])).join(', ');
  const alphabet = nombre(analyse.alphabet);
  /** @type {import('../../components/ui/resultats.js').Ligne[]} */
  const lignes = [
    {
      libelle: tr('Longueur', 'Length'),
      valeur: compte(analyse.longueur, ['caractère', 'caractères'], ['character', 'characters']),
    },
    {
      libelle: tr('Familles de caractères', 'Character sets'),
      valeur: tr(`${familles} (alphabet de ${alphabet})`, `${familles} (alphabet of ${alphabet})`),
    },
    { libelle: tr('Entropie estimée', 'Estimated entropy'), valeur: bits(analyse.entropie) },
  ];
  if (analyse.entropie < analyse.entropieBrute) {
    lignes.push({
      libelle: tr('Entropie si tout était aléatoire', 'Entropy if fully random'),
      valeur: bits(analyse.entropieBrute),
    });
  }
  lignes.push({ libelle: tempsMoyen(), valeur: formaterDuree(tempsDeCassage(analyse.entropie)) });
  afficherLignes(
    detailsTestes,
    lignes.map((ligne) => ({ ...ligne, copiable: false, mono: false })),
  );

  const visible = champTest.type === 'text';
  const remarques = [...new Set(analyse.motifs.map((m) => expliquer(m, visible)).filter((r) => r !== null))];
  if (analyse.tronque)
    remarques.push(
      tr(
        `Seuls les ${LONGUEUR_ANALYSE_MAX} premiers caractères sont analysés.`,
        `Only the first ${LONGUEUR_ANALYSE_MAX} characters are analysed.`,
      ),
    );
  if (analyse.longueur < 12)
    remarques.push(
      tr(
        'Moins de 12 caractères : allongez-le, c’est le plus efficace.',
        'Fewer than 12 characters: make it longer, that helps the most.',
      ),
    );
  if (analyse.familles.length === 1 && analyse.longueur < 20) {
    remarques.push(
      tr(
        'Une seule famille de caractères : mélangez lettres, chiffres et symboles, ou allongez-le.',
        'A single character set: mix letters, digits and symbols, or make it longer.',
      ),
    );
  }
  listeRemarques.hidden = remarques.length === 0;
  listeRemarques.replaceChildren(...remarques.map((r) => creer('li', {}, /** @type {string} */ (r))));

  annonceTest.programmer(
    tr(`Force estimée : ${nom}, ${bits(analyse.entropie)}.`, `Estimated strength: ${nom}, ${bits(analyse.entropie)}.`),
  );
}

champTest.addEventListener('input', analyser);
boutonAfficher.addEventListener('click', () => {
  const afficher = champTest.type === 'password';
  champTest.type = afficher ? 'text' : 'password';
  boutonAfficher.setAttribute('aria-pressed', String(afficher));
  boutonAfficher.textContent = afficher ? tr('Masquer', 'Hide') : tr('Afficher', 'Show');
  // Les motifs sont recopiés en clair seulement quand le mot de passe est visible.
  if (champTest.value !== '') analyser();
});

// --- Démarrage --------------------------------------------------------------------------------

appliquerMode();
afficherValeursCurseurs();
regenerer();
// Un mot de passe restauré par le navigateur (retour arrière) est analysé tout de suite.
analyser();
