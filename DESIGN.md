# Charte graphique — labo-reseau.fr

Outils de travail (mode « Operate ») servis par une page d'accueil de présentation (mode « Persuade »). Le contexte
produit est dans `PRODUCT.md` ; les valeurs exactes sont dans `src/styles/jetons.css`.

## Monde visuel

- Instrument de précision, pas tableau de bord générique : surfaces nettes, filets fins, contraste élevé, aucun
  dégradé décoratif, aucune ombre portée. Une seule élévation par élément (filet ou fond, jamais les deux plus une
  ombre).
- Thème sombre par défaut (`#0a0d0e`, accueil `#050507`), thème clair au choix, mémorisé : fond gris-ardoise doux `#f3f4f6`, surfaces `#f9fafb` (jamais de blanc pur), filets nets, texte anthracite `#18181b`.
- Accent orange (`#ff7a33` en sombre, `#b93d0a` en clair) : liens, focus, pastilles, halos. Couleurs de données :
  sarcelle pour la partie réseau, ambre pour la partie hôte, palette catégorielle des sous-réseaux VLSM.
- Verre dépoli réservé à l'en-tête collant et à ses menus.

## Typographie

- Mona Sans (texte et titres), JetBrains Mono (adresses, masques, binaire, code) avec chiffres tabulaires et zéro
  barré ; toutes deux auto-hébergées.
- Titres serrés (jusqu'à −0,04 em), titre de l'accueil monumental (6 rem au plus), mot géant décoratif « LABO
  RÉSEAU » à 3,5–4,5 % d'opacité.

## Composants

- Bouton principal en pilule claire (anthracite en thème clair), secondaire à filet ; enfoncement `scale(.97)`.
- Copier : icône qui devient une coche en fondu flouté, infobulle « Copié ! », annonce aux lecteurs d'écran.
- Champs : coche verte dès qu'une saisie est valide, erreur affichée après une pause dans la frappe.
- Tableaux : filets fins, en-têtes en petites capitales, valeurs en chasse fixe ; fiches à libellés sous 640 px.
- Plan VLSM : nom jamais coupé dans un mot (12 rem au moins), hôtes disponibles sur demandés, réseau et masque,
  plage d'hôtes d'un seul tenant, diffusion, copie du réseau.

## Mouvement

- `transform` et `opacity` seulement ; 100 à 200 ms en `cubic-bezier(.23, 1, .32, 1)` ; sorties plus courtes que les
  entrées ; rien sur une frappe ni sur un changement d'onglet.
- Accueil : entrée en cascade courte, compteurs des chiffres clés, mot géant qui s'écarte et chapitres révélés au
  défilement (`animation-timeline`, repli JavaScript pour le mot géant).
- Tout mouvement sous `prefers-reduced-motion: no-preference` ; la couche `preferences` neutralise le reste.
