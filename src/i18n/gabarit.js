/** Gabarit des pages : en-tête, navigation, pied de page, fil d'Ariane, « Voir aussi », accueil. */

import { dictionnaire } from './index.js';

const fr = {
  evitement: 'Aller au contenu',
  boutonMenu: 'Menu de navigation',
  navigation: 'Navigation principale',
  outilsReseau: 'Outils réseau',
  fiches: 'Fiches de révision',
  infos: 'Informations',
  familles: {
    adressage: 'Adressage IP',
    conception: 'Concevoir et réviser',
    diagnostic: 'Diagnostic et sécurité',
  },
  toutesLesFiches: 'Cours, mémos et exercices corrigés',
  theme: 'Thème sombre',
  titreTheme: 'Changer de thème',
  langue: 'Langue',
  navOutils: 'Tous les outils',
  navGuides: 'Fiches de révision',
  navInfo: 'Informations sur le site',
  notions: 'Notions',
  voirAussi: 'Voir aussi',
  coursLies: 'Cours et exercices corrigés',
  fiabilite: {
    titre: 'Fiabilité et sources',
    auteur: 'Outil réalisé par',
    metier: 'étudiant en BUT Réseaux et Télécommunications. Son code est couvert par des',
    tests: 'tests automatiques publics',
    rejoues: ', rejoués avant chaque mise en ligne, et suit les textes ci-dessous. Une valeur vous semble fausse ?',
    signaler: 'Signalez-la',
    deuxPoints: ' : ',
  },
  ariane: 'Fil d’Ariane',
  accueil: 'Accueil',
  autreVersion: 'English version',
  sansJS:
    'Cette page a besoin de JavaScript pour calculer les résultats : activez-le dans votre navigateur. Le guide ci-dessous reste lisible.',
  horsLigne: 'Oui',
  enLigne: 'Connexion requise',
  colonnesComparatif: ['Outil', 'Vous saisissez', 'Vous obtenez', 'Hors ligne'],
  chiffres: {
    outils: 'outils de calcul et de diagnostic',
    fiches: 'fiches de révision corrigées',
    ports: 'ports et services TCP et UDP référencés',
    plages: 'plages d’adresses spéciales reconnues',
  },
};

/** @type {typeof fr} */
const en = {
  evitement: 'Skip to content',
  boutonMenu: 'Navigation menu',
  navigation: 'Main navigation',
  outilsReseau: 'Network tools',
  fiches: 'Study guides',
  infos: 'About',
  familles: {
    adressage: 'IP addressing',
    conception: 'Design and practice',
    diagnostic: 'Diagnostics and security',
  },
  toutesLesFiches: 'Courses, cheat sheets and worked exercises',
  theme: 'Dark theme',
  titreTheme: 'Change theme',
  langue: 'Language',
  navOutils: 'All tools',
  navGuides: 'Study guides',
  navInfo: 'About this site',
  notions: 'Topics',
  voirAussi: 'See also',
  coursLies: 'Courses and worked exercises',
  fiabilite: {
    titre: 'Reliability and sources',
    auteur: 'Tool built by',
    metier: 'a networking and telecommunications student in France. Its code is covered by',
    tests: 'public automated tests',
    rejoues: ', run again before each release, and follows the documents below. Does a value look wrong?',
    signaler: 'Report it',
    deuxPoints: ': ',
  },
  ariane: 'Breadcrumb',
  accueil: 'Home',
  autreVersion: 'Version française',
  sansJS:
    'This page needs JavaScript to compute the results: please enable it in your browser. The guide below remains readable.',
  horsLigne: 'Yes',
  enLigne: 'Needs a connection',
  colonnesComparatif: ['Tool', 'You enter', 'You get', 'Offline'],
  chiffres: {
    outils: 'calculation and diagnostic tools',
    fiches: 'study guides with worked answers',
    ports: 'TCP and UDP ports and services listed',
    plages: 'special address ranges recognized',
  },
};

/** Textes dans la langue de la page, ou dans la langue demandée au build. */
export const textes = dictionnaire(fr, en);
