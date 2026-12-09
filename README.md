# Outils réseau

Site statique d'outils réseau : tous les calculs se font dans le navigateur, aucune donnée n'est envoyée.

**Outils disponibles**

- **Calculateur de sous-réseau IPv4** : adresse réseau, diffusion, plage d'hôtes, masque inversé (wildcard), type d'adresse (privée, CGNAT, loopback…), classe historique et représentation binaire. Gère `/0`, `/31` (RFC 3021) et `/32`.
- **Convertisseur** : décimal ↔ binaire ↔ hexadécimal, masque ↔ préfixe CIDR, adresse IPv4 ↔ entier.
- **Découpage VLSM** : besoins triés par taille décroissante, réseau de départ normalisé, `/31` en option, espace libre restant, export CSV (protégé contre l'injection de formules) et Markdown.
- **Calculateur IPv6** (BigInt, 128 bits) : forme compressée RFC 5952 et étendue, préfixe, plage, nombre d'adresses et de `/64`, type d'adresse (ULA, lien local, NAT64, documentation…), nom inverse `ip6.arpa`, MAC ↔ EUI-64.

## Développement

Prérequis : Node.js 24 ou plus récent.

```sh
npm install
npm run dev        # serveur local avec rechargement automatique
npm run check      # lint (Biome) + types (JSDoc, tsc) + tests (Vitest)
npm run build      # site de production dans dist/
npm run preview    # sert dist/ en local
```

## Organisation

```
index.html, outils/*.html   une page par outil
src/lib/                    calculs purs, sans DOM, couverts par tests/
src/ui/                     lecture des formulaires et affichage
src/ui/shared/              en-tête, navigation, thème, icônes SVG, résultats, bouton « Copier »
src/styles/main.css         styles : jetons light-dark(), thèmes, animations (prefers-reduced-motion)
```

Pour ajouter un outil : une page dans `outils/`, un module dans `src/lib/` (avec ses tests), un module dans `src/ui/`, puis une entrée dans `vite.config.js` et dans `OUTILS` (`src/ui/shared/layout.js`).

## Déploiement

Chaque push sur `main` lance `.github/workflows/deploy.yml` : vérifications, build, puis publication sur GitHub Pages
(Settings → Pages → Source : **GitHub Actions**).

Le site est servi sous `/site-outils-reseau/` (option `base` de `vite.config.js`) : à modifier si le dépôt change de nom.
