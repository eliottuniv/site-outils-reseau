/**
 * Places réservées au build pour les blocs qu'un outil ajoute par JavaScript : « Copier le lien » sous le
 * titre et boutons d'exemples en tête des formulaires. Invisibles et ignorées des lecteurs d'écran, elles ont
 * les mêmes textes, donc la même hauteur que les vrais blocs, qui les remplacent au chargement
 * (src/pages/partage-url.js, src/components/ui/exemples.js) : la page ne bouge pas (CLS).
 */

import { equivalent } from '../catalogue/index.js';
import { iconeHTML } from '../components/ui/icones.js';
import { modeles } from '../core/schema/index.js';
import { textes as agregation } from '../i18n/agregation.js';
import { textes as appartenance } from '../i18n/appartenance.js';
import { textes as composants } from '../i18n/composants.js';
import { textes as conversion } from '../i18n/conversion.js';
import { textes as dns } from '../i18n/dns.js';
import { textes as ipv4 } from '../i18n/ipv4.js';
import { textes as ipv6 } from '../i18n/ipv6.js';
import { textes as motDePasse } from '../i18n/mot-de-passe.js';
import { textes as partage } from '../i18n/partage.js';
import { textes as schema } from '../i18n/schema.js';
import { textes as vlsm } from '../i18n/vlsm.js';
import { echapper } from './html.js';

/** @typedef {import('../i18n/index.js').Langue} Langue */

/**
 * @typedef {object} Reserve
 * @property {string} [aide] texte à côté de « Copier le lien », si l'outil a le sien
 * @property {string} [bouton] texte du bouton de partage, si l'outil a le sien
 * @property {string} [intitule] texte placé devant les exemples, si l'outil a le sien
 * @property {Record<string, string[]>} exemples id du formulaire → libellés de ses exemples, dans l'ordre
 */

/** Blocs de chaque outil qui en ajoute, par chemin français. @type {Record<string, (l: Langue) => Reserve>} */
export const RESERVES = {
  'outils/sous-reseau.html': (l) => ({
    exemples: { formulaire: [ipv4(l).lan, ipv4(l).masquePointe, ipv4(l).liaison] },
  }),
  'outils/convertisseur.html': (l) => ({
    exemples: {
      'formulaire-bases': [conversion(l).octetPlein, conversion(l).binaire2, conversion(l).hexadecimalC0a8],
      'formulaire-masque': [conversion(l).masque2, conversion(l).prefixe],
      'formulaire-adresse': ['10.0.0.1', conversion(l).diffusion],
    },
  }),
  'outils/vlsm.html': (l) => ({ exemples: { formulaire: [vlsm(l).pme, vlsm(l).campus, vlsm(l).liaisons] } }),
  'outils/schema-reseau.html': (l) => ({
    aide: schema(l).lienRedessineSchemaRien,
    bouton: schema(l).copierLienSchema,
    intitule: schema(l).modeles,
    exemples: { formulaire: modeles(l).map((m) => m.libelle) },
  }),
  'outils/ipv6.html': (l) => ({
    exemples: {
      'formulaire-adresse': [ipv6(l).formeEtendue, ipv6(l).lienLocal, ipv6(l).ula],
      'formulaire-decoupage': [ipv6(l).site48En56, ipv6(l).site48En64, ipv6(l).operateur32En48],
      'formulaire-eui64': [ipv6(l).notationCisco, ipv6(l).prefixe2],
    },
  }),
  'outils/appartenance.html': (l) => ({
    exemples: {
      formulaire: [
        appartenance(l).longPrefixe,
        appartenance(l).doublonsInclusions,
        appartenance(l).aucunChevauchement2,
      ],
    },
  }),
  'outils/agregation.html': (l) => ({
    exemples: {
      formulaire: [agregation(l).quatreContigus, agregation(l).prefixesNonAlignes, agregation(l).redondances],
    },
  }),
  'outils/generateur-mot-de-passe.html': (l) => ({
    aide: motDePasse(l).lienConserveReglagesJamais,
    exemples: {
      formulaire: [
        motDePasse(l).compteLigne,
        motDePasse(l).cleWiFiRecopier,
        motDePasse(l).coffreFortCaracteres,
        motDePasse(l).phraseSecreteMots,
      ],
    },
  }),
  'outils/dns-lookup.html': (l) => ({
    exemples: {
      formulaire: [
        'cloudflare.com',
        'wikipedia.org',
        dns(l).mxGmailCom,
        dns(l).dmarcGithubCom,
        dns(l).caaGoogleCom,
        '1.1.1.1 (PTR)',
      ],
    },
  }),
};

/** @param {Reserve} reserve @param {Langue} langue */
const reservePartage = ({ aide, bouton }, langue) =>
  '<div class="partage" data-reserve aria-hidden="true">' +
  `<button type="button" class="copier" disabled><span class="copier-icones">${iconeHTML('copier')}</span>` +
  `<span>${echapper(bouton ?? partage(langue).copierLien)}</span></button>` +
  `<span class="aide">${echapper(aide ?? partage(langue).lienConserveSaisies)}</span></div>`;

/** @param {string[]} libelles @param {string} intitule */
const reserveExemples = (libelles, intitule) =>
  `<div class="exemples" data-reserve aria-hidden="true"><span class="exemples-titre">${echapper(intitule)}</span>` +
  libelles
    .map(
      (l) => `<button type="button" class="exemple" disabled>${iconeHTML('plus')}<span>${echapper(l)}</span></button>`,
    )
    .join('') +
  '</div>';

/**
 * Réserve dans la page d'un outil la place des blocs ajoutés par son script. Une page sans bloc ajouté est
 * rendue telle quelle.
 * @param {string} html page dont le titre et l'avis sans JavaScript sont déjà écrits
 * @param {string} courant chemin de la page
 * @param {Langue} langue
 * @throws {Error} si un formulaire déclaré n'existe pas dans la page
 */
export function reserverPlaces(html, courant, langue) {
  const reserve = RESERVES[equivalent(courant, 'fr') ?? '']?.(langue);
  if (!reserve) return html;
  let resultat = html.replace('</noscript>', `</noscript>\n      ${reservePartage(reserve, langue)}`);
  for (const [id, libelles] of Object.entries(reserve.exemples)) {
    const motif = new RegExp(`<form\\b[^>]*\\sid="${id}"[^>]*>`);
    if (!motif.test(resultat)) throw new Error(`Formulaire absent de ${courant} : ${id}`);
    const bloc = reserveExemples(libelles, reserve.intitule ?? composants(langue).exemples);
    resultat = resultat.replace(motif, (balise) => `${balise}\n        ${bloc}`);
  }
  return resultat;
}
