/**
 * Icônes SVG au trait (grille 24 × 24), construites par le DOM : aucun HTML injecté.
 * Elles sont décoratives (aria-hidden) : le texte ou l'aria-label de leur parent porte le sens.
 */

const NS = 'http://www.w3.org/2000/svg';

/** @typedef {[string, Record<string, string>]} Forme élément SVG et ses attributs */

/** @satisfies {Record<string, Forme[]>} */
const FORMES = {
  logo: [
    ['circle', { cx: '12', cy: '5', r: '2.5' }],
    ['circle', { cx: '5', cy: '19', r: '2.5' }],
    ['circle', { cx: '19', cy: '19', r: '2.5' }],
    ['path', { d: 'M12 7.5V12m0 0-5.2 5M12 12l5.2 5' }],
  ],
  'sous-reseau': [
    ['rect', { x: '3', y: '3', width: '7.5', height: '7.5', rx: '1.5' }],
    ['rect', { x: '13.5', y: '3', width: '7.5', height: '7.5', rx: '1.5' }],
    ['rect', { x: '3', y: '13.5', width: '7.5', height: '7.5', rx: '1.5' }],
    ['path', { d: 'M17.25 14v6.5M14 17.25h6.5' }],
  ],
  convertisseur: [['path', { d: 'M7 4 3 8l4 4M3 8h14M17 12l4 4-4 4M21 16H7' }]],
  vlsm: [
    ['rect', { x: '3', y: '3.5', width: '18', height: '4.5', rx: '1.2' }],
    ['rect', { x: '3', y: '10', width: '11', height: '4.5', rx: '1.2' }],
    ['rect', { x: '3', y: '16.5', width: '6', height: '4.5', rx: '1.2' }],
    ['path', { d: 'M17 12.25h4M12 18.75h9' }],
  ],
  ipv6: [
    ['circle', { cx: '12', cy: '12', r: '9' }],
    ['path', { d: 'M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9M12 3C9.5 5.7 8.2 8.7 8.2 12s1.3 6.3 3.8 9' }],
  ],
  // Deux blocs qui se recouvrent, et un point (l'adresse testée) dans leur intersection.
  appartenance: [
    ['circle', { cx: '9', cy: '12', r: '6.5' }],
    ['circle', { cx: '15', cy: '12', r: '6.5' }],
    ['circle', { cx: '12', cy: '12', r: '1.25', fill: 'currentColor' }],
  ],
  // Trois routes qui convergent en une seule.
  agregation: [['path', { d: 'M3 5h4.5l5 7M3 19h4.5l5-7M3 12h18m-3-3 3 3-3 3' }]],
  // Repère de localisation : « où suis-je sur Internet ? ».
  'mon-ip': [
    ['path', { d: 'M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z' }],
    ['circle', { cx: '12', cy: '10', r: '2.5' }],
  ],
  // Globe : l'annuaire des noms de domaine.
  dns: [
    ['circle', { cx: '12', cy: '12', r: '9' }],
    ['path', { d: 'M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z' }],
  ],
  // Cadenas fermé : mots de passe.
  cadenas: [
    ['rect', { x: '4.5', y: '10.5', width: '15', height: '10.5', rx: '2' }],
    ['path', { d: 'M8 10.5V7a4 4 0 0 1 8 0v3.5M12 14.5v2.5' }],
  ],
  // Topologie : un équipement cœur relié à trois sous-réseaux.
  schema: [
    ['rect', { x: '9', y: '2.5', width: '6', height: '5', rx: '1.2' }],
    ['rect', { x: '2.5', y: '16.5', width: '5', height: '5', rx: '1.2' }],
    ['rect', { x: '9.5', y: '16.5', width: '5', height: '5', rx: '1.2' }],
    ['rect', { x: '16.5', y: '16.5', width: '5', height: '5', rx: '1.2' }],
    ['path', { d: 'M12 7.5v9M12 12H5v4.5M12 12h7v4.5' }],
  ],
  // Cible et flèche : s'entraîner, viser juste.
  entrainement: [
    ['circle', { cx: '11', cy: '13', r: '8' }],
    ['circle', { cx: '11', cy: '13', r: '4' }],
    ['circle', { cx: '11', cy: '13', r: '0.9', fill: 'currentColor' }],
    ['path', { d: 'M11 13 19.5 4.5M16.5 4.5h3v3' }],
  ],
  // Prise réseau (RJ45) : les ports.
  ports: [
    ['rect', { x: '3', y: '4', width: '18', height: '16', rx: '2' }],
    ['path', { d: 'M7 9h10v6h-2v2H9v-2H7Z' }],
    ['path', { d: 'M9.5 9v2.5M12 9v2.5M14.5 9v2.5' }],
  ],
  // Étiquette : les plages d'adresses réservées à un usage.
  adresses: [
    [
      'path',
      {
        d: 'M3 12.2V4.5A1.5 1.5 0 0 1 4.5 3h7.7a1.5 1.5 0 0 1 1.06.44l7.3 7.3a1.5 1.5 0 0 1 0 2.12l-7.7 7.7a1.5 1.5 0 0 1-2.12 0l-7.3-7.3A1.5 1.5 0 0 1 3 12.2Z',
      },
    ],
    ['circle', { cx: '8', cy: '8', r: '1.5' }],
  ],
  // Image : exports PNG.
  image: [
    ['rect', { x: '3', y: '4', width: '18', height: '16', rx: '2' }],
    ['circle', { cx: '9', cy: '9.5', r: '1.75' }],
    ['path', { d: 'm21 16-5-5-8 8' }],
  ],
  // Coupe : le bilan d'une série d'exercices.
  trophee: [
    ['path', { d: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z' }],
    ['path', { d: 'M7 6H4.5a2.5 2.5 0 0 0 2.6 4.3M17 6h2.5a2.5 2.5 0 0 1-2.6 4.3' }],
  ],
  // Deux flèches en cercle : tirer un nouveau résultat.
  regenerer: [['path', { d: 'M20 11a8 8 0 0 0-14.6-4.5M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5M20 20v-4h-4' }]],
  copier: [
    ['rect', { x: '9', y: '9', width: '12', height: '12', rx: '2' }],
    ['path', { d: 'M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5' }],
  ],
  valide: [['path', { d: 'M20 6 9 17l-5-5' }]],
  telecharger: [['path', { d: 'M12 4v11m-5-5 5 5 5-5M5 20h14' }]],
  soleil: [
    ['circle', { cx: '12', cy: '12', r: '4' }],
    [
      'path',
      {
        d: 'M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
      },
    ],
  ],
  lune: [['path', { d: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z' }]],
  menu: [['path', { d: 'M4 7h16M4 12h16M4 17h16' }]],
  fermer: [['path', { d: 'M6 6l12 12M18 6 6 18' }]],
  fleche: [['path', { d: 'M5 12h14m-6-6 6 6-6 6' }]],
  plus: [
    ['circle', { cx: '12', cy: '12', r: '8.5' }],
    ['path', { d: 'M12 8.5v7M8.5 12h7' }],
  ],
};

/** @typedef {keyof typeof FORMES} NomIcone */

/**
 * Crée une icône.
 * @param {NomIcone} nom
 * @param {string} [classe]
 * @returns {SVGSVGElement}
 */
export function icone(nom, classe = 'icone') {
  const svg = document.createElementNS(NS, 'svg');
  for (const [attribut, valeur] of Object.entries({
    class: classe,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '1.75',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
    focusable: 'false',
  })) {
    svg.setAttribute(attribut, valeur);
  }
  for (const [balise, attributs] of FORMES[nom]) {
    const forme = document.createElementNS(NS, balise);
    for (const [attribut, valeur] of Object.entries(attributs)) forme.setAttribute(attribut, valeur);
    svg.append(forme);
  }
  return svg;
}

/** Échappe une valeur d'attribut. @param {string} texte */
const echapper = (texte) => texte.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/**
 * Même icône que icone(), en texte HTML : utilisée au build pour écrire l'en-tête et les cartes dans
 * les pages (build/gabarit.js). Les attributs viennent de FORMES, jamais d'une saisie.
 * @param {NomIcone} nom
 * @param {string} [classe]
 */
export function iconeHTML(nom, classe = 'icone') {
  const formes = FORMES[nom]
    .map(([balise, attributs]) => {
      const attrs = Object.entries(attributs)
        .map(([a, v]) => ` ${a}="${echapper(v)}"`)
        .join('');
      return `<${balise}${attrs}></${balise}>`;
    })
    .join('');
  return (
    `<svg class="${echapper(classe)}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"` +
    ` stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${formes}</svg>`
  );
}
