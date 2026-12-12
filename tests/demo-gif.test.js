import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { decoderPNG, encoderGIF, lzw, palette } from '../scripts/demo-vlsm.js';
import { decoderGIF } from './aides/gif.js';

/** @typedef {{ x: number, y: number, l: number, h: number, couleur: number[] }} Rectangle */

/**
 * Image RVB unie, avec un rectangle d'une autre couleur.
 * @param {number} largeur @param {number} hauteur @param {number[]} fond @param {Rectangle | null} [rect]
 */
function image(largeur, hauteur, fond, rect = null) {
  const rvb = new Uint8Array(largeur * hauteur * 3);
  for (let y = 0; y < hauteur; y++) {
    for (let x = 0; x < largeur; x++) {
      const dans = rect && x >= rect.x && x < rect.x + rect.l && y >= rect.y && y < rect.y + rect.h;
      rvb.set(dans ? rect.couleur : fond, (y * largeur + x) * 3);
    }
  }
  return rvb;
}

/**
 * Couleur RVB d'un pixel d'une image décodée.
 * @param {ReturnType<typeof decoderGIF>} gif @param {number} n @param {number} x @param {number} y
 */
const pixel = (gif, n, x, y) => {
  const i = gif.images[n].indices[y * gif.largeur + x] * 3;
  return [...gif.couleurs.subarray(i, i + 3)];
};

describe('encoderGIF', () => {
  const [l, h] = [40, 30];
  const bleu = [31, 95, 191];
  const noir = [10, 14, 22];
  const orange = [255, 184, 112];
  const images = [
    { rvb: image(l, h, noir), duree: 50 },
    { rvb: image(l, h, noir, { x: 5, y: 4, l: 10, h: 6, couleur: bleu }), duree: 20 },
    { rvb: image(l, h, noir, { x: 5, y: 4, l: 10, h: 6, couleur: bleu }), duree: 30 },
    { rvb: image(l, h, noir, { x: 20, y: 10, l: 8, h: 8, couleur: orange }), duree: 100 },
  ];
  const { gif, trames } = encoderGIF({ largeur: l, hauteur: h, images });
  const lu = decoderGIF(gif);

  it('produit un GIF89a en boucle, aux dimensions demandées', () => {
    expect(gif.subarray(0, 6).toString('latin1')).toBe('GIF89a');
    expect([lu.largeur, lu.hauteur, lu.boucle]).toEqual([l, h, true]);
  });
  it('fusionne une image identique à la précédente en allongeant sa durée', () => {
    expect(trames).toBe(3);
    expect(lu.images.map((i) => i.duree)).toEqual([50, 50, 100]);
  });
  it('restitue exactement les couleurs d’une interface (peu de teintes)', () => {
    expect(pixel(lu, 0, 0, 0)).toEqual(noir);
    expect(pixel(lu, 1, 6, 5)).toEqual(bleu);
    expect(pixel(lu, 1, 30, 20)).toEqual(noir);
    // Image 3 : le bleu a disparu, l'orange est apparu (zone modifiée englobant les deux).
    expect(pixel(lu, 2, 6, 5)).toEqual(noir);
    expect(pixel(lu, 2, 21, 11)).toEqual(orange);
  });
});

describe('lzw', () => {
  it('reste décodable au-delà de 4 096 codes (réinitialisation de la table)', () => {
    const indices = Uint8Array.from({ length: 60_000 }, (_, i) => (i * 7919 + (i >> 5)) % 251);
    const [largeur, hauteur] = [300, 200];
    // Une seule image : on encapsule le flux à la main pour le décodeur.
    const donnees = Buffer.concat([
      Buffer.from('GIF89a', 'latin1'),
      Buffer.from([largeur & 255, largeur >> 8, hauteur & 255, hauteur >> 8, 0xf7, 0, 0]),
      Buffer.alloc(768),
      Buffer.from([0x2c, 0, 0, 0, 0, largeur & 255, largeur >> 8, hauteur & 255, hauteur >> 8, 0]),
      Buffer.from(lzw(indices)),
      Buffer.from([0x3b]),
    ]);
    expect(decoderGIF(donnees).images[0].indices).toEqual(indices);
  });
});

describe('palette', () => {
  it('garde au plus 256 couleurs et associe chaque pixel à la plus proche', () => {
    const degrade = Uint8Array.from({ length: 1000 * 3 }, (_, i) => (i * 37) % 256);
    const { couleurs, indexer } = palette([degrade]);
    expect(couleurs).toHaveLength(768);
    const indices = indexer(degrade);
    for (let p = 0; p < 1000; p += 97) {
      const ecart = [0, 1, 2].map((c) => Math.abs(couleurs[indices[p] * 3 + c] - degrade[p * 3 + c]));
      expect(Math.max(...ecart)).toBeLessThan(48);
    }
  });
});

describe('decoderPNG', () => {
  it('décode un PNG RVBA filtré (Sub, Up, Average, Paeth)', () => {
    const [largeur, hauteur] = [3, 4];
    const pixels = Uint8Array.from({ length: largeur * hauteur * 4 }, (_, i) => (i * 29 + 7) % 256);
    const ligne = largeur * 4;
    const brut = Buffer.alloc((ligne + 1) * hauteur);
    for (let y = 0; y < hauteur; y++) {
      const filtre = y + 1; // 1 Sub, 2 Up, 3 Average, 4 Paeth
      brut[y * (ligne + 1)] = filtre;
      for (let x = 0; x < ligne; x++) {
        const a = x >= 4 ? pixels[y * ligne + x - 4] : 0;
        const b = y > 0 ? pixels[(y - 1) * ligne + x] : 0;
        const c = x >= 4 && y > 0 ? pixels[(y - 1) * ligne + x - 4] : 0;
        const p = a + b - c;
        const paeth =
          Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c)
            ? a
            : Math.abs(p - b) <= Math.abs(p - c)
              ? b
              : c;
        const predit = [0, a, b, (a + b) >> 1, paeth][filtre];
        brut[y * (ligne + 1) + 1 + x] = (pixels[y * ligne + x] - predit) & 255;
      }
    }
    const bloc = (/** @type {string} */ type, /** @type {Buffer} */ contenu) => {
      const longueur = Buffer.alloc(4);
      longueur.writeUInt32BE(contenu.length);
      return Buffer.concat([longueur, Buffer.from(type, 'latin1'), contenu, Buffer.alloc(4)]);
    };
    const entete = Buffer.alloc(13);
    entete.writeUInt32BE(largeur, 0);
    entete.writeUInt32BE(hauteur, 4);
    entete[8] = 8;
    entete[9] = 6;
    const png = Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      bloc('IHDR', entete),
      bloc('IDAT', deflateSync(brut)),
      bloc('IEND', Buffer.alloc(0)),
    ]);
    const { rvb } = decoderPNG(png);
    const attendu = Uint8Array.from(
      { length: largeur * hauteur * 3 },
      (_, i) => pixels[Math.floor(i / 3) * 4 + (i % 3)],
    );
    expect(rvb).toEqual(attendu);
  });
});
