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
import { compte, tr } from '../../i18n/index.js';
import { annoncer, creer } from '../commun.js';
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
  boutonCopier(
    () => formatZone(dernier?.enregistrements ?? []),
    tr('Tous les résultats', 'All results'),
    tr('Copier tous les résultats', 'Copy all results'),
  ),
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
      libelle: tr('MX de gmail.com', 'gmail.com MX'),
      valeurs: [
        [champNom, 'gmail.com'],
        [choixType, 'MX'],
      ],
    },
    {
      libelle: tr('DMARC de github.com', 'github.com DMARC'),
      valeurs: [
        [champNom, '_dmarc.github.com'],
        [choixType, 'TXT'],
      ],
    },
    {
      libelle: tr('CAA de google.com', 'google.com CAA'),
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
          title: tr('Priorité : la plus basse est essayée d’abord', 'Priority: the lowest one is tried first'),
        },
        tr(`priorité ${e.priorite}`, `priority ${e.priorite}`),
      ),
      creer('span', { class: 'mono' }, e.cible),
    );
    return td;
  }
  if (e.soa) {
    const { soa } = e;
    const liste = creer('dl', { class: 'champs-soa' });
    for (const [terme, valeur, mono] of /** @type {[string, string, boolean][]} */ ([
      [tr('Serveur primaire', 'Primary server'), soa.serveurPrimaire, true],
      [tr('Contact', 'Contact'), soa.contact, true],
      [tr('Numéro de série', 'Serial number'), String(soa.serie), true],
      [tr('Rafraîchissement', 'Refresh'), formaterTTL(soa.rafraichissement), false],
      [tr('Nouvel essai', 'Retry'), formaterTTL(soa.nouvelEssai), false],
      [tr('Expiration', 'Expire'), formaterTTL(soa.expiration), false],
      [tr('Cache négatif', 'Negative cache TTL'), formaterTTL(soa.ttlNegatif), false],
    ])) {
      liste.append(creer('dt', {}, terme), creer('dd', mono ? { class: 'mono' } : {}, valeur));
    }
    td.append(liste);
    return td;
  }
  if (e.categorie) td.append(creer('span', { class: 'categorie-txt' }, e.categorie));
  if (e.caa) {
    const sens = {
      issue: tr('émission autorisée', 'issuance allowed'),
      issuewild: tr('certificats génériques (*.)', 'wildcard certificates (*.)'),
      iodef: tr('signalement des refus', 'violation reports'),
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
  copier.append(
    boutonCopier(e.valeur, tr(`Valeur ${e.type} ${e.valeur.slice(0, 40)}`, `${e.type} value ${e.valeur.slice(0, 40)}`)),
  );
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
  const source = r.resolveurs.map(nomResolveur).join(tr(' et ', ' and '));

  if (s.code === 0 && enregistrements.length > 0) {
    const nombre = compte(enregistrements.length, ['enregistrement', 'enregistrements'], ['record', 'records']);
    afficherStatut(
      'oui',
      tr(
        `${nombre} pour ${cible.nom} (${s.sigle}), selon ${source}${r.dnssec ? ', réponse validée par DNSSEC' : ''}.`,
        `${nombre} for ${cible.nom} (${s.sigle}), according to ${source}${r.dnssec ? ', answer validated by DNSSEC' : ''}.`,
      ),
    );
  } else if (s.code === 0) {
    afficherStatut(
      'non',
      r.types.length === 1
        ? tr(
            `Aucun enregistrement ${r.types[0]} pour ${cible.nom} (NOERROR) : le nom existe, mais sans enregistrement de ce type.`,
            `No ${r.types[0]} record for ${cible.nom} (NOERROR): the name exists, but has no record of this type.`,
          )
        : tr(
            `Aucun enregistrement principal pour ${cible.nom} (NOERROR) : le nom existe, mais ne porte aucun de ces types.`,
            `No main record for ${cible.nom} (NOERROR): the name exists, but has none of these types.`,
          ),
    );
  } else {
    afficherStatut(
      s.code === 3 ? 'non' : 'attention',
      tr(`${s.sigle} : ${s.explication}`, `${s.sigle}: ${s.explication}`),
    );
  }

  if (enregistrements.length > 0) {
    legende.textContent = tr(`Enregistrements DNS de ${cible.nom}`, `DNS records for ${cible.nom}`);
    corps.append(...enregistrements.map(ligne));
    zoneTableau.hidden = false;
    actions.hidden = false;
  }

  /** @type {string[]} */
  const notes = [];
  if (cible.inverse) {
    const { version, adresse } = cible.inverse;
    notes.push(
      tr(
        `Recherche inverse de l’adresse IPv${version} ${adresse} : le nom interrogé est ${cible.nom}.`,
        `Reverse lookup of the IPv${version} address ${adresse}: the name queried is ${cible.nom}.`,
      ),
    );
    if (choix !== TOUS && choix !== 'PTR')
      notes.push(
        tr(
          `Une adresse IP ne se recherche qu’en PTR : le type ${choix} a été ignoré.`,
          `An IP address can only be looked up as PTR: the ${choix} type was ignored.`,
        ),
      );
  }
  if (r.bascule) {
    const prefere = RESOLVEURS[/** @type {IdResolveur} */ (choixResolveur.value)].nom;
    notes.push(
      tr(
        `${prefere} n’a pas répondu : les réponses viennent de l’autre résolveur.`,
        `${prefere} did not answer: the answers come from the other resolver.`,
      ),
    );
  }
  for (const { type, statut: e } of r.echecsDNS)
    notes.push(
      tr(`${type} : ${e.sigle}, ${e.explication.toLowerCase()}`, `${type}: ${e.sigle}, ${e.explication.toLowerCase()}`),
    );
  if (r.echecsReseau.length > 0) {
    const types = r.echecsReseau.map((e) => e.type).join(', ');
    notes.push(
      tr(
        `Aucune réponse pour ${types} : résultat peut-être incomplet.`,
        `No answer for ${types}: the result may be incomplete.`,
      ),
    );
  }
  // Un alias apparaît quel que soit le type demandé (« MX de www.exemple.fr » renvoie le CNAME, puis
  // les MX du nom qu'il désigne).
  if (s.code === 0 && enregistrements.some((e) => e.type === 'CNAME' && e.nom === cible.nom)) {
    notes.push(
      tr(
        `${cible.nom} est un alias (CNAME) : les autres enregistrements sont ceux du nom qu’il désigne.`,
        `${cible.nom} is an alias (CNAME): the other records belong to the name it points to.`,
      ),
    );
  }
  if (s.code === 3 && r.zone && r.zone !== '.')
    notes.push(tr(`La zone ${r.zone} existe, mais pas ce nom.`, `The ${r.zone} zone exists, but not this name.`));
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
  afficherStatut(
    'invite',
    tr(
      `Interrogation de ${cible.nom} (${nbTypes > 1 ? `${nbTypes} types` : 'un type'})…`,
      `Querying ${cible.nom} (${nbTypes > 1 ? `${nbTypes} types` : 'one type'})…`,
    ),
  );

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
