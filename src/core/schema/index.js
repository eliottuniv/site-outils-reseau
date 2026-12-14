/**
 * Schéma réseau et plan d'adressage. Logique pure, sans DOM :
 * - lecture des sous-réseaux saisis : une ligne par sous-réseau, ou un tableau collé avec sa ligne
 *   d'en-tête (export CSV ou Markdown du découpage VLSM, tableur) ;
 * - contrôles : passerelle dans son réseau, VLAN valides et uniques, aucun chevauchement ;
 * - attribution des interfaces selon la méthode de routage inter-VLAN ;
 * - dessin du schéma sous forme d'arbre SVG abstrait, sérialisé ici (fichier SVG) ou construit par
 *   le DOM dans la page (src/pages/outils/schema-reseau.js) ;
 * - configuration Cisco IOS et tableau d'adressage.
 */

import { compte, langue, nombre, tr } from '../../i18n/index.js';
import { chevauchements, cidr, designation, noteNormalisation } from '../appartenance.js';
import { tableauCSV, tableauMarkdown } from '../exports/tableaux.js';
import {
  calculerSousReseau,
  ErreurSaisie,
  estPublique,
  formatIPv4,
  masqueVersPrefixe,
  parseAdresseEtMasque,
  parseIPv4,
  parseMasque,
  prefixeVersMasque,
} from '../ipv4/index.js';
import { MAX_SOUS_RESEAUX } from './depuis-vlsm.js';

export { lignesDepuisVLSM, MAX_SOUS_RESEAUX } from './depuis-vlsm.js';

/** @typedef {'routeur' | 'trunk' | 'l3'} Methode méthode de routage inter-VLAN */
/** @typedef {'premiere' | 'derniere'} Convention passerelle quand la ligne n'en donne pas */
/** @typedef {'clair' | 'sombre'} Theme */

/**
 * Méthodes de routage inter-VLAN : nom et précision affichés sous le titre du schéma, dans la langue de
 * la page.
 * @param {Methode} methode
 */
export function nomMethode(methode) {
  switch (methode) {
    case 'routeur':
      return {
        nom: tr('Routage traditionnel', 'Traditional routing'),
        precision: tr('une interface par réseau', 'one interface per network'),
      };
    case 'trunk':
      return { nom: 'Router-on-a-stick', precision: 'trunk 802.1Q' };
    default:
      return {
        nom: tr('Commutateur de niveau 3', 'Layer 3 switch'),
        precision: tr('interfaces SVI', 'SVI interfaces'),
      };
  }
}

/**
 * Nommage des ports physiques : préfixe complet (configuration IOS), préfixe court (schéma) et numéro
 * du premier port.
 * @type {Readonly<Record<string, { long: string, court: string, premier: number }>>}
 */
export const NOMMAGES = {
  'g0-0': { long: 'GigabitEthernet0/0/', court: 'G0/0/', premier: 0 },
  g0: { long: 'GigabitEthernet0/', court: 'G0/', premier: 0 },
  fa0: { long: 'FastEthernet0/', court: 'Fa0/', premier: 0 },
  'g1-0': { long: 'GigabitEthernet1/0/', court: 'G1/0/', premier: 1 },
};

/**
 * @typedef {object} LigneReseau sous-réseau tel que saisi
 * @property {number} ligne numéro de la ligne saisie (à partir de 1)
 * @property {string} nom vide si la ligne n'en donne pas
 * @property {number | null} vlan
 * @property {number} reseau adresse réseau (normalisée)
 * @property {number} prefixe
 * @property {number | null} saisie adresse saisie si ce n'était pas l'adresse réseau, sinon null
 * @property {number | null} passerelle passerelle écrite dans la ligne, sinon null
 */

// ---------------------------------------------------------------------------------------------
// Lecture de la saisie
// ---------------------------------------------------------------------------------------------

/** Un champ qui commence comme une adresse IPv4 : il doit alors en être une (pas un nom). */
const RESSEMBLE_ADRESSE = /^\d+\.\d/;

/** « VLAN 10 », « vlan10 », « VLAN-10 », « (VLAN 10) ». */
const MOTIF_VLAN = /^[([]?vlan[\s#:_-]*(\d+)[)\]]?$/i;

/** Même motif, cherché dans une ligne écrite avec des espaces. */
const MOTIF_VLAN_DANS_LIGNE = /[([]?\bvlan[\s#:_-]*(\d+)\b[)\]]?/gi;

/** Mots qui annoncent la passerelle, ignorés : « Admin 10.0.0.0/24 gw 10.0.0.254 ». */
const MOTS_PASSERELLE = /^(gw|passerelle|gateway|via)$/i;

/**
 * Retire les accents et les ligatures (configuration IOS, comparaisons d'en-têtes, noms de fichiers).
 * @param {string} texte
 */
export const sansAccents = (texte) =>
  texte
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/œ/g, 'oe')
    .replace(/Œ/g, 'OE')
    .replace(/æ/g, 'ae')
    .replace(/Æ/g, 'AE')
    .replace(/[’‘]/g, "'");

/**
 * Nom saisi rendu sûr pour l'affichage et le SVG : caractères de contrôle (catégorie Unicode Cc,
 * interdits en XML) remplacés par des espaces, espaces réduites.
 * @param {string} texte
 */
const nettoyer = (texte) =>
  texte
    .replace(/\p{Cc}/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Ponctuation laissée en bord de nom par la lecture (« VLAN 10 : Admin » → « Admin »). */
const sansPonctuationDeBord = (/** @type {string} */ texte) => texte.replace(/^[\s:;,–—-]+|[\s:;,–—-]+$/g, '');

/** Masque écrit en décimal pointé dans un champ à part : 255.x.x.x et bits contigus. */
function estMasquePointe(/** @type {string} */ texte) {
  if (!/^255\.\d+\.\d+\.\d+$/.test(texte)) return false;
  try {
    masqueVersPrefixe(parseIPv4(texte));
    return true;
  } catch {
    return false;
  }
}

/**
 * Numéro de VLAN : « 10 », « VLAN 10 ». Vide : pas de VLAN.
 * @param {string} texte
 * @returns {number | null}
 */
export function lireVLAN(texte) {
  const propre = texte.trim();
  if (propre === '') return null;
  const chiffres = /^\d+$/.test(propre) ? propre : MOTIF_VLAN.exec(propre)?.[1];
  if (chiffres === undefined)
    throw new ErreurSaisie(
      tr(`« ${propre} » n'est pas un numéro de VLAN (1 à 4094).`, `“${propre}” is not a VLAN number (1 to 4094).`),
    );
  const vlan = Number(chiffres);
  if (vlan === 0 || vlan === 4095) {
    throw new ErreurSaisie(
      tr(
        `le VLAN ${vlan} est réservé par la norme 802.1Q : choisissez un numéro de 1 à 4094.`,
        `VLAN ${vlan} is reserved by the 802.1Q standard: choose a number from 1 to 4094.`,
      ),
    );
  }
  if (vlan > 4095)
    throw new ErreurSaisie(
      tr(`VLAN ${vlan} : les numéros vont de 1 à 4094.`, `VLAN ${vlan}: numbers range from 1 to 4094.`),
    );
  return vlan;
}

/**
 * Réseau d'une ligne : « 192.168.10.0/24 », « 192.168.10.0 255.255.255.0 », ou adresse seule et
 * masque dans un autre champ.
 * @param {string} texte
 * @param {string} masqueSepare masque lu dans un autre champ, ou chaîne vide
 * @returns {{ reseau: number, prefixe: number, saisie: number | null }}
 */
function lireReseau(texte, masqueSepare) {
  const propre = texte.trim().replace(/\s*\/\s*/, '/');
  /** @type {{ adresse: number, prefixe: number }} */
  let lu;
  if (propre.includes('/') || /\s/.test(propre)) {
    lu = parseAdresseEtMasque(propre);
    if (masqueSepare !== '' && parseMasque(masqueSepare) !== lu.prefixe) {
      throw new ErreurSaisie(
        tr(
          `le masque ${masqueSepare} ne correspond pas au préfixe /${lu.prefixe} du réseau.`,
          `the mask ${masqueSepare} does not match the /${lu.prefixe} prefix of the network.`,
        ),
      );
    }
  } else if (masqueSepare !== '') {
    lu = { adresse: parseIPv4(propre), prefixe: parseMasque(masqueSepare) };
  } else {
    throw new ErreurSaisie(
      tr(
        `indiquez le masque de « ${propre} », par exemple ${propre}/24.`,
        `give the mask of “${propre}”, for example ${propre}/24.`,
      ),
    );
  }
  if (lu.prefixe === 32) {
    throw new ErreurSaisie(
      tr(
        `${propre} est un /32 : une seule adresse, sans place pour une passerelle et des hôtes.`,
        `${propre} is a /32: a single address, with no room for a gateway and hosts.`,
      ),
    );
  }
  const reseau = (lu.adresse & prefixeVersMasque(lu.prefixe)) >>> 0;
  return { reseau, prefixe: lu.prefixe, saisie: lu.adresse === reseau ? null : lu.adresse };
}

/**
 * Passerelle écrite dans la ligne : « 192.168.10.254 », ou avec le préfixe du réseau.
 * @param {string} texte
 * @param {number} prefixe préfixe du réseau de la ligne
 * @returns {number | null}
 */
function lirePasserelle(texte, prefixe) {
  const propre = texte.trim();
  if (propre === '') return null;
  if (!propre.includes('/')) return parseIPv4(propre);
  const lu = parseAdresseEtMasque(propre);
  if (lu.prefixe !== prefixe) {
    throw new ErreurSaisie(
      tr(
        `la passerelle ${propre} n'a pas le préfixe du réseau (/${prefixe}).`,
        `the gateway ${propre} does not have the network prefix (/${prefixe}).`,
      ),
    );
  }
  return lu.adresse;
}

/**
 * Adresses trouvées dans une ligne : la première est le réseau, la deuxième la passerelle ; un masque
 * pointé à part complète le réseau.
 * @param {string[]} adresses
 * @param {string[]} masques
 * @param {string} nom
 * @param {number | null} vlan
 * @returns {Omit<LigneReseau, 'ligne'>}
 */
function assembler(adresses, masques, nom, vlan) {
  if (adresses.length === 0) {
    throw new ErreurSaisie(
      tr(
        'aucun réseau : écrivez-le avec son masque, par exemple 192.168.10.0/24.',
        'no network: write it with its mask, for example 192.168.10.0/24.',
      ),
    );
  }
  if (adresses.length > 2) {
    const liste = adresses.join(', ');
    throw new ErreurSaisie(
      tr(
        `trop d'adresses (${liste}) : le réseau, puis la passerelle si besoin.`,
        `too many addresses (${liste}): the network, then the gateway if needed.`,
      ),
    );
  }
  if (masques.length > 1) {
    const liste = masques.join(', ');
    throw new ErreurSaisie(
      tr(`plusieurs masques (${liste}) : un seul par réseau.`, `several masks (${liste}): only one per network.`),
    );
  }
  const { reseau, prefixe, saisie } = lireReseau(adresses[0], masques[0] ?? '');
  return { nom, vlan, reseau, prefixe, saisie, passerelle: lirePasserelle(adresses[1] ?? '', prefixe) };
}

/**
 * Ligne découpée en champs (« ; », tabulation ou « | »), sans en-tête connu : chaque champ est reconnu
 * à sa forme. Un nombre seul est le VLAN, sauf si un autre champ l'écrit « VLAN 10 ».
 * @param {string[]} champs
 */
function lireChamps(champs) {
  /** @type {string[]} */
  const adresses = [];
  /** @type {string[]} */
  const masques = [];
  /** @type {string[]} */
  const vlans = [];
  /** @type {string[]} */
  const nombres = [];
  /** @type {string[]} */
  const textes = [];
  for (const champ of champs) {
    if (champ === '') continue;
    if (MOTIF_VLAN.test(champ)) vlans.push(champ);
    else if (/^\d+$/.test(champ)) nombres.push(champ);
    else if (RESSEMBLE_ADRESSE.test(champ)) (estMasquePointe(champ) ? masques : adresses).push(champ);
    else textes.push(champ);
  }
  if (vlans.length > 1) throw new ErreurSaisie(plusieursVLAN(vlans));
  if (vlans.length === 0 && nombres.length > 1) {
    const liste = nombres.join(', ');
    throw new ErreurSaisie(
      tr(
        `plusieurs nombres (${liste}) : écrivez le VLAN sous la forme « VLAN 10 », ou collez aussi la ligne d'en-tête du tableau.`,
        `several numbers (${liste}): write the VLAN as “VLAN 10”, or paste the table’s header row too.`,
      ),
    );
  }
  const vlan = vlans.length === 1 ? vlans[0] : vlans.length === 0 && nombres.length === 1 ? nombres[0] : '';
  // Avec « VLAN 10 » écrit ailleurs, un nombre seul est un nom (« 101 ; VLAN 10 ; … »).
  const nom = vlans.length === 1 ? [...textes, ...nombres][0] : textes[0];
  return assembler(adresses, masques, sansPonctuationDeBord(nom ?? ''), lireVLAN(vlan));
}

/** @param {string[]} vlans */
const plusieursVLAN = (vlans) =>
  tr(
    `plusieurs VLAN (${vlans.join(', ')}) : un seul par sous-réseau.`,
    `several VLANs (${vlans.join(', ')}): only one per subnet.`,
  );

/**
 * Ligne écrite avec des espaces : « Administration VLAN 10 192.168.10.0/24 192.168.10.254 ».
 * Le VLAN est reconnu par le mot « VLAN » ; les mots restants forment le nom.
 * @param {string} ligne
 */
function lireMots(ligne) {
  const vlans = [...ligne.matchAll(MOTIF_VLAN_DANS_LIGNE)];
  if (vlans.length > 1) throw new ErreurSaisie(plusieursVLAN(vlans.map((v) => v[0])));
  /** @type {string[]} */
  const adresses = [];
  /** @type {string[]} */
  const masques = [];
  /** @type {string[]} */
  const nom = [];
  const reste = ligne.replace(MOTIF_VLAN_DANS_LIGNE, ' ').replace(/(\d+\.\d+\.\d+\.\d+)\s*\/\s*(\d+)/g, '$1/$2');
  for (const mot of reste.split(/\s+/)) {
    if (mot === '' || MOTS_PASSERELLE.test(mot)) continue;
    if (RESSEMBLE_ADRESSE.test(mot)) (estMasquePointe(mot) ? masques : adresses).push(mot);
    else nom.push(mot);
  }
  return assembler(adresses, masques, sansPonctuationDeBord(nom.join(' ')), lireVLAN(vlans[0]?.[1] ?? ''));
}

/** @typedef {Partial<Record<'nom' | 'vlan' | 'reseau' | 'masque' | 'passerelle', number>>} Colonnes */

/** Rôle d'une colonne d'après son en-tête (l'ordre compte : « Masque de sous-réseau » est un masque). */
const ROLES_EN_TETE = /** @type {const} */ ([
  ['masque', /masque|mask/],
  ['passerelle', /passerelle|gateway|\bgw\b/],
  ['nom', /\b(nom|name)\b/],
  ['vlan', /vlan/],
  ['reseau', /reseau|network|subnet|cidr|prefix|adresse|address/],
  ['nom', /service|libelle|label|description|usage|departement|department|batiment|building|site/],
]);

/**
 * Ligne d'en-tête d'un tableau collé (VLSM, tableur) : colonnes reconnues, ou null si la ligne n'en
 * est pas une (elle contient une adresse, ou aucune colonne de réseau).
 * @param {string[]} champs
 * @returns {Colonnes | null}
 */
function lireEnTete(champs) {
  if (champs.some((c) => RESSEMBLE_ADRESSE.test(c))) return null;
  /** @type {Colonnes} */
  const colonnes = {};
  champs.forEach((champ, i) => {
    const texte = sansAccents(champ).toLowerCase();
    const role = ROLES_EN_TETE.find(([, motif]) => motif.test(texte))?.[0];
    if (role && colonnes[role] === undefined) colonnes[role] = i;
  });
  return colonnes.reseau === undefined ? null : colonnes;
}

/**
 * Ligne d'un tableau dont l'en-tête est connu. Une ligne qui ne suit pas ces colonnes (saisie à la
 * main après le collage) est lue champ par champ.
 * @param {string[]} champs
 * @param {Colonnes} colonnes
 */
function lireColonnes(champs, colonnes) {
  const valeur = (/** @type {keyof Colonnes} */ role) => {
    const i = colonnes[role];
    return i === undefined ? '' : (champs[i] ?? '');
  };
  if (!RESSEMBLE_ADRESSE.test(valeur('reseau'))) return lireChamps(champs);
  const { reseau, prefixe, saisie } = lireReseau(valeur('reseau'), valeur('masque'));
  return {
    nom: sansPonctuationDeBord(valeur('nom')),
    vlan: lireVLAN(valeur('vlan')),
    reseau,
    prefixe,
    saisie,
    passerelle: lirePasserelle(valeur('passerelle'), prefixe),
  };
}

/**
 * Champs d'une ligne séparée par des virgules (CSV anglais) : un champ entre guillemets peut contenir
 * des virgules, et « "" » y représente un guillemet.
 * @param {string} ligne
 */
function champsCSV(ligne) {
  /** @type {string[]} */
  const champs = [];
  let champ = '';
  let entreGuillemets = false;
  for (let i = 0; i < ligne.length; i++) {
    const c = ligne[i];
    if (entreGuillemets) {
      if (c === '"' && ligne[i + 1] === '"') {
        champ += '"';
        i++;
      } else if (c === '"') entreGuillemets = false;
      else champ += c;
    } else if (c === '"' && champ.trim() === '') {
      entreGuillemets = true;
      champ = '';
    } else if (c === ',') {
      champs.push(champ.trim());
      champ = '';
    } else champ += c;
  }
  champs.push(champ.trim());
  return champs;
}

/**
 * Champs d'une ligne séparée par « ; », tabulations (tableur) ou « | » (Markdown), ou par des virgules
 * (CSV anglais) si l'un des champs est une adresse ou si la ligne est un en-tête de tableau ; null si la
 * ligne est écrite avec des espaces (« Ventes, étage 2 VLAN 10 10.0.0.0/24 » le reste).
 * @param {string} ligne
 * @returns {string[] | null}
 */
function decouper(ligne) {
  if (!/[;\t|]/.test(ligne)) {
    if (!ligne.includes(',')) return null;
    const champs = champsCSV(ligne);
    const adresse = champs.some((c) => RESSEMBLE_ADRESSE.test(c));
    return adresse || (!/\d\.\d/.test(ligne) && lireEnTete(champs)) ? champs : null;
  }
  const sansBords = ligne.startsWith('|') ? ligne.slice(1).replace(/\|\s*$/, '') : ligne;
  return sansBords.split(/[;\t|]/).map((c) => c.trim());
}

/** Ligne de séparation d'un tableau Markdown : « | --- | :---: | ». */
const estSeparateurMarkdown = (/** @type {string[]} */ champs) =>
  champs.some((c) => c !== '') && champs.every((c) => c === '' || /^:?-{3,}:?$/.test(c));

/**
 * Lit la liste des sous-réseaux : un par ligne, sous la forme « Nom ; VLAN ; réseau/préfixe ;
 * passerelle » (champs séparés par « ; », une tabulation ou « | », passerelle et VLAN facultatifs),
 * ou avec des espaces : « Nom VLAN 10 192.168.10.0/24 ». Un tableau collé avec sa ligne d'en-tête
 * (export du découpage VLSM, tableur) est lu d'après ses colonnes. Les lignes vides et celles qui
 * commencent par « # » sont ignorées.
 * @param {string} texte
 * @returns {LigneReseau[]}
 */
export function parseSousReseaux(texte) {
  /** @type {LigneReseau[]} */
  const lignes = [];
  /** @type {Colonnes | null} */
  let colonnes = null;
  texte.split(/\r?\n/).forEach((brute, i) => {
    const ligne = nettoyer(brute.replace(/\t/g, ';'));
    if (ligne === '' || ligne.startsWith('#')) return;
    const champs = decouper(ligne);
    if (champs && estSeparateurMarkdown(champs)) return;
    const entete = champs && lireEnTete(champs);
    if (entete) {
      colonnes = entete;
      return;
    }
    if (lignes.length === MAX_SOUS_RESEAUX) {
      throw new ErreurSaisie(
        tr(
          `Trop de sous-réseaux : ${MAX_SOUS_RESEAUX} au maximum sur un schéma.`,
          `Too many subnets: ${MAX_SOUS_RESEAUX} at most on a diagram.`,
        ),
      );
    }
    try {
      const lu = champs ? (colonnes ? lireColonnes(champs, colonnes) : lireChamps(champs)) : lireMots(ligne);
      lignes.push({ ligne: i + 1, ...lu });
    } catch (erreur) {
      if (erreur instanceof ErreurSaisie)
        throw new ErreurSaisie(tr(`Ligne ${i + 1} : ${erreur.message}`, `Line ${i + 1}: ${erreur.message}`));
      throw erreur;
    }
  });
  if (lignes.length === 0) {
    throw new ErreurSaisie(
      tr(
        'Indiquez au moins un sous-réseau, par exemple « Administration ; VLAN 10 ; 192.168.10.0/24 ».',
        'Enter at least one subnet, for example “Management, VLAN 10, 192.168.10.0/24”.',
      ),
    );
  }
  return lignes;
}

/**
 * @typedef {object} AdresseWAN adresse du routeur sur le lien vers Internet
 * @property {number} adresse
 * @property {number} prefixe
 */

/**
 * Lien WAN facultatif : l'adresse du routeur avec son masque, par exemple 203.0.113.2/30.
 * @param {string} texte vide : pas de lien WAN
 * @returns {AdresseWAN | null}
 */
export function lireWAN(texte) {
  const propre = texte.trim();
  if (propre === '') return null;
  if (!/[/\s]/.test(propre)) {
    parseIPv4(propre);
    throw new ErreurSaisie(
      tr(
        `Indiquez le masque du lien WAN, par exemple ${propre}/30.`,
        `Give the mask of the WAN link, for example ${propre}/30.`,
      ),
    );
  }
  const { adresse, prefixe } = parseAdresseEtMasque(propre);
  if (prefixe === 32)
    throw new ErreurSaisie(
      tr(
        'Un lien WAN en /32 n’a pas de place pour l’adresse du fournisseur.',
        'A /32 WAN link has no room for the provider’s address.',
      ),
    );
  const s = calculerSousReseau(adresse, prefixe);
  const ip = formatIPv4(adresse);
  const bloc = `${formatIPv4(s.reseau)}/${prefixe}`;
  if (adresse === s.reseau && prefixe < 31) {
    const exemple = `${formatIPv4(s.premierHote)}/${prefixe}`;
    throw new ErreurSaisie(
      tr(
        `${ip} est l'adresse du réseau ${bloc} : indiquez celle du routeur, par exemple ${exemple}.`,
        `${ip} is the network address of ${bloc}: give the router’s address, for example ${exemple}.`,
      ),
    );
  }
  if (adresse === s.broadcast) {
    throw new ErreurSaisie(
      tr(
        `${ip} est l'adresse de diffusion du réseau ${bloc} : indiquez celle du routeur.`,
        `${ip} is the broadcast address of ${bloc}: give the router’s address.`,
      ),
    );
  }
  return { adresse, prefixe };
}

/**
 * Vérifie que le lien WAN ne chevauche aucun sous-réseau.
 * @param {AdresseWAN | null} wan
 * @param {readonly LigneReseau[]} lignes
 * @returns {AdresseWAN | null} le lien, inchangé
 */
export function verifierWAN(wan, lignes) {
  if (!wan) return null;
  const debut = (wan.adresse & prefixeVersMasque(wan.prefixe)) >>> 0;
  const fin = debut + 2 ** (32 - wan.prefixe) - 1;
  const conflit = lignes.find((l) => l.reseau <= fin && debut <= l.reseau + 2 ** (32 - l.prefixe) - 1);
  if (conflit) {
    const lien = `${formatIPv4(debut)}/${wan.prefixe}`;
    const nom = conflit.nom ? ` (${conflit.nom})` : '';
    throw new ErreurSaisie(
      tr(
        `Le lien WAN ${lien} chevauche le sous-réseau ${cidr(conflit)}${nom} de la ligne ${conflit.ligne} : choisissez un autre réseau pour le WAN.`,
        `The WAN link ${lien} overlaps the subnet ${cidr(conflit)}${nom} on line ${conflit.ligne}: choose another network for the WAN.`,
      ),
    );
  }
  return wan;
}

// ---------------------------------------------------------------------------------------------
// Plan d'adressage
// ---------------------------------------------------------------------------------------------

/**
 * @typedef {object} InterfacePlan
 * @property {string} court nom sur le schéma (G0/0/1.10, Vlan10)
 * @property {string} long nom dans la configuration (GigabitEthernet0/0/1.10)
 */

/**
 * @typedef {object} SousReseauPlan
 * @property {number} ligne
 * @property {string} nom nom saisi, ou « VLAN 10 », « Réseau 2 » (« Network 2 »)
 * @property {number | null} vlan
 * @property {number} reseau
 * @property {number} prefixe
 * @property {number} masque
 * @property {number} passerelle
 * @property {number} premierHote
 * @property {number} dernierHote
 * @property {number | null} broadcast null pour un /31
 * @property {number} nbHotes adresses utilisables, passerelle comprise
 * @property {InterfacePlan} interface interface qui porte la passerelle
 */

/**
 * @typedef {object} WANPlan
 * @property {number} adresse adresse du routeur
 * @property {number} prefixe
 * @property {number} masque
 * @property {number | null} voisin adresse du fournisseur, connue pour un /30 ou un /31
 * @property {InterfacePlan} interface
 */

/**
 * @typedef {object} Plan
 * @property {string} titre
 * @property {Methode} methode
 * @property {string} equipement nom du routeur, ou du commutateur de niveau 3
 * @property {string} hostname même nom, accepté par IOS
 * @property {string | null} commutateur commutateur d'accès (router-on-a-stick), sinon null
 * @property {InterfacePlan | null} trunk port physique du trunk (router-on-a-stick), sinon null
 * @property {WANPlan | null} wan
 * @property {SousReseauPlan[]} sousReseaux dans l'ordre de saisie
 * @property {string[]} avertissements points à revoir, qui n'empêchent pas le schéma
 * @property {string[]} notes précisions sur la lecture de la saisie
 */

/**
 * @typedef {object} ParametresPlan
 * @property {string} titre
 * @property {Methode} methode
 * @property {string} equipement nom du routeur (ou du commutateur de niveau 3) ; vide : R1 ou SW1
 * @property {string} nommage clé de NOMMAGES
 * @property {Convention} convention
 * @property {AdresseWAN | null} wan
 * @property {readonly LigneReseau[]} lignes
 */

/** Nom de l'équipement, accepté comme hostname par IOS : lettres, chiffres et tirets, commence par une lettre. */
function hostnameIOS(/** @type {string} */ nom, /** @type {string} */ defaut) {
  const propre = sansAccents(nom)
    .replace(/[^A-Za-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 63)
    .replace(/-+$/, '');
  if (propre === '') return defaut;
  return /^[A-Za-z]/.test(propre) ? propre : `${defaut}-${propre}`.slice(0, 63);
}

/** Liste lisible : « a, b et c » (« a, b and c »). @param {string[]} elements */
const enumerer = (elements) =>
  elements.length < 2
    ? elements.join('')
    : `${elements.slice(0, -1).join(', ')} ${tr('et', 'and')} ${elements[elements.length - 1]}`;

/**
 * Construit le plan d'adressage : VLAN manquants attribués (router-on-a-stick et niveau 3), passerelles,
 * interfaces, contrôles et avertissements.
 * @param {ParametresPlan} parametres
 * @returns {Plan}
 * @throws {ErreurSaisie} VLAN en double, réseaux qui se chevauchent, passerelle hors de son réseau
 */
export function construirePlan({ titre, methode, equipement, nommage, convention, wan, lignes }) {
  verifierWAN(wan, lignes);
  const ports = NOMMAGES[nommage] ?? NOMMAGES['g0-0'];
  /** @type {string[]} */
  const avertissements = [];
  /** @type {string[]} */
  const notes = [];

  // VLAN : obligatoires pour étiqueter les trames (802.1Q) ou créer les SVI ; attribués de 10 en 10.
  const pris = new Set(lignes.map((l) => l.vlan).filter((v) => v !== null));
  /** @type {string[]} */
  const attribues = [];
  const vlans = lignes.map((l) => {
    if (l.vlan !== null || methode === 'routeur') return l.vlan;
    let vlan = 10;
    while (pris.has(vlan)) vlan += 10;
    pris.add(vlan);
    attribues.push(`${vlan} (${l.nom || tr(`ligne ${l.ligne}`, `line ${l.ligne}`)})`);
    return vlan;
  });
  if (attribues.length > 0) {
    notes.push(
      tr(
        `VLAN attribué${attribues.length > 1 ? 's' : ''} automatiquement : ${enumerer(attribues)}. ` +
          'Écrivez « VLAN 15 » dans une ligne pour choisir le numéro.',
        `VLAN${attribues.length > 1 ? 's' : ''} assigned automatically: ${enumerer(attribues)}. ` +
          'Write “VLAN 15” in a line to choose the number.',
      ),
    );
  }
  /** @type {Map<number, number>} */
  const lignesParVLAN = new Map();
  vlans.forEach((vlan, i) => {
    if (vlan === null) return;
    const deja = lignesParVLAN.get(vlan);
    if (deja !== undefined) {
      throw new ErreurSaisie(
        tr(
          `Le VLAN ${vlan} est utilisé deux fois (lignes ${deja} et ${lignes[i].ligne}) : un VLAN correspond à un seul sous-réseau.`,
          `VLAN ${vlan} is used twice (lines ${deja} and ${lignes[i].ligne}): a VLAN maps to a single subnet.`,
        ),
      );
    }
    lignesParVLAN.set(vlan, lignes[i].ligne);
  });

  const blocs = lignes.map((l) => ({ ...l, debut: l.reseau, fin: l.reseau + 2 ** (32 - l.prefixe) - 1 }));
  const conflit = chevauchements(blocs).paires[0];
  if (conflit) {
    throw new ErreurSaisie(
      tr(
        `${designation(conflit.englobant)} et ${designation(conflit.inclus)} se chevauchent : ` +
          'un routeur refuse deux interfaces dans le même réseau.',
        `${designation(conflit.englobant)} and ${designation(conflit.inclus)} overlap: ` +
          'a router refuses two interfaces in the same network.',
      ),
    );
  }

  // Interfaces : le WAN prend le premier port, le trunk le suivant ; puis un port par réseau
  // (routage traditionnel), une sous-interface par VLAN (trunk) ou une SVI (niveau 3).
  let port = ports.premier;
  const physique = () => {
    const numero = port++;
    return { court: `${ports.court}${numero}`, long: `${ports.long}${numero}` };
  };
  const interfaceWAN = wan ? physique() : null;
  const trunk = methode === 'trunk' ? physique() : null;

  /** @type {string[]} */
  const deduites = [];
  /** Lignes dont l'adresse saisie est devenue la passerelle. @type {Set<number>} */
  const lignesDeduites = new Set();
  const sousReseaux = lignes.map((l, i) => {
    const vlan = vlans[i];
    const s = calculerSousReseau(l.reseau, l.prefixe);
    const bloc = `${formatIPv4(l.reseau)}/${l.prefixe}`;
    const estHote = (/** @type {number} */ a) => a >= s.premierHote && a <= s.dernierHote;
    let passerelle = l.passerelle;
    if (passerelle !== null) {
      if ((passerelle & s.masque) >>> 0 !== s.reseau) {
        throw new ErreurSaisie(
          tr(
            `Ligne ${l.ligne} : la passerelle ${formatIPv4(passerelle)} n'est pas dans le réseau ${bloc}.`,
            `Line ${l.ligne}: the gateway ${formatIPv4(passerelle)} is not in the network ${bloc}.`,
          ),
        );
      }
      if (!estHote(passerelle)) {
        const reseau = passerelle === s.reseau;
        const role = reseau
          ? tr('l’adresse du réseau', 'the network address of')
          : tr('l’adresse de diffusion', 'the broadcast address of');
        const [premier, dernier] = [formatIPv4(s.premierHote), formatIPv4(s.dernierHote)];
        throw new ErreurSaisie(
          tr(
            `Ligne ${l.ligne} : ${formatIPv4(passerelle)} est ${role} ${bloc} ; la passerelle doit être entre ${premier} et ${dernier}.`,
            `Line ${l.ligne}: ${formatIPv4(passerelle)} is ${role} ${bloc}; the gateway must be between ${premier} and ${dernier}.`,
          ),
        );
      }
    } else if (l.saisie !== null && estHote(l.saisie)) {
      // « 192.168.10.254/24 » : l'écriture d'une adresse d'interface, prise comme passerelle.
      passerelle = l.saisie;
      lignesDeduites.add(l.ligne);
      deduites.push(
        tr(
          `${formatIPv4(l.saisie)}/${l.prefixe} (ligne ${l.ligne}) dans ${bloc}`,
          `${formatIPv4(l.saisie)}/${l.prefixe} (line ${l.ligne}) in ${bloc}`,
        ),
      );
    } else {
      passerelle = convention === 'derniere' ? s.dernierHote : s.premierHote;
    }
    /** @type {InterfacePlan} */
    let iface;
    if (methode === 'routeur') iface = physique();
    else if (trunk) iface = { court: `${trunk.court}.${vlan}`, long: `${trunk.long}.${vlan}` };
    else iface = { court: `Vlan${vlan}`, long: `Vlan${vlan}` };
    return {
      ligne: l.ligne,
      nom: l.nom || (vlan !== null ? `VLAN ${vlan}` : tr(`Réseau ${i + 1}`, `Network ${i + 1}`)),
      vlan,
      reseau: s.reseau,
      prefixe: s.prefixe,
      masque: s.masque,
      passerelle,
      premierHote: s.premierHote,
      dernierHote: s.dernierHote,
      broadcast: s.broadcast,
      nbHotes: s.nbHotes,
      interface: iface,
    };
  });

  if (deduites.length > 0) {
    const plusieurs = deduites.length > 1;
    notes.push(
      tr(
        `${plusieurs ? 'Ces adresses ne sont pas des adresses réseau : elles sont prises' : 'Cette adresse n’est pas une adresse réseau : elle est prise'} ` +
          `comme passerelle : ${deduites.join(' ; ')}.`,
        `${plusieurs ? 'These addresses are not network addresses: they are used' : 'This address is not a network address: it is used'} ` +
          `as the gateway: ${deduites.join('; ')}.`,
      ),
    );
  }
  const normalisation = noteNormalisation(blocs.filter((l) => l.saisie !== null && !lignesDeduites.has(l.ligne)));
  if (normalisation) notes.push(normalisation);

  // Avertissements : ce qui fonctionne mais mérite d'être revu.
  for (const s of sousReseaux) {
    if (s.vlan === 1) {
      avertissements.push(
        tr(
          `VLAN 1 (${s.nom}) : c'est le VLAN par défaut de tous les ports Cisco ; on évite d'y placer des utilisateurs.`,
          `VLAN 1 (${s.nom}): it is the default VLAN of every Cisco port; avoid putting users on it.`,
        ),
      );
    } else if (s.vlan !== null && s.vlan >= 1002 && s.vlan <= 1005) {
      avertissements.push(
        tr(
          `VLAN ${s.vlan} (${s.nom}) : les VLAN 1002 à 1005 sont réservés par Cisco (FDDI et Token Ring hérités) et ne portent pas d'Ethernet.`,
          `VLAN ${s.vlan} (${s.nom}): VLANs 1002 to 1005 are reserved by Cisco (legacy FDDI and Token Ring) and do not carry Ethernet.`,
        ),
      );
    }
    if (estPublique(s.reseau)) {
      avertissements.push(
        tr(
          `${formatIPv4(s.reseau)}/${s.prefixe} (${s.nom}) n'est pas une plage privée (RFC 1918) : réservez-la aux adresses publiques qui vous ont été attribuées.`,
          `${formatIPv4(s.reseau)}/${s.prefixe} (${s.nom}) is not a private range (RFC 1918): keep it for public addresses that have been assigned to you.`,
        ),
      );
    }
  }
  if (methode === 'routeur' && sousReseaux.length > 4) {
    const nb = sousReseaux.length;
    avertissements.push(
      tr(
        `Routage traditionnel : ${nb} réseaux demandent ${nb} interfaces physiques${wan ? ` (${nb + 1} avec le WAN)` : ''}. ` +
          'Au-delà de 2 ou 3 réseaux, on passe au router-on-a-stick ou au commutateur de niveau 3.',
        `Traditional routing: ${nb} networks need ${nb} physical interfaces${wan ? ` (${nb + 1} with the WAN)` : ''}. ` +
          'Beyond 2 or 3 networks, move to router-on-a-stick or a layer 3 switch.',
      ),
    );
  }

  /** @type {WANPlan | null} */
  let wanPlan = null;
  if (wan && interfaceWAN) {
    const s = calculerSousReseau(wan.adresse, wan.prefixe);
    let voisin = null;
    if (wan.prefixe === 31) voisin = (wan.adresse ^ 1) >>> 0;
    else if (wan.prefixe === 30) voisin = wan.adresse === s.premierHote ? s.dernierHote : s.premierHote;
    else {
      notes.push(
        tr(
          `Lien WAN en /${wan.prefixe} : l'adresse du fournisseur n'est pas connue, la route par défaut n'est donc pas écrite dans la configuration.`,
          `/${wan.prefixe} WAN link: the provider’s address is unknown, so the default route is not written in the configuration.`,
        ),
      );
    }
    wanPlan = { adresse: wan.adresse, prefixe: wan.prefixe, masque: s.masque, voisin, interface: interfaceWAN };
  }

  const nomEquipement = nettoyer(equipement) || (methode === 'l3' ? 'SW1' : 'R1');
  const commutateur = methode === 'trunk' ? (nomEquipement.toUpperCase() === 'SW1' ? 'SW2' : 'SW1') : null;
  return {
    titre: nettoyer(titre) || tr('Plan d’adressage', 'IP addressing plan'),
    methode,
    equipement: nomEquipement,
    hostname: hostnameIOS(nomEquipement, methode === 'l3' ? 'SW' : 'R'),
    commutateur,
    trunk,
    wan: wanPlan,
    sousReseaux,
    avertissements,
    notes,
  };
}

// ---------------------------------------------------------------------------------------------
// Tableau d'adressage
// ---------------------------------------------------------------------------------------------

/** En-têtes du tableau d'adressage (page, CSV, Markdown), dans la langue de la page. */
export const colonnesPlan = () => [
  tr('Nom', 'Name'),
  'VLAN',
  tr('Réseau', 'Network'),
  tr('Masque', 'Subnet mask'),
  tr('Passerelle', 'Gateway'),
  tr('Premier hôte', 'First host'),
  tr('Dernier hôte', 'Last host'),
  tr('Diffusion', 'Broadcast'),
  tr('Hôtes', 'Hosts'),
  'Interface',
];

/**
 * Cellules d'un sous-réseau, dans l'ordre de colonnesPlan().
 * @param {SousReseauPlan} s
 * @returns {string[]}
 */
export function cellulesPlan(s) {
  return [
    s.nom,
    s.vlan === null ? '' : String(s.vlan),
    `${formatIPv4(s.reseau)}/${s.prefixe}`,
    formatIPv4(s.masque),
    formatIPv4(s.passerelle),
    formatIPv4(s.premierHote),
    formatIPv4(s.dernierHote),
    s.broadcast === null ? '' : formatIPv4(s.broadcast),
    String(s.nbHotes),
    s.interface.court,
  ];
}

/** Tableau d'adressage en CSV. @param {Plan} plan */
export const planCSV = (plan) => tableauCSV([colonnesPlan(), ...plan.sousReseaux.map(cellulesPlan)]);

/** Tableau d'adressage en Markdown. @param {Plan} plan */
export const planMarkdown = (plan) => tableauMarkdown(colonnesPlan(), plan.sousReseaux.map(cellulesPlan));

/**
 * Nom de fichier tiré du titre : « plan-pme-3-vlan.png ».
 * @param {Plan} plan
 * @param {string} extension
 */
export function nomFichier(plan, extension) {
  const base = sansAccents(plan.titre)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
  return `${base || tr('schema-reseau', 'network-diagram')}.${extension}`;
}

// ---------------------------------------------------------------------------------------------
// Configuration Cisco IOS
// ---------------------------------------------------------------------------------------------

/** Texte accepté par la commande description : ASCII imprimable, sans « ? » (aide de la console). */
const descriptionIOS = (/** @type {string} */ texte) =>
  sansAccents(texte)
    .replace(/[^\x20-\x7e]|\?/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200);

/** Nom de VLAN accepté par IOS : 32 caractères au plus, sans espace. */
const nomVLANIOS = (/** @type {string} */ nom, /** @type {number} */ vlan) =>
  sansAccents(nom)
    .replace(/[^A-Za-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32) || `VLAN${vlan}`;

/** Les VLAN 1 et 1002 à 1005 existent d'office et ne peuvent être ni créés ni renommés. */
const vlanModifiable = (/** @type {number} */ vlan) => vlan !== 1 && (vlan < 1002 || vlan > 1005);

/** @param {SousReseauPlan} s */
const ipAddress = (s) => ` ip address ${formatIPv4(s.passerelle)} ${formatIPv4(s.masque)}`;

/**
 * @param {string} hostname
 * @param {string} role
 * @param {string[]} corps commandes de configuration
 */
const blocIOS = (hostname, role, corps) =>
  [
    tr(
      `! labo-reseau.fr : configuration de ${hostname} (${role})`,
      `! labo-reseau.fr: configuration of ${hostname} (${role})`,
    ),
    tr(
      '! À relire et adapter avant de l’appliquer. À coller en mode privilégié (après enable).',
      '! Review and adapt before applying it. Paste in privileged EXEC mode (after enable).',
    ),
    'configure terminal',
    `hostname ${hostname}`,
    ...corps,
    'end',
    'write memory',
  ].join('\n');

/** @param {WANPlan} wan @param {boolean} portRoute port de commutateur passé en mode routé */
const interfaceWANIOS = (wan, portRoute) => [
  '!',
  `interface ${wan.interface.long}`,
  tr(' description WAN vers Internet', ' description WAN to Internet'),
  ...(portRoute ? [' no switchport'] : []),
  ` ip address ${formatIPv4(wan.adresse)} ${formatIPv4(wan.masque)}`,
  ' no shutdown',
];

/** Route par défaut vers le fournisseur, si son adresse est connue (lien en /30 ou /31). @param {WANPlan | null} wan */
function routeParDefautIOS(wan) {
  if (!wan) return [];
  if (wan.voisin === null)
    return [
      '!',
      tr(
        '! Route par défaut : ip route 0.0.0.0 0.0.0.0 <adresse du fournisseur>',
        '! Default route: ip route 0.0.0.0 0.0.0.0 <provider address>',
      ),
    ];
  return ['!', `ip route 0.0.0.0 0.0.0.0 ${formatIPv4(wan.voisin)}`];
}

/** @param {SousReseauPlan[]} sousReseaux */
function vlansIOS(sousReseaux) {
  /** @type {string[]} */
  const lignes = ['!'];
  for (const s of sousReseaux) {
    if (s.vlan === null) continue;
    if (vlanModifiable(s.vlan)) lignes.push(`vlan ${s.vlan}`, ` name ${nomVLANIOS(s.nom, s.vlan)}`);
    else
      lignes.push(
        tr(
          `! VLAN ${s.vlan} : il existe d'office et ne peut pas être renommé.`,
          `! VLAN ${s.vlan}: it exists by default and cannot be renamed.`,
        ),
      );
  }
  return lignes;
}

/** Rappel de la configuration des ports d'accès, en commentaire IOS. */
const portsDesPostes = () =>
  tr(
    '! Ports des postes : switchport mode access, puis switchport access vlan <numéro>.',
    '! Host ports: switchport mode access, then switchport access vlan <number>.',
  );

/**
 * Configuration Cisco IOS de chaque équipement : routeur (routage traditionnel ou router-on-a-stick)
 * et commutateur d'accès, ou commutateur de niveau 3.
 * @param {Plan} plan
 * @returns {{ equipement: string, texte: string }[]}
 */
export function configurationIOS(plan) {
  const { wan } = plan;
  if (plan.methode === 'l3') {
    const corps = [
      'ip routing',
      ...vlansIOS(plan.sousReseaux),
      ...plan.sousReseaux.flatMap((s) => [
        '!',
        `interface ${s.interface.long}`,
        ` description ${descriptionIOS(s.nom)}`,
        ipAddress(s),
        ' no shutdown',
      ]),
      ...(wan ? interfaceWANIOS(wan, true) : []),
      ...routeParDefautIOS(wan),
      '!',
      portsDesPostes(),
    ];
    return [
      {
        equipement: plan.equipement,
        texte: blocIOS(plan.hostname, tr('commutateur de niveau 3', 'layer 3 switch'), corps),
      },
    ];
  }

  /** @type {string[]} */
  const corps = wan ? interfaceWANIOS(wan, false) : [];
  const { trunk, commutateur } = plan;
  if (trunk && commutateur) {
    corps.push(
      '!',
      `interface ${trunk.long}`,
      ` description Trunk 802.1Q ${tr('vers', 'to')} ${descriptionIOS(commutateur)}`,
      ' no ip address',
      ' no shutdown',
    );
  }
  for (const s of plan.sousReseaux) {
    const description = descriptionIOS(trunk || s.vlan === null ? s.nom : `${s.nom} (VLAN ${s.vlan})`);
    corps.push('!', `interface ${s.interface.long}`, ` description ${description}`);
    if (trunk) corps.push(` encapsulation dot1Q ${s.vlan}${s.vlan === 1 ? ' native' : ''}`, ipAddress(s));
    else corps.push(ipAddress(s), ' no shutdown');
  }
  corps.push(...routeParDefautIOS(wan));
  const role = trunk ? 'router-on-a-stick' : tr('routage traditionnel', 'traditional routing');
  const blocs = [{ equipement: plan.equipement, texte: blocIOS(plan.hostname, role, corps) }];

  if (trunk && commutateur) {
    const vlans = plan.sousReseaux.map((s) => s.vlan).join(',');
    blocs.push({
      equipement: commutateur,
      texte: blocIOS(
        commutateur,
        tr(`commutateur d'accès relié à ${plan.hostname}`, `access switch connected to ${plan.hostname}`),
        [
          ...vlansIOS(plan.sousReseaux),
          '!',
          tr(
            '! Port relié au routeur : à adapter au câblage.',
            '! Port connected to the router: adapt to your cabling.',
          ),
          'interface GigabitEthernet0/1',
          ` description Trunk 802.1Q ${tr('vers', 'to')} ${plan.hostname}`,
          ' switchport mode trunk',
          ` switchport trunk allowed vlan ${vlans}`,
          '!',
          tr(
            '! Catalyst 3560 ou 3650 : ajoutez avant switchport mode trunk la commande switchport trunk encapsulation dot1q.',
            '! Catalyst 3560 or 3650: add the command switchport trunk encapsulation dot1q before switchport mode trunk.',
          ),
          portsDesPostes(),
        ],
      ),
    });
  }
  return blocs;
}

// ---------------------------------------------------------------------------------------------
// Dessin du schéma
// ---------------------------------------------------------------------------------------------

/**
 * Élément SVG abstrait : construit par le DOM dans la page (createElementNS, jamais innerHTML) ou
 * sérialisé en texte pour le fichier SVG. Les enfants de type chaîne sont des nœuds texte.
 * @typedef {object} NoeudSVG
 * @property {string} balise
 * @property {Record<string, string>} attributs
 * @property {(NoeudSVG | string)[]} enfants
 */

/**
 * @typedef {object} Palette
 * @property {string} fond
 * @property {string} grille
 * @property {string} surface
 * @property {string} texte
 * @property {string} texteDoux
 * @property {string} bordure
 * @property {string} accent
 * @property {string} lien liaison WAN
 * @property {string} routeur
 * @property {string} commutateur
 * @property {string} niveau3
 * @property {string} symbole flèches dessinées sur les équipements
 * @property {readonly string[]} segments couleur de chaque sous-réseau (liens, bandeau des cartes)
 * @property {readonly string[]} pastilles fond des pastilles « VLAN n »
 * @property {string} textePastille
 */

/**
 * Couleurs du schéma, reprises des jetons de main.css (le fichier exporté ne dépend d'aucune feuille
 * de style). Pastilles : contraste ≥ 4,5:1 avec leur texte ; liens et équipements : ≥ 3:1 avec le fond
 * (vérifiés par les tests).
 * @type {Readonly<Record<Theme, Palette>>}
 */
export const PALETTES = {
  clair: {
    fond: '#f5f7fb',
    grille: '#d5dce7',
    surface: '#ffffff',
    texte: '#0f172a',
    texteDoux: '#4b5870',
    bordure: '#dfe5ee',
    accent: '#1d5fd6',
    lien: '#76839a',
    routeur: '#1d5fd6',
    commutateur: '#0b7f8e',
    niveau3: '#5146d8',
    symbole: '#ffffff',
    segments: ['#2f6fe4', '#0f9488', '#7c4ddb', '#b45f06', '#d23f86', '#2f9e44', '#e0592a', '#0284c7'],
    pastilles: ['#1d5fd6', '#0b7f8e', '#6b3fd0', '#9a4f05', '#b8306f', '#23803a', '#b8461b', '#0369a1'],
    textePastille: '#ffffff',
  },
  sombre: {
    fond: '#0a0e16',
    grille: '#1c2535',
    surface: '#111722',
    texte: '#e6ebf3',
    texteDoux: '#9aa8bd',
    bordure: '#26314a',
    accent: '#78a9ff',
    lien: '#7d8ba3',
    routeur: '#3b7bf0',
    commutateur: '#119c90',
    niveau3: '#7066f0',
    symbole: '#ffffff',
    segments: ['#78a9ff', '#4fd1c5', '#b39bff', '#fbbf4f', '#ff8cc6', '#69db7c', '#ff9466', '#5cc8ff'],
    pastilles: ['#78a9ff', '#4fd1c5', '#b39bff', '#fbbf4f', '#ff8cc6', '#69db7c', '#ff9466', '#5cc8ff'],
    textePastille: '#07101f',
  },
};

const POLICE = "Inter, 'Segoe UI', system-ui, -apple-system, Roboto, 'Helvetica Neue', Arial, sans-serif";
const POLICE_MONO = "'JetBrains Mono', 'Cascadia Mono', 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace";

/** Géométrie (unités du viewBox ; le schéma fait toujours 1 280 de large). */
const LARGEUR = 1280;
const MARGE = 48;
const Y_CONTENU = 140;
const CARTE = { x: 688, largeur: 544, hauteur: 120, ecart: 18 };
/** Centre de l'équipement relié aux cartes ; le routeur d'un router-on-a-stick est à sa gauche. */
const X_CENTRAL = 480;
const X_ROUTEUR_TRUNK = 220;
const X_NUAGE = 200;
const TABLE = { largeur: 470, ligne: 26 };

/** Arrondi au dixième : des attributs courts et stables. @param {number} v */
const arrondi = (v) => String(Math.round(v * 10) / 10);

/**
 * @param {string} balise
 * @param {Record<string, string | number>} [attributs]
 * @param {...(NoeudSVG | string)} enfants
 * @returns {NoeudSVG}
 */
function n(balise, attributs = {}, ...enfants) {
  /** @type {Record<string, string>} */
  const propres = {};
  for (const [nom, valeur] of Object.entries(attributs))
    propres[nom] = typeof valeur === 'number' ? arrondi(valeur) : valeur;
  return { balise, attributs: propres, enfants };
}

/**
 * Largeur approximative d'un texte (le calcul ne peut pas mesurer les polices) : majuscules et chiffres
 * plus larges, lettres fines plus étroites ; une marge couvre l'écart entre polices.
 * @param {string} texte
 * @param {number} taille
 * @param {boolean} [gras]
 */
export function largeurTexte(texte, taille, gras = false) {
  let unites = 0;
  for (const c of texte) {
    if (/[ilj.,:;'’|!()[\]\s]/.test(c)) unites += 0.3;
    else if (/[A-ZÀ-ÖØ-Þ0-9mwMW@%]/.test(c)) unites += 0.7;
    else unites += 0.56;
  }
  return unites * taille * (gras ? 1.07 : 1);
}

/**
 * Raccourcit un texte avec « … » pour qu'il tienne dans une largeur.
 * @param {string} texte
 * @param {number} taille
 * @param {number} largeurMax
 * @param {boolean} [gras]
 */
export function ajuster(texte, taille, largeurMax, gras = false) {
  if (largeurTexte(texte, taille, gras) <= largeurMax) return texte;
  let court = texte;
  while (court.length > 1 && largeurTexte(`${court}…`, taille, gras) > largeurMax) court = court.slice(0, -1);
  return `${court.trimEnd()}…`;
}

const cidrPlan = (/** @type {{ reseau: number, prefixe: number }} */ s) => `${formatIPv4(s.reseau)}/${s.prefixe}`;

/** Point d'une courbe de Bézier cubique, sur un axe. */
const bezier = (/** @type {number[]} */ [p0, p1, p2, p3], /** @type {number} */ t) =>
  (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t ** 2 * p2 + t ** 3 * p3;

/** Flèches du routeur (symbole usuel : deux vers l'extérieur, deux vers l'intérieur), centrées sur 0. */
const FLECHES_ROUTEUR =
  'M6 -6 20 -20M11 -20H20V-11M-6 6 -20 20M-11 20H-20V11M-20 -20 -7 -7M-16 -7H-7V-16M20 20 7 7M16 7H7V16';
/** Commutateur : flux dans les deux sens. */
const FLECHES_COMMUTATEUR = 'M-26 -10H24M17 -17 24 -10 17 -3M26 10H-24M-17 3 -24 10 -17 17';
/** Commutateur de niveau 3 : flèches dans les quatre directions. */
const FLECHES_NIVEAU3 =
  'M0 -7V-24M-7 -17 0 -24 7 -17M0 7V24M-7 17 0 24 7 17M-8 0H-30M-23 -7 -30 0 -23 7M8 0H30M23 -7 30 0 23 7';
/** Nuage (Internet), centré sur 0 : 128 × 76. */
// Trois cercles (centres -38,8 ; -2,-10 ; 40,6) posés sur une base plate : boîte de -62,-44 à 66,32.
const NUAGE = 'M-38 32A24 24 0 1 1 -35.5 -15.9A34 34 0 0 1 31 -18.4A26 26 0 1 1 40 32Z';

/**
 * @param {number} cx
 * @param {number} cy
 * @param {Methode | 'commutateur'} type
 * @param {Palette} p
 */
function equipement(cx, cy, type, p) {
  if (type === 'routeur' || type === 'trunk') {
    return n(
      'g',
      {},
      n('circle', { cx, cy, r: 47, fill: p.fond }),
      n('circle', { cx, cy, r: 42, fill: p.routeur }),
      n('path', { d: FLECHES_ROUTEUR, transform: `translate(${cx} ${cy})`, ...traitSymbole(p) }),
    );
  }
  const l3 = type === 'l3';
  const [l, h] = l3 ? [96, 68] : [96, 64];
  return n(
    'g',
    {},
    n('rect', { x: cx - l / 2 - 5, y: cy - h / 2 - 5, width: l + 10, height: h + 10, rx: 19, fill: p.fond }),
    n('rect', { x: cx - l / 2, y: cy - h / 2, width: l, height: h, rx: 14, fill: l3 ? p.niveau3 : p.commutateur }),
    n('path', {
      d: l3 ? FLECHES_NIVEAU3 : FLECHES_COMMUTATEUR,
      transform: `translate(${cx} ${cy})`,
      ...traitSymbole(p),
    }),
  );
}

/** @param {Palette} p */
const traitSymbole = (p) => ({
  fill: 'none',
  stroke: p.symbole,
  'stroke-width': 3.5,
  'stroke-linecap': 'round',
  'stroke-linejoin': 'round',
});

/**
 * Nom et rôle sous un équipement.
 * @param {number} cx
 * @param {number} yBas bas de l'équipement
 * @param {string} nom
 * @param {string} role
 * @param {Palette} p
 */
const etiquette = (cx, yBas, nom, role, p) =>
  n(
    'g',
    { 'text-anchor': 'middle' },
    n('text', { x: cx, y: yBas + 26, 'font-size': 16, 'font-weight': 700, fill: p.texte }, ajuster(nom, 16, 150, true)),
    n('text', { x: cx, y: yBas + 44, 'font-size': 12.5, fill: p.texteDoux }, role),
  );

/**
 * Étiquette d'un lien : petite pastille posée sur le trait.
 * @param {number} cx
 * @param {number} cy
 * @param {string} texte
 * @param {string} couleur bordure
 * @param {Palette} p
 */
function etiquetteLien(cx, cy, texte, couleur, p) {
  const l = texte.length * 11.5 * 0.6 + 16;
  return n(
    'g',
    {},
    n('rect', {
      x: cx - l / 2,
      y: cy - 11,
      width: l,
      height: 22,
      rx: 11,
      fill: p.surface,
      stroke: couleur,
      'stroke-width': 1.5,
    }),
    n(
      'text',
      {
        x: cx,
        y: cy + 4,
        'text-anchor': 'middle',
        'font-size': 11.5,
        'font-family': POLICE_MONO,
        'font-weight': 600,
        fill: p.texte,
      },
      texte,
    ),
  );
}

/**
 * Carte d'un sous-réseau.
 * @param {SousReseauPlan} s
 * @param {number} i rang (couleur)
 * @param {number} y haut de la carte
 * @param {Palette} p
 */
function carte(s, i, y, p) {
  const { x, largeur, hauteur } = CARTE;
  const droite = x + largeur - 24;
  const enfants = [
    n('rect', { x, y, width: largeur, height: hauteur, rx: 14, fill: p.surface, stroke: p.bordure }),
    n('rect', { x: x + 10, y: y + 18, width: 4, height: hauteur - 36, rx: 2, fill: p.segments[i % 8] }),
  ];
  let xNom = x + 28;
  if (s.vlan !== null) {
    const texte = `VLAN ${s.vlan}`;
    const l = Math.round(largeurTexte(texte, 12.5, true) + 22);
    enfants.push(
      n('rect', { x: xNom, y: y + 17, width: l, height: 26, rx: 13, fill: p.pastilles[i % 8] }),
      n(
        'text',
        {
          x: xNom + l / 2,
          y: y + 34.5,
          'text-anchor': 'middle',
          'font-size': 12.5,
          'font-weight': 700,
          fill: p.textePastille,
        },
        texte,
      ),
    );
    xNom += l + 12;
  }
  const hotes =
    s.prefixe === 31
      ? `${nombre(s.nbHotes)} ${tr('adresses', 'addresses')}`
      : `${nombre(s.nbHotes)} ${tr(`hôte${s.nbHotes > 1 ? 's' : ''}`, `host${s.nbHotes > 1 ? 's' : ''}`)}`;
  const largeurNom = droite - largeurTexte(hotes, 13) - 18 - xNom;
  enfants.push(
    n(
      'text',
      { x: xNom, y: y + 36, 'font-size': 17, 'font-weight': 700, fill: p.texte },
      ajuster(s.nom, 17, largeurNom, true),
    ),
    n('text', { x: droite, y: y + 35, 'text-anchor': 'end', 'font-size': 13, fill: p.texteDoux }, hotes),
  );
  for (const [libelle, valeur, dx] of /** @type {const} */ ([
    [tr('RÉSEAU', 'NETWORK'), cidrPlan(s), 28],
    [tr('MASQUE', 'MASK'), formatIPv4(s.masque), 216],
    [tr('PASSERELLE', 'GATEWAY'), formatIPv4(s.passerelle), 372],
  ])) {
    enfants.push(
      n(
        'text',
        { x: x + dx, y: y + 66, 'font-size': 10.5, 'font-weight': 700, 'letter-spacing': 0.9, fill: p.texteDoux },
        libelle,
      ),
      n('text', { x: x + dx, y: y + 87, 'font-size': 15, 'font-family': POLICE_MONO, fill: p.texte }, valeur),
    );
  }
  const mono = { 'font-family': POLICE_MONO, fill: p.texte };
  const plage = `${formatIPv4(s.premierHote)} – ${formatIPv4(s.dernierHote)}`;
  enfants.push(
    n(
      'text',
      { x: x + 28, y: y + 108, 'font-size': 12, fill: p.texteDoux },
      n('tspan', {}, s.prefixe === 31 ? tr('Adresses', 'Addresses') : tr('Hôtes', 'Hosts')),
      n('tspan', { dx: 6, ...mono }, plage),
      ...(s.broadcast === null
        ? [n('tspan', { dx: 12 }, tr('· sans diffusion (RFC 3021)', '· no broadcast (RFC 3021)'))]
        : [
            n('tspan', { dx: 12 }, tr('· Diffusion', '· Broadcast')),
            n('tspan', { dx: 6, ...mono }, formatIPv4(s.broadcast)),
          ]),
    ),
  );
  return n('g', {}, ...enfants);
}

/**
 * Tableau des interfaces de l'équipement central, sous celui-ci.
 * @param {Plan} plan
 * @param {number} y haut du bloc
 * @param {Palette} p
 * @returns {{ noeud: NoeudSVG, hauteur: number }}
 */
function tableInterfaces(plan, y, p) {
  /** @type {{ couleur: string, nom: string, adresse: string, description: string }[]} */
  const lignes = [];
  if (plan.wan) {
    lignes.push({
      couleur: p.lien,
      nom: plan.wan.interface.court,
      adresse: `${formatIPv4(plan.wan.adresse)}/${plan.wan.prefixe}`,
      description: 'WAN (Internet)',
    });
  }
  if (plan.trunk) {
    lignes.push({
      couleur: p.commutateur,
      nom: plan.trunk.court,
      adresse: 'trunk 802.1Q',
      description: `${tr('vers', 'to')} ${plan.commutateur}`,
    });
  }
  plan.sousReseaux.forEach((s, i) => {
    lignes.push({
      couleur: p.segments[i % 8],
      nom: s.interface.court,
      adresse: `${formatIPv4(s.passerelle)}/${s.prefixe}`,
      description: s.nom,
    });
  });
  const x = MARGE;
  const hauteurBoite = 14 + lignes.length * TABLE.ligne;
  const enfants = [
    n(
      'text',
      { x, y: y + 4, 'font-size': 11, 'font-weight': 700, 'letter-spacing': 1, fill: p.texteDoux },
      tr(
        `INTERFACES DE ${ajuster(plan.equipement.toUpperCase(), 11, 260, true)}`,
        `${ajuster(plan.equipement.toUpperCase(), 11, 260, true)} INTERFACES`,
      ),
    ),
    n('rect', { x, y: y + 16, width: TABLE.largeur, height: hauteurBoite, rx: 12, fill: p.surface, stroke: p.bordure }),
  ];
  lignes.forEach((l, i) => {
    const base = y + 16 + 7 + 18 + i * TABLE.ligne;
    enfants.push(
      n('circle', { cx: x + 20, cy: base - 4.5, r: 4.5, fill: l.couleur }),
      n(
        'text',
        { x: x + 34, y: base, 'font-size': 13, 'font-family': POLICE_MONO, 'font-weight': 700, fill: p.texte },
        l.nom,
      ),
      n('text', { x: x + 150, y: base, 'font-size': 13, 'font-family': POLICE_MONO, fill: p.texte }, l.adresse),
      n(
        'text',
        { x: x + 302, y: base, 'font-size': 13, fill: p.texteDoux },
        ajuster(l.description, 13, TABLE.largeur - 318),
      ),
    );
  });
  let hauteur = 16 + hauteurBoite;
  if (plan.wan && plan.wan.voisin !== null) {
    enfants.push(
      n(
        'text',
        { x, y: y + hauteur + 24, 'font-size': 12.5, fill: p.texteDoux },
        n('tspan', {}, tr('Route par défaut', 'Default route')),
        n(
          'tspan',
          { dx: 6, 'font-family': POLICE_MONO, fill: p.texte },
          `0.0.0.0/0 via ${formatIPv4(plan.wan.voisin)}`,
        ),
      ),
    );
    hauteur += 34;
  }
  return { noeud: n('g', {}, ...enfants), hauteur };
}

/**
 * Description textuelle du schéma, pour les lecteurs d'écran (<desc>).
 * @param {Plan} plan
 */
export function descriptionSchema(plan) {
  /** @type {string[]} */
  const phrases = [];
  if (plan.wan) {
    const lien = `${plan.wan.interface.court} (${formatIPv4(plan.wan.adresse)}/${plan.wan.prefixe})`;
    phrases.push(
      tr(
        `Internet est relié à ${plan.equipement} par ${lien}.`,
        `The Internet is connected to ${plan.equipement} through ${lien}.`,
      ),
    );
  }
  if (plan.trunk) {
    phrases.push(
      tr(
        `${plan.equipement} est relié au commutateur ${plan.commutateur} par un trunk 802.1Q sur ${plan.trunk.court}.`,
        `${plan.equipement} is connected to the switch ${plan.commutateur} by an 802.1Q trunk on ${plan.trunk.court}.`,
      ),
    );
  }
  const details = plan.sousReseaux.map(
    (s) =>
      `${s.vlan !== null ? `VLAN ${s.vlan}, ` : ''}${s.nom}, ${cidrPlan(s)}, ` +
      tr(
        `passerelle ${formatIPv4(s.passerelle)} sur ${s.interface.court}`,
        `gateway ${formatIPv4(s.passerelle)} on ${s.interface.court}`,
      ),
  );
  phrases.push(
    tr(
      `${nbSousReseaux(plan.sousReseaux.length)} : ${details.join(' ; ')}.`,
      `${nbSousReseaux(plan.sousReseaux.length)}: ${details.join('; ')}.`,
    ),
  );
  return phrases.join(' ');
}

/** « 3 sous-réseaux », « 1 subnet ». @param {number} nb */
const nbSousReseaux = (nb) => compte(nb, ['sous-réseau', 'sous-réseaux'], ['subnet', 'subnets']);

/**
 * Sous-titre du schéma : nombre de sous-réseaux, d'adresses et méthode de routage.
 * @param {Plan} plan
 */
export function sousTitre(plan) {
  const nb = plan.sousReseaux.length;
  const hotes = plan.sousReseaux.reduce((somme, s) => somme + s.nbHotes, 0);
  const { nom, precision } = nomMethode(plan.methode);
  return `${nbSousReseaux(nb)} · ${nombre(hotes)} ${tr('adresses utilisables', 'usable addresses')} · ${nom} (${precision})`;
}

/**
 * Dessine le schéma : nuage Internet, routeur (et commutateur d'accès en router-on-a-stick) ou
 * commutateur de niveau 3, une carte par sous-réseau reliée à l'équipement, tableau des interfaces,
 * signature en bas à droite.
 * @param {Plan} plan
 * @param {{ theme: Theme, lien?: boolean }} options lien : la signature pointe vers l'outil (fichier SVG)
 * @returns {{ racine: NoeudSVG, largeur: number, hauteur: number }}
 */
export function dessinerSchema(plan, { theme, lien = false }) {
  const p = PALETTES[theme];
  const nb = plan.sousReseaux.length;
  const hauteurCartes = nb * CARTE.hauteur + (nb - 1) * CARTE.ecart;
  const nuageAuDessus = plan.methode === 'trunk' && plan.wan !== null;
  const yCentre = Math.round(Math.max(Y_CONTENU + hauteurCartes / 2, Y_CONTENU + (nuageAuDessus ? 196 : 56)));
  const yCartes = yCentre - hauteurCartes / 2;

  /** @type {NoeudSVG[]} */
  const liens = [];
  /** @type {NoeudSVG[]} */
  const dessus = [];

  // Équipement central, relié aux cartes.
  const typeCentral = plan.methode === 'routeur' ? 'routeur' : plan.methode === 'l3' ? 'l3' : 'commutateur';
  const demiLargeur = typeCentral === 'routeur' ? 42 : 48;
  const demiHauteur = typeCentral === 'routeur' ? 42 : typeCentral === 'l3' ? 34 : 32;
  dessus.push(equipement(X_CENTRAL, yCentre, typeCentral, p));
  dessus.push(
    etiquette(
      X_CENTRAL,
      yCentre + demiHauteur,
      plan.commutateur ?? plan.equipement,
      typeCentral === 'routeur'
        ? tr('Routeur', 'Router')
        : typeCentral === 'l3'
          ? tr('Commutateur L3', 'L3 switch')
          : tr('Commutateur', 'Switch'),
      p,
    ),
  );

  // Router-on-a-stick : le routeur, à gauche, relié au commutateur par le trunk.
  if (plan.trunk) {
    dessus.push(
      equipement(X_ROUTEUR_TRUNK, yCentre, 'trunk', p),
      etiquette(X_ROUTEUR_TRUNK, yCentre + 42, plan.equipement, tr('Routeur', 'Router'), p),
    );
    const [x1, x2] = [X_ROUTEUR_TRUNK + 42, X_CENTRAL - demiLargeur];
    liens.push(
      n('path', { d: `M${x1} ${yCentre}H${x2}`, stroke: p.commutateur, 'stroke-width': 6, 'stroke-linecap': 'round' }),
    );
    dessus.push(
      n(
        'text',
        {
          x: (x1 + x2) / 2,
          y: yCentre - 14,
          'text-anchor': 'middle',
          'font-size': 12,
          'font-weight': 700,
          fill: p.texteDoux,
        },
        'Trunk 802.1Q',
      ),
      n(
        'text',
        {
          x: (x1 + x2) / 2,
          y: yCentre + 27,
          'text-anchor': 'middle',
          'font-size': 12,
          'font-family': POLICE_MONO,
          fill: p.texte,
        },
        plan.trunk.court,
      ),
    );
  }

  // Internet et lien WAN.
  if (plan.wan) {
    const adresseWAN = `${formatIPv4(plan.wan.adresse)}/${plan.wan.prefixe}`;
    const mono = { 'font-size': 12, 'font-family': POLICE_MONO, fill: p.texte };
    const [cx, cy] = nuageAuDessus ? [X_ROUTEUR_TRUNK, yCentre - 150] : [X_NUAGE, yCentre];
    dessus.push(
      n(
        'g',
        {},
        n('path', {
          d: NUAGE,
          transform: `translate(${cx - 2} ${cy + 6})`,
          fill: p.surface,
          stroke: p.lien,
          'stroke-width': 2,
        }),
        n(
          'text',
          { x: cx, y: cy + 11, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 700, fill: p.texte },
          'Internet',
        ),
      ),
    );
    if (nuageAuDessus) {
      const [y1, y2] = [cy + 37, yCentre - 42];
      liens.push(
        n('path', { d: `M${cx} ${y1}V${y2}`, stroke: p.lien, 'stroke-width': 2.5, 'stroke-linecap': 'round' }),
      );
      dessus.push(
        n('text', { x: cx + 16, y: (y1 + y2) / 2 - 3, ...mono, 'font-weight': 700 }, plan.wan.interface.court),
        n('text', { x: cx + 16, y: (y1 + y2) / 2 + 14, ...mono }, adresseWAN),
      );
    } else {
      const [x1, x2] = [cx + 64, X_CENTRAL - demiLargeur];
      liens.push(
        n('path', { d: `M${x1} ${cy}H${x2}`, stroke: p.lien, 'stroke-width': 2.5, 'stroke-linecap': 'round' }),
      );
      const milieu = { x: (x1 + x2) / 2, 'text-anchor': 'middle' };
      dessus.push(
        n('text', { ...milieu, y: cy - 12, ...mono, 'font-weight': 700 }, plan.wan.interface.court),
        n('text', { ...milieu, y: cy + 24, ...mono }, adresseWAN),
      );
    }
  }

  // Une carte par sous-réseau, reliée par une courbe à l'équipement central.
  const sx = X_CENTRAL + demiLargeur;
  const ex = CARTE.x;
  const dx = (ex - sx) * 0.55;
  const cartes = plan.sousReseaux.map((s, i) => {
    const y = yCartes + i * (CARTE.hauteur + CARTE.ecart);
    const ey = y + CARTE.hauteur / 2;
    const couleur = p.segments[i % 8];
    liens.push(
      n('path', {
        d: `M${arrondi(sx)} ${yCentre}C${arrondi(sx + dx)} ${yCentre} ${arrondi(ex - dx)} ${ey} ${ex} ${ey}`,
        fill: 'none',
        stroke: couleur,
        'stroke-width': 2.5,
        'stroke-linecap': 'round',
      }),
    );
    dessus.push(n('circle', { cx: ex, cy: ey, r: 5, fill: couleur, stroke: p.surface, 'stroke-width': 2 }));
    if (plan.methode === 'routeur') {
      const t = 0.78;
      dessus.push(
        etiquetteLien(
          bezier([sx, sx + dx, ex - dx, ex], t),
          bezier([yCentre, yCentre, ey, ey], t),
          s.interface.court,
          couleur,
          p,
        ),
      );
    }
    return carte(s, i, y, p);
  });

  const table = tableInterfaces(plan, yCentre + demiHauteur + 70, p);
  const bas = Math.max(yCartes + hauteurCartes, yCentre + demiHauteur + 70 + table.hauteur);
  const hauteur = Math.round(bas + 84);

  const signature = n(
    'g',
    {},
    n(
      'text',
      { x: LARGEUR - MARGE - 26, y: hauteur - 32, 'text-anchor': 'end', 'font-size': 13, fill: p.texteDoux },
      n('tspan', {}, tr('Généré sur', 'Generated on')),
      n('tspan', { dx: 5, 'font-weight': 700, fill: p.accent }, 'labo-reseau.fr'),
    ),
    n(
      'g',
      {
        transform: `translate(${LARGEUR - MARGE - 19} ${hauteur - 50}) scale(0.8)`,
        fill: 'none',
        stroke: p.accent,
        'stroke-width': 2,
        'stroke-linecap': 'round',
      },
      n('circle', { cx: 12, cy: 5, r: 2.5 }),
      n('circle', { cx: 5, cy: 19, r: 2.5 }),
      n('circle', { cx: 19, cy: 19, r: 2.5 }),
      n('path', { d: 'M12 7.5V12m0 0-5.2 5M12 12l5.2 5' }),
    ),
  );

  const racine = n(
    'svg',
    {
      xmlns: 'http://www.w3.org/2000/svg',
      viewBox: `0 0 ${LARGEUR} ${hauteur}`,
      width: LARGEUR,
      height: hauteur,
      role: 'img',
      'aria-labelledby': 'schema-titre schema-desc',
      'font-family': POLICE,
    },
    n('title', { id: 'schema-titre' }, plan.titre),
    n('desc', { id: 'schema-desc' }, descriptionSchema(plan)),
    n(
      'defs',
      {},
      n(
        'pattern',
        { id: 'schema-grille', width: 24, height: 24, patternUnits: 'userSpaceOnUse' },
        n('circle', { cx: 2, cy: 2, r: 1.1, fill: p.grille }),
      ),
    ),
    n('rect', { width: LARGEUR, height: hauteur, fill: p.fond }),
    n('rect', { width: LARGEUR, height: hauteur, fill: 'url(#schema-grille)' }),
    n('rect', { x: MARGE, y: 38, width: 44, height: 5, rx: 2.5, fill: p.accent }),
    n(
      'text',
      { x: MARGE, y: 82, 'font-size': 30, 'font-weight': 800, fill: p.texte },
      ajuster(plan.titre, 30, LARGEUR - 2 * MARGE, true),
    ),
    n('text', { x: MARGE, y: 110, 'font-size': 15, fill: p.texteDoux }, sousTitre(plan)),
    n('g', { fill: 'none' }, ...liens),
    ...cartes,
    ...dessus,
    table.noeud,
    lien ? n('a', { href: tr(URL_OUTIL.fr, URL_OUTIL.en) }, signature) : signature,
  );
  return { racine, largeur: LARGEUR, hauteur };
}

/** Adresse de l'outil, vers laquelle pointe la signature du fichier SVG. */
const URL_OUTIL = {
  fr: 'https://labo-reseau.fr/outils/schema-reseau.html',
  en: 'https://labo-reseau.fr/en/tools/network-diagram.html',
};

/** Échappe un texte pour XML (contenu ou attribut). @param {string} texte */
const echapperXML = (texte) =>
  texte.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Sérialise un arbre SVG en texte.
 * @param {NoeudSVG | string} noeud
 * @returns {string}
 */
export function serialiserSVG(noeud) {
  if (typeof noeud === 'string') return echapperXML(noeud);
  const attributs = Object.entries(noeud.attributs)
    .map(([nom, valeur]) => ` ${nom}="${echapperXML(valeur)}"`)
    .join('');
  if (noeud.enfants.length === 0) return `<${noeud.balise}${attributs}/>`;
  return `<${noeud.balise}${attributs}>${noeud.enfants.map(serialiserSVG).join('')}</${noeud.balise}>`;
}

/**
 * Fichier SVG autonome du schéma (la signature y est un lien vers l'outil).
 * @param {Plan} plan
 * @param {Theme} theme
 */
export const fichierSVG = (plan, theme) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n${serialiserSVG(dessinerSchema(plan, { theme, lien: true }).racine)}\n`;

// ---------------------------------------------------------------------------------------------
// Modèles
// ---------------------------------------------------------------------------------------------

/**
 * @typedef {object} Modele
 * @property {string} libelle texte du bouton
 * @property {string} titre
 * @property {Methode} methode
 * @property {string} equipement
 * @property {string} nommage
 * @property {Convention} convention
 * @property {string} wan
 * @property {string} reseaux
 */

/** Modèles des pages françaises. @type {readonly Modele[]} */
const MODELES_FR = [
  {
    libelle: 'Architecture PME 3 VLAN',
    titre: 'Réseau PME · 3 VLAN',
    methode: 'trunk',
    equipement: 'R1',
    nommage: 'g0-0',
    convention: 'premiere',
    wan: '203.0.113.2/30',
    reseaux: [
      'Administration ; VLAN 10 ; 192.168.10.0/24',
      'Comptabilité ; VLAN 20 ; 192.168.20.0/24',
      'Wi-Fi invités ; VLAN 30 ; 192.168.30.0/24',
    ].join('\n'),
  },
  {
    libelle: 'Campus multi-bâtiments',
    titre: 'Campus · 3 bâtiments',
    methode: 'l3',
    equipement: 'SW-CORE',
    nommage: 'g1-0',
    convention: 'premiere',
    wan: '198.51.100.2/30',
    reseaux: [
      'Bât. A · Enseignement ; VLAN 110 ; 10.20.0.0/23',
      'Bât. A · Wi-Fi ; VLAN 120 ; 10.20.2.0/23',
      'Bât. B · Administration ; VLAN 210 ; 10.20.4.0/24',
      'Bât. B · Téléphonie IP ; VLAN 220 ; 10.20.6.0/25',
      'Bât. C · Recherche ; VLAN 310 ; 10.20.5.0/24',
      'Serveurs ; VLAN 900 ; 10.20.6.128/26',
      'Gestion réseau ; VLAN 999 ; 10.20.6.192/28',
    ].join('\n'),
  },
  {
    libelle: 'Labo routage inter-VLAN',
    titre: 'Labo · routage inter-VLAN',
    methode: 'trunk',
    equipement: 'R1',
    nommage: 'g0',
    convention: 'premiere',
    wan: '',
    reseaux: [
      'Étudiants ; VLAN 10 ; 172.16.10.0/24',
      'Enseignants ; VLAN 20 ; 172.16.20.0/24',
      'Serveurs ; VLAN 30 ; 172.16.30.0/24 ; 172.16.30.254',
      'Gestion ; VLAN 99 ; 172.16.99.0/28',
    ].join('\n'),
  },
];

/** Modèles des pages anglaises : mêmes réseaux, noms et séparateurs (virgules) anglais. @type {readonly Modele[]} */
const MODELES_EN = [
  {
    libelle: 'Small business, 3 VLANs',
    titre: 'Small business network · 3 VLANs',
    methode: 'trunk',
    equipement: 'R1',
    nommage: 'g0-0',
    convention: 'premiere',
    wan: '203.0.113.2/30',
    reseaux: [
      'Management, VLAN 10, 192.168.10.0/24',
      'Accounting, VLAN 20, 192.168.20.0/24',
      'Guest Wi-Fi, VLAN 30, 192.168.30.0/24',
    ].join('\n'),
  },
  {
    libelle: 'Multi-building campus',
    titre: 'Campus · 3 buildings',
    methode: 'l3',
    equipement: 'SW-CORE',
    nommage: 'g1-0',
    convention: 'premiere',
    wan: '198.51.100.2/30',
    reseaux: [
      'Bldg A · Teaching, VLAN 110, 10.20.0.0/23',
      'Bldg A · Wi-Fi, VLAN 120, 10.20.2.0/23',
      'Bldg B · Administration, VLAN 210, 10.20.4.0/24',
      'Bldg B · IP phones, VLAN 220, 10.20.6.0/25',
      'Bldg C · Research, VLAN 310, 10.20.5.0/24',
      'Servers, VLAN 900, 10.20.6.128/26',
      'Network management, VLAN 999, 10.20.6.192/28',
    ].join('\n'),
  },
  {
    libelle: 'Inter-VLAN routing lab',
    titre: 'Lab · inter-VLAN routing',
    methode: 'trunk',
    equipement: 'R1',
    nommage: 'g0',
    convention: 'premiere',
    wan: '',
    reseaux: [
      'Students, VLAN 10, 172.16.10.0/24',
      'Teachers, VLAN 20, 172.16.20.0/24',
      'Servers, VLAN 30, 172.16.30.0/24, 172.16.30.254',
      'Management, VLAN 99, 172.16.99.0/28',
    ].join('\n'),
  },
];

/** Modèles proposés en un clic, dans la langue de la page ; le premier est la saisie par défaut. */
export const modeles = () => (langue() === 'en' ? MODELES_EN : MODELES_FR);
