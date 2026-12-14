/**
 * Tests de caractérisation : les textes et résultats produits par les calculs, figés dans les deux langues.
 *
 * Ils ont été enregistrés avant la refonte de l'architecture (déplacement des modules, centralisation des
 * textes dans src/i18n/) : toute différence d'un seul caractère, en français comme en anglais, fait échouer
 * le test. Une évolution voulue se valide en relisant le diff de l'instantané, puis `npx vitest -u`.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { listeBlocs, pourcentage, resumeExact, superReseau } from '../src/core/agregation.js';
import {
  appartenance,
  chevauchements,
  noteNormalisation,
  parseAdresseSeule,
  parseReseaux,
  rapportChevauchements,
} from '../src/core/appartenance.js';
import { convertirAdresse, convertirMasque, convertirNombre } from '../src/core/conversion.js';
import {
  appreciation,
  creerSerie,
  formatDuree,
  NIVEAUX,
  texteBilan,
  verifierReponse,
} from '../src/core/entrainement/index.js';
import {
  calculerSousReseau,
  classeAdresse,
  formatIPv4,
  parseAdresseEtMasque,
  parseIPv4,
  typeAdresse,
} from '../src/core/ipv4/index.js';
import {
  adresseEUI64,
  calculerPrefixeIPv6,
  formatCompresse,
  formatEtendu,
  nomInverse,
  parseIPv6AvecPrefixe,
  parseMac,
  typeIPv6,
} from '../src/core/ipv6/index.js';
import { analyserMotDePasse, formaterDuree, niveauForce } from '../src/core/mot-de-passe.js';
import { ecrireEtat, lireEtat } from '../src/core/partage.js';
import { compteLignes } from '../src/core/ports.js';
import {
  configurationIOS,
  construirePlan,
  descriptionSchema,
  fichierSVG,
  lireWAN,
  modeles,
  parseSousReseaux,
  planCSV,
  planMarkdown,
  sousTitre,
  verifierWAN,
} from '../src/core/schema/index.js';
import {
  formaterTTL,
  formatZone,
  fusionner,
  lireReponse,
  lireSaisie,
  messageErreurDNS,
  traduireStatut,
} from '../src/core/services/dns.js';
import { ErreurReseau } from '../src/core/services/http.js';
import {
  formaterASN,
  formaterFuseau,
  formaterLocalisation,
  formaterOperateur,
  messageErreur,
  typeConnexion,
} from '../src/core/services/mon-ip.js';
import { calculerVLSM, parseBesoins, versCSV, versMarkdown } from '../src/core/vlsm.js';
import { definirLangue } from '../src/i18n/index.js';

/** @typedef {import('../src/i18n/index.js').Langue} Langue */

/**
 * Résultat d'un appel, ou le message de l'erreur levée.
 * @param {() => unknown} f
 */
function essai(f) {
  try {
    return { resultat: f() };
  } catch (erreur) {
    return { erreur: erreur instanceof Error ? `${erreur.name} : ${erreur.message}` : String(erreur) };
  }
}

const SAISIES_IPV4 = [
  '',
  '192.168.1.10/24',
  '192.168.1.10 255.255.255.0',
  '10.0.0.0/0',
  '10.0.0.1/31',
  '10.0.0.1/32',
  '255.255.255.255/32',
  '1.2.3',
  '256.1.1.1/24',
  '010.0.0.1/8',
  '10.0.0.0/33',
  '10.0.0.0 255.0.255.0',
  '10.0.0.0/8 extra',
  'abc',
  '1.2.3.4/',
  '1.2.3.4/-1',
  '１.２.３.４/24',
];

const SAISIES_IPV6 = [
  '',
  '2001:db8::1',
  '2001:0db8:85a3:0000:0000:8a2e:0370:7334/64',
  '::',
  '::1/128',
  '::ffff:192.0.2.1',
  'fe80::1%eth0',
  '[2001:db8::1]',
  '2001:db8::1::2',
  '2001:db8:::1',
  '12345::',
  'fd12:3456:789a::/48',
  'ff02::1',
  '64:ff9b::192.0.2.33',
  '2001:db8::/129',
  'gggg::',
];

const BESOINS = [
  '',
  'LAN 100\nWi-Fi 50\nServeurs 20\nLiaison 2',
  'VLAN10',
  'Serveurs : 0',
  'Nom -3',
  ': 50',
  'A 100\nB 100\nC 100',
];

const LISTES_RESEAUX = [
  '',
  'Siège 10.0.0.0/16\nAgence 10.0.1.0/24\nDoublon 10.0.1.0/24\n10.0.2.7/24',
  '10.0.0.0 255.255.255.0\nRelais 1.2.3.4 10.0.0.1',
  '# commentaire\n192.168.0.0/16\n192.168.1.0/24\n172.16.0.0/12',
  'pas un réseau',
  '10.0.0.0/33',
];

/** Informations de connexion vides, complétées par chaque cas. @type {import('../src/core/services/mon-ip.js').InfosConnexion} */
const SANS_INFOS = {
  ip: null,
  version: null,
  fai: null,
  organisation: null,
  asn: null,
  ville: null,
  region: null,
  pays: null,
  codePays: null,
  fuseau: null,
  decalageUTC: null,
};

/** Toutes les vérifications, à exécuter dans une langue. */
function scenarios() {
  return {
    ipv4: SAISIES_IPV4.map((s) => [
      s,
      essai(() => {
        const { adresse, prefixe } = parseAdresseEtMasque(s);
        const r = calculerSousReseau(adresse, prefixe);
        return { ...r, type: typeAdresse(r.adresse), classe: classeAdresse(r.adresse) };
      }),
    ]),
    typesIPv4: ['10.1.2.3', '100.64.0.1', '127.0.0.1', '169.254.1.1', '224.0.0.5', '192.0.2.1', '8.8.8.8'].map((a) => [
      a,
      typeAdresse(parseIPv4(a)),
      classeAdresse(parseIPv4(a)),
    ]),
    ipv6: SAISIES_IPV6.map((s) => [
      s,
      essai(() => {
        const { adresse, prefixe, prefixeSuppose } = parseIPv6AvecPrefixe(s);
        const r = calculerPrefixeIPv6(adresse, prefixe);
        return {
          prefixeSuppose,
          compresse: formatCompresse(adresse),
          etendu: formatEtendu(adresse),
          type: typeIPv6(adresse),
          inverse: nomInverse(adresse),
          r,
        };
      }),
    ]),
    mac: ['00:1A:2B:3C:4D:5E', '00-1a-2b-3c-4d-5e', '001A.2B3C.4D5E', 'zz:00', ''].map((m) => [
      m,
      essai(() => parseMac(m)),
    ]),
    eui64: essai(() => adresseEUI64(parseIPv6AvecPrefixe('2001:db8::/64').adresse, 64, parseMac('00:1A:2B:3C:4D:5E'))),
    vlsm: BESOINS.map((b) => [
      b,
      essai(() => {
        const resultat = calculerVLSM(parseIPv4('192.168.1.0'), 24, parseBesoins(b));
        return { resultat, csv: versCSV(resultat), markdown: versMarkdown(resultat) };
      }),
    ]),
    vlsmNonAligne: essai(() => calculerVLSM(parseIPv4('192.168.1.42'), 24, parseBesoins('A 10'))),
    vlsm31: essai(() => calculerVLSM(parseIPv4('10.0.0.0'), 29, parseBesoins('P1 2\nP2 2'), { autoriser31: true })),
    conversion: [
      ['nombre', () => convertirNombre('255', 'dec')],
      ['nombre binaire', () => convertirNombre('1012', 'bin')],
      ['nombre hexa', () => convertirNombre('ffz', 'hex')],
      ['nombre vide', () => convertirNombre('', 'dec')],
      ['masque', () => convertirMasque('/20')],
      ['masque pointé', () => convertirMasque('255.255.240.0')],
      ['masque faux', () => convertirMasque('255.0.255.0')],
      ['adresse', () => convertirAdresse('192.168.1.1')],
      ['entier', () => convertirAdresse('3232235777')],
      ['adresse fausse', () => convertirAdresse('300.1.1.1')],
    ].map(([nom, f]) => [nom, essai(/** @type {() => unknown} */ (f))]),
    appartenance: LISTES_RESEAUX.map((l) => [
      l,
      essai(() => {
        const reseaux = parseReseaux(l);
        return {
          note: noteNormalisation(reseaux),
          dans: appartenance(parseAdresseSeule('10.0.1.255'), reseaux),
          chevauchements: rapportChevauchements(chevauchements(reseaux)),
          resume: resumeExact(reseaux),
          superReseau: superReseau(reseaux),
        };
      }),
    ]),
    adresseSeule: ['10.0.0.1', '10.0.0.1/24', 'x', ''].map((a) => [a, essai(() => parseAdresseSeule(a))]),
    agregation: essai(() => {
      const reseaux = parseReseaux('10.0.1.0/24\n10.0.2.0/24\n10.0.3.0/24');
      const exact = resumeExact(reseaux);
      const sup = superReseau(reseaux);
      return {
        exact,
        sup,
        cidr: listeBlocs(exact.blocs.map((b) => b.bloc)),
        masque: listeBlocs(
          exact.blocs.map((b) => b.bloc),
          'masque',
        ),
        pct: pourcentage(512, 1024),
      };
    }),
    partage: [
      essai(() => lireEtat('?ip=10.0.0.0%2F8&x=1', ['ip'])),
      essai(() =>
        ecrireEtat(
          [
            ['ip', '10.0.0.0/8'],
            ['b', ''],
          ],
          new Map([
            ['ip', ''],
            ['b', ''],
          ]),
        ),
      ),
      essai(() => ecrireEtat([['ip', 'x'.repeat(7000)]], new Map([['ip', '']]))),
    ],
    dns: {
      saisies: [
        'exemple.fr',
        'https://www.exemple.fr:443/chemin',
        'contact@exemple.fr',
        '1.1.1.1',
        '2001:db8::1',
        'é.fr',
        '-a.fr',
        `${'a'.repeat(64)}.fr`,
        '',
      ].map((s) => [s, essai(() => lireSaisie(s))]),
      statuts: [0, 1, 2, 3, 4, 5, 9, 99].map((c) => [c, traduireStatut(c)]),
      ttl: [0, 1, 59, 60, 300, 3600, 86400, 90061, 604800].map((s) => [s, formaterTTL(s)]),
      erreurs: [
        messageErreurDNS(new ErreurReseau('reseau', 'x')),
        messageErreurDNS(new ErreurReseau('delai', 'x')),
        messageErreurDNS(new ErreurReseau('http', 'x')),
        messageErreurDNS(new Error('autre')),
        messageErreurDNS(new ErreurReseau('reseau', 'x'), { enLigne: false }),
      ],
      reponse: essai(() => {
        const brut = {
          Status: 0,
          Answer: [
            { name: 'exemple.fr.', type: 1, TTL: 300, data: '93.184.216.34' },
            { name: 'exemple.fr.', type: 15, TTL: 3600, data: '10 mx.exemple.fr.' },
            { name: 'exemple.fr.', type: 16, TTL: 300, data: '"v=spf1 include:_spf.exemple.fr ~all"' },
            {
              name: 'exemple.fr.',
              type: 6,
              TTL: 300,
              data: 'ns1.exemple.fr. hostmaster.exemple.fr. 1 7200 3600 1209600 300',
            },
          ],
        };
        const lue = lireReponse(brut, 'A');
        const fusion = fusionner([lue], ['A']);
        return { lue, fusion, zone: formatZone(fusion) };
      }),
    },
    monIP: {
      connexion: [
        typeConnexion('1.2.3.4', null),
        typeConnexion(null, '2001:db8::1'),
        typeConnexion('1.2.3.4', '2001:db8::1'),
      ],
      asn: formaterASN(3215),
      operateur: [
        formaterOperateur({ ...SANS_INFOS, fai: 'Orange', organisation: 'Orange SA' }),
        formaterOperateur({ ...SANS_INFOS, organisation: 'X' }),
      ],
      localisation: formaterLocalisation({
        ...SANS_INFOS,
        ville: 'Lyon',
        region: 'Auvergne-Rhône-Alpes',
        pays: 'France',
        codePays: 'FR',
      }),
      fuseau: formaterFuseau({ ...SANS_INFOS, fuseau: 'Europe/Paris', decalageUTC: '+01:00' }),
      erreurs: [
        messageErreur(new ErreurReseau('reseau', 'x'), { service: 'adresse' }),
        messageErreur(new ErreurReseau('delai', 'x'), { service: 'infos' }),
        messageErreur(new ErreurReseau('reseau', 'x'), { service: 'adresse', enLigne: false }),
      ],
    },
    motDePasse: {
      durees: [0.5, 30, 3600, 86400 * 400, 3.15e13, 3.15e16, 3.15e20, 3.15e25].map((s) => [s, formaterDuree(s)]),
      niveaux: [10, 49, 50, 79, 80, 99, 100, 140].map((b) => [b, niveauForce(b)]),
      analyses: [
        '',
        'motdepasse',
        'Ch@teau2024!',
        'azerty123',
        'correct-cheval-batterie-agrafe',
        'aaaaaaaa',
        'Xk9$mQ2#vL7p',
      ].map((m) => [m, analyserMotDePasse(m)]),
    },
    entrainement: Object.keys(NIVEAUX).map((niveau) => {
      const serie = creerSerie(/** @type {import('../src/core/entrainement/index.js').Niveau} */ (niveau), 'abc234');
      return {
        niveau,
        serie,
        verifications: serie.map((q) => [
          verifierReponse(q, q.attendu.valeur),
          verifierReponse(q, ''),
          verifierReponse(q, '0'),
          verifierReponse(q, '10.0.0.0/8'),
        ]),
      };
    }),
    bilan: [
      texteBilan({
        niveau: 'examen',
        resultats: [true, false, true, true, true, true, true, true, false, true],
        duree: 754000,
        lien: 'https://labo-reseau.fr/outils/entrainement.html?niveau=examen&defi=abc234',
      }),
      [0, 3, 5, 7, 9, 10].map((s) => appreciation(s, 10)),
      [0, 999, 61000, 3600000].map((d) => formatDuree(d)),
    ],
    schema: modeles().map((m) =>
      essai(() => {
        const lignes = parseSousReseaux(m.reseaux);
        const wan = verifierWAN(lireWAN(m.wan), lignes);
        const plan = construirePlan({
          titre: m.titre,
          methode: m.methode,
          equipement: m.equipement,
          nommage: m.nommage,
          convention: m.convention,
          wan,
          lignes,
        });
        return {
          plan,
          sousTitre: sousTitre(plan),
          description: descriptionSchema(plan),
          csv: planCSV(plan),
          markdown: planMarkdown(plan),
          ios: configurationIOS(plan),
          svgClair: fichierSVG(plan, 'clair'),
          svgSombre: fichierSVG(plan, 'sombre'),
        };
      }),
    ),
    schemaErreurs: [
      '',
      'Admin ; VLAN 10 ; 10.0.0.0/24\nAdmin2 ; VLAN 10 ; 10.0.1.0/24',
      'A ; VLAN 5000 ; 10.0.0.0/24',
      'A ; VLAN 10 ; 10.0.0.0/24 ; 10.9.9.9',
    ].map((t) => [t, essai(() => parseSousReseaux(t))]),
    ports: [compteLignes(3, 64), compteLignes(1, 64), compteLignes(64, 64), compteLignes(0, 64)],
    formatIPv4: formatIPv4(0xc0a80101),
  };
}

describe('caractérisation des sorties', () => {
  afterEach(() => definirLangue('fr'));

  for (const langue of /** @type {Langue[]} */ (['fr', 'en'])) {
    it(`reste identique en ${langue}`, () => {
      definirLangue(langue);
      expect(scenarios()).toMatchSnapshot();
    });
  }
});
