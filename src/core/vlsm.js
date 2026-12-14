/**
 * Découpage VLSM (Variable Length Subnet Masking) d'un réseau IPv4. Logique pure, sans DOM.
 *
 * Principe : les besoins sont triés par taille décroissante puis placés les uns après les autres
 * depuis le début du réseau. Chaque bloc ayant une taille en puissance de 2, inférieure ou égale
 * à celle du bloc précédent, il tombe toujours sur une frontière alignée. Par conséquent tout tient
 * si et seulement si la somme des tailles de blocs ne dépasse pas la taille du réseau.
 */

import { nombre, tr } from '../i18n/index.js';
import { tableauCSV, tableauMarkdown } from './exports/tableaux.js';
import { ErreurSaisie, formatIPv4, prefixeVersMasque } from './ipv4/index.js';

/** Nombre maximal de besoins, pour garder une page réactive. */
export const MAX_BESOINS = 1000;

/** Plus grand nombre d'hôtes possible : un /0 moins les adresses réseau et de diffusion. */
const MAX_HOTES = 2 ** 32 - 2;

/**
 * @typedef {object} Besoin
 * @property {string} nom
 * @property {number} hotes nombre d'hôtes à adresser (entier ≥ 1)
 */

/**
 * @typedef {object} OptionsVLSM
 * @property {boolean} [autoriser31] utiliser un /31 (RFC 3021) pour les besoins de 1 ou 2 hôtes
 */

/**
 * Lit la liste des besoins : un par ligne, sous la forme `Nom 50`, `Nom : 50` ou `50`.
 * Le nombre doit être séparé du nom (espace, tabulation, `:`, `;`, `=` ou `,`) : `VLAN10` est
 * refusé car ambigu. Les lignes vides sont ignorées ; un besoin sans nom reçoit « Sous-réseau n ».
 * @param {string} texte
 * @returns {Besoin[]}
 */
export function parseBesoins(texte) {
  /** @type {Besoin[]} */
  const besoins = [];
  const lignes = texte.split(/\r?\n/);
  lignes.forEach((brute, i) => {
    const ligne = brute.trim();
    if (ligne === '') return;
    const numero = i + 1;
    const morceaux = /^(.*?)[\s:;=,]+(\S+)$/.exec(ligne);
    const nom = morceaux ? morceaux[1].trim() : '';
    const quantite = morceaux ? morceaux[2] : ligne;

    if (!/^\d+$/.test(quantite)) {
      throw new ErreurSaisie(
        tr(
          `Ligne ${numero} : « ${quantite} » n'est pas un nombre d'hôtes (entier positif, séparé du nom par une espace ou « : »).`,
          `Line ${numero}: “${quantite}” is not a number of hosts (a positive integer, separated from the name by a space or “:”).`,
        ),
      );
    }
    const hotes = Number(quantite);
    if (hotes === 0) {
      throw new ErreurSaisie(
        tr(
          `Ligne ${numero} : un sous-réseau doit contenir au moins 1 hôte.`,
          `Line ${numero}: a subnet needs at least 1 host.`,
        ),
      );
    }
    if (hotes > MAX_HOTES) {
      throw new ErreurSaisie(
        tr(
          `Ligne ${numero} : ${quantite} hôtes, c'est plus que l'espace IPv4 entier (${nombre(MAX_HOTES)}).`,
          `Line ${numero}: ${quantite} hosts is more than the whole IPv4 space (${nombre(MAX_HOTES)}).`,
        ),
      );
    }
    besoins.push({ nom: nom || tr(`Sous-réseau ${besoins.length + 1}`, `Subnet ${besoins.length + 1}`), hotes });
  });

  if (besoins.length === 0) {
    throw new ErreurSaisie(
      tr(
        'Indiquez au moins un besoin, par exemple « LAN 50 ».',
        'Enter at least one requirement, for example “LAN 50”.',
      ),
    );
  }
  if (besoins.length > MAX_BESOINS) {
    throw new ErreurSaisie(
      tr(
        `Trop de besoins (${besoins.length}) : ${MAX_BESOINS} au maximum.`,
        `Too many requirements (${besoins.length}): ${MAX_BESOINS} at most.`,
      ),
    );
  }
  return besoins;
}

/**
 * Plus petit préfixe dont le bloc offre au moins `hotes` adresses utilisables.
 * Sans option, le bloc minimal est un /30 (2 hôtes). Avec `autoriser31`, 1 ou 2 hôtes donnent un /31.
 * Un /32 n'est jamais proposé : ce n'est pas un sous-réseau mais une route hôte.
 * @param {number} hotes
 * @param {OptionsVLSM} [options]
 * @returns {number}
 */
export function prefixePourHotes(hotes, { autoriser31 = false } = {}) {
  if (!Number.isInteger(hotes) || hotes < 1 || hotes > MAX_HOTES) {
    throw new ErreurSaisie(
      tr(
        `${hotes} n'est pas un nombre d'hôtes valide (entier de 1 à ${MAX_HOTES}).`,
        `${hotes} is not a valid number of hosts (an integer from 1 to ${MAX_HOTES}).`,
      ),
    );
  }
  if (autoriser31 && hotes <= 2) return 31;
  // Un bloc de 2^n adresses offre 2^n - 2 hôtes : on cherche le plus petit n tel que 2^n ≥ hotes + 2.
  const bits = Math.max(2, Math.ceil(Math.log2(hotes + 2)));
  return 32 - bits;
}

/**
 * @typedef {object} SousReseauVLSM
 * @property {string} nom
 * @property {number} hotesDemandes
 * @property {number} hotesDisponibles
 * @property {number} prefixe
 * @property {number} masque
 * @property {number} reseau
 * @property {number} premierHote
 * @property {number} dernierHote
 * @property {number | null} broadcast null pour un /31
 * @property {number} taille nombre d'adresses du bloc
 */

/**
 * @typedef {object} ResultatVLSM
 * @property {number} reseau adresse réseau du bloc de départ (normalisée)
 * @property {number} prefixe
 * @property {boolean} normalise vrai si l'adresse saisie n'était pas l'adresse réseau
 * @property {SousReseauVLSM[]} sousReseaux dans l'ordre d'allocation (taille décroissante)
 * @property {{ reseau: number, prefixe: number }[]} espaceLibre blocs CIDR restants
 * @property {number} adressesAllouees
 * @property {number} adressesTotales
 */

/**
 * Découpe le réseau `adresse/prefixe` selon les besoins.
 * Une adresse qui n'est pas l'adresse réseau (ex. 192.168.1.42/24) est ramenée à celle-ci,
 * et `normalise` le signale.
 * @param {number} adresse
 * @param {number} prefixe
 * @param {Besoin[]} besoins
 * @param {OptionsVLSM} [options]
 * @returns {ResultatVLSM}
 */
export function calculerVLSM(adresse, prefixe, besoins, options = {}) {
  const masque = prefixeVersMasque(prefixe);
  const reseau = (adresse & masque) >>> 0;
  const adressesTotales = 2 ** (32 - prefixe);

  const tries = besoins
    .map((b) => ({ ...b, prefixe: prefixePourHotes(b.hotes, options) }))
    // Array.prototype.sort est stable : à taille égale, l'ordre de saisie est conservé.
    .sort((a, b) => a.prefixe - b.prefixe);

  const tropGrand = tries.find((b) => b.prefixe < prefixe);
  if (tropGrand) {
    throw new ErreurSaisie(
      tr(
        `« ${tropGrand.nom} » (${nombre(tropGrand.hotes)} hôtes) demande un /${tropGrand.prefixe}, plus grand que le réseau /${prefixe}.`,
        `“${tropGrand.nom}” (${nombre(tropGrand.hotes)} hosts) needs a /${tropGrand.prefixe}, larger than the /${prefixe} network.`,
      ),
    );
  }
  const adressesAllouees = tries.reduce((somme, b) => somme + 2 ** (32 - b.prefixe), 0);
  if (adressesAllouees > adressesTotales) {
    throw new ErreurSaisie(
      tr(
        `Les besoins ne tiennent pas : il faut ${nombre(adressesAllouees)} adresses, ` +
          `le réseau /${prefixe} n'en a que ${nombre(adressesTotales)}.`,
        `The requirements do not fit: they need ${nombre(adressesAllouees)} addresses, ` +
          `and the /${prefixe} network only has ${nombre(adressesTotales)}.`,
      ),
    );
  }

  let curseur = reseau;
  const sousReseaux = tries.map((b) => {
    const taille = 2 ** (32 - b.prefixe);
    const debut = curseur;
    const fin = debut + taille - 1;
    curseur += taille;
    const pointAPoint = b.prefixe === 31;
    return {
      nom: b.nom,
      hotesDemandes: b.hotes,
      hotesDisponibles: pointAPoint ? 2 : taille - 2,
      prefixe: b.prefixe,
      masque: prefixeVersMasque(b.prefixe),
      reseau: debut,
      premierHote: pointAPoint ? debut : debut + 1,
      dernierHote: pointAPoint ? fin : fin - 1,
      broadcast: pointAPoint ? null : fin,
      taille,
    };
  });

  return {
    reseau,
    prefixe,
    normalise: reseau !== adresse,
    sousReseaux,
    espaceLibre: decouperEnBlocs(curseur, reseau + adressesTotales - 1),
    adressesAllouees,
    adressesTotales,
  };
}

/**
 * Décompose la plage [debut, fin] en un minimum de blocs CIDR alignés.
 * Calcul en arithmétique ordinaire (et non bit à bit), car les bornes peuvent atteindre 2^32.
 * @param {number} debut
 * @param {number} fin
 * @returns {{ reseau: number, prefixe: number }[]}
 */
export function decouperEnBlocs(debut, fin) {
  /** @type {{ reseau: number, prefixe: number }[]} */
  const blocs = [];
  let courant = debut;
  while (courant <= fin) {
    let bits = 32;
    while (bits > 0 && (courant % 2 ** bits !== 0 || courant + 2 ** bits - 1 > fin)) bits--;
    blocs.push({ reseau: courant, prefixe: 32 - bits });
    courant += 2 ** bits;
  }
  return blocs;
}

/** En-têtes des exports CSV et Markdown, dans la langue de la page. */
const colonnes = () => [
  tr('Nom', 'Name'),
  tr('Hôtes demandés', 'Hosts needed'),
  tr('Hôtes disponibles', 'Usable hosts'),
  tr('Réseau', 'Network'),
  tr('Masque', 'Subnet mask'),
  tr('Premier hôte', 'First host'),
  tr('Dernier hôte', 'Last host'),
  tr('Diffusion', 'Broadcast'),
];

/**
 * Les cellules d'un sous-réseau, sous forme de texte, dans l'ordre des colonnes.
 * @param {SousReseauVLSM} s
 * @returns {string[]}
 */
export function cellules(s) {
  return [
    s.nom,
    String(s.hotesDemandes),
    String(s.hotesDisponibles),
    `${formatIPv4(s.reseau)}/${s.prefixe}`,
    formatIPv4(s.masque),
    formatIPv4(s.premierHote),
    formatIPv4(s.dernierHote),
    s.broadcast === null ? '' : formatIPv4(s.broadcast),
  ];
}

/**
 * Export CSV, au séparateur des tableurs de la langue (point-virgule en français, virgule en anglais).
 * @param {ResultatVLSM} resultat
 * @returns {string}
 */
export function versCSV(resultat) {
  return tableauCSV([colonnes(), ...resultat.sousReseaux.map(cellules)]);
}

/**
 * Export en tableau Markdown.
 * @param {ResultatVLSM} resultat
 * @returns {string}
 */
export function versMarkdown(resultat) {
  return tableauMarkdown(colonnes(), resultat.sousReseaux.map(cellules));
}
