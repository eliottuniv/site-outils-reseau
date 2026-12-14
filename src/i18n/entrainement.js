/** Entraînement au découpage : questions, corrections, bilan, et page de l’outil. */

import { dictionnaire } from './index.js';

/** @typedef {import('./index.js').Valeur} Valeur */

const fr = {
  adresse: 'Adresse',
  masque: 'Masque',
  reseau: 'Réseau',
  diffusion: 'Diffusion',
  masqueInverse: 'Masque inversé',
  prefixe: 'Préfixe',
  oui: 'Oui',
  non: 'Non',
  bitsSoitMasque: (/** @type {Valeur} */ prefixe, /** @type {Valeur} */ masque) =>
    `/${prefixe} : ${prefixe} bits à 1, soit le masque ${masque}.`,
  masqueArreteFrontiereOctet: (/** @type {Valeur} */ valeur) =>
    `Le masque s’arrête à la frontière d’un octet : on garde les ${valeur} premiers octets de l’adresse, les suivants passent à 0.`,
  octetMasqueVautBlocs: (/** @type {Valeur} */ rang, /** @type {Valeur} */ octetMasque, /** @type {Valeur} */ taille) =>
    `Le ${rang} octet du masque vaut ${octetMasque} : les blocs y font 256 − ${octetMasque} = ${taille} adresses.`,
  blocOctetReseauVaut: (
    /** @type {Valeur} */ valeur,
    /** @type {Valeur} */ debut,
    /** @type {Valeur} */ fin,
    /** @type {Valeur} */ rang,
    /** @type {unknown} */ condition,
  ) =>
    `${valeur} est dans le bloc ${debut} à ${fin} : le ${rang} octet du réseau vaut ${debut}${condition ? `, les octets suivants passent à 0` : ``}.`,
  logiqueBitBitEntre: (/** @type {Valeur} */ reseau) =>
    `ET logique bit à bit entre l’adresse et le masque : ${reseau}.`,
  laisseBitsHoteDiffusion: (/** @type {Valeur} */ prefixe, /** @type {Valeur} */ valeur) =>
    `/${prefixe} laisse ${valeur} bits d’hôte : la diffusion les met tous à 1.`,
  masqueTombeFrontiereOctet: (/** @type {Valeur} */ valeur) =>
    `Le masque tombe sur une frontière d’octet : les ${valeur} derniers octets passent à 255.`,
  blocsOctetBlocDonc: (
    /** @type {Valeur} */ taille,
    /** @type {Valeur} */ rang,
    /** @type {Valeur} */ valeur,
    /** @type {Valeur} */ debut,
    /** @type {Valeur} */ fin,
    /** @type {unknown} */ condition,
  ) =>
    `Blocs de ${taille} dans le ${rang} octet : ${valeur} est dans le bloc ${debut} à ${fin}, donc cet octet vaut ${fin}${condition ? ` et les suivants 255` : ``}.`,
  logiqueMasqueInverse: (/** @type {Valeur} */ wildcard, /** @type {Valeur} */ diffusion) =>
    `OU logique avec le masque inversé ${wildcard} : ${diffusion}.`,
  quelleAdresseReseau: 'Quelle est l’adresse du réseau ?',
  quelleAdresseDiffusionBroadcast: 'Quelle est l’adresse de diffusion (broadcast) ?',
  quellePremiereAdresseHote: 'Quelle est la première adresse d’hôte utilisable ?',
  premierHoteSuitAdresse: (/** @type {Valeur} */ reseau, /** @type {Valeur} */ premierHote) =>
    `Le premier hôte suit l’adresse du réseau : ${reseau} + 1 = ${premierHote}.`,
  premierHote: 'Premier hôte',
  quelleDerniereAdresseHote: 'Quelle est la dernière adresse d’hôte utilisable ?',
  dernierHotePrecedeDiffusion: (/** @type {Valeur} */ diffusion, /** @type {Valeur} */ dernierHote) =>
    `Le dernier hôte précède la diffusion : ${diffusion} − 1 = ${dernierHote}.`,
  dernierHote: 'Dernier hôte',
  bitsPuisBits: (/** @type {Valeur} */ p, /** @type {Valeur} */ valeur) =>
    `/${p} : ${p} bits à 1, puis ${valeur} bits à 0.`,
  premierOctetEntierementVaut: 'Le premier octet est entièrement à 1 : il vaut 255.',
  premiersOctetsEntierementIls: (/** @type {Valeur} */ pleins) =>
    `Les ${pleins} premiers octets sont entièrement à 1 : ils valent 255.`,
  puisBitOctetSuivant: 'Puis 1 bit à 1 dans l’octet suivant : il vaut 128.',
  puisBitsOctetSuivant: (/** @type {Valeur} */ reste, /** @type {Valeur} */ valeur) =>
    `Puis ${reste} bits à 1 dans l’octet suivant : ${valeur}.`,
  masque2: (/** @type {Valeur} */ m) => `Masque : ${m}.`,
  quelMasqueDecimalPointe: 'Quel est le masque, en décimal pointé ?',
  compteBitsMasqueOctet: (/** @type {Valeur} */ comptes) =>
    `On compte les bits à 1 du masque, octet par octet : ${comptes}.`,
  totalBitsSoit: (/** @type {Valeur} */ p) => `Total : ${p} bits à 1, soit /${p}.`,
  quelPrefixeCidrMasque: 'Quel est le préfixe CIDR de ce masque ?',
  seuleAdresseDesigneHote: '/32 : une seule adresse, qui désigne un hôte unique (route hôte, interface de bouclage).',
  adressesToutesDeuxUtilisables: '/31 : 2 adresses, toutes deux utilisables (RFC 3021).',
  liaisonPointPointNi: 'Sur une liaison point à point, ni adresse réseau ni diffusion : on ne retire rien.',
  bitsHoteSoitAdresses: (/** @type {Valeur} */ p, /** @type {Valeur} */ valeur, /** @type {Valeur} */ total) =>
    `32 − ${p} = ${valeur} bits d’hôte, soit 2^${valeur} = ${total} adresses.`,
  retireAdresseReseauCelle: (/** @type {Valeur} */ total, /** @type {Valeur} */ nb) =>
    `On retire l’adresse du réseau et celle de diffusion : ${total} − 2 = ${nb}.`,
  combienAdressesHotesUtilisables: 'Combien d’adresses d’hôtes utilisables contient ce réseau ?',
  nombre: 'nombre',
  quelMasqueInverseWildcard: 'Quel est le masque inversé (wildcard) ?',
  chaqueOctetMasqueInverse: 'Chaque octet du masque inversé vaut 255 moins l’octet du masque :',
  texte: ' ; ',
  masqueInverseUtiliseAcl: (/** @type {Valeur} */ w) =>
    `Masque inversé : ${w}, utilisé par les ACL et OSPF sur les équipements Cisco.`,
  adresseAppartientReseau: (/** @type {Valeur} */ cible) => `Cette adresse appartient-elle au réseau ${cible} ?`,
  appliqueMasqueAdresse: (
    /** @type {Valeur} */ p,
    /** @type {Valeur} */ x,
    /** @type {Valeur} */ masque,
    /** @type {Valeur} */ et,
  ) => `On applique le masque /${p} à l’adresse : ${x} ET ${masque} = ${et}.`,
  resultatAdresseReseauAdresse: (/** @type {Valeur} */ cible) =>
    `Le résultat est l’adresse du réseau ${cible} : l’adresse lui appartient.`,
  resultatDiffereAdresseReseau: (/** @type {Valeur} */ reseau, /** @type {Valeur} */ et, /** @type {Valeur} */ p) =>
    `Le résultat diffère de ${reseau} : l’adresse est dans le réseau voisin ${et}/${p}.`,
  plage: (/** @type {Valeur} */ cible, /** @type {Valeur} */ reseau, /** @type {Valeur} */ valeur) =>
    `Plage de ${cible} : ${reseau} à ${valeur}.`,
  logique: 'ET logique',
  ecrivezOctetBinaireBits: 'Écrivez cet octet en binaire, sur 8 bits.',
  decomposePuissances: (/** @type {Valeur} */ v, /** @type {Valeur} */ v2) =>
    `On décompose ${v} en puissances de 2, de 128 à 1 : ${v2}.`,
  chaquePoidsPresentDonne: (/** @type {Valeur} */ chiffres) =>
    `Chaque poids présent donne un 1, les autres un 0 : ${chiffres}.`,
  vautOctetDecimal: 'Que vaut cet octet en décimal ?',
  poidsBitsGaucheDroite: (/** @type {Valeur} */ valeur) => `Poids des 8 bits, de gauche à droite : ${valeur}.`,
  additionnePoidsBits: (/** @type {Valeur} */ v, /** @type {Valeur} */ v2) =>
    `On additionne les poids des bits à 1 : ${v} = ${v2}.`,
  quelleClasseAppartientAdresse: 'À quelle classe appartient cette adresse ?',
  premierOctetVautSoit: (/** @type {Valeur} */ premier, /** @type {Valeur} */ binaire) =>
    `Le premier octet vaut ${premier}, soit ${binaire} en binaire.`,
  classePremierBitB: `Classe A : premier bit 0 (1 à 126). B : bits 10 (128 à 191). C : bits 110 (192 à 223). D : bits 1110, multicast (224 à 239). E : bits 1111, réservée (240 à 255).`,
  classesServentRoutageDepuis: 'Les classes ne servent plus au routage depuis CIDR (1993), mais restent au programme.',
  premierOctet: 'Premier octet',
  adressePriveeSensRfc: 'Cette adresse est-elle privée au sens de la RFC 1918 ?',
  rfcReserveTroisPlages:
    'La RFC 1918 réserve trois plages privées : 10.0.0.0/8, 172.16.0.0/12 (172.16.0.0 à 172.31.255.255) et 192.168.0.0/16.',
  quelMasqueDefautMasque: 'Quel est le masque par défaut (masque de classe) de cette adresse ?',
  premierOctetClasse: (/** @type {Valeur} */ premier, /** @type {Valeur} */ nom) =>
    `Premier octet ${premier} : classe ${nom}.`,
  masqueDefautClasseSoit: (/** @type {Valeur} */ nom, /** @type {Valeur} */ p, /** @type {Valeur} */ m) =>
    `Masque par défaut de la classe ${nom} : /${p}, soit ${m}.`,
  adresseReseau: 'l’adresse du réseau',
  adresseDiffusion: 'l’adresse de diffusion',
  peutAttribuerAdressePoste: 'Peut-on attribuer cette adresse à un poste ?',
  reseauDiffusion: (/** @type {Valeur} */ reseau, /** @type {Valeur} */ p, /** @type {Valeur} */ diffusion) =>
    `Réseau ${reseau}/${p}, diffusion ${diffusion}.`,
  adresseEntreCHote: (
    /** @type {Valeur} */ premier,
    /** @type {Valeur} */ dernier,
    /** @type {unknown} */ limite,
    /** @type {Valeur} */ valeur,
  ) =>
    `L’adresse est entre ${premier} et ${dernier} : c’est un hôte utilisable${limite ? `, même si son dernier octet vaut ${valeur}` : ``}.`,
  cPeutEtreAttribuee: (/** @type {Valeur} */ role) => `C’est ${role} : elle ne peut pas être attribuée à un poste.`,
  premierBit: 'le premier bit à 1',
  premiersBits: (/** @type {Valeur} */ uns) => `les ${uns} premiers bits à 1`,
  masqueSousReseauValide: 'Est-ce un masque de sous-réseau valide ?',
  bitsTousGaucheTrou: (/** @type {Valeur} */ uns) =>
    `Les bits à 1 sont tous à gauche, sans trou : c’est le masque /${uns}.`,
  masqueSuiteSuivieSuite: 'Un masque est une suite de 1 suivie d’une suite de 0, sans trou.',
  iciApresPuisNouveau: (/** @type {Valeur} */ debut) =>
    `Ici, après ${debut}, un 0 puis de nouveau un 1 : ce n’est pas un masque.`,
  aucuneRfc: 'Aucune (RFC 3021)',
  quelleAdresseDiffusionLiaison: 'Quelle est l’adresse de diffusion de cette liaison point à point ?',
  adressesToutesDeuxAttribuees: '/31 : 2 adresses, toutes deux attribuées aux extrémités de la liaison (RFC 3021).',
  niAdresseReseauNi: 'Il n’y a ni adresse réseau ni adresse de diffusion.',
  blocsAdresses: (/** @type {Valeur} */ reseau, /** @type {Valeur} */ valeur) =>
    `/30 : blocs de 4 adresses, ${reseau} à ${valeur}.`,
  diffusionDerniereHotes: (
    /** @type {Valeur} */ attendue,
    /** @type {Valeur} */ premier,
    /** @type {Valeur} */ dernier,
  ) => `La diffusion est la dernière : ${attendue} ; les hôtes sont ${premier} et ${dernier}.`,
  ecrivezAdresseSousForme: 'Écrivez cette adresse sous sa forme compressée canonique (RFC 5952).',
  formeCompressee: 'forme compressée',
  supprimeZerosTeteChaque: (/** @type {unknown} */ exemple, /** @type {Valeur} */ sansZeros) =>
    `On supprime les zéros en tête de chaque groupe${exemple ? ` : ${exemple} devient ${sansZeros}` : ``}, 0000 devient 0.`,
  formeCanoniqueMinuscules: (/** @type {Valeur} */ canonique) => `Forme canonique, en minuscules : ${canonique}.`,
  ecrivezAdresseSousForme2: 'Écrivez cette adresse sous sa forme complète : 8 groupes de 4 chiffres.',
  groupesChiffres: '8 groupes de 4 chiffres',
  adresseMontreGroupesRemplace: (/** @type {Valeur} */ visibles, /** @type {Valeur} */ valeur) =>
    `L’adresse montre ${visibles} groupes : « :: » en remplace ${valeur}, tous nuls (0000).`,
  adresseMontreDejaGroupes: 'L’adresse montre déjà ses 8 groupes.',
  chaqueGroupeCompleteChiffres: 'Chaque groupe est complété à 4 chiffres par des zéros en tête.',
  formeComplete: (/** @type {Valeur} */ valeur) => `Forme complète : ${valeur}.`,
  quelPrefixeReseauAdresse: 'Quel est le préfixe réseau de cette adresse ?',
  adresseLongueur: 'adresse/longueur',
  bitsSoitChiffresHexadecimaux: (/** @type {Valeur} */ p, /** @type {Valeur} */ valeur) =>
    `/${p} : ${p} bits, soit ${valeur} chiffres hexadécimaux (un chiffre = 4 bits) à garder ; les suivants passent à 0.`,
  multipleGardeExactementGroupes: (/** @type {Valeur} */ p, /** @type {Valeur} */ groupesEntiers) =>
    `${p} est un multiple de 16 : on garde exactement ${groupesEntiers} groupes.`,
  gardeGroupesEntiersPuis: (
    /** @type {Valeur} */ groupesEntiers,
    /** @type {Valeur} */ valeur,
    /** @type {unknown} */ condition,
    /** @type {Valeur} */ groupesEntiers2,
  ) =>
    `On garde ${groupesEntiers} groupes entiers, puis ${valeur} chiffre${condition ? `s` : ``} du ${groupesEntiers2} groupe.`,
  prefixe2: (/** @type {Valeur} */ attendu) => `Préfixe : ${attendu}.`,
  combienSousReseauxPeut: 'Combien de sous-réseaux /64 peut-on créer dans ce préfixe ?',
  nombre2: 'nombre ou 2^n',
  bitsServentNumeroterSous: (/** @type {Valeur} */ p, /** @type {Valeur} */ valeur) =>
    `64 − ${p} = ${valeur} bits servent à numéroter les sous-réseaux /64.`,
  sousReseaux: (/** @type {Valeur} */ valeur, /** @type {Valeur} */ nb) => `2^${valeur} = ${nb} sous-réseaux.`,
  quelTypeAdresseIpv6: 'De quel type est cette adresse IPv6 ?',
  bonneAdresseMaisRfc: (/** @type {Valeur} */ canonique) =>
    `Bonne adresse, mais la RFC 5952 impose les minuscules : ${canonique}.`,
  bonneAdresseMaisZeros: (/** @type {Valeur} */ canonique) =>
    `Bonne adresse, mais les zéros en tête de chaque groupe doivent disparaître : ${canonique}.`,
  bonneAdresseMaisLongue: (/** @type {Valeur} */ canonique) =>
    `Bonne adresse, mais la plus longue suite de groupes nuls doit être remplacée par « :: » : ${canonique}.`,
  remplaceJamaisSeulGroupe: (/** @type {Valeur} */ canonique) =>
    `« :: » ne remplace jamais un seul groupe nul : écrivez 0. Forme canonique : ${canonique}.`,
  doitRemplacerLongueSuite: (/** @type {Valeur} */ canonique) =>
    `« :: » doit remplacer la plus longue suite de groupes nuls : ${canonique}.`,
  longueurEgaleRemplacePremiere: (/** @type {Valeur} */ canonique) =>
    `À longueur égale, « :: » remplace la première suite de groupes nuls : ${canonique}.`,
  aucuneReponse: 'Aucune réponse.',
  questionDemandeMasqueDecimal: 'La question demande le masque en décimal pointé, par exemple 255.255.240.0.',
  formatAttenduPrefixeExemple: 'Format attendu : un préfixe, par exemple /20.',
  formatAttenduNombreEntier: 'Format attendu : un nombre entier, par exemple 62 ou 2^16.',
  ecrivezUniquement: 'Écrivez uniquement des 0 et des 1.',
  bonneValeurMaisFaut: (/** @type {Valeur} */ length) =>
    `Bonne valeur, mais il faut ${length} bits, zéros de tête compris.`,
  adresseIpv6Valide: 'Ce n’est pas une adresse IPv6 valide.',
  bonneAdresseMaisSous: 'Bonne adresse, mais pas sous sa forme complète : 8 groupes de 4 chiffres.',
  longueurPrefixeChange: (/** @type {Valeur} */ longueurAttendue) =>
    `La longueur du préfixe ne change pas : /${longueurAttendue}.`,
  cAdresseDonneeBits: 'C’est l’adresse donnée : les bits après le préfixe doivent passer à 0.',
  formatAttenduAdresseIpv6: 'Format attendu : une adresse IPv6, avec ou sans /longueur.',
  fautePassezNiveauSuperieur: 'Sans faute ! Passez au niveau supérieur, ou défiez quelqu’un sur cette série.',
  tresBonScoreRelisez: 'Très bon score : relisez les corrections des questions manquées.',
  bonneBaseReprenezCorrections: 'Bonne base : reprenez les corrections, puis tentez une nouvelle série.',
  relisezGuideNotationCidr: 'Relisez le guide sur la notation CIDR, puis retentez votre chance.',
  defiReseauNiveau: (/** @type {Valeur} */ niveau) => `🧠 Défi réseau · niveau ${niveau}`,
  score: (/** @type {Valeur} */ score, /** @type {Valeur} */ length, /** @type {Valeur} */ temps) =>
    `Score : ${score}/${length} en ${temps}`,
  vousBattreScoreMeme: (/** @type {Valeur} */ lien) => `À vous de battre ce score, même série : ${lien}`,
  bonnesReponses: ['bonne réponse', 'bonnes réponses'],
  question: (/** @type {Valeur} */ valeur, /** @type {Valeur} */ NB_QUESTIONS, /** @type {Valeur} */ niveau) =>
    `Question ${valeur} sur ${NB_QUESTIONS} · ${niveau}`,
  saisissezReponseAffichezCorrection: 'Saisissez une réponse, ou affichez la correction.',
  voirMonScore: 'Voir mon score',
  questionSuivante: 'Question suivante',
  bonneReponse: 'Bonne réponse !',
  reponseEtait: 'La réponse était ',
  toutFaitReponseEtait: 'Pas tout à fait. La réponse était ',
  deuxPoints: 'deux-points',
  niveauSerie: (/** @type {Valeur} */ niveau, /** @type {Valeur} */ code) => `Niveau ${niveau} · série ${code}`,
  texte2: 'en',
  juste: 'Juste',
  faux: 'Faux',
  reponse: 'Votre réponse : ',
  aucune: 'aucune',
  reponse2: ' · réponse : ',
  serieTerminee: (/** @type {Valeur} */ score, /** @type {Valeur} */ NB_QUESTIONS, /** @type {Valeur} */ duree) =>
    `Série terminée : ${score} sur ${NB_QUESTIONS}, en ${duree}.`,
  commencerSerie: 'Commencer la série',
  texteScore: 'le texte du score',
  copierTexteScore: 'Copier le texte du score',
  lienDefi: 'le lien du défi',
  copierLienDefi: 'Copier le lien du défi',
  partager: 'Partager…',
  defiRecuSerieNiveau: (/** @type {Valeur} */ code, /** @type {Valeur} */ niveau, /** @type {Valeur} */ NB_QUESTIONS) =>
    `Défi reçu : la série ${code}, niveau ${niveau}. Vous aurez les mêmes ${NB_QUESTIONS} questions que la personne qui vous a envoyé ce lien : à vous de faire mieux !`,
  releverDefi: 'Relever le défi',
  precisionsPrivee: /** @type {Record<string, string>} */ ({
    'hors-172': '172.16.0.0/12 va de 172.16.0.0 à 172.31.255.255 : cette adresse est juste à côté, donc publique.',
    'hors-192': '192.168.0.0/16 ne couvre que les adresses qui commencent par 192.168 : celle-ci est publique.',
    cgnat:
      '100.64.0.0/10 est l’espace partagé des opérateurs (CGNAT, RFC 6598) : non routé sur Internet, mais pas privé au sens de la RFC 1918.',
    apipa: '169.254.0.0/16 est le lien local (APIPA), attribué faute de DHCP : ce n’est pas une plage de la RFC 1918.',
    publique: 'Elle n’entre dans aucune des trois plages : c’est une adresse publique.',
  }),
  precisionPriveeDefaut: 'L’adresse est dans l’une de ces plages : elle est privée.',
  reglesCompression: {
    une: 'La suite de groupes nuls est remplacée par « :: », une seule fois par adresse.',
    longue: 'Deux suites de groupes nuls : « :: » remplace la plus longue, l’autre s’écrit 0:0.',
    egales: 'Deux suites de même longueur : « :: » remplace la première (RFC 5952), l’autre s’écrit 0:0.',
    isole: 'Un groupe nul isolé ne se remplace pas par « :: » : il s’écrit simplement 0.',
  },
  usagesPrefixe: /** @type {Record<number, string>} */ ({
    48: 'Un /48 est l’attribution classique d’un site d’entreprise.',
    56: 'Un /56 est souvent attribué à un abonné particulier.',
  }),
  usagePrefixeDefaut: 'Chaque /64 contient lui-même 2^64 adresses.',
  explicationsTypeIPv6: /** @type {Record<string, string>} */ ({
    lien: 'fe80::/10 : lien local. Chaque interface IPv6 en possède une ; elle n’est jamais routée.',
    ula: 'fc00::/7, en pratique fd00::/8 : adresses locales uniques (ULA), l’équivalent des plages privées.',
    multicast: 'ff00::/8 : multicast. IPv6 n’a pas de diffusion : ff02::1 joint tous les nœuds du lien.',
    global: '2000::/3 : unicast global, routable sur Internet.',
    bouclage: '::1 : l’adresse de bouclage, comme 127.0.0.1 en IPv4.',
    documentation: '2001:db8::/32 : réservée à la documentation et aux exemples (RFC 3849).',
  }),
  niveaux: { debutant: 'Débutant', intermediaire: 'Intermédiaire', examen: 'Examen R&T' },
};

/** @type {typeof fr} */
const en = {
  adresse: 'Address',
  masque: 'Mask',
  reseau: 'Network',
  diffusion: 'Broadcast',
  masqueInverse: 'Wildcard mask',
  prefixe: 'Prefix',
  oui: 'Yes',
  non: 'No',
  bitsSoitMasque: (prefixe, masque) => `/${prefixe}: ${prefixe} bits set to 1, that is the mask ${masque}.`,
  masqueArreteFrontiereOctet: (valeur) =>
    `The mask stops on an octet boundary: keep the first ${valeur} octets of the address, the next ones become 0.`,
  octetMasqueVautBlocs: (rang, octetMasque, taille) =>
    `The ${rang} octet of the mask is ${octetMasque}: blocks there are 256 − ${octetMasque} = ${taille} addresses.`,
  blocOctetReseauVaut: (valeur, debut, fin, rang, condition) =>
    `${valeur} is in the block ${debut} to ${fin}: the ${rang} octet of the network is ${debut}${condition ? `, the next octets become 0` : ``}.`,
  logiqueBitBitEntre: (reseau) => `Bitwise logical AND between the address and the mask: ${reseau}.`,
  laisseBitsHoteDiffusion: (prefixe, valeur) =>
    `/${prefixe} leaves ${valeur} host bits: the broadcast address sets them all to 1.`,
  masqueTombeFrontiereOctet: (valeur) => `The mask falls on an octet boundary: the last ${valeur} octets become 255.`,
  blocsOctetBlocDonc: (taille, rang, valeur, debut, fin, condition) =>
    `Blocks of ${taille} in the ${rang} octet: ${valeur} is in the block ${debut} to ${fin}, so this octet is ${fin}${condition ? ` and the next ones 255` : ``}.`,
  logiqueMasqueInverse: (wildcard, diffusion) => `Logical OR with the wildcard mask ${wildcard}: ${diffusion}.`,
  quelleAdresseReseau: 'What is the network address?',
  quelleAdresseDiffusionBroadcast: 'What is the broadcast address?',
  quellePremiereAdresseHote: 'What is the first usable host address?',
  premierHoteSuitAdresse: (reseau, premierHote) =>
    `The first host follows the network address: ${reseau} + 1 = ${premierHote}.`,
  premierHote: 'First host',
  quelleDerniereAdresseHote: 'What is the last usable host address?',
  dernierHotePrecedeDiffusion: (diffusion, dernierHote) =>
    `The last host comes just before the broadcast address: ${diffusion} − 1 = ${dernierHote}.`,
  dernierHote: 'Last host',
  bitsPuisBits: (p, valeur) => `/${p}: ${p} bits set to 1, then ${valeur} bits set to 0.`,
  premierOctetEntierementVaut: 'The first octet is all ones: it is 255.',
  premiersOctetsEntierementIls: (pleins) => `The first ${pleins} octets are all ones: they are 255.`,
  puisBitOctetSuivant: 'Then 1 bit set to 1 in the next octet: it is 128.',
  puisBitsOctetSuivant: (reste, valeur) => `Then ${reste} bits set to 1 in the next octet: ${valeur}.`,
  masque2: (m) => `Mask: ${m}.`,
  quelMasqueDecimalPointe: 'What is the subnet mask, in dotted decimal?',
  compteBitsMasqueOctet: (comptes) => `Count the bits set to 1 in the mask, octet by octet: ${comptes}.`,
  totalBitsSoit: (p) => `Total: ${p} bits set to 1, that is /${p}.`,
  quelPrefixeCidrMasque: 'What is the CIDR prefix of this mask?',
  seuleAdresseDesigneHote: '/32: a single address, which identifies one host (host route, loopback interface).',
  adressesToutesDeuxUtilisables: '/31: 2 addresses, both usable (RFC 3021).',
  liaisonPointPointNi: 'On a point-to-point link there is no network or broadcast address: nothing is subtracted.',
  bitsHoteSoitAdresses: (p, valeur, total) =>
    `32 − ${p} = ${valeur} host bits, that is 2^${valeur} = ${total} addresses.`,
  retireAdresseReseauCelle: (total, nb) => `Subtract the network and broadcast addresses: ${total} − 2 = ${nb}.`,
  combienAdressesHotesUtilisables: 'How many usable host addresses does this network contain?',
  nombre: 'number',
  quelMasqueInverseWildcard: 'What is the wildcard mask?',
  chaqueOctetMasqueInverse: 'Each octet of the wildcard mask is 255 minus the octet of the subnet mask:',
  texte: '; ',
  masqueInverseUtiliseAcl: (w) => `Wildcard mask: ${w}, used by ACLs and OSPF on Cisco devices.`,
  adresseAppartientReseau: (cible) => `Does this address belong to the network ${cible}?`,
  appliqueMasqueAdresse: (p, x, masque, et) => `Apply the /${p} mask to the address: ${x} AND ${masque} = ${et}.`,
  resultatAdresseReseauAdresse: (cible) => `The result is the network address of ${cible}: the address belongs to it.`,
  resultatDiffereAdresseReseau: (reseau, et, p) =>
    `The result differs from ${reseau}: the address is in the neighbouring network ${et}/${p}.`,
  plage: (cible, reseau, valeur) => `Range of ${cible}: ${reseau} to ${valeur}.`,
  logique: 'Logical AND',
  ecrivezOctetBinaireBits: 'Write this octet in binary, on 8 bits.',
  decomposePuissances: (v, v2) => `Break ${v} down into powers of 2, from 128 to 1: ${v2}.`,
  chaquePoidsPresentDonne: (chiffres) => `Each weight used gives a 1, the others a 0: ${chiffres}.`,
  vautOctetDecimal: 'What is this octet in decimal?',
  poidsBitsGaucheDroite: (valeur) => `Weights of the 8 bits, from left to right: ${valeur}.`,
  additionnePoidsBits: (v, v2) => `Add up the weights of the bits set to 1: ${v} = ${v2}.`,
  quelleClasseAppartientAdresse: 'Which class does this address belong to?',
  premierOctetVautSoit: (premier, binaire) => `The first octet is ${premier}, that is ${binaire} in binary.`,
  classePremierBitB: `Class A: first bit 0 (1 to 126). B: bits 10 (128 to 191). C: bits 110 (192 to 223). D: bits 1110, multicast (224 to 239). E: bits 1111, reserved (240 to 255).`,
  classesServentRoutageDepuis: 'Classes have not been used for routing since CIDR (1993), but they are still taught.',
  premierOctet: 'First octet',
  adressePriveeSensRfc: 'Is this address private in the RFC 1918 sense?',
  rfcReserveTroisPlages:
    'RFC 1918 reserves three private ranges: 10.0.0.0/8, 172.16.0.0/12 (172.16.0.0 to 172.31.255.255) and 192.168.0.0/16.',
  quelMasqueDefautMasque: 'What is the default (classful) mask of this address?',
  premierOctetClasse: (premier, nom) => `First octet ${premier}: class ${nom}.`,
  masqueDefautClasseSoit: (nom, p, m) => `Default mask of class ${nom}: /${p}, that is ${m}.`,
  adresseReseau: 'the network address',
  adresseDiffusion: 'the broadcast address',
  peutAttribuerAdressePoste: 'Can this address be assigned to a host?',
  reseauDiffusion: (reseau, p, diffusion) => `Network ${reseau}/${p}, broadcast ${diffusion}.`,
  adresseEntreCHote: (premier, dernier, limite, valeur) =>
    `The address is between ${premier} and ${dernier}: it is a usable host${limite ? `, even though its last octet is ${valeur}` : ``}.`,
  cPeutEtreAttribuee: (role) => `It is ${role}: it cannot be assigned to a host.`,
  premierBit: 'the first bit set to 1',
  premiersBits: (uns) => `the first ${uns} bits set to 1`,
  masqueSousReseauValide: 'Is this a valid subnet mask?',
  bitsTousGaucheTrou: (uns) => `The bits set to 1 are all on the left, with no gap: it is the /${uns} mask.`,
  masqueSuiteSuivieSuite: 'A mask is a run of 1s followed by a run of 0s, with no gap.',
  iciApresPuisNouveau: (debut) => `Here, after ${debut}, a 0 and then a 1 again: it is not a mask.`,
  aucuneRfc: 'None (RFC 3021)',
  quelleAdresseDiffusionLiaison: 'What is the broadcast address of this point-to-point link?',
  adressesToutesDeuxAttribuees: '/31: 2 addresses, both assigned to the ends of the link (RFC 3021).',
  niAdresseReseauNi: 'There is neither a network nor a broadcast address.',
  blocsAdresses: (reseau, valeur) => `/30: blocks of 4 addresses, ${reseau} to ${valeur}.`,
  diffusionDerniereHotes: (attendue, premier, dernier) =>
    `The broadcast address is the last one: ${attendue}; the hosts are ${premier} and ${dernier}.`,
  ecrivezAdresseSousForme: 'Write this address in its canonical compressed form (RFC 5952).',
  formeCompressee: 'compressed form',
  supprimeZerosTeteChaque: (exemple, sansZeros) =>
    `Remove the leading zeros of each group${exemple ? `: ${exemple} becomes ${sansZeros}` : ``}, 0000 becomes 0.`,
  formeCanoniqueMinuscules: (canonique) => `Canonical form, in lowercase: ${canonique}.`,
  ecrivezAdresseSousForme2: 'Write this address in its full form: 8 groups of 4 digits.',
  groupesChiffres: '8 groups of 4 digits',
  adresseMontreGroupesRemplace: (visibles, valeur) =>
    `The address shows ${visibles} groups: “::” stands for ${valeur}, all zero (0000).`,
  adresseMontreDejaGroupes: 'The address already shows its 8 groups.',
  chaqueGroupeCompleteChiffres: 'Each group is padded to 4 digits with leading zeros.',
  formeComplete: (valeur) => `Full form: ${valeur}.`,
  quelPrefixeReseauAdresse: 'What is the network prefix of this address?',
  adresseLongueur: 'address/length',
  bitsSoitChiffresHexadecimaux: (p, valeur) =>
    `/${p}: ${p} bits, that is ${valeur} hexadecimal digits (one digit = 4 bits) to keep; the next ones become 0.`,
  multipleGardeExactementGroupes: (p, groupesEntiers) =>
    `${p} is a multiple of 16: keep exactly ${groupesEntiers} groups.`,
  gardeGroupesEntiersPuis: (groupesEntiers, valeur, condition, groupesEntiers2) =>
    `Keep ${groupesEntiers} whole groups, then ${valeur} digit${condition ? `s` : ``} of the ${groupesEntiers2} group.`,
  prefixe2: (attendu) => `Prefix: ${attendu}.`,
  combienSousReseauxPeut: 'How many /64 subnets can be created in this prefix?',
  nombre2: 'number or 2^n',
  bitsServentNumeroterSous: (p, valeur) => `64 − ${p} = ${valeur} bits are used to number the /64 subnets.`,
  sousReseaux: (valeur, nb) => `2^${valeur} = ${nb} subnets.`,
  quelTypeAdresseIpv6: 'What type of IPv6 address is this?',
  bonneAdresseMaisRfc: (canonique) => `Right address, but RFC 5952 requires lowercase: ${canonique}.`,
  bonneAdresseMaisZeros: (canonique) =>
    `Right address, but the leading zeros of each group must be removed: ${canonique}.`,
  bonneAdresseMaisLongue: (canonique) =>
    `Right address, but the longest run of zero groups must be replaced by “::”: ${canonique}.`,
  remplaceJamaisSeulGroupe: (canonique) =>
    `“::” never replaces a single zero group: write 0. Canonical form: ${canonique}.`,
  doitRemplacerLongueSuite: (canonique) => `“::” must replace the longest run of zero groups: ${canonique}.`,
  longueurEgaleRemplacePremiere: (canonique) =>
    `When runs are the same length, “::” replaces the first one: ${canonique}.`,
  aucuneReponse: 'No answer.',
  questionDemandeMasqueDecimal: 'The question asks for the mask in dotted decimal, for example 255.255.240.0.',
  formatAttenduPrefixeExemple: 'Expected format: a prefix, for example /20.',
  formatAttenduNombreEntier: 'Expected format: a whole number, for example 62 or 2^16.',
  ecrivezUniquement: 'Write only 0s and 1s.',
  bonneValeurMaisFaut: (length) => `Right value, but ${length} bits are needed, leading zeros included.`,
  adresseIpv6Valide: 'This is not a valid IPv6 address.',
  bonneAdresseMaisSous: 'Right address, but not in its full form: 8 groups of 4 digits.',
  longueurPrefixeChange: (longueurAttendue) => `The prefix length does not change: /${longueurAttendue}.`,
  cAdresseDonneeBits: 'That is the address given: the bits after the prefix must become 0.',
  formatAttenduAdresseIpv6: 'Expected format: an IPv6 address, with or without /length.',
  fautePassezNiveauSuperieur: 'Perfect score! Move up a level, or challenge someone on this series.',
  tresBonScoreRelisez: 'Great score: read the corrections of the questions you missed.',
  bonneBaseReprenezCorrections: 'Good basis: go over the corrections, then try a new series.',
  relisezGuideNotationCidr: 'Read the guide on CIDR notation again, then try your luck once more.',
  defiReseauNiveau: (niveau) => `🧠 Subnetting challenge · ${niveau} level`,
  score: (score, length, temps) => `Score: ${score}/${length} in ${temps}`,
  vousBattreScoreMeme: (lien) => `Your turn to beat this score, same series: ${lien}`,
  bonnesReponses: ['correct answer', 'correct answers'],
  question: (valeur, NB_QUESTIONS, niveau) => `Question ${valeur} of ${NB_QUESTIONS} · ${niveau}`,
  saisissezReponseAffichezCorrection: 'Type an answer, or show the correction.',
  voirMonScore: 'See my score',
  questionSuivante: 'Next question',
  bonneReponse: 'Correct!',
  reponseEtait: 'The answer was ',
  toutFaitReponseEtait: 'Not quite. The answer was ',
  deuxPoints: 'colon',
  niveauSerie: (niveau, code) => `${niveau} level · series ${code}`,
  texte2: 'in',
  juste: 'Right',
  faux: 'Wrong',
  reponse: 'Your answer: ',
  aucune: 'none',
  reponse2: ' · answer: ',
  serieTerminee: (score, NB_QUESTIONS, duree) => `Series complete: ${score} out of ${NB_QUESTIONS}, in ${duree}.`,
  commencerSerie: 'Start the series',
  texteScore: 'the score text',
  copierTexteScore: 'Copy the score text',
  lienDefi: 'the challenge link',
  copierLienDefi: 'Copy the challenge link',
  partager: 'Share…',
  defiRecuSerieNiveau: (code, niveau, NB_QUESTIONS) =>
    `Challenge received: series ${code}, ${niveau} level. You will get the same ${NB_QUESTIONS} questions as the person who sent you this link: try to beat their score!`,
  releverDefi: 'Take the challenge',
  precisionsPrivee: {
    'hors-172': '172.16.0.0/12 runs from 172.16.0.0 to 172.31.255.255: this address is just outside, so it is public.',
    'hors-192': '192.168.0.0/16 only covers addresses that start with 192.168: this one is public.',
    cgnat:
      '100.64.0.0/10 is the carriers’ shared address space (CGNAT, RFC 6598): not routed on the Internet, but not private in the RFC 1918 sense.',
    apipa: '169.254.0.0/16 is link-local (APIPA), assigned when there is no DHCP: it is not an RFC 1918 range.',
    publique: 'It falls in none of the three ranges: it is a public address.',
  },
  precisionPriveeDefaut: 'The address is in one of these ranges: it is private.',
  reglesCompression: {
    une: 'The run of zero groups is replaced by “::”, only once per address.',
    longue: 'Two runs of zero groups: “::” replaces the longest one, the other is written 0:0.',
    egales: 'Two runs of the same length: “::” replaces the first one (RFC 5952), the other is written 0:0.',
    isole: 'A single zero group is not replaced by “::”: it is simply written 0.',
  },
  usagesPrefixe: {
    48: 'A /48 is the typical assignment for a company site.',
    56: 'A /56 is often assigned to a home customer.',
  },
  usagePrefixeDefaut: 'Each /64 itself contains 2^64 addresses.',
  explicationsTypeIPv6: {
    lien: 'fe80::/10: link-local. Every IPv6 interface has one; it is never routed.',
    ula: 'fc00::/7, in practice fd00::/8: unique local addresses (ULA), the equivalent of private ranges.',
    multicast: 'ff00::/8: multicast. IPv6 has no broadcast: ff02::1 reaches every node on the link.',
    global: '2000::/3: global unicast, routable on the Internet.',
    bouclage: '::1: the loopback address, like 127.0.0.1 in IPv4.',
    documentation: '2001:db8::/32: reserved for documentation and examples (RFC 3849).',
  },
  niveaux: { debutant: 'Beginner', intermediaire: 'Intermediate', examen: 'Exam' },
};

/** Textes dans la langue de la page. */
export const textes = dictionnaire(fr, en);
