---
name: human-reddit
description: Rédiger un post ou un commentaire Reddit (r/ccna, r/homelab, r/networking, r/ipv6, r/etudiants) qui sonne comme un vrai étudiant ou bidouilleur réseau, sans ton d'IA ni de promo. À utiliser pour tout brouillon Reddit lié à labo-reseau.fr, routine « Diffusion mobile autonome » comprise ; ses règles l'emportent sur celles des autres skills de rédaction.
---

# Écrire comme un humain sur Reddit

Le post VLSM du 2026-12-15 n'a pas marché : il sentait l'IA et la promo. Sur Reddit, un post qui vend est ignoré ou
supprimé. Un étudiant qui raconte une galère précise et partage en passant le petit outil qu'il s'est fait est lu.

## Avant d'écrire

1. Lire `../../obsidian/02 - Projets/site-outils-reseau/posts-mobiles.md` et prendre un sujet absent des derniers posts.
2. Partir d'une galère de TP ou de révision précise (subnetting, VLSM, IPv6) : une erreur concrète, pas un cours.
   Rester sur une erreur que tout étudiant fait et que l'auteur du site peut assumer. Ne jamais inventer un fait
   vérifiable (note, examen raté, employeur). Signaler l'anecdote dans la réponse de chat, jamais dans le post, pour
   qu'il l'ajuste à son vécu. Sur r/networking (des professionnels, qui renvoient les étudiants vers r/ccna) : une
   erreur de plan d'adressage ou d'exploitation en labo réseau, pas une galère d'examen.
3. Calculer chaque adresse et chaque nombre avec `src/core/` (`node --input-type=module`), jamais de tête.

## Forme

- Titre : ce qui s'est passé ou la vraie question, en minuscules si l'on veut. Ni majuscule à chaque mot, ni
  « PSA », « guide », « tips », ni deux-points d'accroche, ni question rhétorique.
- Corps : 4 à 6 lignes séparées par une ligne vide (lisible en Markdown comme en texte riche), une idée par ligne,
  phrases courtes, ton brut et humble.
- Une ou deux imperfections naturelles, pas plus : minuscule en début de phrase, apostrophe oubliée (« didnt »), phrase
  sans sujet (« ended up making… »), « lol » ou « tbh » une fois. Le relâchement forcé se voit aussi.
- Ordre : la galère, l'erreur exacte, le truc qui l'a réglée (le post est utile sans le lien), l'outil en passant,
  éventuellement une vraie question au subreddit.

## Interdits

- Emoji et symboles décoratifs (→, ✓, ★), points d'exclamation.
- Tiret cadratin « — » et demi-cadratin « – » : virgule, point ou parenthèses à la place.
- Listes à puces ou numérotées, gras, italique, titres, tableaux, blocs de code.
- Tournures d'IA ou de marketing, en anglais : game-changer, delve, seamless, elevate, streamline, whether you're,
  leverage, robust, unlock, empower, boost, supercharge, powerful, ultimate, must-have, comprehensive, cutting-edge,
  dive in, deep dive, journey, navigate, landscape, tapestry, crucial, in today's, here's the thing, the best part,
  let's, I hope this helps, happy subnetting, feel free to, check it out, look no further, no signup, 100% free ;
  et la construction « it's not X, it's Y ».
- En français : incontournable, révolutionner, booster, ultime, plongeons, découvrez, n'hésitez pas, que vous soyez,
  en un clin d'œil, sans effort, c'est simple, 100 % gratuit.
- Interpeller l'audience (« Hey everyone », « fellow CCNA students »), appel à l'action, superlatifs, enthousiasme.
- « sans pub » : AdSense est en place.

## Lien et transparence

- Un seul lien, en fin de post, en adresse nue (`labo-reseau.fr/en/` ou une page d'outil), sans paramètre de suivi ;
  un lien pré-rempli ne passe que des clés lues par la page visée.
- Subreddit qui supprime les liens d'autopromotion (r/networking) : aucun lien dans le post. Préparer à part un
  commentaire d'une à trois lignes, avec le lien et la mention que l'outil est le sien, à coller seulement si
  quelqu'un demande un outil.
- Toujours dire que l'outil est le sien, sans emphase : « made a small calculator for myself », « j'ai fait un petit
  site pour moi ». Jamais se présenter comme un utilisateur neutre qui l'aurait « trouvé ».
- Ne citer le site que s'il prolonge vraiment la galère racontée.
- Claude ne lit pas Reddit : rappeler, hors du post, de vérifier les règles d'autopromotion du subreddit.

## Vérification

Écrire le brouillon (titre, ligne vide, corps) dans un fichier hors du dépôt, puis :

```bash
node .claude/skills/human-reddit/verifier.mjs < brouillon.txt
```

Il signale les tirets longs, emoji, « ! », listes, gras, mots interdits, titre en majuscules, nombre de lignes et de
liens ; tant qu'il ne répond pas `OK`, corriger. Options : `--sans-lien` pour un post sans lien, `--commentaire` pour
une réponse sans titre (1 à 3 lignes, un lien). Relire ensuite : une phrase qui pourrait sortir d'une brochure est
réécrite plus plate.

## Envoi

Selon le `CLAUDE.md` (routine ou demande directe). Le corps des notifications ne contient que le texte prêt à
coller ; le titre ntfy indique le subreddit. Ajouter ensuite une ligne datée au journal `posts-mobiles.md`.
