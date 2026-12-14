import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { contient, parseReseaux } from '../src/core/appartenance.js';
import { parseAdresseEtMasque, parseIPv4, typeAdresse } from '../src/core/ipv4/index.js';
import { parseIPv6, parseIPv6AvecPrefixe, typeIPv6 } from '../src/core/ipv6/index.js';
import { compteLignes, correspond, lirePlages, normaliser } from '../src/core/ports.js';
import { definirLangue } from '../src/i18n/index.js';
import { lirePage } from './pages.js';

const racine = resolve(import.meta.dirname, '..');
const _lire = (/** @type {string} */ chemin) => readFileSync(resolve(racine, chemin), 'utf8');

/** Texte visible d'un fragment HTML : balises retirées, entités courantes décodées. @param {string} html */
const texte = (html) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();

/** @param {string} html @returns {string[]} cellules d'une ligne de tableau, th et td */
const cellules = (html) => [...html.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map((m) => m[1]);

describe('filtre du tableau des ports', () => {
  /** @param {Partial<import('../src/core/ports.js').EntreePort>} e */
  const entree = (e) => ({ plages: [], transports: ['tcp'], categorie: 'web', texte: '', ...e });
  const tous = { recherche: '', transport: '', categorie: '' };

  it('normalise casse, accents et ponctuation', () => {
    expect(normaliser('Bureau à distance (RDP)')).toBe('bureau a distance rdp');
    expect(normaliser('20–21 · TACACS+ · 802.1X')).toBe('20 21 tacacs+ 802.1x');
    expect(normaliser('  ')).toBe('');
  });
  it('lit les ports, les listes et les plages', () => {
    expect(lirePlages('443')).toEqual([[443, 443]]);
    expect(lirePlages('20-21')).toEqual([[20, 21]]);
    expect(lirePlages('67, 68')).toEqual([
      [67, 67],
      [68, 68],
    ]);
    expect(lirePlages('')).toEqual([]);
    for (const faux of ['1e3', '70000', '21-20', '1-2-3', 'http', '20-'])
      expect(() => lirePlages(faux), faux).toThrow();
  });
  it('trouve une ligne par mot, par numéro ou par un port compris dans une plage', () => {
    const rtp = entree({
      plages: [[10000, 20000]],
      transports: ['udp'],
      categorie: 'voix',
      texte: 'rtp flux audio et video',
    });
    expect(correspond(rtp, tous)).toBe(true);
    expect(correspond(rtp, { ...tous, recherche: '15000' })).toBe(true);
    expect(correspond(rtp, { ...tous, recherche: '25000' })).toBe(false);
    expect(correspond(rtp, { ...tous, recherche: 'Vidéo RTP' })).toBe(true);
    expect(correspond(rtp, { ...tous, recherche: 'vidéo sip' })).toBe(false);
    expect(correspond(rtp, { ...tous, transport: 'tcp' })).toBe(false);
    expect(correspond(rtp, { ...tous, transport: 'udp', categorie: 'voix' })).toBe(true);
    expect(correspond(rtp, { ...tous, categorie: 'web' })).toBe(false);
  });
  it('annonce le nombre de lignes affichées', () => {
    expect(compteLignes(64, 64)).toBe('Les 64 protocoles du tableau sont affichés.');
    expect(compteLignes(1, 64)).toBe('1 protocole sur 64.');
    expect(compteLignes(3, 64)).toBe('3 protocoles sur 64.');
    expect(compteLignes(0, 64)).toBe('Aucun protocole ne correspond, sur 64.');
  });
});

/** Textes propres à chaque version du guide des ports. */
const PORTS = {
  fr: {
    chemin: 'guides/ports-tcp-udp-essentiels.html',
    chapeau: (/** @type {number} */ n) => `Voici les ${n} protocoles à connaître`,
    protocoleIP: /^IP, protocole \d{1,3}$/,
    couche: /^[1-7] · (Application|Présentation|Session|Transport|Réseau|Liaison)$/,
    bureau: 'bureau à distance',
    dnsChiffre: 'DNS chiffré (DoT, DoQ)',
  },
  en: {
    chemin: 'en/guides/common-tcp-udp-ports.html',
    chapeau: (/** @type {number} */ n) => `Here are the ${n} protocols to know`,
    protocoleIP: /^IP, protocol \d{1,3}$/,
    couche: /^[1-7] · (Application|Presentation|Session|Transport|Network|Data link)$/,
    bureau: 'remote desktop',
    dnsChiffre: 'Encrypted DNS (DoT, DoQ)',
  },
};

describe.each(/** @type {const} */ (['fr', 'en']))('guide des ports TCP et UDP (%s)', (langue) => {
  const textes = PORTS[langue];
  const html = lirePage(textes.chemin);
  const corps = [...html.matchAll(/<tbody data-categorie="([a-z]+)">([\s\S]*?)<\/tbody>/g)];
  const lignes = corps.flatMap(([, categorie, contenu]) =>
    [
      ...contenu.matchAll(/<tr data-ports="([^"]*)" data-transport="([^"]*)" data-mots="([^"]*)">([\s\S]*?)<\/tr>/g),
    ].map(([, ports, transport, mots, contenuLigne]) => {
      const [port, transportTexte, protocole, couche, usage] = cellules(contenuLigne).map(texte);
      return { categorie, ports, transport, mots, port, transportTexte, protocole, couche, usage };
    }),
  );
  const entrees = lignes.map((l) => ({
    plages: lirePlages(l.ports),
    transports: l.transport.split(' '),
    categorie: l.categorie,
    texte: normaliser(`${l.port} ${l.transportTexte} ${l.protocole} ${l.couche} ${l.usage} ${l.mots}`),
  }));
  const trouver = (/** @type {string} */ recherche, transport = '') =>
    lignes.filter((_, i) => correspond(entrees[i], { recherche, transport, categorie: '' })).map((l) => l.protocole);

  it('annonce dans le chapeau le nombre exact de protocoles du tableau', () => {
    expect(lignes.length).toBeGreaterThanOrEqual(60);
    expect(html).toContain(textes.chapeau(lignes.length));
  });
  it('couvre les protocoles demandés aux examens', () => {
    const protocoles = lignes.map((l) => l.protocole);
    for (const nom of [
      'HTTP',
      'HTTPS',
      'SSH',
      'DNS',
      'DHCP',
      'BGP',
      'OSPF',
      'SNMP',
      'LDAP',
      'SMB',
      'RDP',
      'WireGuard',
    ]) {
      expect(protocoles).toContain(nom);
    }
  });
  it('écrit chaque ligne de façon cohérente : ports, transport, couche', () => {
    for (const l of lignes) {
      const transports = l.transport.split(' ');
      expect(
        transports.every((t) => ['tcp', 'udp', 'ip'].includes(t)),
        l.protocole,
      ).toBe(true);
      if (transports.includes('ip')) {
        expect(transports, l.protocole).toEqual(['ip']);
        expect(l.ports, l.protocole).toBe('');
        expect(l.port).toBe('—');
        expect(l.transportTexte, l.protocole).toMatch(textes.protocoleIP);
      } else {
        expect(l.transportTexte, l.protocole).toBe(transports.map((t) => t.toUpperCase()).join(', '));
        expect(l.port.replace(/–/g, '-'), l.protocole).toBe(l.ports);
      }
      expect(l.couche, l.protocole).toMatch(textes.couche);
      expect(l.usage.length, l.protocole).toBeGreaterThan(15);
    }
  });
  it('ne répète pas un même port sur un même transport', () => {
    const vus = new Set();
    for (const [i, l] of lignes.entries()) {
      for (const [debut, fin] of entrees[i].plages) {
        for (const t of entrees[i].transports) {
          for (let port = debut; port <= Math.min(fin, debut + 10); port++) {
            expect(vus.has(`${t}/${port}`), `${l.protocole} ${t}/${port}`).toBe(false);
            vus.add(`${t}/${port}`);
          }
        }
      }
    }
  });
  it('propose dans le filtre exactement les catégories du tableau', () => {
    const options = [
      ...(/<select id="categorie"[\s\S]*?<\/select>/.exec(html)?.[0] ?? '').matchAll(/value="([a-z]*)"/g),
    ]
      .map((m) => m[1])
      .filter(Boolean);
    expect(options).toEqual(corps.map(([, categorie]) => categorie));
    expect(new Set(options).size).toBe(options.length);
  });
  it('trouve les protocoles attendus pour des recherches courantes', () => {
    expect(trouver('ssh')).toContain('SSH');
    expect(trouver('443')).toContain('HTTPS');
    expect(trouver('15000')).toEqual(['RTP']);
    expect(trouver('8883')).toEqual(['MQTT']);
    expect(trouver(textes.bureau)).toEqual(['RDP']);
    expect(trouver('ipsec', 'ip')).toEqual(['ESP (IPsec)', 'AH (IPsec)', 'GRE']);
    expect(trouver('dns', 'tcp')).toEqual(['DNS', textes.dnsChiffre]);
    expect(trouver('zzz')).toEqual([]);
  });
  it('reste lisible sans JavaScript : le formulaire de filtre n’apparaît qu’avec le script', () => {
    expect(html).toMatch(/<form class="filtres-ports" id="filtres" hidden>/);
    expect(html).toContain('<tbody id="aucun-port" hidden>');
    expect(html).toContain('<script type="module" src="/src/pages/fiches/ports.js"></script>');
  });
});

/** Chemins propres à chaque version du guide des adresses. */
const PLAGES = {
  fr: {
    chemin: 'guides/adresses-ip-privees-et-reservees.html',
    appartenance: '/outils/appartenance.html',
    ipv6: '/outils/ipv6.html',
  },
  en: {
    chemin: 'en/guides/private-and-reserved-ip-addresses.html',
    appartenance: '/en/tools/ip-in-subnet-overlap.html',
    ipv6: '/en/tools/ipv6-calculator.html',
  },
};

describe.each(/** @type {const} */ (['fr', 'en']))('guide des adresses privées et réservées (%s)', (langue) => {
  const chemins = PLAGES[langue];
  // Les types écrits dans le tableau sont ceux que calcule le site dans la langue de la page.
  beforeAll(() => definirLangue(langue));
  afterAll(() => definirLangue('fr'));
  const html = lirePage(chemins.chemin);
  /** @param {string} id */
  const lignes = (id) =>
    [
      ...(new RegExp(`<tbody id="${id}">([\\s\\S]*?)</tbody>`).exec(html)?.[1] ?? '').matchAll(
        /<tr data-plage="([^"]+)">([\s\S]*?)<\/tr>/g,
      ),
    ].map(([, plage, contenu]) => {
      const cases = cellules(contenu);
      const lien = /href="([^"]+)"/.exec(contenu)?.[1].replace(/&amp;/g, '&') ?? '';
      return { plage, cases: cases.map(texte), lien: new URL(lien, 'https://labo-reseau.fr') };
    });
  const ipv4 = lignes('plages-ipv4');
  const ipv6 = lignes('plages-ipv6');

  it('donne pour chaque plage IPv4 le type que calcule le site, et un test dans la plage', () => {
    expect(ipv4.length).toBe(15);
    for (const { plage, cases, lien } of ipv4) {
      const { adresse, prefixe } = parseAdresseEtMasque(plage);
      expect(cases[0]).toBe(plage);
      expect(typeAdresse(adresse), plage).toBe(cases[1]);
      expect(lien.pathname).toBe(chemins.appartenance);
      expect(lien.searchParams.get('reseaux')).toBe(plage);
      const exemple = parseIPv4(lien.searchParams.get('ip') ?? '');
      const bloc = { debut: adresse, fin: adresse + 2 ** (32 - prefixe) - 1 };
      expect(contient(exemple, /** @type {import('../src/core/appartenance.js').Reseau} */ (bloc)), plage).toBe(true);
      expect(typeAdresse(exemple), plage).toBe(cases[1]);
    }
  });
  it('donne pour chaque plage IPv6 le type que calcule le site, et un test dans la plage', () => {
    expect(ipv6.length).toBeGreaterThanOrEqual(12);
    for (const { plage, cases, lien } of ipv6) {
      const { adresse, prefixe } = parseIPv6AvecPrefixe(plage);
      expect(typeIPv6(adresse), plage).toBe(cases[1]);
      expect(lien.pathname).toBe(chemins.ipv6);
      const exemple = parseIPv6(lien.searchParams.get('ip') ?? '');
      const decalage = BigInt(128 - prefixe);
      expect(exemple >> decalage, plage).toBe(adresse >> decalage);
      expect(typeIPv6(exemple), plage).toBe(cases[1]);
    }
  });
  it('couvre les plages demandées', () => {
    const plages = [...ipv4, ...ipv6].map((l) => l.plage);
    for (const p of [
      '10.0.0.0/8',
      '172.16.0.0/12',
      '192.168.0.0/16',
      '100.64.0.0/10',
      '169.254.0.0/16',
      '127.0.0.0/8',
      '224.0.0.0/4',
      '192.0.2.0/24',
      'fc00::/7',
      'fe80::/10',
    ]) {
      expect(plages).toContain(p);
    }
  });
  it('envoie le test IPv4 à l’outil d’appartenance avec toutes les plages du tableau', () => {
    const formulaire = new RegExp(
      `<form class="test-adresse" action="${chemins.appartenance}" method="get"[\\s\\S]*?</form>`,
    ).exec(html)?.[0];
    expect(formulaire).toBeDefined();
    const valeur = /name="reseaux" value="([^"]+)"/.exec(formulaire ?? '')?.[1] ?? '';
    const reseaux = parseReseaux(valeur.replace(/&#10;/g, '\n'));
    expect(
      reseaux.map(
        (r) =>
          `${[r.reseau >>> 24, (r.reseau >>> 16) & 255, (r.reseau >>> 8) & 255, r.reseau & 255].join('.')}/${r.prefixe}`,
      ),
    ).toEqual(ipv4.map((l) => l.plage));
    expect(reseaux.every((r) => r.nom !== '')).toBe(true);
    expect(formulaire).toMatch(/<input id="test-ipv4" name="ip" type="text"/);
    expect(html).toMatch(
      new RegExp(`<form class="test-adresse" action="${chemins.ipv6}" method="get"[\\s\\S]*?name="ip"`),
    );
  });
});
