/**
 * Génère les images Open Graph (1200 × 630) à partir de scripts/image-og.html, par une capture
 * de Chrome headless : aucune dépendance npm. Une image par langue : public/og-image.png pour les
 * pages françaises, public/og-image-en.png pour les pages anglaises (modèle ouvert avec ?lang=en).
 *
 * Usage : node scripts/image-og.js (les fichiers PNG sont écrits et versionnés).
 * À relancer si le modèle change. Chrome est cherché dans la variable CHROME, sinon à son
 * emplacement habituel sous Windows, macOS ou Linux.
 */

import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as attendre } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

export const LARGEUR = 1200;
export const HAUTEUR = 630;

const racine = resolve(import.meta.dirname, '..');
const modele = resolve(import.meta.dirname, 'image-og.html');
/** Image de chaque langue, et paramètre d'URL qui choisit les textes du modèle. */
const IMAGES = [
  { fichier: 'public/og-image.png', requete: '' },
  { fichier: 'public/og-image-en.png', requete: '?lang=en' },
];

const candidats = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
];
const chrome = candidats.find((chemin) => chemin && existsSync(chemin));
if (!chrome) throw new Error('Chrome introuvable : indiquez son chemin dans la variable CHROME.');

/**
 * Capture le modèle dans une langue.
 * @param {string} sortie chemin du PNG
 * @param {string} requete paramètres d'URL du modèle
 */
async function capturer(sortie, requete) {
  // Profil jetable : la capture ne dépend ni des réglages ni des extensions de l'utilisateur.
  const profil = mkdtempSync(join(tmpdir(), 'image-og-'));
  rmSync(sortie, { force: true });
  try {
    execFileSync(chrome, [
      '--headless=new',
      `--user-data-dir=${profil}`,
      '--no-first-run',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      // Polices du site lues dans public/fonts/ depuis le modèle local, chargées avant la capture.
      '--allow-file-access-from-files',
      '--virtual-time-budget=5000',
      `--window-size=${LARGEUR},${HAUTEUR}`,
      `--screenshot=${sortie}`,
      pathToFileURL(modele).href + requete,
    ]);
    // Sous Windows, chrome.exe peut rendre la main avant d'avoir écrit la capture : on l'attend
    // (taille stable entre deux lectures), 30 s au plus.
    let taille = -1;
    for (let essai = 0; essai < 60; essai++) {
      const actuelle = existsSync(sortie) ? statSync(sortie).size : -1;
      if (actuelle > 0 && actuelle === taille) break;
      taille = actuelle;
      await attendre(500);
    }
  } finally {
    rmSync(profil, { recursive: true, force: true });
  }

  // Contrôle des dimensions dans l'en-tête IHDR du PNG.
  const png = readFileSync(sortie);
  const [largeur, hauteur] = [png.readUInt32BE(16), png.readUInt32BE(20)];
  if (largeur !== LARGEUR || hauteur !== HAUTEUR) {
    throw new Error(`Image de ${largeur} × ${hauteur} au lieu de ${LARGEUR} × ${HAUTEUR}.`);
  }
  console.log(`${sortie} : ${largeur} × ${hauteur}, ${Math.round(png.length / 1024)} Kio`);
}

for (const { fichier, requete } of IMAGES) await capturer(resolve(racine, fichier), requete);
