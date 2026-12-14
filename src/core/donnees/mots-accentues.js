/**
 * Mots français courants qui s'écrivent avec un accent ou une ligature (château, éléphant, cœur…) :
 * 528 mots, absents de la liste de génération (mots-francais.js), qui ne garde que des mots sans accent
 * dans leur orthographe correcte.
 *
 * Cette liste ne sert qu'au testeur de mots de passe : un attaquant essaie aussi ces mots, avec ou
 * sans leurs accents (« château » comme « chateau »). Elle n'est jamais utilisée pour générer.
 */

/** @type {readonly string[]} */
export const MOTS_ACCENTUES = Object.freeze(
  [
    'abîme accélérer accès achète activité adorée aéroport agréable aidé aimée aîné allée allégé allumé',
    'ambiguë amitié ancêtre année août apéritif appétit après araignée arène arête arrêt arrivée asséché',
    'athlète atmosphère attaché avancée avènement aventurière avérée bâiller bâton bébé bénédiction',
    'bénévole bergère bête bêtise bibliothèque bientôt bière blessé bleuâtre bœuf boîte bouchée',
    'boulangère bousculé brûlé brûlure bûche bûcheron câble café caféine calèche caméléon caméra canapé',
    'carré carrière cédille cèdre célèbre céleri célibataire cérémonie chaîne champêtre chanté château',
    'chaussée chêne chère chéri chevêche chèvre chômage chorégraphie cinéma clairière clôture cœur',
    'cohérent colère comédie comète commerçant complète complicité conférence congé congélateur connaître',
    'côte côtelette couché créature crème crêpe crête crevé cristallisé croûte cuillère cuisinière curé',
    'début décembre déception décision décor découverte défense défi dégât déjà déjeuner délice démarche',
    'démon départ dépêche député dérive désert désir désordre dessiné détail détective détour dévoué',
    'diadème dictée différence dîner diplômé discrète dorée douzième drapé drôle dûment durée échange',
    'échappé écharpe échec échelle échiquier éclair éclat école économie écorce écran écriture écrivain',
    'écureuil édifice éducation égal église élan électricité élégant éléphant élève éloge émeraude',
    'émotion empêché énergie énigme énorme épaule épée épicerie épine épisode époque épreuve équilibre',
    'équipe érable espèce espérance étable étage étagère étain étape état éteint étendue éternel étoile',
    'étonné étrange être étude événement éventail évidence évier évolution exercé exposé extrême façade',
    'facétie fâché fâcheux façon faïence fenêtre férié fermière ferré fête feuillée fève février fidèle',
    'fièvre fiévreux figé filé flânerie flèche forêt forgé fraîche fraîcheur frégate frère frisé frôlé',
    'fumée gaîté garçon gâté gâteau gelée général genêt génial génie géographie géométrie gérant gîte',
    'glaçon glaïeul goûté goûter grâce grêle grève grillé guépard guêpe guérir guérison hâte hélice',
    'hélicoptère héron héros hêtre hiéroglyphe hôpital hôte hôtel huître humanité humidité hyène idéal',
    'idée illustré îlot imité impôt inédit inquiète intérêt intérieur invité jambière jardinière jeté',
    'jetée jouée journée jubilé juré kératine kilomètre lâche laitière lèvre lézard liberté lièvre',
    'limonadière littéraire livrée lumière lycée mâchoire magnétique maïs maître maîtresse majesté',
    'malléable manège marée mariée matière matinée mécanique médaille médecin méduse mélange mélèze',
    'mélodie mémoire ménage mère mésange métal météo métier mètre meunière minéral misère modèle moitié',
    'montée mosaïque mosquée mûre musée mystère naïf naïve nausée nécessaire nèfle névé niché noël',
    'nouveauté nuée numéro océan odyssée œil œillet œuf œuvre opéra orchidée orfèvre ôter outré ouvrière',
    'palmé panthère papetière pâquerette pâques parachuté paré parfumé passé pâte pâtisserie pêche',
    'pêcheur pédale pèlerin pépin pépite perché père périple pétale pétanque pétillant pétrole peuplé',
    'phénomène piège piété piéton pinède piqué planète plâtre plénitude pliée poêle poème poésie poète',
    'pompé portée poupée précieux préféré première présent prêt prière primevère problème procédé progrès',
    'prophète prospère puéril quête quêteur râteau rayé réalité réception récif récit récolte réflexion',
    'régal régime région règle rêve réveil rêverie revêtu rêveur révolte rhétorique rivière rôle rosée',
    'rôti rouée ruée sécurité séjour sélection sénat séquence série sérieux sévère siècle siège sifflé',
    'silène sirène société sœur soirée sorcière soupçon sphère stéréo stratège sûreté système tâche télé',
    'téléphone télévision témoin température tempête ténèbres tête théâtre théière tiède tôle tolérée',
    'traîneau tranchée trapèze trèfle trésor trêve triché trône trophée trouvé université usée utilité',
    'vallée vélo vélodrome vérité verrière vertèbre vêtement vétéran vidéo vipère virée vœu',
    'volière voûte vrillé zèbre zélé zénith zéro',
  ]
    .join(' ')
    .split(' '),
);
