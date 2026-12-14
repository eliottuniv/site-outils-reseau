/** Appartenance d’une adresse et chevauchement de réseaux. */

import { dictionnaire } from './index.js';

/** @typedef {import('./index.js').Valeur} Valeur */

const fr = {
  tropReseauxMaximum: (/** @type {Valeur} */ MAX_RESEAUX) => `Trop de réseaux : ${MAX_RESEAUX} au maximum.`,
  ligne: (/** @type {Valeur} */ valeur, /** @type {Valeur} */ message) => `Ligne ${valeur} : ${message}`,
  indiquezMoinsReseauExemple: 'Indiquez au moins un réseau, par exemple « LAN 192.168.1.0/24 ».',
  reseauEcrivezExempleFin: (/** @type {Valeur} */ dernier) =>
    `« ${dernier} » n'est pas un réseau : écrivez par exemple 192.168.1.0/24, en fin de ligne après le nom.`,
  contientDeuxAdressesEcrivez: (/** @type {Valeur} */ ligne, /** @type {Valeur} */ nom, /** @type {Valeur} */ valeur) =>
    `« ${ligne} » contient deux adresses : écrivez ${nom}/${valeur} ou un nom avant l'adresse.`,
  adresseSeuleEcrivez: (/** @type {Valeur} */ message, /** @type {Valeur} */ masque) =>
    `${message} Pour une adresse seule, écrivez ${masque}/32.`,
  saisissezAdresseSeuleMasque: 'Saisissez une adresse seule, sans masque, par exemple 10.0.20.130.',
  ligne2: 'ligne',
  aucunChevauchement: 'Aucun chevauchement.',
  identique: 'est identique à',
  contient: 'contient',
  autresChevauchements: (/** @type {Valeur} */ valeur) => `… et ${valeur} autres chevauchements.`,
  texte: ' : ',
  blocContient: (
    /** @type {unknown} */ plusieurs,
    /** @type {Valeur} */ valeur,
    /** @type {unknown} */ condition,
    /** @type {Valeur} */ reste,
    /** @type {unknown} */ plusieurs2,
    /** @type {Valeur} */ _valeur2,
  ) =>
    `${plusieurs ? `Ces adresses ne sont pas des adresses réseau` : `Cette adresse n’est pas une adresse réseau`} et ${plusieurs ? `ont été ramenées chacune` : `a été ramenée`} au bloc qui la contient : ${valeur}${condition ? ` ; et ${reste} ${plusieurs2 ? `autres` : `autre`}` : ``}.`,
  adresseReseau: 'Adresse réseau',
  adresseDiffusion: 'Adresse de diffusion',
  hote: 'Hôte',
  saisissezAdresseSavoirQuels: 'Saisissez une adresse pour savoir à quels réseaux elle appartient.',
  appartient: (/** @type {Valeur} */ ip, /** @type {Valeur} */ valeur) => `${ip} n’appartient pas à ${valeur}.`,
  appartientAucunReseaux: (/** @type {Valeur} */ ip, /** @type {Valeur} */ length) =>
    `${ip} n’appartient à aucun des ${length} réseaux.`,
  attentionCBlocAttribue: (/** @type {unknown} */ condition) =>
    ` Attention : c’est l’${condition ? `adresse réseau` : `adresse de diffusion`} de ce bloc, qu’on n’attribue pas à un hôte.`,
  reseaux: ['réseau', 'réseaux'],
  reseauxContiennent: (/** @type {Valeur} */ ip) => `Réseaux qui contiennent ${ip}`,
  specifique: 'Plus spécifique',
  seulReseauRienComparer: 'Un seul réseau : rien à comparer.',
  aucunChevauchementReseauxDisjoints: (/** @type {Valeur} */ nbReseaux) =>
    `Aucun chevauchement : les ${nbReseaux} réseaux sont disjoints.`,
  chevauchements: ['chevauchement', 'chevauchements'],
  entreReseaux: (
    /** @type {Valeur} */ nbChevauchements,
    /** @type {Valeur} */ nbReseaux,
    /** @type {unknown} */ condition,
    /** @type {Valeur} */ length,
  ) =>
    `${nbChevauchements} entre les ${nbReseaux} réseaux.${condition ? ` Les ${length} premiers sont détaillés.` : ``}`,
  identique2: 'identique à',
  listeChevauchements: 'Liste des chevauchements',
  copierListe: 'Copier la liste',
  longPrefixe: 'Plus long préfixe',
  defautOperateurSiteVlan: 'Défaut 0.0.0.0/0\nOpérateur 10.0.0.0/8\nSite 10.1.0.0/16\nVLAN 10.1.5.0/24',
  doublonsInclusions: 'Doublons et inclusions',
  vpnVpnBBureau: 'VPN A 172.16.0.0/16\nVPN B 172.16.0.0 255.255.0.0\nBureau 172.16.8.0/22\nDMZ 192.168.50.0/24',
  aucunChevauchement2: 'Aucun chevauchement',
  parisLyonLille: 'Paris 10.1.0.0/16\nLyon 10.2.0.0/16\nLille 10.3.0.0/16',
  appartientCorrespondanceLongueLigne: (
    /** @type {Valeur} */ ip,
    /** @type {Valeur} */ length,
    /** @type {Valeur} */ length2,
    /** @type {Valeur} */ nom,
    /** @type {Valeur} */ plusSpecifique,
    /** @type {Valeur} */ ligne,
    /** @type {Valeur} */ avertissement,
  ) =>
    `${ip} appartient à ${length} sur ${length2}. Correspondance la plus longue : ${nom}${plusSpecifique} (ligne ${ligne}).${avertissement}`,
};

/** @type {typeof fr} */
const en = {
  tropReseauxMaximum: (MAX_RESEAUX) => `Too many networks: ${MAX_RESEAUX} at most.`,
  ligne: (valeur, message) => `Line ${valeur}: ${message}`,
  indiquezMoinsReseauExemple: 'Enter at least one network, for example “LAN 192.168.1.0/24”.',
  reseauEcrivezExempleFin: (dernier) =>
    `“${dernier}” is not a network: write for example 192.168.1.0/24, at the end of the line after the name.`,
  contientDeuxAdressesEcrivez: (ligne, nom, valeur) =>
    `“${ligne}” contains two addresses: write ${nom}/${valeur} or put a name before the address.`,
  adresseSeuleEcrivez: (message, masque) => `${message} For a single address, write ${masque}/32.`,
  saisissezAdresseSeuleMasque: 'Enter a single address, without a mask, for example 10.0.20.130.',
  ligne2: 'line',
  aucunChevauchement: 'No overlap.',
  identique: 'is identical to',
  contient: 'contains',
  autresChevauchements: (valeur) => `… and ${valeur} more overlaps.`,
  texte: ': ',
  blocContient: (plusieurs, _valeur, condition, reste, _plusieurs2, valeur2) =>
    `${plusieurs ? `These addresses are not network addresses and were each` : `This address is not a network address and was`} moved to the block that contains it: ${valeur2}${condition ? `; and ${reste} more` : ``}.`,
  adresseReseau: 'Network address',
  adresseDiffusion: 'Broadcast address',
  hote: 'Host',
  saisissezAdresseSavoirQuels: 'Enter an address to find out which networks it belongs to.',
  appartient: (ip, valeur) => `${ip} is not in ${valeur}.`,
  appartientAucunReseaux: (ip, length) => `${ip} is in none of the ${length} networks.`,
  attentionCBlocAttribue: (condition) =>
    ` Warning: this is the ${condition ? `network address` : `broadcast address`} of this block, which is not assigned to a host.`,
  reseaux: ['network', 'networks'],
  reseauxContiennent: (ip) => `Networks that contain ${ip}`,
  specifique: 'Most specific',
  seulReseauRienComparer: 'A single network: nothing to compare.',
  aucunChevauchementReseauxDisjoints: (nbReseaux) => `No overlap: the ${nbReseaux} networks are disjoint.`,
  chevauchements: ['overlap', 'overlaps'],
  entreReseaux: (nbChevauchements, nbReseaux, condition, length) =>
    `${nbChevauchements} among the ${nbReseaux} networks.${condition ? ` The first ${length} are listed.` : ``}`,
  identique2: 'identical to',
  listeChevauchements: 'List of overlaps',
  copierListe: 'Copy the list',
  longPrefixe: 'Longest prefix',
  defautOperateurSiteVlan: 'Default 0.0.0.0/0\nCarrier 10.0.0.0/8\nSite 10.1.0.0/16\nVLAN 10.1.5.0/24',
  doublonsInclusions: 'Duplicates and nesting',
  vpnVpnBBureau: 'VPN A 172.16.0.0/16\nVPN B 172.16.0.0 255.255.0.0\nOffice 172.16.8.0/22\nDMZ 192.168.50.0/24',
  aucunChevauchement2: 'No overlap',
  parisLyonLille: 'London 10.1.0.0/16\nLeeds 10.2.0.0/16\nBristol 10.3.0.0/16',
  appartientCorrespondanceLongueLigne: (ip, length, length2, nom, plusSpecifique, ligne, avertissement) =>
    `${ip} is in ${length} out of ${length2}. Longest prefix match: ${nom}${plusSpecifique} (line ${ligne}).${avertissement}`,
};

/** Textes dans la langue de la page. */
export const textes = dictionnaire(fr, en);
