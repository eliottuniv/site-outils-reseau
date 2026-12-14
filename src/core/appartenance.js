/**
 * Appartenance d'une adresse IPv4 à des réseaux, et chevauchements entre réseaux. Logique pure, sans DOM.
 *
 * Propriété utilisée : deux blocs CIDR sont soit disjoints, soit inclus l'un dans l'autre
 * (ils ne se recouvrent jamais partiellement). « Se chevaucher » revient donc à « l'un contient l'autre ».
 */

import { nombre, tr } from '../i18n/index.js';
import { ErreurSaisie, formatIPv4, parseIPv4, parseMasque, prefixeVersMasque } from './ipv4/index.js';

/** Nombre maximal de réseaux, pour garder une page réactive. */
export const MAX_RESEAUX = 1000;

/** Nombre maximal de chevauchements détaillés ; au-delà, seul leur nombre est donné. */
export const MAX_CHEVAUCHEMENTS = 200;

/**
 * @typedef {object} Reseau
 * @property {number} ligne numéro de la ligne saisie (à partir de 1)
 * @property {string} nom vide si la ligne n'en donne pas
 * @property {number} reseau adresse réseau (normalisée)
 * @property {number} prefixe
 * @property {number} debut première adresse du bloc (= reseau)
 * @property {number} fin dernière adresse du bloc
 * @property {number | null} saisie adresse saisie si elle n'était pas l'adresse réseau, sinon null
 */

const MOTIF_IPV4 = /^\d+(\.\d+){3}$/;

/** Réseau écrit avec « / » en fin de ligne, en début de ligne ou après une espace : « LAN 10.0.0.0 / 8 ». */
const MOTIF_CIDR_FINAL = /(?:^|\s)(\d+(?:\.\d+){3})\s*\/\s*(\S+)$/;

/**
 * Lit la liste des réseaux : un par ligne, un nom facultatif suivi du réseau, écrit
 * `10.0.0.0/8`, `10.0.0.0 /8` ou `10.0.0.0 255.0.0.0`. Une adresse seule vaut un /32 (hôte unique).
 * Le nom peut être suivi de « : ». Les lignes vides et celles qui commencent par « # » sont ignorées.
 * Une adresse qui n'est pas l'adresse réseau de son bloc (`192.168.1.42/24`) est ramenée à celle-ci
 * et retenue dans `saisie`.
 * @param {string} texte
 * @returns {Reseau[]}
 */
export function parseReseaux(texte) {
  /** @type {Reseau[]} */
  const reseaux = [];
  texte.split(/\r?\n/).forEach((brute, i) => {
    const ligne = brute.trim();
    if (ligne === '' || ligne.startsWith('#')) return;
    if (reseaux.length === MAX_RESEAUX) {
      throw new ErreurSaisie(
        tr(`Trop de réseaux : ${MAX_RESEAUX} au maximum.`, `Too many networks: ${MAX_RESEAUX} at most.`),
      );
    }
    try {
      reseaux.push({ ligne: i + 1, ...lireLigne(ligne) });
    } catch (erreur) {
      if (erreur instanceof ErreurSaisie)
        throw new ErreurSaisie(tr(`Ligne ${i + 1} : ${erreur.message}`, `Line ${i + 1}: ${erreur.message}`));
      throw erreur;
    }
  });
  if (reseaux.length === 0) {
    throw new ErreurSaisie(
      tr(
        'Indiquez au moins un réseau, par exemple « LAN 192.168.1.0/24 ».',
        'Enter at least one network, for example “LAN 192.168.1.0/24”.',
      ),
    );
  }
  return reseaux;
}

/**
 * Une ligne de la liste, déjà débarrassée de ses espaces de bord.
 * @param {string} ligne
 * @returns {Omit<Reseau, 'ligne'>}
 */
function lireLigne(ligne) {
  /** @type {string} */
  let nom;
  /** @type {string} */
  let adresse;
  /** @type {string | null} */
  let masque = null;
  /** Le masque est-il le mot pointé qui suit l'adresse (« 10.0.0.0 255.0.0.0 ») ? */
  let masquePointeSepare = false;

  // Le « / » n'est cherché qu'en fin de ligne, juste après une adresse : un nom peut en contenir
  // (« Prod / DMZ 10.0.0.0/24 »), et « 10.0.0.0 / 8 » est accepté.
  const cidrFinal = MOTIF_CIDR_FINAL.exec(ligne);
  if (cidrFinal) {
    nom = ligne.slice(0, cidrFinal.index);
    adresse = cidrFinal[1];
    masque = cidrFinal[2];
  } else {
    const mots = ligne.split(/\s+/);
    const dernier = mots[mots.length - 1];
    const avantDernier = mots.length > 1 ? mots[mots.length - 2] : '';
    let nbMotsReseau = 1;
    if (dernier.includes('/')) {
      // Adresse mal formée devant le « / » (« 10.0.0/24 ») : parseIPv4 en donnera la raison.
      [adresse, masque] = splitUneFois(dernier, '/');
    } else if (MOTIF_IPV4.test(dernier) && MOTIF_IPV4.test(avantDernier)) {
      adresse = avantDernier;
      masque = dernier;
      masquePointeSepare = true;
      nbMotsReseau = 2;
    } else if (MOTIF_IPV4.test(dernier)) {
      adresse = dernier;
    } else {
      throw new ErreurSaisie(
        tr(
          `« ${dernier} » n'est pas un réseau : écrivez par exemple 192.168.1.0/24, en fin de ligne après le nom.`,
          `“${dernier}” is not a network: write for example 192.168.1.0/24, at the end of the line after the name.`,
        ),
      );
    }
    nom = mots.slice(0, -nbMotsReseau).join(' ');
  }

  nom = nom.trim().replace(/\s*:$/, '');
  if (MOTIF_IPV4.test(nom)) {
    // « 10.0.0.0 255.255.255.0/24 » : deux écritures du masque mélangées, pas un nom.
    throw new ErreurSaisie(
      tr(
        `« ${ligne} » contient deux adresses : écrivez ${nom}/${masque ?? '32'} ou un nom avant l'adresse.`,
        `“${ligne}” contains two addresses: write ${nom}/${masque ?? '32'} or put a name before the address.`,
      ),
    );
  }
  const ip = parseIPv4(adresse);
  const prefixe = masque === null ? 32 : lireMasque(masque, masquePointeSepare);
  const reseau = (ip & prefixeVersMasque(prefixe)) >>> 0;
  return {
    nom,
    reseau,
    prefixe,
    debut: reseau,
    fin: reseau + 2 ** (32 - prefixe) - 1,
    saisie: ip === reseau ? null : ip,
  };
}

/**
 * Lit un masque. Deux adresses en fin de ligne sont lues « adresse + masque pointé » ; si la seconde
 * n'est pas un masque, l'utilisateur voulait peut-être une adresse seule précédée d'un nom qui
 * finit par une adresse (« Relais 1.2.3.4 10.0.0.1 ») : le message lui indique d'écrire /32.
 * @param {string} masque
 * @param {boolean} pointeSepare
 * @returns {number}
 */
function lireMasque(masque, pointeSepare) {
  try {
    return parseMasque(masque);
  } catch (erreur) {
    if (!pointeSepare || !(erreur instanceof ErreurSaisie)) throw erreur;
    throw new ErreurSaisie(
      tr(
        `${erreur.message} Pour une adresse seule, écrivez ${masque}/32.`,
        `${erreur.message} For a single address, write ${masque}/32.`,
      ),
    );
  }
}

/**
 * Coupe au premier séparateur seulement : « a/b/c » donne [« a », « b/c »] (et une erreur de masque).
 * @param {string} texte
 * @param {string} separateur
 * @returns {[string, string]}
 */
function splitUneFois(texte, separateur) {
  const i = texte.indexOf(separateur);
  return [texte.slice(0, i), texte.slice(i + 1)];
}

/**
 * Lit l'adresse à tester : une adresse IPv4 seule, sans masque.
 * @param {string} texte
 * @returns {number}
 */
export function parseAdresseSeule(texte) {
  const propre = texte.trim();
  if (propre.includes('/') || /\s/.test(propre)) {
    throw new ErreurSaisie(
      tr(
        'Saisissez une adresse seule, sans masque, par exemple 10.0.20.130.',
        'Enter a single address, without a mask, for example 10.0.20.130.',
      ),
    );
  }
  return parseIPv4(propre);
}

/**
 * Vrai si `adresse` appartient au bloc `reseau`.
 * @param {number} adresse
 * @param {Pick<Reseau, 'debut' | 'fin'>} reseau
 */
export function contient(adresse, reseau) {
  return adresse >= reseau.debut && adresse <= reseau.fin;
}

/**
 * Rôle d'une adresse dans un bloc qui la contient : adresse réseau ou de diffusion (non attribuables
 * à un hôte, sauf dans un /31 ou un /32), ou adresse d'hôte.
 * @param {number} adresse
 * @param {Reseau} reseau
 * @returns {'reseau' | 'diffusion' | 'hote'}
 */
export function roleAdresse(adresse, reseau) {
  if (reseau.prefixe >= 31) return 'hote';
  if (adresse === reseau.debut) return 'reseau';
  if (adresse === reseau.fin) return 'diffusion';
  return 'hote';
}

/**
 * @typedef {object} Appartenance
 * @property {Reseau[]} contenants réseaux qui contiennent l'adresse, dans l'ordre de saisie
 * @property {Reseau | null} plusSpecifique celui de plus long préfixe (correspondance la plus longue,
 *   comme dans une table de routage) ; à préfixe égal, le premier saisi
 */

/**
 * Réseaux de la liste qui contiennent l'adresse.
 * @param {number} adresse
 * @param {Reseau[]} reseaux
 * @returns {Appartenance}
 */
export function appartenance(adresse, reseaux) {
  const contenants = reseaux.filter((r) => contient(adresse, r));
  const plusSpecifique = contenants.reduce(
    (/** @type {Reseau | null} */ meilleur, r) => (meilleur === null || r.prefixe > meilleur.prefixe ? r : meilleur),
    null,
  );
  return { contenants, plusSpecifique };
}

/**
 * @typedef {object} Chevauchement
 * @property {Reseau} englobant le plus grand des deux blocs (le premier saisi s'ils sont identiques)
 * @property {Reseau} inclus
 * @property {'identique' | 'contient'} relation
 */

/**
 * @typedef {object} ResultatChevauchements
 * @property {Chevauchement[]} paires au plus MAX_CHEVAUCHEMENTS, par adresse croissante du bloc inclus
 * @property {number} total nombre total de paires qui se chevauchent
 */

/**
 * Paires de réseaux qui se chevauchent.
 *
 * Balayage en O(n log n + paires) : les blocs sont triés par début croissant puis par taille
 * décroissante, et une pile garde la chaîne des blocs ouverts, chacun contenant le suivant.
 * Pour chaque bloc, on retire de la pile ceux qui se terminent avant lui ; tous ceux qui restent
 * le contiennent (ils ont commencé avant ou en même temps, sont au moins aussi grands, et ne sont
 * pas terminés : deux blocs CIDR qui se touchent ainsi sont emboîtés).
 * @param {Reseau[]} reseaux
 * @returns {ResultatChevauchements}
 */
export function chevauchements(reseaux) {
  const tries = [...reseaux].sort((a, b) => a.debut - b.debut || a.prefixe - b.prefixe || a.ligne - b.ligne);
  /** @type {Reseau[]} */
  const pile = [];
  /** @type {Chevauchement[]} */
  const paires = [];
  let total = 0;

  for (const r of tries) {
    while (pile.length > 0 && pile[pile.length - 1].fin < r.debut) pile.pop();
    total += pile.length;
    // Du plus proche (le plus petit bloc englobant) au plus large.
    for (let i = pile.length - 1; i >= 0 && paires.length < MAX_CHEVAUCHEMENTS; i--) {
      const englobant = pile[i];
      const identique = englobant.debut === r.debut && englobant.prefixe === r.prefixe;
      paires.push({ englobant, inclus: r, relation: identique ? 'identique' : 'contient' });
    }
    pile.push(r);
  }
  return { paires, total };
}

/**
 * Notation CIDR d'un réseau : `10.0.0.0/8`.
 * @param {Pick<Reseau, 'reseau' | 'prefixe'>} r
 */
export function cidr(r) {
  return `${formatIPv4(r.reseau)}/${r.prefixe}`;
}

/**
 * Désignation d'un réseau dans un texte : `10.0.0.0/8 (LAN, ligne 2)`.
 * @param {Reseau} r
 */
export function designation(r) {
  return `${cidr(r)} (${r.nom ? `${r.nom}, ` : ''}${tr('ligne', 'line')} ${r.ligne})`;
}

/**
 * Rapport texte des chevauchements, une paire par ligne, à coller dans un ticket ou un courriel.
 * @param {ResultatChevauchements} resultat
 * @returns {string}
 */
export function rapportChevauchements({ paires, total }) {
  if (total === 0) return tr('Aucun chevauchement.', 'No overlap.');
  const lignes = paires.map(
    (p) =>
      `${designation(p.englobant)} ${p.relation === 'identique' ? tr('est identique à', 'is identical to') : tr('contient', 'contains')} ${designation(p.inclus)}`,
  );
  if (total > paires.length)
    lignes.push(
      tr(`… et ${total - paires.length} autres chevauchements.`, `… and ${total - paires.length} more overlaps.`),
    );
  return lignes.join('\n');
}

/**
 * Note sur les lignes dont l'adresse n'était pas l'adresse réseau et qui ont été ramenées à leur bloc :
 * les `max` premières sont citées, les autres seulement comptées. null si aucune ligne n'est concernée.
 * @param {Reseau[]} reseaux
 * @param {number} [max]
 * @returns {string | null}
 */
export function noteNormalisation(reseaux, max = 5) {
  const normalises = reseaux.filter((r) => r.saisie !== null);
  if (normalises.length === 0) return null;
  const exemples = normalises
    .slice(0, max)
    .map(
      (r) =>
        `${tr('ligne', 'line')} ${r.ligne}${tr(' : ', ': ')}${formatIPv4(/** @type {number} */ (r.saisie))}/${r.prefixe} → ${cidr(r)}`,
    );
  const reste = normalises.length - exemples.length;
  const plusieurs = normalises.length > 1;
  return tr(
    `${plusieurs ? 'Ces adresses ne sont pas des adresses réseau' : 'Cette adresse n’est pas une adresse réseau'} ` +
      `et ${plusieurs ? 'ont été ramenées chacune' : 'a été ramenée'} au bloc qui la contient : ${exemples.join(' ; ')}` +
      `${reste > 0 ? ` ; et ${nombre(reste)} ${reste > 1 ? 'autres' : 'autre'}` : ''}.`,
    `${plusieurs ? 'These addresses are not network addresses and were each' : 'This address is not a network address and was'} ` +
      `moved to the block that contains it: ${exemples.join('; ')}` +
      `${reste > 0 ? `; and ${nombre(reste)} more` : ''}.`,
  );
}
