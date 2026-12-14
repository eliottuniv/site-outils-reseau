/** Schéma réseau : lecture des sous-réseaux, plan, SVG, configuration Cisco IOS, et page de l’outil. */

import { dictionnaire } from './index.js';

/** @typedef {import('./index.js').Valeur} Valeur */

const fr = {
  routageTraditionnel: 'Routage traditionnel',
  interfaceReseau: 'une interface par réseau',
  commutateurNiveau: 'Commutateur de niveau 3',
  interfacesSvi: 'interfaces SVI',
  numeroVlan: (/** @type {Valeur} */ propre) => `« ${propre} » n'est pas un numéro de VLAN (1 à 4094).`,
  vlanReserveNorme1q: (/** @type {Valeur} */ vlan) =>
    `le VLAN ${vlan} est réservé par la norme 802.1Q : choisissez un numéro de 1 à 4094.`,
  vlanNumerosVont: (/** @type {Valeur} */ vlan) => `VLAN ${vlan} : les numéros vont de 1 à 4094.`,
  masqueCorrespondPrefixeReseau: (/** @type {Valeur} */ masqueSepare, /** @type {Valeur} */ prefixe) =>
    `le masque ${masqueSepare} ne correspond pas au préfixe /${prefixe} du réseau.`,
  indiquezMasqueExemple: (/** @type {Valeur} */ propre) =>
    `indiquez le masque de « ${propre} », par exemple ${propre}/24.`,
  seuleAdressePlacePasserelle: (/** @type {Valeur} */ propre) =>
    `${propre} est un /32 : une seule adresse, sans place pour une passerelle et des hôtes.`,
  passerellePrefixeReseau: (/** @type {Valeur} */ propre, /** @type {Valeur} */ prefixe) =>
    `la passerelle ${propre} n'a pas le préfixe du réseau (/${prefixe}).`,
  aucunReseauEcrivezMasque: 'aucun réseau : écrivez-le avec son masque, par exemple 192.168.10.0/24.',
  tropAdressesReseauPuis: (/** @type {Valeur} */ liste) =>
    `trop d'adresses (${liste}) : le réseau, puis la passerelle si besoin.`,
  plusieursMasquesSeulReseau: (/** @type {Valeur} */ liste) => `plusieurs masques (${liste}) : un seul par réseau.`,
  plusieursNombresEcrivezVlan: (/** @type {Valeur} */ liste) =>
    `plusieurs nombres (${liste}) : écrivez le VLAN sous la forme « VLAN 10 », ou collez aussi la ligne d'en-tête du tableau.`,
  plusieursVlanSeulSous: (/** @type {Valeur} */ valeur) => `plusieurs VLAN (${valeur}) : un seul par sous-réseau.`,
  tropSousReseauxMaximum: (/** @type {Valeur} */ MAX_SOUS_RESEAUX) =>
    `Trop de sous-réseaux : ${MAX_SOUS_RESEAUX} au maximum sur un schéma.`,
  ligne: (/** @type {Valeur} */ valeur, /** @type {Valeur} */ message) => `Ligne ${valeur} : ${message}`,
  indiquezMoinsSousReseau:
    'Indiquez au moins un sous-réseau, par exemple « Administration ; VLAN 10 ; 192.168.10.0/24 ».',
  indiquezMasqueLienWan: (/** @type {Valeur} */ propre) => `Indiquez le masque du lien WAN, par exemple ${propre}/30.`,
  lienWanPlaceAdresse: 'Un lien WAN en /32 n’a pas de place pour l’adresse du fournisseur.',
  adresseReseauIndiquezCelle: (/** @type {Valeur} */ ip, /** @type {Valeur} */ bloc, /** @type {Valeur} */ exemple) =>
    `${ip} est l'adresse du réseau ${bloc} : indiquez celle du routeur, par exemple ${exemple}.`,
  adresseDiffusionReseauIndiquez: (/** @type {Valeur} */ ip, /** @type {Valeur} */ bloc) =>
    `${ip} est l'adresse de diffusion du réseau ${bloc} : indiquez celle du routeur.`,
  lienWanChevaucheSous: (
    /** @type {Valeur} */ lien,
    /** @type {Valeur} */ conflit,
    /** @type {Valeur} */ nom,
    /** @type {Valeur} */ ligne,
  ) =>
    `Le lien WAN ${lien} chevauche le sous-réseau ${conflit}${nom} de la ligne ${ligne} : choisissez un autre réseau pour le WAN.`,
  texte: 'et',
  ligne2: (/** @type {Valeur} */ ligne) => `ligne ${ligne}`,
  vlanAttribueAutomatiquementEcrivez: (/** @type {unknown} */ plusieurs, /** @type {Valeur} */ attribues) =>
    `VLAN attribué${plusieurs ? `s` : ``} automatiquement : ${attribues}. Écrivez « VLAN 15 » dans une ligne pour choisir le numéro.`,
  vlanUtiliseDeuxFois: (/** @type {Valeur} */ vlan, /** @type {Valeur} */ deja, /** @type {Valeur} */ ligne) =>
    `Le VLAN ${vlan} est utilisé deux fois (lignes ${deja} et ${ligne}) : un VLAN correspond à un seul sous-réseau.`,
  chevauchentRouteurRefuseDeux: (/** @type {Valeur} */ englobant, /** @type {Valeur} */ inclus) =>
    `${englobant} et ${inclus} se chevauchent : un routeur refuse deux interfaces dans le même réseau.`,
  lignePasserelleReseau: (/** @type {Valeur} */ ligne, /** @type {Valeur} */ passerelle, /** @type {Valeur} */ bloc) =>
    `Ligne ${ligne} : la passerelle ${passerelle} n'est pas dans le réseau ${bloc}.`,
  adresseReseau: 'l’adresse du réseau',
  adresseDiffusion: 'l’adresse de diffusion',
  lignePasserelleDoitEtre: (
    /** @type {Valeur} */ ligne,
    /** @type {Valeur} */ passerelle,
    /** @type {Valeur} */ role,
    /** @type {Valeur} */ bloc,
    /** @type {Valeur} */ premier,
    /** @type {Valeur} */ dernier,
  ) => `Ligne ${ligne} : ${passerelle} est ${role} ${bloc} ; la passerelle doit être entre ${premier} et ${dernier}.`,
  ligne3: (
    /** @type {Valeur} */ saisie,
    /** @type {Valeur} */ prefixe,
    /** @type {Valeur} */ ligne,
    /** @type {Valeur} */ bloc,
  ) => `${saisie}/${prefixe} (ligne ${ligne}) dans ${bloc}`,
  reseau: (/** @type {Valeur} */ valeur) => `Réseau ${valeur}`,
  commePasserelle: (/** @type {unknown} */ plusieurs, /** @type {Valeur} */ valeur, /** @type {Valeur} */ _valeur2) =>
    `${plusieurs ? `Ces adresses ne sont pas des adresses réseau : elles sont prises` : `Cette adresse n’est pas une adresse réseau : elle est prise`} comme passerelle : ${valeur}.`,
  vlanCVlanDefaut: (/** @type {Valeur} */ nom) =>
    `VLAN 1 (${nom}) : c'est le VLAN par défaut de tous les ports Cisco ; on évite d'y placer des utilisateurs.`,
  vlanVlanReservesCisco: (/** @type {Valeur} */ vlan, /** @type {Valeur} */ nom) =>
    `VLAN ${vlan} (${nom}) : les VLAN 1002 à 1005 sont réservés par Cisco (FDDI et Token Ring hérités) et ne portent pas d'Ethernet.`,
  plagePriveeRfcReservez: (/** @type {Valeur} */ reseau, /** @type {Valeur} */ prefixe, /** @type {Valeur} */ nom) =>
    `${reseau}/${prefixe} (${nom}) n'est pas une plage privée (RFC 1918) : réservez-la aux adresses publiques qui vous ont été attribuées.`,
  routageTraditionnelReseauxDemandent: (
    /** @type {Valeur} */ nb,
    /** @type {unknown} */ wan,
    /** @type {Valeur} */ valeur,
  ) =>
    `Routage traditionnel : ${nb} réseaux demandent ${nb} interfaces physiques${wan ? ` (${valeur} avec le WAN)` : ``}. Au-delà de 2 ou 3 réseaux, on passe au router-on-a-stick ou au commutateur de niveau 3.`,
  lienWanAdresseFournisseur: (/** @type {Valeur} */ prefixe) =>
    `Lien WAN en /${prefixe} : l'adresse du fournisseur n'est pas connue, la route par défaut n'est donc pas écrite dans la configuration.`,
  planAdressage: 'Plan d’adressage',
  nom: 'Nom',
  reseau2: 'Réseau',
  masque: 'Masque',
  passerelle: 'Passerelle',
  premierHote: 'Premier hôte',
  dernierHote: 'Dernier hôte',
  diffusion: 'Diffusion',
  hotes: 'Hôtes',
  schemaReseau: 'schema-reseau',
  laboReseauFrConfiguration: (/** @type {Valeur} */ hostname, /** @type {Valeur} */ role) =>
    `! labo-reseau.fr : configuration de ${hostname} (${role})`,
  relireAdapterAvantAppliquer:
    '! À relire et adapter avant de l’appliquer. À coller en mode privilégié (après enable).',
  descriptionWanVersInternet: ' description WAN vers Internet',
  routeDefautIpRoute: '! Route par défaut : ip route 0.0.0.0 0.0.0.0 <adresse du fournisseur>',
  vlanExisteOfficePeut: (/** @type {Valeur} */ vlan) =>
    `! VLAN ${vlan} : il existe d'office et ne peut pas être renommé.`,
  portsPostesSwitchportMode: '! Ports des postes : switchport mode access, puis switchport access vlan <numéro>.',
  commutateurNiveau2: 'commutateur de niveau 3',
  vers: 'vers',
  routageTraditionnel2: 'routage traditionnel',
  commutateurAccesRelie: (/** @type {Valeur} */ hostname) => `commutateur d'accès relié à ${hostname}`,
  portRelieRouteurAdapter: '! Port relié au routeur : à adapter au câblage.',
  catalystAjoutezAvantSwitchport:
    '! Catalyst 3560 ou 3650 : ajoutez avant switchport mode trunk la commande switchport trunk encapsulation dot1q.',
  adresses: 'adresses',
  hote: (/** @type {unknown} */ plusieurs) => `hôte${plusieurs ? `s` : ``}`,
  reseau3: 'RÉSEAU',
  masque2: 'MASQUE',
  passerelle2: 'PASSERELLE',
  adresses2: 'Adresses',
  diffusionRfc: '· sans diffusion (RFC 3021)',
  diffusion2: '· Diffusion',
  interfaces: (/** @type {Valeur} */ valeur) => `INTERFACES DE ${valeur}`,
  routeDefaut: 'Route par défaut',
  internetRelie: (/** @type {Valeur} */ equipement, /** @type {Valeur} */ lien) =>
    `Internet est relié à ${equipement} par ${lien}.`,
  relieCommutateurTrunk1q: (
    /** @type {Valeur} */ equipement,
    /** @type {Valeur} */ commutateur,
    /** @type {Valeur} */ court,
  ) => `${equipement} est relié au commutateur ${commutateur} par un trunk 802.1Q sur ${court}.`,
  passerelle3: (/** @type {Valeur} */ passerelle, /** @type {Valeur} */ court) =>
    `passerelle ${passerelle} sur ${court}`,
  texte2: (/** @type {Valeur} */ length, /** @type {Valeur} */ valeur, /** @type {Valeur} */ _valeur2) =>
    `${length} : ${valeur}.`,
  sousReseaux: ['sous-réseau', 'sous-réseaux'],
  adressesUtilisables: 'adresses utilisables',
  routeur: 'Routeur',
  commutateurL3: 'Commutateur L3',
  commutateur: 'Commutateur',
  genere: 'Généré sur',
  schemaMisJour: (/** @type {Valeur} */ textContent) => `Schéma mis à jour : ${textContent}`,
  configuration: (/** @type {Valeur} */ equipement) => `Configuration de ${equipement}`,
  copierConfiguration: 'Copier la configuration',
  exportEchoueEssayezAutre: 'L’export a échoué : essayez un autre format ou un autre navigateur.',
  echec: 'Échec',
  telechargerPngHauteDefinition: 'Télécharger en PNG haute définition',
  imagePngTelechargee: 'Image PNG téléchargée',
  telechargerSvg: 'Télécharger en SVG',
  fichierSvgTelecharge: 'Fichier SVG téléchargé',
  copierImage: 'Copier l’image',
  imageCopiee: 'Image copiée',
  lienRedessineSchemaRien: 'Le lien redessine ce schéma, rien n’est enregistré sur un serveur.',
  copierLienSchema: 'Copier le lien du schéma',
  lienVersSchema: 'Lien vers ce schéma',
  planAdressageMarkdown: 'Plan d’adressage en Markdown',
  copierMarkdown: 'Copier en Markdown',
  planAdressageCsv: 'Plan d’adressage en CSV',
  copierCsv: 'Copier en CSV',
  telechargerCsv: 'Télécharger le CSV',
  fichierCsvTelecharge: 'Fichier CSV téléchargé',
  planVlsm: 'Plan VLSM',
  sousReseauxImportes: ['sous-réseau importé', 'sous-réseaux importés'],
  schema: 'dans le schéma',
  modeles: 'Modèles :',
};

/** @type {typeof fr} */
const en = {
  routageTraditionnel: 'Traditional routing',
  interfaceReseau: 'one interface per network',
  commutateurNiveau: 'Layer 3 switch',
  interfacesSvi: 'SVI interfaces',
  numeroVlan: (propre) => `“${propre}” is not a VLAN number (1 to 4094).`,
  vlanReserveNorme1q: (vlan) => `VLAN ${vlan} is reserved by the 802.1Q standard: choose a number from 1 to 4094.`,
  vlanNumerosVont: (vlan) => `VLAN ${vlan}: numbers range from 1 to 4094.`,
  masqueCorrespondPrefixeReseau: (masqueSepare, prefixe) =>
    `the mask ${masqueSepare} does not match the /${prefixe} prefix of the network.`,
  indiquezMasqueExemple: (propre) => `give the mask of “${propre}”, for example ${propre}/24.`,
  seuleAdressePlacePasserelle: (propre) =>
    `${propre} is a /32: a single address, with no room for a gateway and hosts.`,
  passerellePrefixeReseau: (propre, prefixe) => `the gateway ${propre} does not have the network prefix (/${prefixe}).`,
  aucunReseauEcrivezMasque: 'no network: write it with its mask, for example 192.168.10.0/24.',
  tropAdressesReseauPuis: (liste) => `too many addresses (${liste}): the network, then the gateway if needed.`,
  plusieursMasquesSeulReseau: (liste) => `several masks (${liste}): only one per network.`,
  plusieursNombresEcrivezVlan: (liste) =>
    `several numbers (${liste}): write the VLAN as “VLAN 10”, or paste the table’s header row too.`,
  plusieursVlanSeulSous: (valeur) => `several VLANs (${valeur}): only one per subnet.`,
  tropSousReseauxMaximum: (MAX_SOUS_RESEAUX) => `Too many subnets: ${MAX_SOUS_RESEAUX} at most on a diagram.`,
  ligne: (valeur, message) => `Line ${valeur}: ${message}`,
  indiquezMoinsSousReseau: 'Enter at least one subnet, for example “Management, VLAN 10, 192.168.10.0/24”.',
  indiquezMasqueLienWan: (propre) => `Give the mask of the WAN link, for example ${propre}/30.`,
  lienWanPlaceAdresse: 'A /32 WAN link has no room for the provider’s address.',
  adresseReseauIndiquezCelle: (ip, bloc, exemple) =>
    `${ip} is the network address of ${bloc}: give the router’s address, for example ${exemple}.`,
  adresseDiffusionReseauIndiquez: (ip, bloc) => `${ip} is the broadcast address of ${bloc}: give the router’s address.`,
  lienWanChevaucheSous: (lien, conflit, nom, ligne) =>
    `The WAN link ${lien} overlaps the subnet ${conflit}${nom} on line ${ligne}: choose another network for the WAN.`,
  texte: 'and',
  ligne2: (ligne) => `line ${ligne}`,
  vlanAttribueAutomatiquementEcrivez: (plusieurs, attribues) =>
    `VLAN${plusieurs ? `s` : ``} assigned automatically: ${attribues}. Write “VLAN 15” in a line to choose the number.`,
  vlanUtiliseDeuxFois: (vlan, deja, ligne) =>
    `VLAN ${vlan} is used twice (lines ${deja} and ${ligne}): a VLAN maps to a single subnet.`,
  chevauchentRouteurRefuseDeux: (englobant, inclus) =>
    `${englobant} and ${inclus} overlap: a router refuses two interfaces in the same network.`,
  lignePasserelleReseau: (ligne, passerelle, bloc) =>
    `Line ${ligne}: the gateway ${passerelle} is not in the network ${bloc}.`,
  adresseReseau: 'the network address of',
  adresseDiffusion: 'the broadcast address of',
  lignePasserelleDoitEtre: (ligne, passerelle, role, bloc, premier, dernier) =>
    `Line ${ligne}: ${passerelle} is ${role} ${bloc}; the gateway must be between ${premier} and ${dernier}.`,
  ligne3: (saisie, prefixe, ligne, bloc) => `${saisie}/${prefixe} (line ${ligne}) in ${bloc}`,
  reseau: (valeur) => `Network ${valeur}`,
  commePasserelle: (plusieurs, _valeur, valeur2) =>
    `${plusieurs ? `These addresses are not network addresses: they are used` : `This address is not a network address: it is used`} as the gateway: ${valeur2}.`,
  vlanCVlanDefaut: (nom) => `VLAN 1 (${nom}): it is the default VLAN of every Cisco port; avoid putting users on it.`,
  vlanVlanReservesCisco: (vlan, nom) =>
    `VLAN ${vlan} (${nom}): VLANs 1002 to 1005 are reserved by Cisco (legacy FDDI and Token Ring) and do not carry Ethernet.`,
  plagePriveeRfcReservez: (reseau, prefixe, nom) =>
    `${reseau}/${prefixe} (${nom}) is not a private range (RFC 1918): keep it for public addresses that have been assigned to you.`,
  routageTraditionnelReseauxDemandent: (nb, wan, valeur) =>
    `Traditional routing: ${nb} networks need ${nb} physical interfaces${wan ? ` (${valeur} with the WAN)` : ``}. Beyond 2 or 3 networks, move to router-on-a-stick or a layer 3 switch.`,
  lienWanAdresseFournisseur: (prefixe) =>
    `/${prefixe} WAN link: the provider’s address is unknown, so the default route is not written in the configuration.`,
  planAdressage: 'IP addressing plan',
  nom: 'Name',
  reseau2: 'Network',
  masque: 'Subnet mask',
  passerelle: 'Gateway',
  premierHote: 'First host',
  dernierHote: 'Last host',
  diffusion: 'Broadcast',
  hotes: 'Hosts',
  schemaReseau: 'network-diagram',
  laboReseauFrConfiguration: (hostname, role) => `! labo-reseau.fr: configuration of ${hostname} (${role})`,
  relireAdapterAvantAppliquer: '! Review and adapt before applying it. Paste in privileged EXEC mode (after enable).',
  descriptionWanVersInternet: ' description WAN to Internet',
  routeDefautIpRoute: '! Default route: ip route 0.0.0.0 0.0.0.0 <provider address>',
  vlanExisteOfficePeut: (vlan) => `! VLAN ${vlan}: it exists by default and cannot be renamed.`,
  portsPostesSwitchportMode: '! Host ports: switchport mode access, then switchport access vlan <number>.',
  commutateurNiveau2: 'layer 3 switch',
  vers: 'to',
  routageTraditionnel2: 'traditional routing',
  commutateurAccesRelie: (hostname) => `access switch connected to ${hostname}`,
  portRelieRouteurAdapter: '! Port connected to the router: adapt to your cabling.',
  catalystAjoutezAvantSwitchport:
    '! Catalyst 3560 or 3650: add the command switchport trunk encapsulation dot1q before switchport mode trunk.',
  adresses: 'addresses',
  hote: (plusieurs) => `host${plusieurs ? `s` : ``}`,
  reseau3: 'NETWORK',
  masque2: 'MASK',
  passerelle2: 'GATEWAY',
  adresses2: 'Addresses',
  diffusionRfc: '· no broadcast (RFC 3021)',
  diffusion2: '· Broadcast',
  interfaces: (valeur) => `${valeur} INTERFACES`,
  routeDefaut: 'Default route',
  internetRelie: (equipement, lien) => `The Internet is connected to ${equipement} through ${lien}.`,
  relieCommutateurTrunk1q: (equipement, commutateur, court) =>
    `${equipement} is connected to the switch ${commutateur} by an 802.1Q trunk on ${court}.`,
  passerelle3: (passerelle, court) => `gateway ${passerelle} on ${court}`,
  texte2: (length, _valeur, valeur2) => `${length}: ${valeur2}.`,
  sousReseaux: ['subnet', 'subnets'],
  adressesUtilisables: 'usable addresses',
  routeur: 'Router',
  commutateurL3: 'L3 switch',
  commutateur: 'Switch',
  genere: 'Generated on',
  schemaMisJour: (textContent) => `Diagram updated: ${textContent}`,
  configuration: (equipement) => `${equipement} configuration`,
  copierConfiguration: 'Copy the configuration',
  exportEchoueEssayezAutre: 'The export failed: try another format or another browser.',
  echec: 'Failed',
  telechargerPngHauteDefinition: 'Download as high-resolution PNG',
  imagePngTelechargee: 'PNG image downloaded',
  telechargerSvg: 'Download as SVG',
  fichierSvgTelecharge: 'SVG file downloaded',
  copierImage: 'Copy the image',
  imageCopiee: 'Image copied',
  lienRedessineSchemaRien: 'The link redraws this diagram; nothing is stored on a server.',
  copierLienSchema: 'Copy the diagram link',
  lienVersSchema: 'Link to this diagram',
  planAdressageMarkdown: 'IP addressing plan in Markdown',
  copierMarkdown: 'Copy as Markdown',
  planAdressageCsv: 'IP addressing plan in CSV',
  copierCsv: 'Copy as CSV',
  telechargerCsv: 'Download the CSV',
  fichierCsvTelecharge: 'CSV file downloaded',
  planVlsm: 'VLSM plan',
  sousReseauxImportes: ['subnet imported', 'subnets imported'],
  schema: 'into the diagram',
  modeles: 'Templates:',
};

/** Textes dans la langue de la page. */
export const textes = dictionnaire(fr, en);
