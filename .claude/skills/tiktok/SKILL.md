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
après 3 s.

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
   - Mêmes langue, voix, débit et appel à l'action ; 15 à 25 s ; peu de points dans la narration (edge-tts marque un
     long silence à chaque fin de phrase) ; `publication` adaptée si le source en a une.
3. Dans `../tiktok-labo-reseau`, lancer `node scripts/variantes.mjs videos/<id>.mjs`. Il vérifie chaque consigne
   (accroche changée ou gardée, scène identique, ordre solution puis problème), puis génère `out/<id>--<variante>.mp4`.
   `--sans-rendu` ne fait que la vérification. Corriger tant qu'il refuse (consigne, voix off trop longue, accroche
   finie après 3 s).
4. Contrôle visuel : quelques images de chaque vidéo (`ffmpeg -ss <s>`), zones sûres et chevauchements.
5. Envoi sur le téléphone seulement sur demande, ou si la demande vient du pont ntfy : chaque vidéo avec la commande
   de l'étape 4 de « Génération TikTok » (`Filename: <id>--<variante>.mp4`), puis une notification courte qui dit ce
   que chaque variante teste.
6. Note de suivi : variantes produites et ce que chacune teste, pour comparer ensuite leurs statistiques.
