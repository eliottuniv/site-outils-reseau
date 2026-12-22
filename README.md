# Outils réseau

Site statique d'outils réseau, en français et en anglais (`/en/`) : tous les calculs se font dans le navigateur, aucune valeur saisie n'est envoyée. Deux exceptions : la page « Mon adresse IP publique », qui doit interroger des services tiers pour connaître l'adresse du visiteur, et la « Recherche DNS », qui envoie le nom recherché à Cloudflare ou à Google par DNS-over-HTTPS.

**Outils disponibles**

- **Calculateur de sous-réseau IPv4** : adresse réseau, diffusion, plage d'hôtes, masque inversé (wildcard), type d'adresse (privée, CGNAT, loopback…), classe historique et représentation binaire. Gère `/0`, `/31` (RFC 3021) et `/32`.
- **Convertisseur** : décimal ↔ binaire ↔ hexadécimal, masque ↔ préfixe CIDR, adresse IPv4 ↔ entier.
- **Découpage VLSM** : besoins triés par taille décroissante, réseau de départ normalisé, `/31` en option, espace libre restant, export CSV (protégé contre l'injection de formules) et Markdown.
- **Schéma réseau et plan d'adressage** : une ligne par VLAN (`Nom ; VLAN ; réseau/préfixe ; passerelle`, ou un export CSV/Markdown du VLSM collé tel quel), trois architectures de routage inter-VLAN (router-on-a-stick, commutateur de niveau 3, une interface par réseau), schéma SVG dessiné à mesure (clair ou sombre), export PNG haute définition et SVG signés, plan d'adressage en CSV et Markdown, configuration Cisco IOS prête à coller, trois modèles (PME 3 VLAN, campus multi-bâtiments, labo inter-VLAN) et lien qui redessine le schéma.
- **Entraînement et défi réseau** : séries de 10 exercices générés à l'infini sur trois niveaux (Débutant, Intermédiaire /17 à /30, Examen R&T avec pièges et IPv6), correction pas à pas et bit à bit, carte de score et texte à partager. Une série est fixée par son niveau et son code (`?niveau=examen&defi=abc234`) : le lien redonne les mêmes questions (générateur pseudo-aléatoire à graine, identique dans tous les navigateurs).
- **Calculateur IPv6** (BigInt, 128 bits) : forme compressée RFC 5952 et étendue, préfixe, plage, nombre d'adresses et de `/64`, découpage d'un préfixe en sous-réseaux de même longueur (un `/48` en 256 `/56` ou 65 536 `/64` : 256 premiers affichés, dernier indiqué, liste copiable jusqu'à 65 536), type d'adresse (ULA, lien local, NAT64, documentation…), nom inverse `ip6.arpa`, MAC ↔ EUI-64.
- **Appartenance et chevauchement** : à partir d'une liste de réseaux (un par ligne, nom facultatif, CIDR ou masque pointé, adresse seule = `/32`), indique quels réseaux contiennent une adresse et lequel l'emporte par correspondance la plus longue (comme une table de routage), signale si l'adresse est l'adresse réseau ou de diffusion, et détecte toutes les paires qui se chevauchent (inclusions et doublons) par un balayage en O(n log n), avec un rapport texte à copier.
- **Agrégation de routes** (supernetting) : à partir de la même liste de préfixes, donne le **résumé exact** (le moins de blocs CIDR possible, couvrant exactement les mêmes adresses : union des plages puis découpage en blocs maximaux alignés), avec pour chaque bloc les préfixes qu'il regroupe et les préfixes redondants, et le **super-réseau minimal** (plus long préfixe commun), avec les adresses couvertes en trop détaillées en blocs CIDR. Listes copiables en CIDR ou en « adresse masque ».
- **Mon adresse IP publique** : détecte au chargement l'IPv4 publique (api.ipify.org) et l'IPv6 publique (api64.ipify.org ; « Non détectée » sur un réseau IPv4 seulement), avec boutons « Copier » et « Actualiser », puis l'opérateur (FAI), l'ASN, la localisation approximative et le fuseau horaire (ipwho.is), et le User-Agent. Requêtes sans cookie ni référent, abandonnées après 5 s ; adresses reçues validées par les analyseurs IPv4/IPv6 du site ; un service bloqué (bloqueur de publicités), un délai dépassé ou l'absence de réseau donnent un message clair sans empêcher l'affichage de ce qui a été obtenu.
- **Générateur de mots de passe** : mot de passe aléatoire de 8 à 64 caractères (majuscules, minuscules, chiffres, symboles, caractères ambigus `0 O 1 l I` exclus en option) ou phrase secrète de 4 à 8 mots courants (liste française ou anglaise selon la langue de la page) séparés par un tiret, tirés par `crypto.getRandomValues` sans biais du modulo, avec au moins un caractère de chaque famille cochée (tirage uniforme parmi les mots de passe valides, par rejet). Entropie exacte (inclusion-exclusion en BigInt), niveau de force (Faible < 50 bits, Moyen, Fort ≥ 80 bits, seuil de la CNIL, Très fort ≥ 100 bits) et temps moyen de cassage à 10¹¹ essais par seconde. Testeur de mot de passe local : découpage au moindre coût (mots de passe courants, dictionnaire avec majuscules et substitutions « leet », suites, répétitions, rangées de clavier, années). Le lien partagé ne contient que les réglages, jamais le mot de passe.
- **Recherche DNS** (DNS-over-HTTPS) : enregistrements A, AAAA, CNAME, MX, TXT, NS, SOA, CAA et PTR, ou les sept principaux en parallèle, auprès de Cloudflare (`cloudflare-dns.com`, par défaut) ou de Google Public DNS (`dns.google`), avec bascule automatique sur l'autre résolveur en cas d'échec réseau. Saisie nettoyée (schéma, chemin, port, adresse e-mail, nom accentué converti en Punycode) ; une adresse IPv4 ou IPv6 est convertie en nom `in-addr.arpa` / `ip6.arpa` pour une recherche inverse. Résultats en tableau : MX triés par priorité, SOA détaillé, TXT décodés (chaînes recollées) avec SPF, DMARC, DKIM, MTA-STS reconnus, TTL lisible, statuts NOERROR / NXDOMAIN / SERVFAIL expliqués, copie d'une valeur ou de tout au format fichier de zone.

**Fonctions communes**

- **Partage par URL** : les saisies sont reflétées dans l'URL (`outils/sous-reseau.html?ip=10.0.0.0/8`) et un bouton « Copier le lien » donne un lien qui restaure exactement le même résultat. Seules les valeurs modifiées sont écrites ; un état de plus de 6 000 caractères encodés n'est pas partagé (refus explicite plutôt qu'un lien tronqué).
- **Deux langues** : chaque page existe en français et en anglais (`/en/tools/…`, `/en/guides/…`, `/en/about.html`…), reliées une à une par la table `ROUTES` de `src/catalogue/index.js`. Le sélecteur FR | EN de l'en-tête mène à la page équivalente (jamais à l'accueil) et mémorise le choix dans `localStorage` (clé `langue`) sans aucune redirection automatique. Balises `hreflang` (fr, en, x-default) et `og:locale`, JSON-LD en anglais, sitemap avec les deux versions de chaque page, manifeste PWA anglais (`/en/manifest.webmanifest`). Séparateur CSV : `;` en français, `,` en anglais.
- **Hors ligne (PWA)** : après une première visite, tout le site est en cache (`vite-plugin-pwa`, Workbox) et fonctionne sans réseau, liens partagés compris ; il s'installe comme une application. Les nouvelles versions s'activent en arrière-plan et servent à la page suivante.

## Développement

Prérequis : Node.js 24 ou plus récent.

```sh
npm install
npm run dev        # serveur local avec rechargement automatique
npm run check      # lint (Biome) + types (JSDoc, tsc) + tests (Vitest)
npm run build      # site de production dans dist/
npm run preview    # sert dist/ en local (seul mode où le service worker est actif)
```

Les icônes PNG de `public/` sont générées depuis le dessin du favicon par `node scripts/icones.js`, sans dépendance.

Les images de partage `public/og-image.png` (pages françaises) et `public/og-image-en.png` (pages `/en/`), en 1200 × 630 pour Open Graph et Twitter, sont rendues par Chrome headless depuis le modèle bilingue `scripts/image-og.html` (`?lang=en` pour l’anglais) : `npm run image-og` (variable `CHROME` si Chrome n’est pas à son emplacement habituel ; Edge convient aussi).

Une démonstration animée du calculateur VLSM (GIF d’environ 9 s, pour les publications) est produite à partir du build : `npm run build` puis `npm run demo:vlsm -- chemin/demo-vlsm.gif` (par défaut `dist/demo-vlsm.gif`). Le script pilote Chrome ou Edge headless par le protocole DevTools, tape l’exercice du guide VLSM et encode lui-même le GIF : aucune dépendance.

## Organisation

```
routes/                     pages publiées, aux chemins de leurs URL (racine de Vite)
routes/outils/, guides/     outils et fiches de révision en français
routes/en/                  version anglaise : index, tools/*, guides/*, pages d'information
src/core/                   calculs purs, sans DOM, couverts par tests/ (ipv4/, ipv6/, vlsm, schema/…)
src/core/services/          appels réseau (DNS, mon IP) ; src/core/exports/ : CSV, Markdown
src/i18n/                   dictionnaires de textes par domaine (fr, en typé typeof fr), nombre(), compte()
src/catalogue/              fiches bilingues des outils, des fiches et des pages, table ROUTES
src/layouts/                gabarits HTML purs : tête, en-tête (3 menus), pied, cartes, « Voir aussi », accueil
src/components/ui/          composants : DOM, annonces, navigation, thème, résultats, « Copier », exemples, icônes
src/pages/                  un module par page (outils/, fiches/, accueil.js), commun.js : styles, menus, thème
src/styles/                 couches CSS : jetons, base, composants, mises en page, pages, préférences
build/                      plugins Vite : gabarit, référencement, audience, manifeste anglais
scripts/                    image de partage, GIF de démo, contrat SEO
```
Pour ajouter un outil : une page dans `routes/outils/` (avec `<header id="entete"></header>`, `<main id="contenu">` et `<footer id="pied"></footer>` vides), un module dans `src/core/` (avec ses tests), un module dans `src/pages/outils/` (qui appelle `partagerParURL` avant son premier calcul), puis une entrée dans `vite.config.js` (`pages` et `raccourcis`) et dans `FICHES_OUTILS` (`src/catalogue/index.js`, fiche `fr` et fiche `en` avec le chemin anglais, sa `famille` dans le menu, sa `coque` — `cote` ou `empilee` —, ce qu’il attend et produit pour la grille comparative, trois outils `lies` pour « Voir aussi »), et la page anglaise sous `routes/en/tools/` (mêmes identifiants, même script).

Textes affichés par JavaScript : jamais en dur, toujours dans un dictionnaire de `src/i18n/` (`textes().cle`, ou `textes().cle(valeur)` pour un texte qui insère des valeurs), lu au moment de l'affichage et jamais au chargement d'un module ; la langue est lue sur `<html lang>`. Les nombres passent par `nombre()`, les pluriels par `compte()`. Les tests passent en anglais avec `definirLangue('en')`.

Pour ajouter un guide (cours et exercices corrigés) : une page dans `routes/guides/` (mêmes emplacements vides, `<main id="contenu" class="page-info page-guide">`, une date `<p class="maj">… <time datetime="AAAA-MM-JJ">` et une FAQ), une entrée dans `pagesGuides` (`vite.config.js`) et dans `FICHES_GUIDES` (`src/catalogue/index.js`, avec les `outils` qu’il met en pratique), et sa traduction sous `routes/en/guides/`. Le guide apparaît alors sur l’accueil et dans le pied de page ; ses outils le citent sous « Voir aussi », et `build/seo.js` le décrit comme un `Article` (avec `FAQPage` et `BreadcrumbList`).

Au build (et en développement), `build/gabarit.js` applique les gabarits de `src/layouts/` à chaque page : balises de tête (thème sombre par défaut, polices préchargées), en-tête et ses trois menus, fil d’Ariane, encadré « Voir aussi », blocs de l’accueil (chiffres clés, vitrine VLSM et IPv6 calculée par `src/core/`, fiches de révision, aperçu du calculateur, grille comparative) et pied de page : le HTML servi contient tous les liens et les exemples sans attendre JavaScript. `src/pages/commun.js` charge la feuille de style et n’y branche que les menus, le bouton de thème et la mémorisation de la langue ; `src/pages/accueil.js` anime les compteurs et recalcule l’aperçu à chaque frappe. `build/seo.js` ajoute ensuite canonique, Open Graph et JSON-LD (dont `BreadcrumbList`), puis le plugin `audience` (`build/gabarit.js`) place le script Umami Cloud (mesure d’audience sans cookies, comptée seulement sur le domaine public, sans les paramètres d’URL) juste avant `</head>` ; `routes/404.html` est servie par GitHub Pages pour toute adresse inconnue (non indexée, hors du sitemap).

## Déploiement

Chaque push sur `main` lance `.github/workflows/deploy.yml` : vérifications, build, puis publication sur GitHub Pages
(Settings → Pages → Source : **GitHub Actions**).

Le site est servi à la racine de https://labo-reseau.fr/ (domaine personnalisé déclaré par `public/CNAME`) : l'adresse est la constante `SITE` de `vite.config.js`, dont l'option `base` (`/`) est déduite.

## Licence

Le code est sous licence [MIT](LICENSE). Les textes, guides, illustrations et icônes du site restent la propriété de
l'éditeur (voir les [mentions légales](https://labo-reseau.fr/mentions-legales.html)) ; les polices de `public/fonts/`
gardent leur licence OFL.
