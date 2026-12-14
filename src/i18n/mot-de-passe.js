/** Générateur de mots de passe : force, durées, options. */

import { dictionnaire } from './index.js';

/** @typedef {import('./index.js').Valeur} Valeur */

const fr = {
  cochezMoinsFamilleCaracteres: 'Cochez au moins une famille de caractères.',
  longueurDoitEtreNombre: (/** @type {Valeur} */ LONGUEUR_MIN, /** @type {Valeur} */ LONGUEUR_MAX) =>
    `La longueur doit être un nombre entier de ${LONGUEUR_MIN} à ${LONGUEUR_MAX} caractères.`,
  nombreMotsDoitEtre: (/** @type {Valeur} */ NB_MOTS_MIN, /** @type {Valeur} */ NB_MOTS_MAX) =>
    `Le nombre de mots doit être un entier de ${NB_MOTS_MIN} à ${NB_MOTS_MAX}.`,
  moinsSeconde: 'moins d’une seconde',
  annees: (/** @type {Valeur} */ millions, /** @type {unknown} */ condition) =>
    `${millions} ${condition ? `millions` : `million`} d’années`,
  milleMilliardsAnnees: 'plus de mille milliards d’années',
  annees2: (/** @type {Valeur} */ milliards, /** @type {unknown} */ condition) =>
    `${milliards} ${condition ? `milliards` : `milliard`} d’années`,
  listeMots: 'Liste de mots',
  motsFrancaisCourants: (/** @type {Valeur} */ taille) => `${taille} mots français courants`,
  alphabet: 'Alphabet',
  caracteres: ['caractère', 'caractères'],
  entropie: 'Entropie',
  combinaisonsPossibles: 'Combinaisons possibles',
  texte: (/** @type {Valeur} */ textContent, /** @type {Valeur} */ nom, /** @type {Valeur} */ entropie) =>
    `${textContent} : ${nom}, ${entropie}.`,
  tempsMoyenCassage: 'Temps moyen de cassage',
  phraseSecreteGeneree: 'Phrase secrète générée',
  motPasseGenere: 'Mot de passe généré',
  mots: ['mot', 'mots'],
  lienConserveReglagesJamais: 'Le lien conserve les réglages, jamais le mot de passe.',
  nouveauTirage: (/** @type {Valeur} */ textContent) => `Nouveau tirage : ${textContent}`,
  secretGenere: 'Secret généré',
  copier: 'Copier',
  compteLigne: 'Compte en ligne',
  cleWiFiRecopier: 'Clé Wi-Fi à recopier',
  coffreFortCaracteres: 'Coffre-fort (32 caractères)',
  phraseSecreteMots: 'Phrase secrète de 8 mots',
  texte2: (/** @type {Valeur} */ texte) => `« ${texte} »`,
  groupeCaracteres: (/** @type {Valeur} */ longueur) => `Un groupe de ${longueur} caractères`,
  faitPartieMotsPasse: (/** @type {Valeur} */ extrait) => `${extrait} fait partie des mots de passe les plus courants.`,
  motDictionnaire: (/** @type {Valeur} */ extrait) => `${extrait} est un mot du dictionnaire.`,
  repeteMemeCaractere: (/** @type {Valeur} */ extrait) => `${extrait} répète le même caractère.`,
  suiteCaracteresConsecutifs: (/** @type {Valeur} */ extrait) => `${extrait} est une suite de caractères consécutifs.`,
  suitRangeeClavier: (/** @type {Valeur} */ extrait) => `${extrait} suit une rangée du clavier.`,
  ressembleAnnee: (/** @type {Valeur} */ extrait) => `${extrait} ressemble à une année.`,
  estimation: ' (estimation)',
  longueur: 'Longueur',
  famillesCaracteres: 'Familles de caractères',
  alphabet2: (/** @type {Valeur} */ familles, /** @type {Valeur} */ alphabet) =>
    `${familles} (alphabet de ${alphabet})`,
  entropieEstimee: 'Entropie estimée',
  entropieSiToutEtait: 'Entropie si tout était aléatoire',
  seulsPremiersCaracteresAnalyses: (/** @type {Valeur} */ LONGUEUR_ANALYSE_MAX) =>
    `Seuls les ${LONGUEUR_ANALYSE_MAX} premiers caractères sont analysés.`,
  moinsCaracteresAllongezC: 'Moins de 12 caractères : allongez-le, c’est le plus efficace.',
  seuleFamilleCaracteresMelangez:
    'Une seule famille de caractères : mélangez lettres, chiffres et symboles, ou allongez-le.',
  forceEstimee: (/** @type {Valeur} */ nom, /** @type {Valeur} */ entropie) => `Force estimée : ${nom}, ${entropie}.`,
  masquer: 'Masquer',
  afficher: 'Afficher',
  nomsFamilles: {
    minuscules: 'minuscules',
    majuscules: 'majuscules',
    chiffres: 'chiffres',
    symboles: 'symboles',
    autres: 'autres caractères',
  },
  niveauxForce: ['Faible', 'Moyen', 'Fort', 'Très fort'],
};

/** @type {typeof fr} */
const en = {
  cochezMoinsFamilleCaracteres: 'Tick at least one character set.',
  longueurDoitEtreNombre: (LONGUEUR_MIN, LONGUEUR_MAX) =>
    `The length must be a whole number from ${LONGUEUR_MIN} to ${LONGUEUR_MAX} characters.`,
  nombreMotsDoitEtre: (NB_MOTS_MIN, NB_MOTS_MAX) =>
    `The number of words must be a whole number from ${NB_MOTS_MIN} to ${NB_MOTS_MAX}.`,
  moinsSeconde: 'less than a second',
  annees: (millions, _condition) => `${millions} million years`,
  milleMilliardsAnnees: 'more than a trillion years',
  annees2: (milliards, _condition) => `${milliards} billion years`,
  listeMots: 'Word list',
  motsFrancaisCourants: (taille) => `${taille} common English words`,
  alphabet: 'Character set',
  caracteres: ['character', 'characters'],
  entropie: 'Entropy',
  combinaisonsPossibles: 'Possible combinations',
  texte: (textContent, nom, entropie) => `${textContent}: ${nom}, ${entropie}.`,
  tempsMoyenCassage: 'Average time to crack',
  phraseSecreteGeneree: 'Generated passphrase',
  motPasseGenere: 'Generated password',
  mots: ['word', 'words'],
  lienConserveReglagesJamais: 'The link keeps the settings, never the password.',
  nouveauTirage: (textContent) => `New draw: ${textContent}`,
  secretGenere: 'Generated secret',
  copier: 'Copy',
  compteLigne: 'Online account',
  cleWiFiRecopier: 'Wi-Fi key to type in',
  coffreFortCaracteres: 'Password vault (32 characters)',
  phraseSecreteMots: '8-word passphrase',
  texte2: (texte) => `“${texte}”`,
  groupeCaracteres: (longueur) => `A group of ${longueur} characters`,
  faitPartieMotsPasse: (extrait) => `${extrait} is one of the most common passwords.`,
  motDictionnaire: (extrait) => `${extrait} is a dictionary word.`,
  repeteMemeCaractere: (extrait) => `${extrait} repeats the same character.`,
  suiteCaracteresConsecutifs: (extrait) => `${extrait} is a sequence of consecutive characters.`,
  suitRangeeClavier: (extrait) => `${extrait} follows a keyboard row.`,
  ressembleAnnee: (extrait) => `${extrait} looks like a year.`,
  estimation: ' (estimate)',
  longueur: 'Length',
  famillesCaracteres: 'Character sets',
  alphabet2: (familles, alphabet) => `${familles} (alphabet of ${alphabet})`,
  entropieEstimee: 'Estimated entropy',
  entropieSiToutEtait: 'Entropy if fully random',
  seulsPremiersCaracteresAnalyses: (LONGUEUR_ANALYSE_MAX) =>
    `Only the first ${LONGUEUR_ANALYSE_MAX} characters are analysed.`,
  moinsCaracteresAllongezC: 'Fewer than 12 characters: make it longer, that helps the most.',
  seuleFamilleCaracteresMelangez: 'A single character set: mix letters, digits and symbols, or make it longer.',
  forceEstimee: (nom, entropie) => `Estimated strength: ${nom}, ${entropie}.`,
  masquer: 'Hide',
  afficher: 'Show',
  nomsFamilles: {
    minuscules: 'lowercase',
    majuscules: 'uppercase',
    chiffres: 'digits',
    symboles: 'symbols',
    autres: 'other characters',
  },
  niveauxForce: ['Weak', 'Fair', 'Strong', 'Very strong'],
};

/** Textes dans la langue de la page. */
export const textes = dictionnaire(fr, en);
