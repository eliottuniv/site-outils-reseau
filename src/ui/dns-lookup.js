import {
  formaterTTL,
  formatZone,
  lireSaisie,
  messageErreurDNS,
  RESOLVEURS,
  rechercher,
  TOUS,
  TYPES_PRINCIPAUX,
} from '../lib/dns.js';
import { ErreurSaisie } from '../lib/ipv4.js';
import { ajouterExemples } from './shared/exemples.js';
import { annoncer, creer } from './shared/layout.js';
import { boutonCopier, element } from './shared/resultats.js';
import { partagerParURL } from './shared/url-state.js';

/** @typedef {import('../lib/dns.js').Enregistrement} Enregistrement */
/** @typedef {import('../lib/dns.js').Resultat} Resultat */
/** @typedef {import('../lib/dns.js').IdResolveur} IdResolveur */

const formulaire = element('formulaire', HTMLFormElement);
const champNom = element('nom', HTMLInputElement);
const choixType = element('type', HTMLSelectElement);
const choixResolveur = element('resolveur', HTMLSelectElement);
const zoneErreur = element('erreur', HTMLParagraphElement);
const zone = element('resultat', HTMLElement);
const statut = element('statut', HTMLParagraphElement);
const zoneTableau = element('zone-tableau', HTMLDivElement);
const legende = element('legende-dns', HTMLElement);
const corps = element('enregistrements', HTMLTableSectionElement);
const actions = element('actions', HTMLDivElement);
const remarques = element('remarques', HTMLUListElement);

// Rôles explicites : sur petit écran, le tableau est affiché en cartes (display: grid), ce qui lui
// fait perdre sa sémantique de tableau dans certains navigateurs (Safari). Posés ici : écrits dans
// le HTML, ils seraient signalés comme redondants.
const tableau = corps.closest('table');
tableau?.setAttribute('role', 'table');
for (const groupe of tableau?.querySelectorAll('thead, tbody') ?? []) groupe.setAttribute('role', 'rowgroup');
for (const tr of tableau?.querySelectorAll('thead tr') ?? []) tr.setAttribute('role', 'row');
for (const th of tableau?.querySelectorAll('thead th') ?? []) th.setAttribute('role', 'columnheader');

/** Dernier résultat affiché, lu par « Copier tous les résultats » au moment du clic. */
/** @type {Resultat | null} */
let dernier = null;
/** La dernière recherche a échoué faute de réseau : elle est relancée au retour de la connexion. */
let echecHorsLigne = false;

actions.append(
  boutonCopier(() => formatZone(dernier?.enregistrements ?? []), 'Tous les résultats', 'Copier tous les résultats'),
);

const { restaures, synchroniser } = partagerParURL([
  ['nom', champNom],
  ['type', choixType],
  ['resolveur', choixResolveur],
]);

ajouterExemples(
  formulaire,
  [
    {
      libelle: 'cloudflare.com',
      valeurs: [
        [champNom, 'cloudflare.com'],
        [choixType, TOUS],
      ],
    },
    {
      libelle: 'wikipedia.org',
      valeurs: [
        [champNom, 'wikipedia.org'],
        [choixType, TOUS],
      ],
    },
    {
      libelle: 'MX de gmail.com',
      valeurs: [
        [champNom, 'gmail.com'],
        [choixType, 'MX'],
      ],
    },
    {
      libelle: 'DMARC de github.com',
      valeurs: [
        [champNom, '_dmarc.github.com'],
        [choixType, 'TXT'],
      ],
    },
    {
      libelle: 'CAA de google.com',
      valeurs: [
        [champNom, 'google.com'],
        [choixType, 'CAA'],
      ],
    },
    {
      libelle: '1.1.1.1 (PTR)',
      valeurs: [
        [champNom, '1.1.1.1'],
        [choixType, TOUS],
      ],
    },
  ],
  synchroniser,
);

// --- Affichage ---------------------------------------------------------------------------------

/** Pluriel simple : « 1 enregistrement », « 3 enregistrements ». */
const compter = (/** @type {number} */ n, /** @type {string} */ mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

/** Nom court du résolveur (« Cloudflare », « Google »). */
const nomResolveur = (/** @type {IdResolveur} */ id) => (id === 'cloudflare' ? 'Cloudflare' : 'Google');

/**
 * @param {'invite' | 'oui' | 'non' | 'attention'} classe
 * @param {string} texte
 */
function afficherStatut(classe, texte) {
  statut.className = `verdict ${classe}`;
  statut.textContent = texte;
}

/** Vide le tableau et les remarques (nouvelle recherche, erreur). */
function viderResultats() {
  dernier = null;
  corps.replaceChildren();
  zoneTableau.hidden = true;
  actions.hidden = true;
  remarques.replaceChildren();
  remarques.hidden = true;
}

/**
 * Cellule « Valeur » selon le type : priorité séparée pour un MX, champs détaillés pour un SOA,
 * pastille SPF / DMARC / DKIM pour un TXT.
 * @param {Enregistrement} e
 */
function celluleValeur(e) {
  const td = creer('td', { class: 'valeur-dns' });
  if (e.priorite !== undefined && e.cible) {
    td.append(
      creer(
        'span',
        { class: 'priorite-mx', title: 'Priorité : la plus basse est essayée d’abord' },
        `priorité ${e.priorite}`,
      ),
      creer('span', { class: 'mono' }, e.cible),
    );
    return td;
  }
  if (e.soa) {
    const { soa } = e;
    const liste = creer('dl', { class: 'champs-soa' });
    for (const [terme, valeur, mono] of /** @type {[string, string, boolean][]} */ ([
      ['Serveur primaire', soa.serveurPrimaire, true],
      ['Contact', soa.contact, true],
      ['Numéro de série', String(soa.serie), true],
      ['Rafraîchissement', formaterTTL(soa.rafraichissement), false],
      ['Nouvel essai', formaterTTL(soa.nouvelEssai), false],
      ['Expiration', formaterTTL(soa.expiration), false],
      ['Cache négatif', formaterTTL(soa.ttlNegatif), false],
    ])) {
      liste.append(creer('dt', {}, terme), creer('dd', mono ? { class: 'mono' } : {}, valeur));
    }
    td.append(liste);
    return td;
  }
  if (e.categorie) td.append(creer('span', { class: 'categorie-txt' }, e.categorie));
  if (e.caa) {
    const sens = {
      issue: 'émission autorisée',
      issuewild: 'certificats génériques (*.)',
      iodef: 'signalement des refus',
    };
    td.append(
      creer(
        'span',
        { class: 'categorie-txt' },
        sens[/** @type {keyof typeof sens} */ (e.caa.etiquette)] ?? e.caa.etiquette,
      ),
    );
  }
  td.append(creer('span', { class: 'mono' }, e.valeur));
  return td;
}

/** @param {Enregistrement} e */
function ligne(e) {
  const tr = creer('tr', { role: 'row' });
  const type = creer('td');
  type.append(creer('span', { class: 'type-dns', 'data-type': e.type }, e.type));
  const copier = creer('td', { class: 'action' });
  copier.append(boutonCopier(e.valeur, `Valeur ${e.type} ${e.valeur.slice(0, 40)}`));
  tr.append(
    type,
    creer('td', { class: 'mono nom-dns' }, e.nom),
    celluleValeur(e),
    creer('td', { class: 'nombre ttl' }, formaterTTL(e.ttl)),
    copier,
  );
  for (const cellule of tr.children) cellule.setAttribute('role', 'cell');
  return tr;
}

/**
 * @param {Resultat} r
 * @param {string} choix
 * @returns {string} message annoncé aux lecteurs d'écran
 */
function afficherResultat(r, choix) {
  viderResultats();
  dernier = r;
  const { cible, statut: s, enregistrements } = r;
  const quoi = r.types.length === 1 ? r.types[0] : 'principal';
  const source = r.resolveurs.map(nomResolveur).join(' et ');

  if (s.code === 0 && enregistrements.length > 0) {
    afficherStatut(
      'oui',
      `${compter(enregistrements.length, 'enregistrement')} pour ${cible.nom} (${s.sigle}), selon ${source}${r.dnssec ? ', réponse validée par DNSSEC' : ''}.`,
    );
  } else if (s.code === 0) {
    afficherStatut(
      'non',
      r.types.length === 1
        ? `Aucun enregistrement ${quoi} pour ${cible.nom} (NOERROR) : le nom existe, mais sans enregistrement de ce type.`
        : `Aucun enregistrement principal pour ${cible.nom} (NOERROR) : le nom existe, mais ne porte aucun de ces types.`,
    );
  } else {
    afficherStatut(s.code === 3 ? 'non' : 'attention', `${s.sigle} : ${s.explication}`);
  }

  if (enregistrements.length > 0) {
    legende.textContent = `Enregistrements DNS de ${cible.nom}`;
    corps.append(...enregistrements.map(ligne));
    zoneTableau.hidden = false;
    actions.hidden = false;
  }

  /** @type {string[]} */
  const notes = [];
  if (cible.inverse) {
    notes.push(
      `Recherche inverse de l’adresse IPv${cible.inverse.version} ${cible.inverse.adresse} : le nom interrogé est ${cible.nom}.`,
    );
    if (choix !== TOUS && choix !== 'PTR')
      notes.push(`Une adresse IP ne se recherche qu’en PTR : le type ${choix} a été ignoré.`);
  }
  if (r.bascule) {
    const prefere = /** @type {IdResolveur} */ (choixResolveur.value);
    notes.push(`${RESOLVEURS[prefere].nom} n’a pas répondu : les réponses viennent de l’autre résolveur.`);
  }
  for (const { type, statut: e } of r.echecsDNS) notes.push(`${type} : ${e.sigle}, ${e.explication.toLowerCase()}`);
  if (r.echecsReseau.length > 0) {
    notes.push(`Aucune réponse pour ${r.echecsReseau.map((e) => e.type).join(', ')} : résultat peut-être incomplet.`);
  }
  // Un alias apparaît quel que soit le type demandé (« MX de www.exemple.fr » renvoie le CNAME, puis
  // les MX du nom qu'il désigne).
  if (s.code === 0 && enregistrements.some((e) => e.type === 'CNAME' && e.nom === cible.nom)) {
    notes.push(`${cible.nom} est un alias (CNAME) : les autres enregistrements sont ceux du nom qu’il désigne.`);
  }
  if (s.code === 3 && r.zone && r.zone !== '.') notes.push(`La zone ${r.zone} existe, mais pas ce nom.`);
  if (notes.length > 0) {
    remarques.append(...notes.map((n) => creer('li', {}, n)));
    remarques.hidden = false;
  }
  return statut.textContent ?? '';
}

// --- Recherche ---------------------------------------------------------------------------------

/** @type {AbortController | undefined} */
let controleur;

/**
 * Lance la recherche du nom saisi. Une recherche en cours est annulée par la suivante.
 * @param {{ annoncerResultat?: boolean }} [options]
 */
async function lancer({ annoncerResultat = true } = {}) {
  const choix = choixType.value;
  let cible;
  try {
    cible = lireSaisie(champNom.value);
  } catch (erreur) {
    if (!(erreur instanceof ErreurSaisie)) throw erreur;
    zoneErreur.textContent = erreur.message;
    champNom.setAttribute('aria-invalid', 'true');
    return;
  }
  zoneErreur.textContent = '';
  champNom.removeAttribute('aria-invalid');

  // Annulée seulement maintenant : une saisie invalide laisse la recherche en cours se terminer
  // (l'annuler plus tôt laisserait la page bloquée sur « Interrogation… »).
  controleur?.abort();
  controleur = new AbortController();
  const { signal } = controleur;
  zone.setAttribute('aria-busy', 'true');
  viderResultats();
  const nbTypes = cible.inverse || choix !== TOUS ? 1 : TYPES_PRINCIPAUX.length;
  afficherStatut('invite', `Interrogation de ${cible.nom} (${nbTypes > 1 ? `${nbTypes} types` : 'un type'})…`);

  let message;
  echecHorsLigne = false;
  if (!navigator.onLine) {
    echecHorsLigne = true;
    message = messageErreurDNS(null, { enLigne: false });
    afficherStatut('attention', message);
  } else {
    try {
      const resultat = await rechercher(cible, choix, {
        resolveur: /** @type {IdResolveur} */ (choixResolveur.value),
        signal,
      });
      if (signal.aborted) return;
      message = afficherResultat(resultat, choix);
    } catch (erreur) {
      if (signal.aborted) return; // remplacée par une recherche plus récente
      echecHorsLigne = !navigator.onLine;
      message = messageErreurDNS(erreur, { enLigne: navigator.onLine });
      afficherStatut('attention', message);
    }
  }
  zone.setAttribute('aria-busy', 'false');
  if (annoncerResultat) annoncer(message);
}

formulaire.addEventListener('submit', (e) => {
  e.preventDefault();
  synchroniser();
  lancer();
});

// Changer de type ou de résolveur relance la recherche, s'il y a déjà un nom saisi.
for (const liste of [choixType, choixResolveur]) {
  liste.addEventListener('change', () => {
    if (champNom.value.trim() !== '') lancer();
  });
}

// Une saisie efface l'erreur affichée ; la recherche attend « Rechercher » (pas de requête à chaque frappe).
champNom.addEventListener('input', () => {
  zoneErreur.textContent = '';
  champNom.removeAttribute('aria-invalid');
});

// Un exemple lance la recherche (son propre gestionnaire a déjà rempli les champs). Le résultat
// arrive après la requête : il est annoncé, comme pour une recherche lancée au clavier.
formulaire.addEventListener('click', (e) => {
  if (e.target instanceof Element && e.target.closest('.exemple')) lancer();
});

window.addEventListener('online', () => {
  if (echecHorsLigne) lancer();
});

// Lien partagé : la recherche est lancée au chargement, sans annonce (la page est lue en entier).
if (restaures.has('nom') && champNom.value.trim() !== '') lancer({ annoncerResultat: false });
