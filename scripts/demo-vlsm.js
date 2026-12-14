/**
 * Démonstration animée (GIF) du calculateur VLSM, pour accompagner les publications sur les réseaux.
 *
 * Le script sert le build (dist/) sur un port local, ouvre la page VLSM dans Chrome ou Edge headless,
 * pilotés par le protocole DevTools (WebSocket natif de Node), tape un exercice caractère par caractère
 * et capture chaque étape. Les images sont ensuite encodées en GIF animé par le script lui-même
 * (palette commune, seule la zone modifiée de chaque image est écrite) : aucune dépendance npm.
 *
 * Usage : npm run build, puis node scripts/demo-vlsm.js [fichier.gif]
 * (par défaut dist/demo-vlsm.gif, hors du dépôt). Le navigateur est cherché comme pour
 * scripts/image-og.js : variable CHROME, sinon emplacement habituel de Chrome.
 */

import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve } from 'node:path';
import { setTimeout as attendre } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { inflateSync } from 'node:zlib';

/** Taille de la capture, en pixels CSS (facteur d'échelle 1). */
const LARGEUR = 960;
const HAUTEUR = 680;
/** Zoom appliqué à la page : le formulaire et le tableau tiennent ensemble dans la capture. */
const ZOOM = 0.8;
/**
 * Textes secondaires masqués pendant la démonstration (aides, exemples, option /31, export, copie) : le
 * formulaire et le résultat tiennent alors ensemble à l'écran, et le calcul se voit en direct.
 */
const CSS_DEMO = `
  main > .chapeau, .partage, .exemples, #formulaire .aide, #formulaire .case, #formulaire .erreur,
  .occupation-figure figcaption, #resultat > h3, #libre, #resultat > h2, #exports, .guide, .voir-aussi, #pied,
  .tableau-vlsm .action, .tableau-vlsm thead th:last-child { display: none !important; }
  #besoins { height: 7.4em; }
  #resultat { margin-top: 1.25rem; }
  input, textarea { caret-color: transparent; }
`;

/** Exercice tapé : celui du guide « Calculer un plan VLSM pas à pas ». */
const RESEAU = '172.16.0.0/22';
const BESOINS = 'Production 300\nAdministration 120\nR&D 60\nServeurs 25';

/** Durées d'affichage, en centièmes de seconde. */
const DUREE = { debut: 80, caractere: 6, besoin: 40, finDeLigne: 10, fin: 300 };

const racine = resolve(import.meta.dirname, '..');
const dist = resolve(racine, 'dist');
const sortie = resolve(process.argv[2] ?? resolve(dist, 'demo-vlsm.gif'));

// ---------- Serveur statique du build ----------------------------------------------------------

const TYPES = /** @type {Record<string, string>} */ ({
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
});

/** Sert dist/ sur un port libre de 127.0.0.1. @returns {Promise<import('node:http').Server>} */
function servir() {
  if (!existsSync(resolve(dist, 'outils/vlsm.html'))) throw new Error('Lancez d’abord npm run build.');
  const serveur = createServer((requete, reponse) => {
    const chemin = decodeURIComponent(new URL(requete.url ?? '/', 'http://x').pathname);
    const fichier = normalize(join(dist, chemin.endsWith('/') ? `${chemin}index.html` : chemin));
    if (!fichier.startsWith(dist) || !existsSync(fichier)) {
      reponse.writeHead(404).end();
      return;
    }
    reponse.writeHead(200, { 'content-type': TYPES[extname(fichier)] ?? 'application/octet-stream' });
    reponse.end(readFileSync(fichier));
  });
  return new Promise((ok) => serveur.listen(0, '127.0.0.1', () => ok(serveur)));
}

// ---------- Navigateur piloté par le protocole DevTools ----------------------------------------

const candidats = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
];

/** Client minimal du protocole DevTools : envoi de commandes et attente d'événements. */
class DevTools {
  /** @param {WebSocket} ws */
  constructor(ws) {
    this.ws = ws;
    this.numero = 0;
    /** @type {Map<number, { ok: (v: any) => void, echec: (e: Error) => void }>} */
    this.attentes = new Map();
    /** @type {Map<string, () => void>} */
    this.evenements = new Map();
    ws.addEventListener('message', (e) => {
      const message = JSON.parse(String(e.data));
      const attente = this.attentes.get(message.id);
      if (attente) {
        this.attentes.delete(message.id);
        if (message.error) attente.echec(new Error(`${message.error.message} (${message.error.code})`));
        else attente.ok(message.result);
      } else if (message.method) {
        this.evenements.get(message.method)?.();
      }
    });
  }

  /** @param {string} methode @param {Record<string, unknown>} [parametres] @returns {Promise<any>} */
  envoyer(methode, parametres = {}) {
    const id = ++this.numero;
    this.ws.send(JSON.stringify({ id, method: methode, params: parametres }));
    return new Promise((ok, echec) => this.attentes.set(id, { ok, echec }));
  }

  /** @param {string} methode */
  prochain(methode) {
    return new Promise((ok) => this.evenements.set(methode, () => ok(undefined)));
  }

  /** Évalue une expression dans la page. @param {string} expression */
  async evaluer(expression) {
    const { result, exceptionDetails } = await this.envoyer('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (exceptionDetails) throw new Error(`Script de la page : ${exceptionDetails.text}`);
    return result.value;
  }
}

/**
 * Lance le navigateur headless sur un profil jetable et se connecte à son onglet.
 * @returns {Promise<{ outils: DevTools, fermer: () => void }>}
 */
async function lancerNavigateur() {
  const chrome = candidats.find((chemin) => chemin && existsSync(chemin));
  if (!chrome) throw new Error('Chrome introuvable : indiquez son chemin (ou celui d’Edge) dans la variable CHROME.');
  const profil = mkdtempSync(join(tmpdir(), 'demo-vlsm-'));
  const processus = spawn(
    chrome,
    [
      '--headless=new',
      `--user-data-dir=${profil}`,
      '--remote-debugging-port=0',
      '--no-first-run',
      '--hide-scrollbars',
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  const fermer = () => {
    processus.kill();
    // Le navigateur garde des fichiers du profil ouverts un instant après sa fermeture.
    setTimeout(() => rmSync(profil, { recursive: true, force: true }), 1500).unref();
  };
  try {
    // Le navigateur écrit son port de débogage dans le profil.
    const fichierPort = join(profil, 'DevToolsActivePort');
    for (let essai = 0; essai < 100 && !existsSync(fichierPort); essai++) await attendre(100);
    const port = readFileSync(fichierPort, 'utf8').split('\n')[0];
    const cibles = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    const onglet = cibles.find((/** @type {{ type: string }} */ c) => c.type === 'page');
    const ws = new WebSocket(onglet.webSocketDebuggerUrl);
    await new Promise((ok, echec) => {
      ws.addEventListener('open', ok);
      ws.addEventListener('error', echec);
    });
    return { outils: new DevTools(ws), fermer };
  } catch (erreur) {
    fermer();
    throw erreur;
  }
}

// ---------- Décodage PNG (captures) -------------------------------------------------------------

/**
 * Décode un PNG 8 bits RVB ou RVBA, non entrelacé, comme ceux des captures du navigateur.
 * @param {Buffer} png
 * @returns {{ largeur: number, hauteur: number, rvb: Uint8Array }} pixels RVB (3 octets par pixel)
 */
export function decoderPNG(png) {
  let position = 8;
  let largeur = 0;
  let hauteur = 0;
  let canaux = 0;
  /** @type {Buffer[]} */
  const donnees = [];
  while (position < png.length) {
    const longueur = png.readUInt32BE(position);
    const type = png.toString('latin1', position + 4, position + 8);
    const contenu = png.subarray(position + 8, position + 8 + longueur);
    if (type === 'IHDR') {
      largeur = contenu.readUInt32BE(0);
      hauteur = contenu.readUInt32BE(4);
      if (contenu[8] !== 8 || contenu[12] !== 0)
        throw new Error('PNG non pris en charge (profondeur ou entrelacement).');
      canaux = { 2: 3, 6: 4 }[contenu[9]] ?? 0;
      if (!canaux) throw new Error(`PNG non pris en charge (type de couleur ${contenu[9]}).`);
    } else if (type === 'IDAT') {
      donnees.push(contenu);
    }
    position += 12 + longueur;
  }
  const brut = inflateSync(Buffer.concat(donnees));
  const ligne = largeur * canaux;
  const pixels = new Uint8Array(ligne * hauteur);
  for (let y = 0; y < hauteur; y++) {
    const filtre = brut[y * (ligne + 1)];
    const source = y * (ligne + 1) + 1;
    const cible = y * ligne;
    for (let x = 0; x < ligne; x++) {
      const a = x >= canaux ? pixels[cible + x - canaux] : 0;
      const b = y > 0 ? pixels[cible - ligne + x] : 0;
      const c = x >= canaux && y > 0 ? pixels[cible - ligne + x - canaux] : 0;
      let predit = 0;
      if (filtre === 1) predit = a;
      else if (filtre === 2) predit = b;
      else if (filtre === 3) predit = (a + b) >> 1;
      else if (filtre === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        predit = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      pixels[cible + x] = (brut[source + x] + predit) & 0xff;
    }
  }
  const rvb = new Uint8Array(largeur * hauteur * 3);
  for (let i = 0, j = 0; i < rvb.length; i += 3, j += canaux) {
    rvb[i] = pixels[j];
    rvb[i + 1] = pixels[j + 1];
    rvb[i + 2] = pixels[j + 2];
  }
  return { largeur, hauteur, rvb };
}

// ---------- Encodage GIF ------------------------------------------------------------------------

/** Clé 15 bits (5 bits par canal) d'une couleur. */
const cle15 = (/** @type {number} */ r, /** @type {number} */ v, /** @type {number} */ b) =>
  ((r >> 3) << 10) | ((v >> 3) << 5) | (b >> 3);

/**
 * Palette commune de 256 couleurs au plus : les teintes (sur 15 bits) les plus fréquentes de toutes
 * les images, chacune à la moyenne des pixels qu'elle regroupe. Une interface a peu de couleurs : cette
 * méthode simple suffit, sans tramage.
 * @param {Uint8Array[]} images pixels RVB
 */
export function palette(images) {
  const effectifs = new Float64Array(32768);
  const sommes = new Float64Array(32768 * 3);
  for (const rvb of images) {
    for (let i = 0; i < rvb.length; i += 3) {
      const k = cle15(rvb[i], rvb[i + 1], rvb[i + 2]);
      effectifs[k]++;
      sommes[k * 3] += rvb[i];
      sommes[k * 3 + 1] += rvb[i + 1];
      sommes[k * 3 + 2] += rvb[i + 2];
    }
  }
  const retenues = [...effectifs.keys()]
    .filter((k) => effectifs[k] > 0)
    .sort((a, b) => effectifs[b] - effectifs[a])
    .slice(0, 256);
  const couleurs = new Uint8Array(256 * 3);
  retenues.forEach((k, i) => {
    for (let c = 0; c < 3; c++) couleurs[i * 3 + c] = Math.round(sommes[k * 3 + c] / effectifs[k]);
  });
  // Indice de la couleur la plus proche pour chaque clé 15 bits, calculé à la demande.
  const correspondance = new Int16Array(32768).fill(-1);
  /** @param {number} k */
  const indice = (k) => {
    if (correspondance[k] >= 0) return correspondance[k];
    const [r, v, b] = [((k >> 10) << 3) + 4, (((k >> 5) & 31) << 3) + 4, ((k & 31) << 3) + 4];
    let meilleur = 0;
    let ecart = Number.POSITIVE_INFINITY;
    for (let i = 0; i < retenues.length; i++) {
      const d =
        (couleurs[i * 3] - r) ** 2 * 2 + (couleurs[i * 3 + 1] - v) ** 2 * 4 + (couleurs[i * 3 + 2] - b) ** 2 * 3;
      if (d < ecart) [ecart, meilleur] = [d, i];
    }
    correspondance[k] = meilleur;
    return meilleur;
  };
  /** @param {Uint8Array} rvb @returns {Uint8Array} indices dans la palette */
  const indexer = (rvb) => {
    const indices = new Uint8Array(rvb.length / 3);
    for (let i = 0, j = 0; j < indices.length; i += 3, j++) indices[j] = indice(cle15(rvb[i], rvb[i + 1], rvb[i + 2]));
    return indices;
  };
  return { couleurs, indexer };
}

/**
 * Compression LZW d'une image GIF (taille de code minimale 8), découpée en sous-blocs de 255 octets.
 * @param {Uint8Array} indices
 */
export function lzw(indices) {
  const effacer = 256;
  const fin = 257;
  /** @type {number[]} */
  const octets = [];
  let tampon = 0;
  let bits = 0;
  let taille = 9;
  let suivant = fin + 1;
  let table = new Map();
  const ecrire = (/** @type {number} */ code) => {
    tampon |= code << bits;
    bits += taille;
    while (bits >= 8) {
      octets.push(tampon & 0xff);
      tampon >>>= 8;
      bits -= 8;
    }
  };
  ecrire(effacer);
  let prefixe = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const cle = (prefixe << 8) | k;
    const code = table.get(cle);
    if (code !== undefined) {
      prefixe = code;
      continue;
    }
    ecrire(prefixe);
    if (suivant === 4096) {
      ecrire(effacer);
      table = new Map();
      suivant = fin + 1;
      taille = 9;
    } else {
      if (suivant >= 1 << taille) taille++;
      table.set(cle, suivant++);
    }
    prefixe = k;
  }
  ecrire(prefixe);
  ecrire(fin);
  if (bits > 0) octets.push(tampon & 0xff);
  /** @type {number[]} */
  const blocs = [8];
  for (let i = 0; i < octets.length; i += 255) {
    const morceau = octets.slice(i, i + 255);
    blocs.push(morceau.length, ...morceau);
  }
  blocs.push(0);
  return Uint8Array.from(blocs);
}

/**
 * GIF animé en boucle. Chaque image n'écrit que le rectangle qui a changé depuis la précédente ;
 * une image identique allonge simplement la durée de la précédente.
 * @param {{ largeur: number, hauteur: number, images: { rvb: Uint8Array, duree: number }[] }} animation
 *   durées en centièmes de seconde
 */
export function encoderGIF({ largeur, hauteur, images }) {
  const { couleurs, indexer } = palette(images.map((i) => i.rvb));
  /** @type {{ x: number, y: number, l: number, h: number, indices: Uint8Array, duree: number }[]} */
  const trames = [];
  /** @type {Uint8Array | null} */
  let precedente = null;
  for (const { rvb, duree } of images) {
    const indices = indexer(rvb);
    let [x0, y0, x1, y1] = [largeur, hauteur, -1, -1];
    if (precedente) {
      for (let y = 0; y < hauteur; y++) {
        for (let x = 0; x < largeur; x++) {
          const i = y * largeur + x;
          if (indices[i] !== precedente[i]) {
            if (x < x0) x0 = x;
            if (x > x1) x1 = x;
            if (y < y0) y0 = y;
            if (y > y1) y1 = y;
          }
        }
      }
    } else {
      [x0, y0, x1, y1] = [0, 0, largeur - 1, hauteur - 1];
    }
    if (x1 < 0) {
      trames[trames.length - 1].duree += duree;
      continue;
    }
    const [l, h] = [x1 - x0 + 1, y1 - y0 + 1];
    const zone = new Uint8Array(l * h);
    for (let y = 0; y < h; y++) zone.set(indices.subarray((y0 + y) * largeur + x0, (y0 + y) * largeur + x0 + l), y * l);
    trames.push({ x: x0, y: y0, l, h, indices: zone, duree });
    precedente = indices;
  }
  const mot = (/** @type {number} */ n) => [n & 0xff, n >> 8];
  /** @type {(number[] | Uint8Array)[]} */
  const parties = [
    [...Buffer.from('GIF89a', 'latin1'), ...mot(largeur), ...mot(hauteur), 0xf7, 0, 0],
    couleurs,
    // Bloc NETSCAPE2.0 : lecture en boucle infinie.
    [0x21, 0xff, 11, ...Buffer.from('NETSCAPE2.0', 'latin1'), 3, 1, 0, 0, 0],
  ];
  for (const t of trames) {
    // Disposition 1 : l'image reste en place, la suivante ne redessine que sa zone.
    parties.push([0x21, 0xf9, 4, 0x04, ...mot(t.duree), 0, 0]);
    parties.push([0x2c, ...mot(t.x), ...mot(t.y), ...mot(t.l), ...mot(t.h), 0]);
    parties.push(lzw(t.indices));
  }
  parties.push([0x3b]);
  return { gif: Buffer.concat(parties.map((p) => Buffer.from(p))), trames: trames.length };
}

// ---------- Scénario ---------------------------------------------------------------------------

/** Tape l'exercice dans la page VLSM et renvoie les captures, avec leur durée d'affichage. */
async function capturer() {
  const serveur = await servir();
  const adresse = /** @type {import('node:net').AddressInfo} */ (serveur.address());
  const { outils, fermer } = await lancerNavigateur();
  try {
    await outils.envoyer('Page.enable');
    await outils.envoyer('Emulation.setDeviceMetricsOverride', {
      width: LARGEUR,
      height: HAUTEUR,
      deviceScaleFactor: 1,
      mobile: false,
    });
    // Thème sombre, celui de l'image de partage.
    await outils.envoyer('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
    const charge = outils.prochain('Page.loadEventFired');
    await outils.envoyer('Page.navigate', { url: `http://127.0.0.1:${adresse.port}/outils/vlsm.html` });
    await charge;
    await outils.evaluer(`(async () => {
      document.documentElement.style.zoom = '${ZOOM}';
      await document.fonts.ready;
      for (const id of ['reseau', 'besoins']) {
        const champ = document.getElementById(id);
        champ.value = '';
        champ.dispatchEvent(new Event('input', { bubbles: true }));
      }
      // Curseur masqué aussi : son clignotement ferait varier les images sans raison.
      const style = document.createElement('style');
      style.textContent = ${JSON.stringify(CSS_DEMO)};
      document.head.append(style);
      window.scrollTo(0, 0);
    })()`);
    await attendre(1200); // fin des animations d'apparition

    /** @type {{ rvb: Uint8Array, duree: number }[]} */
    const images = [];
    let dimensions = { largeur: 0, hauteur: 0 };
    const photo = async (/** @type {number} */ duree) => {
      await attendre(90); // rendu du calcul et des transitions courtes
      const { data } = await outils.envoyer('Page.captureScreenshot', { format: 'png' });
      const { largeur, hauteur, rvb } = decoderPNG(Buffer.from(data, 'base64'));
      dimensions = { largeur, hauteur };
      images.push({ rvb, duree });
    };
    /** Tape un texte dans un champ, morceau par morceau, avec une capture après chacun. */
    const taper = async (/** @type {string} */ id, /** @type {string[]} */ morceaux, /** @type {number} */ duree) => {
      await outils.evaluer(`document.getElementById('${id}').focus()`);
      for (const morceau of morceaux) {
        await outils.envoyer('Input.insertText', { text: morceau });
        await photo(morceau === '\n' ? DUREE.finDeLigne : duree);
      }
    };

    await photo(DUREE.debut);
    await taper('reseau', [...RESEAU], DUREE.caractere);
    // Une ligne sans nombre est invalide et masquerait le résultat : le nom arrive avec le premier
    // chiffre, puis les chiffres suivants un à un (le masque s'ajuste en direct : 3, 30, 300 hôtes).
    const lignes = BESOINS.split('\n');
    for (const [i, ligne] of lignes.entries()) {
      const [, nom, premier, reste] = /** @type {RegExpMatchArray} */ (ligne.match(/^(.* )(\d)(\d*)$/));
      await taper('besoins', [nom + premier, ...reste, ...(i < lignes.length - 1 ? ['\n'] : [])], DUREE.besoin);
    }
    await attendre(600); // barre d'occupation : fin de l'animation de remplissage
    await photo(DUREE.fin);
    return { ...dimensions, images };
  } finally {
    fermer();
    serveur.close();
  }
}

// Lancé directement (pas importé par les tests) : capture et écriture du GIF.
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const { largeur, hauteur, images } = await capturer();
  const { gif, trames } = encoderGIF({ largeur, hauteur, images });
  writeFileSync(sortie, gif);
  const duree = images.reduce((total, i) => total + i.duree, 0) / 100;
  console.log(
    `${sortie} : ${largeur} × ${hauteur}, ${trames} images, ${duree.toFixed(1)} s, ${Math.round(gif.length / 1024)} Kio`,
  );
}
