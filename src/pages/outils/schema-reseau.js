/**
 * Page « Schéma réseau et plan d'adressage » : lit la saisie, dessine le schéma (SVG construit par le
 * DOM avec createElementNS : aucune saisie n'est injectée en HTML), affiche le plan d'adressage et la
 * configuration Cisco IOS, et exporte l'image (PNG haute définition, SVG, presse-papiers).
 */

import { ajouterExemples } from '../../components/ui/exemples.js';
import { icone } from '../../components/ui/icones.js';
import {
  annonceDifferee,
  boutonCopier,
  element,
  gestionSaisieMultiple,
  telecharger,
} from '../../components/ui/resultats.js';
import { ErreurSaisie, parseAdresseEtMasque } from '../../core/ipv4/index.js';
import {
  cellulesPlan,
  configurationIOS,
  construirePlan,
  dessinerSchema,
  fichierSVG,
  lignesDepuisVLSM,
  lireWAN,
  modeles,
  nomFichier,
  parseSousReseaux,
  planCSV,
  planMarkdown,
  serialiserSVG,
  sousTitre,
  verifierWAN,
} from '../../core/schema/index.js';
import { calculerVLSM, parseBesoins } from '../../core/vlsm.js';
import { compte, tr } from '../../i18n/index.js';
import { annoncer, creer } from '../commun.js';
import { partagerParURL } from '../partage-url.js';

/** @typedef {import('../../core/schema/index.js').Plan} Plan */
/** @typedef {import('../../core/schema/index.js').NoeudSVG} NoeudSVG */
/** @typedef {import('../../core/schema/index.js').Theme} Theme */
/** @typedef {import('../../components/ui/icones.js').NomIcone} NomIcone */

const NS = 'http://www.w3.org/2000/svg';

/** Nombre de couleurs de la palette des sous-réseaux (classes seg-0 à seg-7, mêmes teintes que le schéma). */
const NB_COULEURS = 8;

/**
 * Taille maximale du PNG, en pixels : Safari sur iOS refuse les canevas de plus de 16,7 millions de
 * pixels. Le schéma est rendu jusqu'à 3 fois sa taille (net sur un écran haute densité ou imprimé).
 */
const PIXELS_MAX = 16e6;

const resultat = element('resultat', HTMLElement);
const champTitre = element('titre', HTMLInputElement);
const champMethode = element('methode', HTMLSelectElement);
const champEquipement = element('equipement', HTMLInputElement);
const champInterfaces = element('interfaces', HTMLSelectElement);
const champPasserelle = element('passerelle', HTMLSelectElement);
const champWAN = element('wan', HTMLInputElement);
const champReseaux = element('reseaux', HTMLTextAreaElement);
const choixTheme = element('theme-schema', HTMLSelectElement);
const zoneSchema = element('schema', HTMLDivElement);
const resume = element('resume', HTMLParagraphElement);
const remarques = element('remarques', HTMLDivElement);
const corpsPlan = element('lignes-plan', HTMLTableSectionElement);
const configs = element('configs', HTMLDivElement);
const formulaireHTML = element('formulaire', HTMLFormElement);

const formulaire = gestionSaisieMultiple([champWAN, champReseaux], element('erreur', HTMLParagraphElement), resultat);
const annonce = annonceDifferee();

/** Dernier plan valide : les exports le lisent au moment du clic. @type {Plan | null} */
let plan = null;

const methode = () => {
  const valeur = champMethode.value;
  return valeur === 'routeur' || valeur === 'l3' ? valeur : 'trunk';
};

function calculer() {
  const lignes = formulaire.lire(champReseaux, () => parseSousReseaux(champReseaux.value));
  const wan = formulaire.lire(champWAN, () => verifierWAN(lireWAN(champWAN.value), lignes));
  const nouveau = formulaire.lire(champReseaux, () =>
    construirePlan({
      titre: champTitre.value,
      methode: methode(),
      equipement: champEquipement.value,
      nommage: champInterfaces.value,
      convention: champPasserelle.value === 'derniere' ? 'derniere' : 'premiere',
      wan,
      lignes,
    }),
  );
  plan = nouveau;
  resume.textContent = `${sousTitre(nouveau)}.`;
  dessiner();
  afficherRemarques(nouveau);
  afficherPlan(nouveau);
  afficherConfigurations(nouveau);
  annonce.programmer(tr(`Schéma mis à jour : ${resume.textContent}`, `Diagram updated: ${resume.textContent}`));
}

// --- Thème du schéma : automatique (celui du site), clair ou sombre --------------------------------

/** @returns {Theme} */
function themeSchema() {
  if (choixTheme.value === 'clair' || choixTheme.value === 'sombre') return choixTheme.value;
  const choisi = document.documentElement.dataset.theme;
  if (choisi === 'clair' || choisi === 'sombre') return choisi;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'sombre' : 'clair';
}

/**
 * Construit l'arbre SVG dans le DOM : createElementNS et nœuds texte, jamais de HTML injecté.
 * @param {NoeudSVG | string} noeud
 * @returns {Node}
 */
function versDOM(noeud) {
  if (typeof noeud === 'string') return document.createTextNode(noeud);
  const el = document.createElementNS(NS, noeud.balise);
  for (const [nom, valeur] of Object.entries(noeud.attributs)) {
    if (nom !== 'xmlns') el.setAttribute(nom, valeur);
  }
  for (const enfant of noeud.enfants) el.append(versDOM(enfant));
  return el;
}

/** Aperçu identique à l'image exportée (mêmes couleurs, même mise en page). */
function dessiner() {
  if (!plan) return;
  zoneSchema.replaceChildren(versDOM(dessinerSchema(plan, { theme: themeSchema() }).racine));
}

// --- Résultats textuels ---------------------------------------------------------------------------

/** @param {Plan} p */
function afficherRemarques(p) {
  remarques.replaceChildren(
    ...p.avertissements.map((texte) => creer('p', { class: 'verdict attention' }, texte)),
    ...p.notes.map((texte) => creer('p', { class: 'note' }, texte)),
  );
  remarques.hidden = remarques.childElementCount === 0;
}

/** @param {Plan} p */
function afficherPlan(p) {
  corpsPlan.replaceChildren(
    ...p.sousReseaux.map((s, i) => {
      const [nom, ...valeurs] = cellulesPlan(s);
      const ligne = creer('tr');
      const th = creer('th', { scope: 'row' });
      // Même couleur que la carte et le lien du schéma.
      th.append(creer('span', { class: `pastille-seg seg-${i % NB_COULEURS}`, 'aria-hidden': 'true' }), nom);
      ligne.append(th);
      // Colonne 0 : VLAN ; 7 : nombre d'hôtes ; les autres : adresses et interface.
      valeurs.forEach((v, j) => {
        ligne.append(creer('td', { class: j === 0 || j === 7 ? 'nombre' : 'mono' }, v || '—'));
      });
      return ligne;
    }),
  );
}

/** @param {Plan} p */
function afficherConfigurations(p) {
  configs.replaceChildren(
    ...configurationIOS(p).map(({ equipement, texte }) => {
      const bloc = creer('div', { class: 'config-ios' });
      const entete = creer('div', { class: 'config-entete' });
      const nom = tr(`Configuration de ${equipement}`, `${equipement} configuration`);
      entete.append(
        creer('h3', {}, equipement),
        boutonCopier(texte, nom, tr('Copier la configuration', 'Copy the configuration')),
      );
      // Défilable au clavier : les lignes longues ne sont pas coupées.
      const pre = creer('pre', { class: 'config-code', tabindex: '0', 'aria-label': nom });
      pre.append(creer('code', {}, texte));
      bloc.append(entete, pre);
      return bloc;
    }),
  );
}

// --- Exports de l'image ----------------------------------------------------------------------------

/**
 * Rend le schéma en PNG : le SVG, agrandi par son viewBox (net à toute taille), est dessiné sur un
 * canevas. Les polices sont celles du système, comme dans l'aperçu.
 * @param {Plan} p
 * @param {Theme} theme
 * @returns {Promise<Blob>}
 */
async function imagePNG(p, theme) {
  const { racine, largeur, hauteur } = dessinerSchema(p, { theme });
  const echelle = Math.min(3, Math.sqrt(PIXELS_MAX / (largeur * hauteur)));
  const [l, h] = [Math.round(largeur * echelle), Math.round(hauteur * echelle)];
  const svg = serialiserSVG({ ...racine, attributs: { ...racine.attributs, width: String(l), height: String(h) } });
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const image = new Image(l, h);
    await new Promise((resolu, rejete) => {
      image.onload = resolu;
      image.onerror = () => rejete(new Error('Rendu du SVG impossible.'));
      image.src = url;
    });
    const canevas = creer('canvas', { width: String(l), height: String(h) });
    const contexte = canevas.getContext('2d');
    if (!contexte) throw new Error('Canevas indisponible.');
    contexte.drawImage(image, 0, 0, l, h);
    return await new Promise((resolu, rejete) => {
      canevas.toBlob((blob) => (blob ? resolu(blob) : rejete(new Error('Encodage PNG impossible.'))), 'image/png');
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Bouton d'export : icône et texte ; pendant l'action, il est occupé (aria-busy) et ignore les clics.
 * Le résultat est montré dans le bouton puis annoncé.
 * @param {NomIcone} nomIcone
 * @param {string} texte
 * @param {(p: Plan) => Promise<string>} action renvoie le message de réussite
 * @param {string} [classe]
 */
function boutonExport(nomIcone, texte, action, classe = 'bouton-secondaire') {
  const bouton = creer('button', { type: 'button', class: `${classe} bouton-export` });
  const libelle = creer('span', {}, texte);
  bouton.append(icone(nomIcone), libelle);
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let minuteur;
  bouton.addEventListener('click', async () => {
    if (!plan || bouton.getAttribute('aria-busy') === 'true') return;
    clearTimeout(minuteur);
    bouton.setAttribute('aria-busy', 'true');
    let message;
    try {
      message = await action(plan);
      bouton.dataset.etat = 'fait';
    } catch {
      message = tr(
        'L’export a échoué : essayez un autre format ou un autre navigateur.',
        'The export failed: try another format or another browser.',
      );
      bouton.dataset.etat = 'echec';
    }
    bouton.removeAttribute('aria-busy');
    libelle.textContent = bouton.dataset.etat === 'fait' ? message : tr('Échec', 'Failed');
    annoncer(message);
    minuteur = setTimeout(() => {
      libelle.textContent = texte;
      delete bouton.dataset.etat;
    }, 2000);
  });
  return bouton;
}

const exportPNG = boutonExport(
  'image',
  tr('Télécharger en PNG haute définition', 'Download as high-resolution PNG'),
  async (p) => {
    telecharger(await imagePNG(p, themeSchema()), nomFichier(p, 'png'), 'image/png');
    return tr('Image PNG téléchargée', 'PNG image downloaded');
  },
  'bouton-principal',
);
const exportSVG = boutonExport('telecharger', tr('Télécharger en SVG', 'Download as SVG'), async (p) => {
  telecharger(fichierSVG(p, themeSchema()), nomFichier(p, 'svg'), 'image/svg+xml');
  return tr('Fichier SVG téléchargé', 'SVG file downloaded');
});
// Copier l'image (à coller dans Discord, un document, une présentation) : seulement si le navigateur
// sait écrire une image dans le presse-papiers. La promesse est passée telle quelle : Safari exige
// que l'écriture commence pendant le clic.
const copieImage =
  typeof ClipboardItem === 'function' && typeof navigator.clipboard?.write === 'function'
    ? [
        boutonExport('copier', tr('Copier l’image', 'Copy the image'), async (p) => {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': imagePNG(p, themeSchema()) })]);
          return tr('Image copiée', 'Image copied');
        }),
      ]
    : [];

// --- Liaison des champs ------------------------------------------------------------------------------

const { synchroniser, lien } = partagerParURL(
  [
    ['titre', champTitre],
    ['methode', champMethode],
    ['equipement', champEquipement],
    ['interfaces', champInterfaces],
    ['passerelle', champPasserelle],
    ['wan', champWAN],
    ['reseaux', champReseaux],
    ['theme', choixTheme],
  ],
  {
    aide: tr(
      'Le lien redessine ce schéma, rien n’est enregistré sur un serveur.',
      'The link redraws this diagram; nothing is stored on a server.',
    ),
    bouton: tr('Copier le lien du schéma', 'Copy the diagram link'),
  },
);

element('exports-image', HTMLDivElement).replaceChildren(
  exportPNG,
  exportSVG,
  ...copieImage,
  boutonCopier(
    lien,
    tr('Lien vers ce schéma', 'Link to this diagram'),
    tr('Copier le lien du schéma', 'Copy the diagram link'),
  ),
);
element('exports-plan', HTMLDivElement).replaceChildren(
  boutonCopier(
    () => (plan ? planMarkdown(plan) : ''),
    tr('Plan d’adressage en Markdown', 'IP addressing plan in Markdown'),
    tr('Copier en Markdown', 'Copy as Markdown'),
  ),
  boutonCopier(
    () => (plan ? planCSV(plan) : ''),
    tr('Plan d’adressage en CSV', 'IP addressing plan in CSV'),
    tr('Copier en CSV', 'Copy as CSV'),
  ),
  boutonExport('telecharger', tr('Télécharger le CSV', 'Download the CSV'), async (p) => {
    // BOM UTF-8 : sans lui, Excel ouvre le fichier en Windows-1252 et abîme les accents.
    telecharger(`﻿${planCSV(p)}`, nomFichier(p, 'csv'), 'text/csv;charset=utf-8');
    return tr('Fichier CSV téléchargé', 'CSV file downloaded');
  }),
);

// Une saisie en cours annule l'annonce en attente : elle pourrait ne plus correspondre (ex. erreur).
const recalculer = () => {
  annonce.annuler();
  formulaire.executer(calculer);
  if (resultat.hidden) annonce.invalider();
};
for (const champ of [
  champTitre,
  champMethode,
  champEquipement,
  champInterfaces,
  champPasserelle,
  champWAN,
  champReseaux,
]) {
  champ.addEventListener('input', recalculer);
}

// Le schéma suit le thème du site (bouton du site, réglage du système) et le choix fait ici.
choixTheme.addEventListener('input', dessiner);
new MutationObserver(dessiner).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', dessiner);

// --- Import d'un découpage VLSM ---------------------------------------------------------------------

const importReseau = element('vlsm-reseau', HTMLInputElement);
const importBesoins = element('vlsm-besoins', HTMLTextAreaElement);
const importErreur = element('vlsm-erreur', HTMLParagraphElement);
element('vlsm-importer', HTMLButtonElement).addEventListener('click', () => {
  try {
    const { adresse, prefixe } = parseAdresseEtMasque(importReseau.value);
    const decoupage = calculerVLSM(adresse, prefixe, parseBesoins(importBesoins.value));
    champReseaux.value = lignesDepuisVLSM(decoupage);
    importErreur.textContent = '';
    // Le titre n'est remplacé que s'il n'a pas été personnalisé.
    if (modeles().some((m) => m.titre === champTitre.value)) {
      champTitre.value = `${tr('Plan VLSM', 'VLSM plan')} · ${importReseau.value.trim()}`;
      champTitre.dispatchEvent(new Event('input', { bubbles: true }));
    }
    champReseaux.dispatchEvent(new Event('input', { bubbles: true }));
    synchroniser();
    const nb = decoupage.sousReseaux.length;
    const importes = compte(
      nb,
      ['sous-réseau importé', 'sous-réseaux importés'],
      ['subnet imported', 'subnets imported'],
    );
    annoncer(`${importes} ${tr('dans le schéma', 'into the diagram')}.`);
  } catch (erreur) {
    if (!(erreur instanceof ErreurSaisie)) throw erreur;
    importErreur.textContent = erreur.message;
  }
});

ajouterExemples(
  formulaireHTML,
  modeles().map((m) => ({
    libelle: m.libelle,
    valeurs: [
      [champTitre, m.titre],
      [champMethode, m.methode],
      [champEquipement, m.equipement],
      [champInterfaces, m.nommage],
      [champPasserelle, m.convention],
      [champWAN, m.wan],
      [champReseaux, m.reseaux],
    ],
  })),
  synchroniser,
  tr('Modèles :', 'Templates:'),
);
formulaireHTML.addEventListener('submit', (e) => e.preventDefault());
recalculer();
