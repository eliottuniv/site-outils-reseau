import { afficherLignes, boutonCopier, element } from '../../components/ui/resultats.js';
import {
  detecterAdresses,
  formaterASN,
  formaterFuseau,
  formaterLocalisation,
  formaterOperateur,
  messageErreur,
  recupererInfos,
  typeConnexion,
} from '../../core/services/mon-ip.js';
import { tr } from '../../i18n/index.js';
import { annoncer } from '../commun.js';

const zone = element('resultat', HTMLElement);
const champIPv4 = element('ipv4', HTMLParagraphElement);
const champIPv6 = element('ipv6', HTMLParagraphElement);
const actionsIPv4 = element('actions-ipv4', HTMLDivElement);
const actionsIPv6 = element('actions-ipv6', HTMLDivElement);
// Le bouton reste actif pendant une détection : un nouveau clic la relance (le désactiver ferait perdre le focus).
const boutonActualiser = element('actualiser', HTMLButtonElement);
const erreurAdresse = element('erreur-adresse', HTMLParagraphElement);
const erreurInfos = element('erreur-infos', HTMLParagraphElement);
const corps = element('infos', HTMLTableSectionElement);

/** @typedef {import('../../core/services/mon-ip.js').Adresses} Adresses */
/** @typedef {import('../../core/services/mon-ip.js').InfosConnexion} InfosConnexion */

/**
 * État affiché : `undefined` = requête en cours, `null` = échec.
 * @type {{ adresses: Adresses | null | undefined, infos: InfosConnexion | null | undefined }}
 */
const etat = { adresses: undefined, infos: undefined };

const EN_COURS = tr('Recherche…', 'Looking up…');
const INDISPONIBLE = tr('Indisponible', 'Unavailable');

// Boutons « Copier » créés une fois : ils lisent l'adresse affichée au moment du clic.
const copierIPv4 = boutonCopier(
  () => etat.adresses?.ipv4 ?? '',
  tr('Adresse IPv4 publique', 'Public IPv4 address'),
  tr('Copier', 'Copy'),
);
const copierIPv6 = boutonCopier(
  () => etat.adresses?.ipv6 ?? '',
  tr('Adresse IPv6 publique', 'Public IPv6 address'),
  tr('Copier', 'Copy'),
);
actionsIPv4.prepend(copierIPv4);
actionsIPv6.append(copierIPv6);

/**
 * Affiche une valeur d'adresse, ou un texte d'attente ou d'absence (style atténué).
 * @param {HTMLElement} champ
 * @param {HTMLButtonElement} copier
 * @param {string | null | undefined} adresse
 * @param {string} absente texte affiché quand l'adresse n'existe pas
 */
function afficherAdresse(champ, copier, adresse, absente) {
  champ.textContent = adresse === undefined ? tr('Détection…', 'Detecting…') : (adresse ?? absente);
  champ.classList.toggle('chargement', adresse === undefined);
  champ.classList.toggle('absente', adresse === null);
  copier.hidden = !adresse;
}

/** Texte d'une cellule selon l'état de la requête qui la fournit. */
function valeur(/** @type {string | null | undefined} */ v, /** @type {boolean} */ enCours) {
  if (enCours) return EN_COURS;
  return v ?? INDISPONIBLE;
}

function afficher() {
  const { adresses, infos } = etat;
  const ipv4 = adresses?.ipv4;
  const ipv6 = adresses?.ipv6;
  const nonDetectee = tr('Non détectée', 'Not detected');
  afficherAdresse(champIPv4, copierIPv4, adresses === undefined ? undefined : (ipv4 ?? null), nonDetectee);
  afficherAdresse(
    champIPv6,
    copierIPv6,
    adresses === undefined ? undefined : (ipv6 ?? null),
    ipv4 ? tr('Non détectée (réseau IPv4 uniquement)', 'Not detected (IPv4-only network)') : nonDetectee,
  );

  const attente = infos === undefined;
  const analysee = infos?.ip ? `${infos.ip} (IPv${infos.version})` : null;
  afficherLignes(corps, [
    {
      libelle: tr('Type d’adresse', 'Address type'),
      valeur: adresses === undefined ? EN_COURS : typeConnexion(ipv4 ?? null, ipv6 ?? null),
      copiable: false,
      mono: false,
    },
    {
      libelle: tr('Adresse analysée', 'Address looked up'),
      valeur: valeur(analysee, attente),
      copiable: Boolean(analysee),
      mono: Boolean(analysee),
    },
    {
      libelle: tr('Opérateur / FAI', 'Operator / ISP'),
      valeur: valeur(infos && formaterOperateur(infos), attente),
      copiable: false,
      mono: false,
    },
    { libelle: 'ASN', valeur: valeur(infos && formaterASN(infos.asn), attente), copiable: Boolean(infos?.asn) },
    {
      libelle: tr('Localisation approximative', 'Approximate location'),
      valeur: valeur(infos && formaterLocalisation(infos), attente),
      copiable: false,
      mono: false,
    },
    {
      libelle: tr('Fuseau horaire', 'Time zone'),
      valeur: valeur(infos && formaterFuseau(infos), attente),
      copiable: false,
      mono: false,
    },
    {
      libelle: tr('Navigateur (User-Agent)', 'Browser (User-Agent)'),
      valeur: navigator.userAgent || INDISPONIBLE,
      copiable: Boolean(navigator.userAgent),
      mono: true,
    },
  ]);
}

/** @type {AbortController | undefined} */
let controleur;

/**
 * Lance (ou relance) la détection. Les deux demandes sont indépendantes : l'échec du service
 * d'informations (souvent bloqué par les bloqueurs de publicité) n'empêche jamais l'affichage des adresses.
 * @param {boolean} annoncerResultat annonce le résultat aux lecteurs d'écran (actualisation demandée)
 */
async function actualiser(annoncerResultat) {
  controleur?.abort();
  controleur = new AbortController();
  const { signal } = controleur;

  etat.adresses = undefined;
  etat.infos = undefined;
  erreurAdresse.textContent = '';
  erreurInfos.hidden = true;
  zone.setAttribute('aria-busy', 'true');
  afficher();

  if (!navigator.onLine) {
    etat.adresses = null;
    etat.infos = null;
    erreurAdresse.textContent = messageErreur(null, { service: 'adresse', enLigne: false });
    terminer(signal, annoncerResultat);
    return;
  }

  const adresses = detecterAdresses({ signal }).then(
    (resultat) => {
      if (signal.aborted) return;
      etat.adresses = resultat.erreur ? null : resultat;
      if (resultat.erreur) {
        erreurAdresse.textContent = messageErreur(resultat.erreur, { service: 'adresse', enLigne: navigator.onLine });
      }
      afficher();
    },
    (erreur) => {
      if (signal.aborted) return;
      etat.adresses = null;
      erreurAdresse.textContent = messageErreur(erreur, { service: 'adresse', enLigne: navigator.onLine });
      afficher();
    },
  );
  const infos = recupererInfos({ signal }).then(
    (resultat) => {
      if (signal.aborted) return;
      etat.infos = resultat;
      afficher();
    },
    (erreur) => {
      if (signal.aborted) return;
      etat.infos = null;
      erreurInfos.textContent = messageErreur(erreur, { service: 'infos', enLigne: navigator.onLine });
      erreurInfos.hidden = false;
      afficher();
    },
  );
  await Promise.allSettled([adresses, infos]);
  terminer(signal, annoncerResultat);
}

/**
 * Fin d'une détection : rien si elle a été remplacée par une autre entre-temps.
 * @param {AbortSignal} signal
 * @param {boolean} annoncerResultat
 */
function terminer(signal, annoncerResultat) {
  if (signal.aborted) return;
  afficher();
  zone.setAttribute('aria-busy', 'false');
  if (!annoncerResultat) return;
  const { adresses } = etat;
  annoncer(
    adresses
      ? tr(
          `Adresse IPv4 : ${adresses.ipv4 ?? 'non détectée'}. Adresse IPv6 : ${adresses.ipv6 ?? 'non détectée'}.`,
          `IPv4 address: ${adresses.ipv4 ?? 'not detected'}. IPv6 address: ${adresses.ipv6 ?? 'not detected'}.`,
        )
      : erreurAdresse.textContent || tr('Détection impossible.', 'Detection failed.'),
  );
}

boutonActualiser.addEventListener('click', () => actualiser(true));
// Retour de la connexion : la détection reprend d'elle-même.
window.addEventListener('online', () => actualiser(true));
actualiser(false);
