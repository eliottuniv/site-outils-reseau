import { ligneChiffres } from '../../components/ui/ligne-binaire.js';
import { boutonCopier, element } from '../../components/ui/resultats.js';
import {
  appreciation,
  creerSerie,
  estCode,
  estNiveau,
  formatDuree,
  NB_QUESTIONS,
  nomNiveau,
  texteBilan,
  verifierReponse,
} from '../../core/entrainement/index.js';
import { compte, nombre, tr } from '../../i18n/index.js';
import { annoncer, creer, mouvementReduit } from '../commun.js';

/** @typedef {import('../../core/entrainement/index.js').Niveau} Niveau */
/** @typedef {import('../../core/entrainement/index.js').Question} Question */
/** @typedef {import('../../core/entrainement/index.js').Verification} Verification */

const depart = element('depart', HTMLElement);
const defiRecu = element('defi-recu', HTMLParagraphElement);
const boutonCommencer = element('commencer', HTMLButtonElement);
const exercice = element('exercice', HTMLElement);
const numero = element('numero', HTMLParagraphElement);
const cases = element('cases', HTMLOListElement);
const consigne = element('consigne', HTMLHeadingElement);
const donnee = element('donnee', HTMLParagraphElement);
const formulaire = element('formulaire-reponse', HTMLFormElement);
const zoneSaisie = element('zone-saisie', HTMLDivElement);
const champ = element('reponse', HTMLInputElement);
const boutonValider = element('valider', HTMLButtonElement);
const zoneChoix = element('zone-choix', HTMLFieldSetElement);
const erreur = element('erreur-reponse', HTMLParagraphElement);
const boutonPasser = element('passer', HTMLButtonElement);
const correction = element('correction', HTMLDivElement);
const verdict = element('verdict', HTMLParagraphElement);
const remarque = element('remarque', HTMLParagraphElement);
const etapes = element('etapes', HTMLOListElement);
const figureBinaire = element('figure-binaire', HTMLElement);
const lignesBinaire = element('lignes-binaire', HTMLDivElement);
const legendeBinaire = element('legende-binaire', HTMLElement);
const boutonSuivante = element('suivante', HTMLButtonElement);
const bilan = element('bilan', HTMLElement);
const titreBilan = element('titre-bilan', HTMLHeadingElement);
const casesBilan = element('cases-bilan', HTMLOListElement);
const texte = element('texte-bilan', HTMLPreElement);
const recapitulatif = element('recapitulatif', HTMLOListElement);

/** Alphabet des codes de série : sans 0, 1, l ni o, que l'on confond en recopiant un lien. */
const ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';

/** Code de série au hasard : 6 caractères, 32 possibilités chacun (un octet modulo 32 reste uniforme). */
const nouveauCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (o) => ALPHABET[o % 32]).join('');

/**
 * @typedef {object} Partie
 * @property {Niveau} niveau
 * @property {string} code
 * @property {Question[]} questions
 * @property {{ saisie: string, juste: boolean }[]} reponses une par question déjà corrigée
 * @property {number} debut instant de la première question (performance.now)
 * @property {number} duree en millisecondes, une fois la série finie
 */

/** @type {Partie | null} */
let partie = null;

/** Lien qui redonne la série en cours. @param {Niveau} niveau @param {string} code */
function lienDefi(niveau, code) {
  const url = new URL(location.pathname, location.origin);
  url.search = new URLSearchParams({ niveau, defi: code }).toString();
  return url.href;
}

/** @returns {Niveau} */
function niveauChoisi() {
  const coche = depart.querySelector('input[name="niveau"]:checked');
  const valeur = coche instanceof HTMLInputElement ? coche.value : '';
  return estNiveau(valeur) ? valeur : 'debutant';
}

/** Bas de l'en-tête collant : ce qui est au-dessus est caché. */
const basEntete = () => document.getElementById('entete')?.getBoundingClientRect().bottom ?? 0;

/**
 * Place le début d'une section sous l'en-tête si elle est cachée, ou si `cible` (par défaut la section)
 * dépasse du bas de l'écran.
 * @param {HTMLElement} section
 * @param {HTMLElement} [cible]
 */
function ramener(section, cible = section) {
  const cache = section.getBoundingClientRect().top < basEntete();
  if (cache || cible.getBoundingClientRect().bottom > window.innerHeight) {
    section.scrollIntoView({ block: 'start', behavior: mouvementReduit() ? 'auto' : 'smooth' });
  }
}

/** @param {HTMLOListElement} liste @param {number} enCours rang de la question en cours ; -1 : aucune */
function dessinerCases(liste, enCours) {
  const p = /** @type {Partie} */ (partie);
  liste.replaceChildren(
    ...p.questions.map((_, i) => {
      const reponse = p.reponses[i];
      const classe = reponse ? (reponse.juste ? 'juste' : 'faux') : i === enCours ? 'en-cours' : '';
      return creer('li', classe ? { class: classe } : {});
    }),
  );
}

/** @param {Niveau} niveau @param {string} code */
function commencer(niveau, code) {
  partie = { niveau, code, questions: creerSerie(niveau, code), reponses: [], debut: performance.now(), duree: 0 };
  history.replaceState(null, '', lienDefi(niveau, code));
  depart.hidden = true;
  bilan.hidden = true;
  exercice.hidden = false;
  afficherQuestion();
  ramener(exercice);
}

/**
 * Adresse ou réponse affichée, avec une coupure de ligne possible après chaque « : » et « . » : une
 * adresse IPv6 trop longue pour l'écran passe à la ligne entre deux groupes, pas au milieu d'un groupe.
 * @param {string} texte
 * @returns {(string | HTMLElement)[]}
 */
const avecCoupures = (texte) =>
  texte.split(/(?<=[:.])/).flatMap((morceau, i) => (i === 0 ? [morceau] : [creer('wbr'), morceau]));

/**
 * Élément en police à chasse fixe contenant une adresse ou une réponse.
 * @param {'span' | 'strong'} balise
 * @param {string} texte
 */
function mono(balise, texte) {
  const el = creer(balise, { class: 'mono' });
  el.append(...avecCoupures(texte));
  return el;
}

function afficherQuestion() {
  const p = /** @type {Partie} */ (partie);
  const rang = p.reponses.length;
  const q = p.questions[rang];
  const bonnes = p.reponses.filter((r) => r.juste).length;
  const justes = compte(bonnes, ['bonne réponse', 'bonnes réponses'], ['correct answer', 'correct answers']);
  numero.textContent =
    tr(
      `Question ${rang + 1} sur ${NB_QUESTIONS} · ${nomNiveau(p.niveau)}`,
      `Question ${rang + 1} of ${NB_QUESTIONS} · ${nomNiveau(p.niveau)}`,
    ) + (rang > 0 ? ` · ${justes}` : '');
  dessinerCases(cases, rang);
  consigne.textContent = q.consigne;
  donnee.replaceChildren(...avecCoupures(q.donnee));
  erreur.textContent = '';
  champ.removeAttribute('aria-invalid');
  correction.hidden = true;
  boutonPasser.hidden = false;

  if (q.choix.length > 0) {
    zoneSaisie.hidden = true;
    zoneChoix.hidden = false;
    zoneChoix.replaceChildren(
      ...q.choix.map((choix) => {
        const bouton = creer('button', { type: 'button', class: 'option' }, choix);
        bouton.addEventListener('click', () => repondre(choix));
        return bouton;
      }),
    );
    /** @type {HTMLButtonElement} */ (zoneChoix.firstElementChild).focus({ preventScroll: true });
  } else {
    zoneChoix.hidden = true;
    zoneChoix.replaceChildren();
    zoneSaisie.hidden = false;
    champ.value = '';
    champ.readOnly = false;
    boutonValider.disabled = false;
    champ.placeholder = q.format;
    // Le pavé numérique n'a pas de point sur tous les téléphones : seuls les nombres et le binaire l'utilisent.
    champ.inputMode = q.attendu.genre === 'nombre' || q.attendu.genre === 'binaire' ? 'numeric' : 'text';
    champ.focus({ preventScroll: true });
  }
}

/**
 * Réponse attendue, telle que l'affiche la correction.
 * @param {Question} q
 */
function reponseAttendue(q) {
  return q.attendu.genre === 'nombre' ? nombre(BigInt(q.attendu.valeur)) : q.attendu.valeur;
}

/**
 * Corrige la réponse donnée ; une saisie vide demande une réponse, sauf abandon (passer).
 * @param {string} saisie
 * @param {boolean} [abandon]
 */
function repondre(saisie, abandon = false) {
  const p = /** @type {Partie} */ (partie);
  if (!correction.hidden) return;
  const q = p.questions[p.reponses.length];
  if (!abandon && saisie.trim() === '') {
    erreur.textContent = tr(
      'Saisissez une réponse, ou affichez la correction.',
      'Type an answer, or show the correction.',
    );
    champ.setAttribute('aria-invalid', 'true');
    return;
  }
  /** @type {Verification} */
  const v = abandon ? { juste: false, remarque: null } : verifierReponse(q, saisie);
  p.reponses.push({ saisie: abandon ? '' : saisie.trim(), juste: v.juste });
  const fini = p.reponses.length === NB_QUESTIONS;
  if (fini) p.duree = performance.now() - p.debut;

  erreur.textContent = '';
  champ.removeAttribute('aria-invalid');
  champ.readOnly = true;
  boutonValider.disabled = true;
  boutonPasser.hidden = true;
  for (const bouton of zoneChoix.querySelectorAll('button')) {
    bouton.disabled = true;
    if (bouton.textContent === q.attendu.valeur) bouton.classList.add('bonne');
    else if (bouton.textContent === saisie) bouton.classList.add('choisie');
  }

  afficherCorrection(q, v, abandon);
  dessinerCases(cases, -1);
  boutonSuivante.textContent = fini ? tr('Voir mon score', 'See my score') : tr('Question suivante', 'Next question');
  correction.hidden = false;
  boutonSuivante.focus({ preventScroll: true });
  // Le verdict doit se voir sans perdre la question : on remonte l'exercice en haut de l'écran si besoin.
  ramener(exercice, verdict);
  annoncer(`${verdict.textContent} ${remarque.hidden ? '' : remarque.textContent}`);
}

/**
 * @param {Question} q
 * @param {Verification} v
 * @param {boolean} abandon
 */
function afficherCorrection(q, v, abandon) {
  verdict.className = `verdict ${v.juste ? 'oui' : 'faux'}`;
  verdict.replaceChildren();
  if (v.juste) verdict.textContent = tr('Bonne réponse !', 'Correct!');
  else {
    verdict.append(
      abandon
        ? tr('La réponse était ', 'The answer was ')
        : tr('Pas tout à fait. La réponse était ', 'Not quite. The answer was '),
    );
    verdict.append(mono('strong', reponseAttendue(q)), '.');
  }
  remarque.textContent = v.remarque && !v.juste ? v.remarque : '';
  remarque.hidden = !remarque.textContent;

  etapes.replaceChildren(...q.etapes.map((etape) => creer('li', {}, etape)));
  lignesBinaire.replaceChildren(
    ...q.lignes.map((l) =>
      ligneChiffres(
        l.libelle,
        l.chiffres,
        l.coupure,
        l.base === 'hexadecimal'
          ? { groupe: 4, separateur: ':', unite: 'chiffres', nomSeparateur: tr('deux-points', 'colon') }
          : {},
      ),
    ),
  );
  figureBinaire.hidden = q.lignes.length === 0;
  legendeBinaire.hidden = q.lignes.every((l) => l.coupure === null);
}

function suivante() {
  const p = /** @type {Partie} */ (partie);
  if (p.reponses.length === NB_QUESTIONS) {
    afficherBilan();
    return;
  }
  afficherQuestion();
  ramener(exercice);
}

/** Texte du bilan de la partie finie. */
function texteDuBilan() {
  const p = /** @type {Partie} */ (partie);
  return texteBilan({
    niveau: p.niveau,
    resultats: p.reponses.map((r) => r.juste),
    duree: p.duree,
    lien: lienDefi(p.niveau, p.code),
  });
}

function afficherBilan() {
  const p = /** @type {Partie} */ (partie);
  const score = p.reponses.filter((r) => r.juste).length;
  element('score-niveau', HTMLParagraphElement).textContent = tr(
    `Niveau ${nomNiveau(p.niveau)} · série ${p.code}`,
    `${nomNiveau(p.niveau)} level · series ${p.code}`,
  );
  element('score', HTMLSpanElement).textContent = String(score);
  element('score-temps', HTMLParagraphElement).textContent = `${tr('en', 'in')} ${formatDuree(p.duree)}`;
  element('appreciation', HTMLParagraphElement).textContent = appreciation(score, NB_QUESTIONS);
  dessinerCases(casesBilan, -1);
  texte.textContent = texteDuBilan();

  recapitulatif.replaceChildren(
    ...p.questions.map((q, i) => {
      const { saisie, juste } = p.reponses[i];
      const item = creer('li', { class: juste ? 'juste' : 'faux' });
      const entete = creer('p', { class: 'recap-question' });
      entete.append(
        creer('span', { class: 'recap-etat' }, juste ? tr('Juste', 'Right') : tr('Faux', 'Wrong')),
        ` ${q.consigne} `,
        mono('span', q.donnee),
      );
      const detail = creer('p', { class: 'recap-detail' });
      detail.append(tr('Votre réponse : ', 'Your answer: '), mono('span', saisie || tr('aucune', 'none')));
      if (!juste) detail.append(tr(' · réponse : ', ' · answer: '), mono('span', reponseAttendue(q)));
      item.append(entete, detail);
      return item;
    }),
  );

  exercice.hidden = true;
  bilan.hidden = false;
  titreBilan.focus({ preventScroll: true });
  ramener(bilan);
  annoncer(
    tr(
      `Série terminée : ${score} sur ${NB_QUESTIONS}, en ${formatDuree(p.duree)}.`,
      `Series complete: ${score} out of ${NB_QUESTIONS}, in ${formatDuree(p.duree)}.`,
    ),
  );
}

function revenirAuDepart() {
  exercice.hidden = true;
  bilan.hidden = true;
  depart.hidden = false;
  defiRecu.hidden = true;
  boutonCommencer.textContent = tr('Commencer la série', 'Start the series');
  ramener(depart);
  /** @type {HTMLInputElement | null} */ (depart.querySelector('input[name="niveau"]:checked'))?.focus();
}

// Boutons du bilan : copier le texte ou le lien, partager avec le menu du système quand il existe.
const partage = element('partage-bilan', HTMLDivElement);
partage.append(
  boutonCopier(
    texteDuBilan,
    tr('le texte du score', 'the score text'),
    tr('Copier le texte du score', 'Copy the score text'),
  ),
  boutonCopier(
    () => {
      const p = /** @type {Partie} */ (partie);
      return lienDefi(p.niveau, p.code);
    },
    tr('le lien du défi', 'the challenge link'),
    tr('Copier le lien du défi', 'Copy the challenge link'),
  ),
);
if (typeof navigator.share === 'function') {
  const bouton = creer('button', { type: 'button' }, tr('Partager…', 'Share…'));
  bouton.addEventListener('click', () => {
    navigator.share({ text: texteDuBilan() }).catch(() => {
      // Partage annulé ou refusé : rien à signaler, les boutons de copie restent disponibles.
    });
  });
  partage.append(bouton);
}

formulaire.addEventListener('submit', (e) => {
  e.preventDefault();
  // Entrée valide la réponse, puis, une fois la correction affichée, passe à la question suivante.
  if (!correction.hidden) suivante();
  else if (!zoneSaisie.hidden) repondre(champ.value);
});
champ.addEventListener('input', () => {
  if (erreur.textContent) {
    erreur.textContent = '';
    champ.removeAttribute('aria-invalid');
  }
});
boutonPasser.addEventListener('click', () => repondre('', true));
boutonSuivante.addEventListener('click', suivante);
boutonCommencer.addEventListener('click', () => {
  const niveau = niveauChoisi();
  const params = new URLSearchParams(location.search);
  const code = params.get('defi') ?? '';
  // Le code d'un défi reçu ne vaut que pour son niveau : un autre niveau tire une nouvelle série.
  commencer(niveau, !defiRecu.hidden && params.get('niveau') === niveau && estCode(code) ? code : nouveauCode());
});
element('nouvelle-serie', HTMLButtonElement).addEventListener('click', () => {
  commencer(/** @type {Partie} */ (partie).niveau, nouveauCode());
});
element('meme-serie', HTMLButtonElement).addEventListener('click', () => {
  const p = /** @type {Partie} */ (partie);
  commencer(p.niveau, p.code);
});
element('changer-niveau', HTMLButtonElement).addEventListener('click', revenirAuDepart);

// Lien reçu : ?niveau=… présélectionne un niveau, ?niveau=…&defi=… propose de relever le défi.
{
  const params = new URLSearchParams(location.search);
  const niveau = params.get('niveau') ?? '';
  const code = params.get('defi') ?? '';
  if (estNiveau(niveau)) {
    const radio = depart.querySelector(`input[name="niveau"][value="${niveau}"]`);
    if (radio instanceof HTMLInputElement) radio.checked = true;
    if (estCode(code)) {
      defiRecu.textContent = tr(
        `Défi reçu : la série ${code}, niveau ${nomNiveau(niveau)}. Vous aurez les mêmes ${NB_QUESTIONS} ` +
          'questions que la personne qui vous a envoyé ce lien : à vous de faire mieux !',
        `Challenge received: series ${code}, ${nomNiveau(niveau)} level. You will get the same ${NB_QUESTIONS} ` +
          'questions as the person who sent you this link: try to beat their score!',
      );
      defiRecu.hidden = false;
      boutonCommencer.textContent = tr('Relever le défi', 'Take the challenge');
    }
  }
}
