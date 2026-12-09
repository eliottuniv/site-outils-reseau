/**
 * Découpage VLSM (Variable Length Subnet Masking) d'un réseau IPv4. Logique pure, sans DOM.
 *
 * Principe : les besoins sont triés par taille décroissante puis placés les uns après les autres
 * depuis le début du réseau. Chaque bloc ayant une taille en puissance de 2, inférieure ou égale
 * à celle du bloc précédent, il tombe toujours sur une frontière alignée. Par conséquent tout tient
 * si et seulement si la somme des tailles de blocs ne dépasse pas la taille du réseau.
 */

import { ErreurSaisie, formatIPv4, prefixeVersMasque } from './ipv4.js';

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
        `Ligne ${numero} : « ${quantite} » n'est pas un nombre d'hôtes (entier positif, séparé du nom par une espace ou « : »).`,
      );
    }
    const hotes = Number(quantite);
    if (hotes === 0) {
      throw new ErreurSaisie(`Ligne ${numero} : un sous-réseau doit contenir au moins 1 hôte.`);
    }
    if (hotes > MAX_HOTES) {
      throw new ErreurSaisie(
        `Ligne ${numero} : ${quantite} hôtes, c'est plus que l'espace IPv4 entier (${MAX_HOTES.toLocaleString('fr-FR')}).`,
      );
    }
    besoins.push({ nom: nom || `Sous-réseau ${besoins.length + 1}`, hotes });
  });

  if (besoins.length === 0) {
    throw new ErreurSaisie('Indiquez au moins un besoin, par exemple « LAN 50 ».');
  }
  if (besoins.length > MAX_BESOINS) {
    throw new ErreurSaisie(`Trop de besoins (${besoins.length}) : ${MAX_BESOINS} au maximum.`);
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
    throw new ErreurSaisie(`${hotes} n'est pas un nombre d'hôtes valide (entier de 1 à ${MAX_HOTES}).`);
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
      `« ${tropGrand.nom} » (${tropGrand.hotes.toLocaleString('fr-FR')} hôtes) demande un /${tropGrand.prefixe}, plus grand que le réseau /${prefixe}.`,
    );
  }
  const adressesAllouees = tries.reduce((somme, b) => somme + 2 ** (32 - b.prefixe), 0);
  if (adressesAllouees > adressesTotales) {
    throw new ErreurSaisie(
      `Les besoins ne tiennent pas : il faut ${adressesAllouees.toLocaleString('fr-FR')} adresses, ` +
        `le réseau /${prefixe} n'en a que ${adressesTotales.toLocaleString('fr-FR')}.`,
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

/** En-têtes des exports CSV et Markdown. */
const COLONNES = [
  'Nom',
  'Hôtes demandés',
  'Hôtes disponibles',
  'Réseau',
  'Masque',
  'Premier hôte',
  'Dernier hôte',
  'Diffusion',
];

/**
 * Les cellules d'un sous-réseau, sous forme de texte, dans l'ordre de COLONNES.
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
 * Cellule CSV : neutralise les formules (une cellule commençant par = + - @ serait exécutée par
 * un tableur) puis applique les guillemets de la RFC 4180 si nécessaire.
 * @param {string} valeur
 */
function celluleCSV(valeur) {
  const sure = /^[=+\-@\t\r\n]/.test(valeur) ? `'${valeur}` : valeur;
  return /[;"\r\n]/.test(sure) ? `"${sure.replaceAll('"', '""')}"` : sure;
}

/**
 * Export CSV, séparé par des points-virgules (ouvert correctement par un tableur en français).
 * @param {ResultatVLSM} resultat
 * @returns {string}
 */
export function versCSV(resultat) {
  return [COLONNES, ...resultat.sousReseaux.map(cellules)].map((ligne) => ligne.map(celluleCSV).join(';')).join('\r\n');
}

/**
 * Export en tableau Markdown.
 * @param {ResultatVLSM} resultat
 * @returns {string}
 */
export function versMarkdown(resultat) {
  const ligne = (/** @type {string[]} */ valeurs) =>
    `| ${valeurs.map((v) => v.replaceAll('\\', '\\\\').replaceAll('|', '\\|')).join(' | ')} |`;
  return [
    ligne(COLONNES),
    `|${COLONNES.map(() => ' --- ').join('|')}|`,
    ...resultat.sousReseaux.map((s) => ligne(cellules(s).map((v) => v || '—'))),
  ].join('\n');
}
