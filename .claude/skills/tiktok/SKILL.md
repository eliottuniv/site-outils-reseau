---
name: tiktok
description: Vidéos TikTok de labo-reseau.fr (studio Remotion ../tiktok-labo-reseau) : nouvelle vidéo, choix du gabarit (TikTok, TikTokViral, TikTokClair), et mode « variantes » qui décline un scénario qui a bien marché en trois versions (nouvelle accroche, nouvel angle pédagogique, problème et solution inversés). À utiliser pour toute demande de vidéo TikTok ou de variantes d'une vidéo.
---

# Vidéos TikTok

Les règles générales sont dans la section « Génération TikTok » du `CLAUDE.md` du site : chiffres calculés avec
`src/core/`, voix edge-tts, zones sûres, envoi sur le téléphone, jamais de publication. Les commandes se lancent
dans `../tiktok-labo-reseau` (fichiers décrits dans son `README.md`).

## Gabarits

- `TikTok` (par défaut) : thème sombre du site, scène `blocs` (capacité d'un préfixe) ou `lignes`.
- `TikTokViral` : défi chronométré `defi-ipv6`, sous-titres dynamiques, effets sonores.
- `TikTokClair` : fond crème `#F7F5F0`, fenêtres façon macOS, accroche surlignée, sons discrets. Scène
  `{ type: 'clair', etapes }`, chaque étape avec `id` (clé de son repère), `role` (`probleme`, `explication`,
  `solution`) et `etiquette` facultative (pastille colorée selon le rôle) :
  - `cartes` : cartes pastel (`ton` : orange, bleu, vert, violet, jaune, rouge), valeur en chasse fixe ;
  - `terminal` : les `commande` se tapent, les `sortie`, `erreur` et `succes` apparaissent (commandes réelles, sortie
    exacte) ;
  - `coches` : coche verte animée si `ok`, croix rouge et texte barré sinon.

  Un élément peut avoir un `repere` (mot de la voix off) ; sinon il suit le précédent. Le texte entre accents graves
  passe en chasse fixe. Capture du site en thème clair : `interface.theme: 'clair'`. Modèle :
  `videos/clair-hex-ipv6.mjs`, qui exporte aussi ses valeurs (`calculs`) pour les variantes.

Tout scénario indique `finAccroche`, le dernier mot de l'accroche parlée : `generer.mjs` refuse la vidéo s'il finit
après 3 s et avertit au-delà de 2 s.

## Accroche, légende et couverture (toutes les vidéos)
- **Accroche dans les 2 premières secondes** : le texte d'accroche est à l'écran dès la première image et la phrase dite
  finit avant 2 s (`finAccroche`). Une seule idée, concrète : chiffre piège, erreur montrée comme juste, défi, POV,
  conséquence (« ton TP est faux »). Pas d'introduction, pas de « Salut », pas de nom de site.
- **Légende** : `publication.description` finit par une question courte (80 caractères au plus) qui appelle un
  commentaire (« Tu aurais pris quel préfixe ? », « Which one would you compress? »). `node scripts/file-tiktok.mjs` et
  `scripts/variantes.mjs` la refusent sans question. Les hashtags restent dans `publication.hashtags`, sans `#` dans la
  description : `publier-tiktok.mjs` les tape un à un pour qu'ils soient actifs.
- **Couverture** : l'image à 1,5 s (titre surligné affiché) ; `couverture: <secondes>` dans le scénario pour une autre.

## Types [VUE] et [SITE] (alternance stricte)
Chaque ligne de `file-tiktok.txt` porte une étiquette ; dans chaque langue, les routines et `--lot` alternent une
vidéo [VUE] et une vidéo [SITE] (`scripts/file-tiktok.mjs`). L'étiquette doit correspondre au contenu :
- **[VUE]** : faire des vues sur le thème réseau, sans le site. Piège CCNA, défi chrono, anecdote de panne réelle et
  vérifiable (boucle de commutation, DHCP en double, MTU, câble croisé…). Pas de champ `interface` (aucune capture), et
  « labo-reseau » n'apparaît ni dans la narration, ni dans la description, ni dans `cta` (par exemple
  `cta: { titre: 'Abonne-toi', sousTitre: 'Un piège réseau par jour' }`). Gabarits `TikTokViral` ou `TikTokClair`.
- **[SITE]** : montre un calculateur de labo-reseau.fr (champ `interface` avec un lien pré-rempli), appel à l'action
  vers le site.
Une variante garde le type de son scénario source. Après une modification de la file, lancer
`node scripts/file-tiktok.mjs` : il signale étiquette contraire au contenu, question manquante, doublon et alternance
rompue (manque de vidéos d'un type dans une langue).

## Mode « variantes »

Usage : `/tiktok variantes videos/<id>.mjs`, pour un scénario qui a bien marché. Chaque variante ne change qu'une chose,
pour savoir ce qui a fait la différence.

1. Lire le scénario source, ses chiffres, ses repères et sa `publication`. Les variantes importent le scénario
   (`import base, { calculs } from './<id>.mjs'`) ; un chiffre nouveau se calcule avec `src/core/`, jamais de tête.
2. Écrire trois fichiers dans `videos/`, chacun `export default { ...base, id, sortie, variante, finAccroche, … }`
   avec `id` et `sortie` égaux à `<id>--<variante>` :
   - `<id>--accroche.mjs` : seule l'accroche change, texte affiché et première phrase dite, finie avant 3 s. Même
     composition, même scène ; la suite de la narration est celle du source (adapter les repères si un mot clé
     apparaît désormais dans l'accroche). Formules : conséquence concrète (« Deux étages, un même réseau ? »), erreur
     montrée comme juste, question piège avec le chiffre, défi, POV. Pas de chiffre sans source.
   - `<id>--angle.mjs` : même accroche (texte et phrase), même fait, autre façon de l'expliquer : bits et masque,
     analogie, méthode pas à pas, contre-exemple, calcul inverse, moyen mnémotechnique. Narration et scène réécrites.
   - `<id>--inverse.mjs` : la solution d'abord, puis le piège et pourquoi ; l'accroche donne la réponse. Toujours en
     `TikTokClair`, car les autres gabarits jouent leur scène dans un ordre fixe : étapes à rôles, repères dans l'ordre
     de la nouvelle narration (une étape `solution` avant toute étape `probleme`).
   - Mêmes langue, voix et appel à l'action ; débit du source, relevé seulement si la voix déborde (`debit` propre à la
     variante, +15 % au plus sauf accroche au-delà de 3 s) ; 15 à 25 s ; peu de points dans la narration (edge-tts marque un
     long silence à chaque fin de phrase).
   - `publication` propre à chaque variante (`{ ...base.publication, fichier, description, commentaire }`) : une
     description distincte de celle du source, qui reprend son accroche ou son angle et finit par une question courte.
     Le script la refuse identique ou sans question, car les statistiques de chaque version doivent rester séparables.
   - Même type [VUE] ou [SITE] que le source : pas de capture ni de mention du site dans une variante d'une vidéo [VUE].
   - Scénario déjà décliné : nouvelle série `<id>--<variante>-<n>.mjs` (`id` et `sortie` égaux au nom du fichier) et
     `--serie <n>` aux commandes de l'étape 3.
3. Dans `../tiktok-labo-reseau`, lancer `node scripts/variantes.mjs videos/<id>.mjs`. Il vérifie chaque consigne
   (accroche changée ou gardée, scène identique, ordre solution puis problème), puis génère `out/<id>--<variante>.mp4`.
   `--sans-rendu` ne fait que la vérification. Corriger tant qu'il refuse (consigne, voix off trop longue, accroche
   finie après 3 s).
4. Contrôle visuel : `node scripts/planche.mjs <sortie>` (dix images en mosaïque dans `out/planches/<sortie>.png`), puis
   lire l'image : zones sûres, chevauchements, lisibilité. Corriger et régénérer au besoin.
5. Envoi sur le téléphone seulement sur demande, ou si la demande vient du pont ntfy : chaque vidéo avec la commande
   de l'étape 4 de « Génération TikTok » (`Filename: <id>--<variante>.mp4`), puis une notification courte qui dit ce
   que chaque variante teste.
6. Note de suivi : variantes produites et ce que chacune teste, pour comparer ensuite leurs statistiques.

## Routine du soir (déclinaison automatique)

`node scripts/routine-soir.mjs` (tâche `LaboReseau-TikTokStats`, 20 h) relève les statistiques avec
`scripts/analyser-stats.mjs` (`stats-tiktok.json`). Si une vidéo gagne (vues à J+1 au moins 1,5 fois la moyenne d'au
moins trois autres, ou meilleure version d'un test A/B terminé avec 20 % d'avance), elle lance Claude sans interface sur
ce skill avec une consigne complète : variantes du gagnant, version dans l'autre langue (`<id>-en`, ou `<id>` sans
`-en`) et ses variantes. Dans ce cas :

- Suivre la consigne de la routine : elle l'emporte sur les étapes 5 et 6 (pas d'envoi, pas de note de suivi).
- Écrire seulement dans `videos/` ; ne toucher ni à `file-tiktok.txt` ni au journal ; ne rien publier.
- Version dans l'autre langue : voix `en-US-BrianMultilingualNeural` dans les deux langues, débit `+10%` et liens `/en/`
  en anglais, débit `+8%` et pages françaises en français ; mêmes chiffres, importés du scénario source ou recalculés avec `src/core/`.
- Finir par une ligne `PRET videos/<fichier>.mjs | <ce qu'elle teste>` par vidéo prête. La routine revérifie les
  consignes, le rendu et un essai de publication, puis ajoute les vidéos retenues à la fin de la file (étiquette
  [VUE] ou [SITE] déduite du contenu) et envoie le
  bilan.
