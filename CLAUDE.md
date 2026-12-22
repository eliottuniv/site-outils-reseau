# Outils réseau — labo-reseau.fr

Site statique en JavaScript vanilla, en français et en anglais (`/en/`) : calculateurs réseau, schéma
d'adressage, entraînement et guides, tous calculés dans le navigateur. Chaque push sur `main` vérifie, construit et publie le site sur GitHub Pages
(`.github/workflows/deploy.yml`). Ce fichier complète `../../CLAUDE.md` (espace de travail) et
`../../obsidian/CLAUDE.md` (règles des notes).

## Avant de coder

- Lire toutes les notes de `../../obsidian/02 - Projets/site-outils-reseau/` : cahier des charges, suivi, diffusion.
- Lire `README.md` : outils, organisation, ajout d'un outil ou d'un guide.

## Commandes

| Commande                                | Rôle                                                                                                 |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `npm run dev`                           | serveur Vite, gabarit et SEO appliqués à la volée                                                    |
| `npm run check`                         | Biome (lint et format, HTML compris) + `tsc` (JSDoc, `checkJs`) + Vitest : 0 erreur, 0 avertissement |
| `npm run build`                         | `dist/` : 41 pages (20 FR, 20 EN, 404), `sitemap.xml`, `robots.txt`, SW                              |
| `npm run preview`                       | sert `dist/` (seul mode où le service worker est actif)                                              |
| `npx vitest run tests/x.test.js`        | un seul fichier de tests                                                                             |
| `npm run image-og`, `npm run demo:vlsm` | image de partage, GIF de démo (Chrome ou Edge headless, variable `CHROME`)                           |

Environnement : Windows, Node 26 ; Python 3.12 sert seulement à la voix off TikTok, le site n'en dépend pas (scripts
d'appoint en `node -`). Pour les contrôles visuels,
Edge headless (`msedge.exe` sous `C:/Program Files (x86)/Microsoft/EdgeCore/<version>/`) piloté par le protocole
DevTools, comme `scripts/demo-vlsm.js`. Ne fermer que les processus qu'on a lancés.

## Architecture

- `routes/` (racine de Vite, chemins = URL) : `index.html`, `outils/*.html`, `guides/*.html`, pages d'information,
  HTML source avec des emplacements vides (`<header id="entete">`, `<footer id="pied">`, et sur l'accueil
  `#chiffres`, `#vitrine-vlsm`, `#vitrine-ipv6`, `#fiches-accueil`, `#apercu-resultat`, `#comparatif` ; sur la 404
  `#liste-outils`) remplis au build.
- `src/core/` : calculs purs, sans DOM, tous testés (`ipv4/`, `ipv6/`, `vlsm`, `schema/`, `entrainement/`, `apercu`…) ;
  `services/` (DNS, mon IP, `http.js`), `exports/`, `donnees/`. `src/i18n/` : dictionnaires, `nombre`, `compte`.
- `src/catalogue/index.js` : fiches bilingues des outils (`famille` = colonne du menu « Outils réseau », `coque` =
  `cote` saisie et résultat côte à côte ou `empilee`, `saisie`/`resultat` = grille comparative, `lies` = « Voir
  aussi »), des guides et des pages d'information, et table `ROUTES` (page française ↔ page anglaise,
  `equivalent`). Il pilote navigation, accueil, pied, fil d'Ariane et hreflang.
- `routes/en/` : version anglaise (`en/tools/`, `en/guides/`, `about`, `contact`, `legal-notice`, `privacy-policy`), mêmes
  identifiants et même script que la page française ; `build/manifeste.js` produit `en/manifest.webmanifest`.
- `src/layouts/` : fonctions pures qui renvoient du HTML échappé (`tete`, `entete` avec trois menus Outils réseau /
  Fiches de révision / Informations, `pied`, `contenu` : cartes, « Voir aussi », fil d'Ariane, `accueil`).
- `src/pages/` : un module par page (`outils/`, `fiches/`, `accueil.js`), `commun.js` (feuille de style, menus,
  thème, langue, service worker), `partage-url.js` (`partagerParURL`). `src/components/ui/` : `dom.js` (`creer`),
  `annonce.js` (`annoncer`), `navigation.js`, `theme.js`, `langues.js`, `resultats.js` (saisie, coche de
  validation, copie, téléchargement), `ligne-binaire.js`, `icones.js`, `exemples.js`.
- `build/gabarit.js` et `build/seo.js` sont des plugins Vite qui appliquent `src/layouts/` (balises de tête, en-tête,
  accueil, « Voir aussi », pied), puis canonique, Open Graph, JSON-LD, sitemap. Le HTML servi contient tous les
  liens et les exemples calculés sans attendre JavaScript.
- `src/styles/index.css` : couches `reset, jetons, base, composants, mises-en-page, pages, preferences`, un fichier
  par composant, mise en page ou page (un seul paquet CSS : un sélecteur de page reste global, le préfixer).
  Jetons `light-dark()` dans `jetons.css` (`--fond`, `--surface`, `--ligne`, `--texte-doux`, `--accent`…) ;
  `preferences` (mouvement réduit, `[hidden]`) passe en dernier, sans `!important`. Polices auto-hébergées (Mona
  Sans, JetBrains Mono) dans `public/fonts/`. Lightning CSS minifie : écrire `backdrop-filter` sans préfixe, et pas
  de `translate` à annuler dans une requête média (la déclaration peut disparaître).

## Ajouter une page

- Outil : `routes/outils/x.html`, `src/core/x.js` et ses tests, `src/pages/outils/x.js` (appelle `partagerParURL` avant son premier
  calcul), entrées `pages` et `raccourcis` de `vite.config.js`, fiche `fr`/`en` dans `FICHES_OUTILS` (`famille`, `coque`, `saisie`, `resultat`, trois `lies`),
  page anglaise `routes/en/tools/x.html`.
- Guide : `routes/guides/x.html` (`<main id="contenu" class="page-info page-guide">`, `<p class="maj"><time datetime>`,
  FAQ en `details.faq-question`), entrée `pagesGuides` de `vite.config.js`, fiche dans `FICHES_GUIDES` (outils cités,
  `badge`), traduction `routes/en/guides/x.html` (liens vers `/en/tools/…`, chiffres recalculés au format anglais).
- Ensuite : chemin et nombre de questions de FAQ dans `tests/seo.test.js`, nombre de routes dans `tests/i18n.test.js`,
  accueil, `a-propos.html`, leurs versions anglaises et `README.md`.

## Règles de code

- Noms en français, JSDoc typé (vérifié par `tsc`), fonctions courtes, aucun code mort.
- Logique dans `src/core/` (testée sous Node, sans DOM) ; lecture des formulaires et affichage dans `src/pages/`,
  éléments réutilisables dans `src/components/ui/`.
- **Jamais `innerHTML`** sur une saisie ou une donnée d'URL : `creer()` + `textContent`, `replaceChildren`.
  Le gabarit échappe tout ce qu'il écrit (`echapper`). Le SVG du schéma est construit puis sérialisé échappé.
- Paramètres d'URL : lus par `partagerParURL` ou par `URLSearchParams` avec validation. `tests/liens.test.js`
  vérifie qu'un lien interne ne passe que des clés lues par la page visée, et que chaque cible et ancre existe.
- Textes écrits par JavaScript : jamais en dur. Ils sont dans `src/i18n/<domaine>.js` (objet `fr`, objet `en` typé
  `typeof fr`, accesseur `textes()`) ; un texte avec des valeurs est une fonction (`textes().ligneInvalide(n)`).
  `textes()` s'appelle à l'affichage, jamais au chargement d'un module (la langue vient de `<html lang>`) ;
  `nombre()` et `compte(n, textes().formes)` pour les nombres et pluriels. `tests/dictionnaires.test.js` vérifie
  la parité des dictionnaires, `tests/i18n.test.js` celle des routes, hreflang, JSON-LD et l'absence de français
  dans `/en/`.
- Tests hors ligne : `fetch` simulé, aucun appel réseau réel. L'aléatoire testable est à graine (entraînement).
- CSS : un composant qui fixe `display` doit laisser `[hidden]` efficace (`.x[hidden] { display: none; }` ou
  `:not([hidden])`) ; pas de `!important`, une spécificité plus forte à la place.
- Biome lint aussi le HTML (rôles ARIA, titres vides, `tabindex`) : corriger plutôt que désactiver la règle.

## Design et accessibilité

- Thème sombre par défaut, clair au choix (bouton, choix mémorisé), contraste ≥ 4,5:1 dans les deux. Charte :
  surfaces nettes à filets fins, une seule élévation, accent orange, données en chasse fixe à chiffres tabulaires.
- Mouvement : `transform` et `opacity` seulement, 100 à 200 ms en `--ease-out` (sauf entrée de l'accueil et
  animations liées au défilement), jamais sur une frappe ; survols sous `(hover: hover) and (pointer: fine)`.
- De 320 à 1 280 px, aucun débordement horizontal de la page : tableaux et schémas défilent dans leur cadre ; les
  tableaux de référence des guides passent en fiches sous 640 px.
- Libellés sur tous les champs, erreurs et résultats annoncés (`aria-live`, `annoncer`), focus déplacé avec
  `preventScroll`, animations seulement sous `prefers-reduced-motion: no-preference`.
- L'en-tête est collant : `scroll-padding-top` le compense pour les ancres ; un défilement scripté doit s'arrêter
  sous lui (voir `ramener` dans `src/pages/outils/entrainement.js`).

## SEO

- Titre de 50 à 65 caractères, description de 120 à 160, uniques : testés par `tests/seo.test.js` et
  `tests/i18n.test.js` (bornes `LONGUEURS` de `tests/pages.js`) ; la 404, non indexée, garde un titre court.
- Le JSON-LD reprend le texte visible : `FAQPage` = les `details.faq-question` de la page ; guides = `Article` daté.
- Chaque page est reliée depuis la navigation (menus « Outils réseau », « Fiches de révision » et « Informations »),
  l'accueil (vitrine, fiches, grille comparative), les « Voir aussi » et le pied de page. Le sitemap est produit au
  build. `npm run build` vérifie le contrat SEO (`tests/fixtures/contrat-seo.json`) ; un changement voulu se fige
  avec `npm run contrat-seo:figer` après lecture des écarts.
- Chiffres des corrigés et exemples : recalculés avec `src/core/`, jamais recopiés à la main.

## Diffusion et interactions navigateur (Règle stricte)

Lors d'une tâche de veille communautaire ou de diffusion pour `labo-reseau.fr` :

- **Autorisé :** rechercher des discussions récentes et pertinentes (questions sur le découpage VLSM, les préfixes IPv6, les sous-réseaux ou les révisions réseau), rédiger une réponse utile qui résout d'abord le problème posé, ouvrir l'onglet dans le navigateur connecté et pré-remplir le champ de réponse.
- **Interdiction absolue :** ne jamais cliquer sur un bouton d'envoi, de publication ou de validation (`Publier`, `Comment`, `Reply`, `Submit`, `Envoyer`), ne jamais poster en masse et ne jamais tenter de contourner un CAPTCHA ou une limite de fréquence.
- **Validation obligatoire :** dès qu'un brouillon est prêt et pré-rempli à l'écran, s'arrêter immédiatement et déclencher la notification mobile (`ntfy.sh` / Remote Control) avec le lien de la page pour que je relise et clique moi-même sur « Publier ».
- **Qualité éditoriale :** `/human-reddit` pour tout texte Reddit, puis les skills `/community-marketing` et `/free-tools` ; ne mentionner `labo-reseau.fr` que lorsqu'il apporte une réponse directe à la question, sans ton publicitaire.
- **Reddit, liens fournis à la main :** Claude n'accède pas à Reddit (Claude in Chrome refuse `reddit.com` et la recherche
  web ne renvoie aucun fil Reddit, constaté le 2026-12-14). Je fournis l'URL et le texte de chaque question ; Claude
  calcule le corrigé avec `src/core/`, écrit les brouillons dans un fichier local hors du dépôt, puis envoie la
  notification avec les liens (`curl.exe -d "…" "https://ntfy.sh/$NTFY_TOPIC"`). Ne pas contourner le blocage (old.reddit,
  API JSON, miroirs, archives).

## Diffusion mobile autonome (Posts prêts à copier)

Routine lancée par la tâche planifiée Windows `LaboReseau-PromoMobile` (mardi et vendredi à 9 h 50, dans ce dossier) :
`claude -p "Exécute la routine Diffusion mobile autonome de CLAUDE.md"`. Les règles de la section précédente
s'appliquent : Claude n'ouvre jamais Reddit, il rédige un post et me l'envoie, je le relis et le publie moi-même.

1. Lire le journal `../../obsidian/02 - Projets/site-outils-reseau/posts-mobiles.md`, puis alterner la langue d'un envoi
   à l'autre et changer de sujet :
   - en anglais pour r/ccna, r/networking ou r/ipv6 : fiche mémo, piège d'examen ou exercice résolu, liens vers `/en/` ;
   - en français pour r/etudiants : même type de contenu, liens vers les pages françaises.
2. Rédiger un seul post utile avec le skill `/human-reddit` (ses règles l'emportent : ton d'étudiant, ni liste ni
   gras ni tiret cadratin, vérificateur `verifier.mjs`), puis `/community-marketing` et `/free-tools`, adapté au
   subreddit (r/networking renvoie les étudiants vers r/ccna : y proposer un sujet de terrain). Le problème résolu
   d'abord ; en fin de post, une phrase qui dit que l'outil est le mien et un seul lien discret vers l'outil qui
   prolonge l'exemple. Jamais « sans pub » (AdSense est en place).
3. Chiffres et exemples calculés avec `src/core/` (`node --input-type=module`), jamais de tête ; un lien pré-rempli ne
   passe que des clés lues par la page visée (`partagerParURL`).
4. Composer la notification avec ces quatre champs, dans cet ordre, en moins de 4 000 octets (au-delà, ntfy envoie une
   pièce jointe). Claude ne voit pas la liste des flairs : le flair reste une proposition à vérifier.

   ```text
   Subreddit : r/...
   Titre : <titre accrocheur et utile>
   Flair suggéré : <flair> (à vérifier)
   Corps du post :
   <texte complet prêt à coller>
   ```

5. Envoyer la notification sans fichier temporaire, en une seule commande Git Bash, entre les deux `POST` :

   ```bash
   /c/Windows/System32/curl.exe -s -o /dev/null -w "HTTP %{http_code}\n" -H "Title: Post prêt - labo-reseau.fr" --data-binary @- "https://ntfy.sh/$NTFY_TOPIC" <<'POST'
   <notification composée à l'étape 4>
   POST
   ```

   Le `POST` final est seul sur sa ligne, sans espace devant. Le délimiteur entre apostrophes garde `$` et les accents
   tels quels. Le `curl.exe` de Git Bash résout mal `ntfy.sh`.
   `-o /dev/null` masque la réponse, qui contient le sujet : `NTFY_TOPIC` vient de `.claude/settings.local.json` et ne
   s'affiche jamais. Attendu : `HTTP 200`.
6. Ajouter au journal une ligne datée (subreddit et langue, sujet, liens). Aucune publication, aucun envoi ailleurs
   que vers ntfy ; si une étape est refusée faute de permission, s'arrêter sans contourner.

## Génération TikTok (.mp4 vers mobile)

Sur demande, une vidéo verticale de 15 à 25 s (1080 × 1920, 30 i/s, `.mp4`) est produite dans `../tiktok-labo-reseau`,
projet Remotion séparé de ce dépôt (son `README.md` détaille les fichiers). Outils : ffmpeg (winget `Gyan.FFmpeg` ; si le
shell date d'avant l'installation, `$LOCALAPPDATA/Microsoft/WinGet/Links/`), Python 3.12 et `edge-tts`.

1. Script court : un scénario `videos/<id>.mjs` sur le modèle de `videos/piege-27.mjs`. Chiffres importés de
   `src/core/` du site, jamais écrits à la main ; narration lue par `en-US-BrianMultilingualNeural` dans les deux
   langues (débit `+8%` en français, `+10%` en anglais avec liens `/en/` ; voix choisie le 2026-12-16 : le service edge-tts
   ne sert plus qu'Yves et Yvette en fr-FR, quelle que soit la voix demandée ; relever le débit d'un scénario jusqu'à
   +15 % seulement si la voix déborde de la vidéo), « slash 27 » à l'oral pour « /27 » à l'écran ; accroche de 2 s (texte
   entre astérisques en orange) ; scène `blocs` (capacité d'un préfixe) ou `lignes` (plan VLSM, IPv6, CIDR) ; repères
   calés sur des mots de la voix off ; page du site à capturer, avec un lien pré-rempli qui ne passe que des clés lues
   par la page ; appel à l'action vers labo-reseau.fr. Jamais « sans pub ».
2. Audio puis rendu : `node scripts/generer.mjs videos/<id>.mjs` enchaîne la voix off edge-tts et le minutage des mots
   (`scripts/voix.py`), la capture mobile de la page (`scripts/capture.mjs`, Edge headless), les props, puis
   `npx remotion render` vers `out/video-hq.mp4`, dont le son est ramené à -14 LUFS (c'est le fichier publié). Il
   refuse une voix off plus longue que la vidéo ; `--sans-rendu` ne fait que la voix off et ces contrôles. ntfy.sh sans compte
   refuse une pièce jointe de plus de 2 Mio (HTTP 413) : `out/video.mp4` est ce rendu, réencodé en deux passes s'il
   dépasse. Un scénario peut choisir sa composition et son fichier (`composition: 'TikTokViral'`, `sortie` ; modèle
   `videos/viral-ipv6.mjs` : défi chronométré, sous-titres dynamiques, effets sonores de `scripts/sons.mjs`).
   `TikTokClair` (modèle `videos/clair-hex-ipv6.mjs`) : fond crème, fenêtres façon macOS, cartes, terminal et coches
   animées, en étapes à rôle (problème, explication, solution). `finAccroche` fait refuser une accroche parlée finie
   après 3 s. Skill `/tiktok` : gabarits et mode `variantes` (nouvelle accroche, nouvel angle, solution d'abord), qui
   écrit trois scénarios puis lance `node scripts/variantes.mjs videos/<id>.mjs` (vérification et rendu).
3. Contrôle : extraire quelques images (`ffmpeg -ss <s> -i out/video.mp4 -frames:v 1 <image>.png`) et vérifier que
   rien ne sort des zones sûres TikTok (`src/theme.ts`) ni ne se chevauche.
4. Envoi sur le téléphone de `out/video.mp4` (2 Mio au plus ; ntfy.sh ne garde la pièce jointe que quelques heures) :

   ```bash
   /c/Windows/System32/curl.exe -s -o /dev/null -w "HTTP %{http_code}\n" -T out/video.mp4 -H "Filename: tiktok-labo-reseau.mp4" "https://ntfy.sh/$NTFY_TOPIC"
   ```

   Avec un champ `publication` dans le scénario, `node scripts/envoyer.mjs videos/<id>.mjs` enchaîne le rendu, l'envoi
   de la vidéo puis celui du texte à coller (description, hashtags, idée de son, commentaire à épingler) ; c'est la
   commande d'une tâche planifiée Windows (`cmd /c … > out\envoi.log 2>&1`, dossier `../tiktok-labo-reseau`).

5. Publication : sans option, je regarde la vidéo et la publie moi-même, avec le label « contenu généré par l'IA » si
   la voix de synthèse l'exige. Auto-publication décidée le 2026-12-15 : `envoyer.mjs … --publier` (`--essai` s'arrête
   avant le clic) passe par `scripts/publier-tiktok.mjs` (tiktok.com, Edge piloté par `playwright-core`, profil
   `%LOCALAPPDATA%\LaboReseau\profil-tiktok` où je me connecte moi-même avec `--connexion`). Il remplit légende,
   hashtags et label IA, refuse de publier sans le label, note chaque clic dans `journal-tiktok.json` (jamais de
   republication) ; session expirée, CAPTCHA ou page changée : rien n'est publié et la vidéo part sur le téléphone.
   Routines quotidiennes `LaboReseau-TikTokViral` (9 h 50, `--file fr --publier`) et `LaboReseau-TikTokViral-EN`
   (14 h 30, `--file en`) : première vidéo de la langue dans `file-tiktok.txt` absente du journal, notifications seules
   (publiée, échec, file vide). Une vidéo n'entre dans la file que validée par moi et après un `--essai` réussi, ou
   par la boucle du soir : `LaboReseau-TikTokStats` (20 h, `scripts/routine-soir.mjs`) relève les statistiques
   (`stats-tiktok.json`) et, pour un sujet gagnant, fait écrire ses déclinaisons fr et en par Claude sans interface
   (skill `/tiktok`, droits limités à `videos/` et `node`), les recontrôle (consignes, rendu, essai) et les ajoute à la
   fin de la file, avec un bilan ntfy. Décidé le 2026-12-15 ; je retire une ligne de la file pour écarter une vidéo.
   Seule exception à l'interdiction de cliquer sur « Publier » (section Diffusion) : ce script, dans une tâche
   planifiée. Claude ne publie jamais depuis une session, ne contourne ni CAPTCHA ni détection d'automatisation, et
   ne relance pas une publication en échec après le clic (journal : vérifier le profil TikTok d'abord).
   Depuis le 2026-12-16 : la file alterne [VUE] (piège, défi, panne, sans le site) et [SITE] (calculateur) dans chaque
   langue (`node scripts/file-tiktok.mjs` contrôle) ; chaque légende finit par une question ; les hashtags sont tapés un
   à un pour être actifs et la couverture prise à 1,5 s. Publication PC éteint : `envoyer.mjs --lot [1-6]
   --programmer` programme sur TikTok les prochains créneaux libres (fr 9 h 50, en 14 h 30), notés `programmee` dans
   le journal ; la routine d'un jour déjà programmé ne publie rien. **C'est moi qui lance `--lot --programmer`** (ou
   `publier-tiktok.mjs … --programmer`) : Claude s'en tient à `--essai`. L'autorisation de programmation demandée par
   TikTok a été donnée le 2026-12-16 ; le script ne l'accepte jamais seul.

## Pilotage depuis le téléphone (pont ntfy)

Le pont `../pont-ntfy` (tâche planifiée `LaboReseau-NtfyBridge`, détails dans son `README.md`) lance `claude -p` dans
ce dossier pour chaque message publié sur `$NTFY_CMD_TOPIC` (variable utilisateur Windows), puis envoie la sortie sur
`$NTFY_TOPIC`. Une demande venue du pont porte la consigne ajoutée « Cette demande arrive du téléphone par ntfy ». Ne
jamais écrire la valeur d'un sujet ntfy dans un fichier suivi ni dans une notification.

Quand je ne suis pas devant le PC (je l'ai dit dans la session) ou que la demande vient du pont, toutes les réponses
et alertes vont sur `$NTFY_TOPIC`, courtes et lisibles sur mobile :

- Demande venue du pont : il envoie lui-même la réponse finale, ne pas la renvoyer (doublon). `curl.exe` ne sert
  qu'aux alertes en cours de tâche.
- Session interactive : chaque réponse et chaque alerte partent aussi avec la commande de l'étape 5 de « Diffusion
  mobile autonome », titre `Title: Claude - <objet>`.
- Alerte : blocage, permission refusée, décision ou validation attendue, erreur, tâche longue terminée.
- Format : la première ligne donne le résultat ou l'action attendue ; texte brut, phrases courtes ou tirets, ni
  tableau ni bloc de code ; liens complets ; 1 000 octets au plus.

## Définition de « fini »

1. `npm run check` et `npm run build` sans erreur ni avertissement, relancés après la dernière modification :
   Biome formate aussi le Markdown (`README.md`, `CLAUDE.md`), mais pas `.claude/` (exclu dans `biome.json`).
2. Contrôle visuel des pages touchées sur le build servi en local : clair et sombre, 1 280, 390 et 320 px, console
   sans erreur.
3. Note de suivi Obsidian à jour : commande `/finir`.
4. Commit en français, terminé par la ligne `Co-Authored-By` en vigueur. Push sur `main` seulement avec l'accord
   explicite de l'utilisateur : il publie le site.
5. Jamais dans un commit : `dist/`, `.claude/settings.local.json`, un secret, une donnée personnelle.
