import { ajouterExemples } from '../../components/ui/exemples.js';
import { boutonCopier, element } from '../../components/ui/resultats.js';
import { ErreurSaisie } from '../../core/ipv4/index.js';
import {
  formaterTTL,
  formatZone,
  lireSaisie,
  messageErreurDNS,
  RESOLVEURS,
  rechercher,
  TOUS,
  TYPES_PRINCIPAUX,
} from '../../core/services/dns.js';
import { textes } from '../../i18n/dns.js';
import { compte } from '../../i18n/index.js';
import '../commun.js';
import { annoncer } from '../../components/ui/annonce.js';
import { creer } from '../../components/ui/dom.js';
import { partagerParURL } from '../partage-url.js';

/** @typedef {import('../../core/services/dns.js').Enregistrement} Enregistrement */
/** @typedef {import('../../core/services/dns.js').Resultat} Resultat */
/** @typedef {import('../../core/services/dns.js').IdResolveur} IdResolveur */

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
for (const rangee of tableau?.querySelectorAll('thead tr') ?? []) rangee.setAttribute('role', 'row');
for (const th of tableau?.querySelectorAll('thead th') ?? []) th.setAttribute('role', 'columnheader');

/** Dernier résultat affiché, lu par « Copier tous les résultats » au moment du clic. */
/** @type {Resultat | null} */
let dernier = null;
/** La dernière recherche a échoué faute de réseau : elle est relancée au retour de la connexion. */
let echecHorsLigne = false;

actions.append(
  boutonCopier(() => formatZone(dernier?.enregistrements ?? []), textes().tousResultats, textes().copierTousResultats),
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
      libelle: textes().mxGmailCom,
      valeurs: [
        [champNom, 'gmail.com'],
        [choixType, 'MX'],
      ],
    },
    {
      libelle: textes().dmarcGithubCom,
      valeurs: [
        [champNom, '_dmarc.github.com'],
        [choixType, 'TXT'],
      ],
    },
    {
      libelle: textes().caaGoogleCom,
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
        {
          class: 'priorite-mx',
          title: textes().prioriteBasseEssayeeAbord,
        },
        textes().priorite(e.priorite),
      ),
      creer('span', { class: 'mono' }, e.cible),
    );
    return td;
  }
  if (e.soa) {
    const { soa } = e;
    const liste = creer('dl', { class: 'champs-soa' });
    for (const [terme, valeur, mono] of /** @type {[string, string, boolean][]} */ ([
      [textes().serveurPrimaire, soa.serveurPrimaire, true],
      [textes().contact, soa.contact, true],
      [textes().numeroSerie, String(soa.serie), true],
      [textes().rafraichissement, formaterTTL(soa.rafraichissement), false],
      [textes().nouvelEssai, formaterTTL(soa.nouvelEssai), false],
      [textes().expiration, formaterTTL(soa.expiration), false],
      [textes().cacheNegatif, formaterTTL(soa.ttlNegatif), false],
    ])) {
      liste.append(creer('dt', {}, terme), creer('dd', mono ? { class: 'mono' } : {}, valeur));
    }
    td.append(liste);
    return td;
  }
  if (e.categorie) td.append(creer('span', { class: 'categorie-txt' }, e.categorie));
  if (e.caa) {
    const sens = {
      issue: textes().emissionAutorisee,
      issuewild: textes().certificatsGeneriques,
      iodef: textes().signalementRefus,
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
  const rangee = creer('tr', { role: 'row' });
  const type = creer('td');
  type.append(creer('span', { class: 'type-dns', 'data-type': e.type }, e.type));
  const copier = creer('td', { class: 'action' });
  copier.append(boutonCopier(e.valeur, textes().valeur(e.type, e.valeur.slice(0, 40))));
  rangee.append(
    type,
    creer('td', { class: 'mono nom-dns' }, e.nom),
    celluleValeur(e),
    creer('td', { class: 'nombre ttl' }, formaterTTL(e.ttl)),
    copier,
  );
  for (const cellule of rangee.children) cellule.setAttribute('role', 'cell');
  return rangee;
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
  const source = r.resolveurs.map(nomResolveur).join(textes().texte);

  if (s.code === 0 && enregistrements.length > 0) {
    const nombre = compte(enregistrements.length, textes().enregistrements);
    afficherStatut('oui', textes().selon(nombre, cible.nom, s.sigle, source, r.dnssec));
  } else if (s.code === 0) {
    afficherStatut(
      'non',
      r.types.length === 1
        ? textes().aucunEnregistrementNoerrorNom(r.types[0], cible.nom)
        : textes().aucunEnregistrementPrincipalNoerror(cible.nom),
    );
  } else {
    afficherStatut(s.code === 3 ? 'non' : 'attention', textes().texte2(s.sigle, s.explication));
  }

  if (enregistrements.length > 0) {
    legende.textContent = textes().enregistrementsDns(cible.nom);
    corps.append(...enregistrements.map(ligne));
    zoneTableau.hidden = false;
    actions.hidden = false;
  }

  /** @type {string[]} */
  const notes = [];
  if (cible.inverse) {
    const { version, adresse } = cible.inverse;
    notes.push(textes().rechercheInverseAdresseIpv(version, adresse, cible.nom));
    if (choix !== TOUS && choix !== 'PTR') notes.push(textes().adresseIpRecherchePtr(choix));
  }
  if (r.bascule) {
    const prefere = RESOLVEURS[/** @type {IdResolveur} */ (choixResolveur.value)].nom;
    notes.push(textes().reponduReponsesViennentAutre(prefere));
  }
  for (const { type, statut: e } of r.echecsDNS)
    notes.push(textes().texte3(type, e.sigle, e.explication.toLowerCase()));
  if (r.echecsReseau.length > 0) {
    const types = r.echecsReseau.map((e) => e.type).join(', ');
    notes.push(textes().aucuneReponseResultatPeut(types));
  }
  // Un alias apparaît quel que soit le type demandé (« MX de www.exemple.fr » renvoie le CNAME, puis
  // les MX du nom qu'il désigne).
  if (s.code === 0 && enregistrements.some((e) => e.type === 'CNAME' && e.nom === cible.nom)) {
    notes.push(textes().aliasCnameAutresEnregistrements(cible.nom));
  }
  if (s.code === 3 && r.zone && r.zone !== '.') notes.push(textes().zoneExisteMaisNom(r.zone));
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
  afficherStatut('invite', textes().interrogation(cible.nom, nbTypes > 1, nbTypes));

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
