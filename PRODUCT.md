# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- Étudiants en BUT Réseaux et Télécommunications (R&T) et en formations voisines : ils préparent des TP
  (Cisco, Packet Tracer) et des examens de sous-réseaux, souvent sur un portable en salle de TP ou sur
  leur téléphone en révision.
- Administrateurs réseau et techniciens : ils vérifient un plan d'adressage, un découpage VLSM, une
  agrégation de routes ou un enregistrement DNS, sur un second écran à côté d'un terminal.
- Deux langues : français (langue d'origine) et anglais (`/en/`).

## Product Purpose

Calculateurs réseau gratuits, sans inscription, qui calculent dans le navigateur et fonctionnent hors
ligne, accompagnés de fiches de révision (cours, mémos, exercices corrigés). Réussir, c'est obtenir un
résultat juste, lisible et copiable en quelques secondes, et comprendre comment il est obtenu.

## Positioning

- Tout est calculé localement ; seules « Mon adresse IP » et « Recherche DNS » interrogent un service.
- Un lien partagé restaure exactement la même saisie et le même résultat.
- Corrections pas à pas et bit à bit, défis d'entraînement rejouables par code.
- Du découpage VLSM au schéma VLAN et à la configuration Cisco IOS prête à coller.

## Operating Context

TP de réseau, révisions d'examen, préparation de plans d'adressage, dépannage. Saisie au clavier
d'adresses, de masques et de listes ; copie des résultats vers un terminal, un tableur ou un compte rendu.

## Capabilities and Constraints

- 11 outils : sous-réseau IPv4, convertisseur, VLSM, schéma réseau, entraînement, IPv6, appartenance et
  chevauchement, agrégation de routes, mon adresse IP, générateur de mots de passe, recherche DNS.
- 4 fiches de révision : VLSM, CIDR, ports TCP et UDP, adresses privées et réservées.
- Site statique (Vite, JavaScript vanilla, GitHub Pages), PWA hors ligne.
- Contraintes fermes : chemins d'URL, métadonnées, sitemap et robots inchangés (contrat SEO) ; pages
  légales intactes (LCEN, RGPD, AdSense à venir) ; mesure d'audience Umami sans cookies ; jamais
  d'`innerHTML` sur une saisie.
- Non décidé : découpage d'un préfixe IPv6 en sous-réseaux (absent de l'outil IPv6 actuel).

## Brand Commitments

- Nom : « Outils réseau » / « Network Tools », domaine labo-reseau.fr, éditeur « eliottuniv ».
- Direction visuelle fixée par trois captures fournies (fond d'encre presque noir, filets fins, bouton
  principal blanc en pilule, un seul signal orange) : thème sombre par défaut, thème clair complet.
- Accueil en mise en scène de produit haut de gamme : noir profond, affichage monumental, halos ambrés
  discrets, progression au défilement.

## Evidence on Hand

- Outils réels et testés (plus de 740 tests), contenus pédagogiques vérifiés par la bibliothèque du site.
- Aucun témoignage, aucune statistique d'audience publiable : n'en inventer aucun.

## Product Principles

1. Le résultat d'abord : visible sans défilement, juste, copiable en un clic.
2. Expliquer le calcul, pas seulement le donner.
3. Rien ne quitte le navigateur sans le dire.
4. Une donnée réseau se lit en monospace aligné, sans troncature, du téléphone à l'écran large.
5. Rapide : aucune animation pendant la frappe, le site reste instantané.

## Accessibility & Inclusion

WCAG 2.2 AA : contraste ≥ 4,5:1 dans les deux thèmes, navigation complète au clavier, erreurs et
résultats annoncés (`aria-live`), mouvement réduit respecté, aucun débordement de 320 à 1 280 px.
