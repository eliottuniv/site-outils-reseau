/**
 * Décodeur GIF minimal, indépendant de l'encodeur de scripts/demo-vlsm.js, pour le vérifier : lit la
 * palette globale, les durées et les zones de chaque image, et recompose les images complètes
 * (disposition « laisser en place »).
 */

/**
 * @param {Uint8Array} donnees
 * @returns {{ largeur: number, hauteur: number, boucle: boolean, images: { duree: number, indices: Uint8Array }[], couleurs: Uint8Array }}
 */
export function decoderGIF(donnees) {
  const octet = (/** @type {number} */ i) => donnees[i];
  const mot = (/** @type {number} */ i) => donnees[i] | (donnees[i + 1] << 8);
  if (String.fromCharCode(...donnees.subarray(0, 6)) !== 'GIF89a') throw new Error('Signature GIF89a absente.');
  const largeur = mot(6);
  const hauteur = mot(8);
  const drapeaux = octet(10);
  if (!(drapeaux & 0x80)) throw new Error('Palette globale absente.');
  const tailleTable = 3 * 2 ** ((drapeaux & 7) + 1);
  const couleurs = donnees.slice(13, 13 + tailleTable);
  let i = 13 + tailleTable;
  let boucle = false;
  let duree = 0;
  const ecran = new Uint8Array(largeur * hauteur);
  /** @type {{ duree: number, indices: Uint8Array }[]} */
  const images = [];
  /** Lit une suite de sous-blocs à partir de i. */
  const sousBlocs = () => {
    /** @type {number[]} */
    const contenu = [];
    while (octet(i) !== 0) {
      const n = octet(i);
      contenu.push(...donnees.subarray(i + 1, i + 1 + n));
      i += n + 1;
    }
    i++;
    return Uint8Array.from(contenu);
  };
  for (;;) {
    const marque = octet(i++);
    if (marque === 0x3b) break;
    if (marque === 0x21) {
      const etiquette = octet(i++);
      if (etiquette === 0xf9) duree = mot(i + 2);
      if (etiquette === 0xff && String.fromCharCode(...donnees.subarray(i + 1, i + 12)) === 'NETSCAPE2.0')
        boucle = true;
      sousBlocs();
    } else if (marque === 0x2c) {
      const [x, y, l, h] = [mot(i), mot(i + 2), mot(i + 4), mot(i + 6)];
      if (octet(i + 8) & 0x80) throw new Error('Palette locale non prise en charge.');
      i += 9;
      const tailleMin = octet(i++);
      const zone = decompresser(sousBlocs(), tailleMin, l * h);
      for (let ligne = 0; ligne < h; ligne++)
        ecran.set(zone.subarray(ligne * l, (ligne + 1) * l), (y + ligne) * largeur + x);
      images.push({ duree, indices: ecran.slice() });
    } else {
      throw new Error(`Bloc inconnu 0x${marque.toString(16)} à l'octet ${i - 1}.`);
    }
  }
  return { largeur, hauteur, boucle, images, couleurs };
}

/**
 * Décompression LZW (variante GIF).
 * @param {Uint8Array} octets @param {number} tailleMin @param {number} attendu nombre d'indices
 */
function decompresser(octets, tailleMin, attendu) {
  const effacer = 1 << tailleMin;
  const fin = effacer + 1;
  const sortie = new Uint8Array(attendu);
  let n = 0;
  let taille = tailleMin + 1;
  /** @type {number[][]} */
  let table = [];
  const initialiser = () => {
    table = [];
    for (let c = 0; c < effacer; c++) table[c] = [c];
    table[effacer] = [];
    table[fin] = [];
    taille = tailleMin + 1;
  };
  initialiser();
  let position = 0;
  /** @type {number[] | null} */
  let precedent = null;
  for (;;) {
    let code = 0;
    for (let b = 0; b < taille; b++, position++) {
      if (position >> 3 >= octets.length) throw new Error('Flux LZW tronqué.');
      code |= ((octets[position >> 3] >> (position & 7)) & 1) << b;
    }
    if (code === effacer) {
      initialiser();
      precedent = null;
      continue;
    }
    if (code === fin) break;
    /** @type {number[]} */
    let chaine;
    if (code < table.length) chaine = table[code];
    else if (precedent && code === table.length) chaine = [...precedent, precedent[0]];
    else throw new Error(`Code LZW invalide ${code}.`);
    if (precedent) table.push([...precedent, chaine[0]]);
    for (const c of chaine) sortie[n++] = c;
    precedent = chaine;
    if (table.length === 1 << taille && taille < 12) taille++;
  }
  if (n !== attendu) throw new Error(`${n} indices décodés au lieu de ${attendu}.`);
  return sortie;
}
