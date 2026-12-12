---
description: Clôturer une session sur le site (vérifications, contrôle visuel, commit, note de suivi Obsidian, push sur accord)
argument-hint: "[sujet de la session]"
---

Clôture la session de travail sur ce site. Sujet : $ARGUMENTS (s'il est vide, déduis-le des changements).
Suis `CLAUDE.md` (ce dépôt) et `../../obsidian/CLAUDE.md` (notes).

1. **État** : `git status --short` et `git diff --stat`. Aucun fichier inattendu ne doit partir : `dist/`,
   `.claude/settings.local.json`, secret, fichier temporaire ou donnée personnelle.
2. **Vérifications** : `npm run check` puis `npm run build`, jusqu'à 0 erreur et 0 avertissement. Ne désactive
   ni test ni règle pour y arriver : corrige la cause.
3. **Contrôle visuel** des pages touchées, sur `dist/` servi en local et Edge ou Chrome headless : thèmes clair et
   sombre, 1 280, 390 et 320 px, sans débordement horizontal ni erreur dans la console. Regarde les captures.
   Ferme seulement les processus que tu as lancés.
4. **Documentation** : `README.md` si un outil, une page ou une commande a changé ; `CLAUDE.md` si une convention
   a changé.
5. **Commit** sur `main` dans ce dépôt : message en français dans le style de `git log --oneline -10`, terminé par
   la ligne `Co-Authored-By` en vigueur.
6. **Notes Obsidian** (dépôt `mon-labo-ia`, qui ignore ce dossier) :
   - `../../obsidian/01-Projets/site-outils-reseau/suivi.md` : ajoute à la fin une section
     `## Session du AAAA-MM-JJ (sujet)` avec `### Terminé` (hashes des commits), `### Choix techniques`,
     `### À faire` (cases `- [ ]`) et `### Prochaines étapes` ; mets à jour `maj` et `modifie`. On ajoute et on
     coche, on ne réécrit jamais l'historique ;
   - décision de périmètre ou de stack : ligne datée dans « Historique » de `cahier-des-charges.md` ;
   - ligne du projet dans `../../obsidian/00-Pilotage/Tableau-de-bord.md` (statut, prochaine étape) ;
   - commit dans `mon-labo-ia` (`git -C ../..`), message `site-outils-reseau : …`.
7. **Push** : demande l'accord explicite avant de pousser l'un ou l'autre dépôt (le push du site le publie), sauf
   si la demande de la session le prévoit déjà. Ensuite, suis le déploiement : `gh run list --limit 3`.
8. **Compte rendu** : ce qui a été fait, résultat des vérifications (nombre de tests), commits, ce qui reste à faire.
