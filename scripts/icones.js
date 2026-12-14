/**
 * Génère les icônes PNG de la PWA à partir du dessin de public/favicon.svg, sans dépendance :
 * le logo de la charte v2 (trois nœuds en anneaux reliés en Y, orange sur surface sombre) est
 * rastérisé par distances, avec anticrénelage par suréchantillonnage, puis encodé en PNG avec node:zlib.
 *
 * Usage : node scripts/icones.js (les fichiers sont écrits dans public/ et versionnés).
 * À relancer si le favicon change.
 */

import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';

/** Surface du logo (--surface-2 sombre) et accent orange (--accent sombre). */
const FOND = [0x18, 0x1e, 0x20];
const ORANGE = [0xff, 0x7a, 0x33];

// Dessin du favicon, dans son repère 32 × 32 : trait de 2,2 à bouts ronds.
const SEGMENTS = [
  [16, 11.5, 16, 16],
  [16, 16, 10.8, 21],
  [16, 16, 21.2, 21],
];
const DEMI_TRAIT = 1.1;
const NOEUDS = [
  [16, 9],
  [9, 23],
  [23, 23],
];
const RAYON_NOEUD = 2.5;

/** Distance d'un point à un segment. */
function distanceSegment(px, py, [ax, ay, bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

/** Vrai si le point (repère 32 × 32) est sur le trait orange : liaisons ou anneaux des nœuds. */
function dansMotif(x, y) {
  return (
    SEGMENTS.some((s) => distanceSegment(x, y, s) <= DEMI_TRAIT) ||
    NOEUDS.some(([cx, cy]) => Math.abs(Math.hypot(x - cx, y - cy) - RAYON_NOEUD) <= DEMI_TRAIT)
  );
}

/** Vrai si le point (repère 32 × 32) est dans le carré aux coins arrondis (rx = 6). */
function dansFond(x, y) {
  const r = 6;
  const qx = Math.max(r - x, 0, x - (32 - r));
  const qy = Math.max(r - y, 0, y - (32 - r));
  return Math.hypot(qx, qy) <= r;
}

/**
 * @param {number} taille côté en pixels
 * @param {{ pleinCadre: boolean, echelle: number }} options pleinCadre : fond carré sans
 *   transparence (icônes « maskable » et Apple) ; echelle : taille du motif (1 = comme le favicon)
 */
function rasteriser(taille, { pleinCadre, echelle }) {
  const N = 4; // suréchantillonnage N × N par pixel
  const pixels = Buffer.alloc(taille * taille * 4);
  for (let py = 0; py < taille; py++) {
    for (let px = 0; px < taille; px++) {
      let fond = 0;
      let motif = 0;
      for (let sy = 0; sy < N; sy++) {
        for (let sx = 0; sx < N; sx++) {
          const x = ((px + (sx + 0.5) / N) / taille) * 32;
          const y = ((py + (sy + 0.5) / N) / taille) * 32;
          if (!pleinCadre && !dansFond(x, y)) continue;
          fond++;
          if (dansMotif(16 + (x - 16) / echelle, 16 + (y - 16) / echelle)) motif++;
        }
      }
      const i = (py * taille + px) * 4;
      const part = fond ? motif / fond : 0;
      for (let c = 0; c < 3; c++) pixels[i + c] = Math.round(FOND[c] + (ORANGE[c] - FOND[c]) * part);
      pixels[i + 3] = Math.round((fond / (N * N)) * 255);
    }
  }
  return pixels;
}

function bloc(type, donnees) {
  const corps = Buffer.concat([Buffer.from(type, 'ascii'), donnees]);
  const longueur = Buffer.alloc(4);
  longueur.writeUInt32BE(donnees.length);
  const controle = Buffer.alloc(4);
  controle.writeUInt32BE(crc32(corps));
  return Buffer.concat([longueur, corps, controle]);
}

function png(taille, pixels) {
  const entete = Buffer.alloc(13);
  entete.writeUInt32BE(taille, 0);
  entete.writeUInt32BE(taille, 4);
  entete[8] = 8; // 8 bits par canal
  entete[9] = 6; // RVBA
  const lignes = Buffer.alloc(taille * (taille * 4 + 1));
  for (let y = 0; y < taille; y++) {
    lignes[y * (taille * 4 + 1)] = 0; // pas de filtre
    pixels.copy(lignes, y * (taille * 4 + 1) + 1, y * taille * 4, (y + 1) * taille * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloc('IHDR', entete),
    bloc('IDAT', deflateSync(lignes, { level: 9 })),
    bloc('IEND', Buffer.alloc(0)),
  ]);
}

const ICONES = [
  { fichier: 'pwa-192x192.png', taille: 192, pleinCadre: false, echelle: 1 },
  { fichier: 'pwa-512x512.png', taille: 512, pleinCadre: false, echelle: 1 },
  // « maskable » : le système découpe l'icône (cercle, goutte…) ; le motif reste dans la zone sûre centrale.
  { fichier: 'maskable-512x512.png', taille: 512, pleinCadre: true, echelle: 0.72 },
  // iOS arrondit lui-même les coins et refuse la transparence.
  { fichier: 'apple-touch-icon-180x180.png', taille: 180, pleinCadre: true, echelle: 0.85 },
];

for (const { fichier, taille, ...options } of ICONES) {
  writeFileSync(resolve(import.meta.dirname, '../public', fichier), png(taille, rasteriser(taille, options)));
  console.log(`public/${fichier}`);
}
