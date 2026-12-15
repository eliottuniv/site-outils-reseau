// Vérifie un brouillon Reddit lu sur l'entrée standard : titre, ligne vide, corps.
// Usage : node .claude/skills/human-reddit/verifier.mjs [--sans-lien | --commentaire] < brouillon.txt
//   --sans-lien   post sans aucun lien (subreddit qui supprime l'autopromotion)
//   --commentaire réponse sans titre, 1 à 3 lignes, un lien
import { readFileSync } from 'node:fs';

const commentaire = process.argv.includes('--commentaire');
const liensAttendus = process.argv.includes('--sans-lien') ? 0 : 1;
const [lignesMin, lignesMax] = commentaire ? [1, 3] : [4, 6];

const INTERDITS = [
  'game-changer', 'game changer', 'delve', 'seamless', 'elevate', 'streamline', "whether you're", 'leverage',
  'robust', 'unlock', 'empower', 'boost', 'supercharge', 'powerful', 'ultimate', 'must-have', 'comprehensive',
  'cutting-edge', 'dive in', 'deep dive', 'journey', 'navigate', 'landscape', 'tapestry', 'crucial', "in today's",
  "here's the thing", 'the best part', "let's", 'i hope this helps', 'happy subnetting', 'feel free to',
  'check it out', 'look no further', 'no signup', '100% free', 'incontournable', 'révolutionn', 'booster',
  'ultime', 'plongeons', 'découvrez', "n'hésitez pas", 'que vous soyez', "clin d'œil", 'sans effort',
  "c'est simple", '100 % gratuit', 'sans pub', 'hey everyone', 'fellow',
];

const texte = readFileSync(0, 'utf8').replace(/\r/g, '').replace(/[’‘]/g, "'").trim();
const lignes = texte.split('\n');
const titre = commentaire ? '' : lignes[0];
const corps = (commentaire ? lignes : lignes.slice(1)).filter((ligne) => ligne.trim());
const liens = (texte.match(/\S*labo-reseau\.fr\S*|https?:\/\/\S+|www\.\S+/g) ?? []).length;
const minuscules = texte.toLowerCase();
const echapper = (mot) => mot.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const problemes = [
  [/[—–]/.test(texte), 'tiret cadratin ou demi-cadratin'],
  [/\p{Extended_Pictographic}|[→✓★]/u.test(texte), 'emoji ou symbole décoratif'],
  [texte.includes('!'), "point d'exclamation"],
  [/^\s*([-*•+]|\d+[.)])\s/m.test(texte), 'liste à puces ou numérotée'],
  [/\*\*|__|^#|`|^\|/m.test(texte), 'mise en forme Markdown (gras, titre, code, tableau)'],
  [/\bit'?s not\b[^.]*\bit'?s\b/.test(minuscules), "construction « it's not X, it's Y »"],
  [titre.split(/\s+/).filter((mot) => /^\p{Lu}/u.test(mot)).length > 3, 'titre avec trop de majuscules'],
  [
    corps.length < lignesMin || corps.length > lignesMax,
    `${corps.length} lignes de corps (${lignesMin} à ${lignesMax} attendues)`,
  ],
  [liens !== liensAttendus, `${liens} lien(s), ${liensAttendus} attendu(s)`],
  ...INTERDITS.map((mot) => [new RegExp(`(^|[^\\p{L}])${echapper(mot)}`, 'u').test(minuscules), `mot interdit : ${mot}`]),
]
  .filter(([trouve]) => trouve)
  .map(([, message]) => message);

console.log(problemes.length ? problemes.join('\n') : 'OK');
process.exitCode = problemes.length ? 1 : 0;
