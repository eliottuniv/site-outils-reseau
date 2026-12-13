import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { formatIPv4, parseIPv4 } from '../src/lib/ipv4.js';
import {
  ajuster,
  configurationIOS,
  construirePlan,
  dessinerSchema,
  fichierSVG,
  lignesDepuisVLSM,
  lireVLAN,
  lireWAN,
  MAX_SOUS_RESEAUX,
  modeles,
  nomFichier,
  PALETTES,
  parseSousReseaux,
  planCSV,
  planMarkdown,
  serialiserSVG,
} from '../src/lib/schema-reseau.js';
import { tableauCSV, tableauMarkdown } from '../src/lib/tableaux.js';
import { calculerVLSM, parseBesoins, versCSV, versMarkdown } from '../src/lib/vlsm.js';

/** @typedef {import('../src/lib/schema-reseau.js').ParametresPlan} ParametresPlan */

const cidr = (/** @type {{ reseau: number, prefixe: number }} */ l) => `${formatIPv4(l.reseau)}/${l.prefixe}`;

/** Plan construit avec des réglages par défaut. @param {string} reseaux @param {Partial<ParametresPlan>} [reglages] */
const plan = (reseaux, reglages = {}) =>
  construirePlan({
    titre: 'Essai',
    methode: 'trunk',
    equipement: 'R1',
    nommage: 'g0-0',
    convention: 'premiere',
    wan: null,
    lignes: parseSousReseaux(reseaux),
    ...reglages,
  });

/** Rapport de contraste WCAG entre deux couleurs #rrggbb. @param {string} a @param {string} b */
function contraste(a, b) {
  const luminance = (/** @type {string} */ hex) => {
    const [r, v, bl] = [1, 3, 5].map((i) => {
      const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * v + 0.0722 * bl;
  };
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

describe('parseSousReseaux', () => {
  it('lit les lignes séparées par « ; », tabulations ou « | », passerelle facultative', () => {
    const lignes = parseSousReseaux(
      'Admin ; VLAN 10 ; 192.168.10.0/24\nCompta\t20\t192.168.20.0/24\t192.168.20.254\n| Wi-Fi | 30 | 192.168.30.0/24 |',
    );
    expect(lignes.map((l) => [l.nom, l.vlan, cidr(l), l.passerelle])).toEqual([
      ['Admin', 10, '192.168.10.0/24', null],
      ['Compta', 20, '192.168.20.0/24', parseIPv4('192.168.20.254')],
      ['Wi-Fi', 30, '192.168.30.0/24', null],
    ]);
  });
  it('lit les lignes écrites avec des espaces, le mot VLAN et un masque pointé', () => {
    const [ligne] = parseSousReseaux('Serveurs VLAN 30 172.16.30.0 255.255.255.0 gw 172.16.30.254');
    expect([ligne.nom, ligne.vlan, cidr(ligne), ligne.passerelle]).toEqual([
      'Serveurs',
      30,
      '172.16.30.0/24',
      parseIPv4('172.16.30.254'),
    ]);
  });
  it('ignore les lignes vides et les commentaires, et numérote les erreurs', () => {
    expect(parseSousReseaux('# plan\n\nA ; 10.0.0.0/24')).toHaveLength(1);
    expect(() => parseSousReseaux('A ; 10.0.0.0/24\nB ; 10.0.1.0')).toThrow(/^Ligne 2 : indiquez le masque/);
    expect(() => parseSousReseaux('A ; 10.0.0.1/32')).toThrow(/\/32/);
    expect(() => parseSousReseaux('A ; VLAN 4095 ; 10.0.0.0/24')).toThrow(/réservé/);
    expect(() => parseSousReseaux('')).toThrow(/au moins un sous-réseau/);
    const trop = Array.from({ length: MAX_SOUS_RESEAUX + 1 }, (_, i) => `R${i} ; 10.0.${i}.0/24`).join('\n');
    expect(() => parseSousReseaux(trop)).toThrow(/Trop de sous-réseaux/);
  });
  it('relit tel quel un export CSV ou Markdown du découpage VLSM', () => {
    const { adresse, prefixe } = { adresse: parseIPv4('192.168.0.0'), prefixe: 22 };
    const resultat = calculerVLSM(adresse, prefixe, parseBesoins('Postes 200\nWi-Fi 120\nTéléphonie 50\nServeurs 20'));
    const attendus = resultat.sousReseaux.map((s) => [s.nom, cidr(s)]);
    for (const exporte of [versCSV(resultat), versMarkdown(resultat)]) {
      expect(parseSousReseaux(exporte).map((l) => [l.nom, cidr(l)])).toEqual(attendus);
    }
    const lignes = parseSousReseaux(lignesDepuisVLSM(resultat));
    expect(lignes.map((l) => [l.nom, l.vlan, cidr(l)])).toEqual(attendus.map(([nom, c], i) => [nom, (i + 1) * 10, c]));
  });
  it('remplace les caractères de contrôle d’un collage par des espaces', () => {
    const [ligne] = parseSousReseaux('Ad\u0000min\u0007 ; 10.0.0.0/24');
    expect(ligne.nom).toBe('Ad min');
  });
});

describe('lireVLAN et lireWAN', () => {
  it('lit un numéro de VLAN de 1 à 4094', () => {
    expect(lireVLAN('VLAN 99')).toBe(99);
    expect(lireVLAN('')).toBeNull();
    expect(() => lireVLAN('0')).toThrow(/réservé/);
    expect(() => lireVLAN('5000')).toThrow(/1 à 4094/);
  });
  it('lit l’adresse WAN du routeur et refuse les adresses réseau ou de diffusion', () => {
    expect(lireWAN('')).toBeNull();
    expect(lireWAN('203.0.113.2/30')).toEqual({ adresse: parseIPv4('203.0.113.2'), prefixe: 30 });
    expect(() => lireWAN('203.0.113.2')).toThrow(/masque/);
    expect(() => lireWAN('203.0.113.0/30')).toThrow(/adresse du réseau/);
    expect(() => lireWAN('203.0.113.3/30')).toThrow(/diffusion/);
  });
});

describe('construirePlan', () => {
  it('attribue les VLAN manquants de 10 en 10 et le signale', () => {
    const p = plan('A ; 10.0.0.0/24\nB ; VLAN 10 ; 10.0.1.0/24\nC ; 10.0.2.0/24');
    expect(p.sousReseaux.map((s) => s.vlan)).toEqual([20, 10, 30]);
    expect(p.notes.join(' ')).toMatch(/VLAN attribués automatiquement : 20 \(A\) et 30 \(C\)/);
    expect(plan('A ; 10.0.0.0/24', { methode: 'routeur' }).sousReseaux[0].vlan).toBeNull();
  });
  it('refuse les VLAN en double et les réseaux qui se chevauchent', () => {
    expect(() => plan('A ; VLAN 10 ; 10.0.0.0/24\nB ; VLAN 10 ; 10.0.1.0/24')).toThrow(/VLAN 10 est utilisé deux fois/);
    expect(() => plan('A ; 10.0.0.0/23\nB ; 10.0.1.0/24')).toThrow(/se chevauchent/);
    expect(() => plan('A ; 10.0.0.0/24', { wan: { adresse: parseIPv4('10.0.0.1'), prefixe: 30 } })).toThrow(
      /WAN .* chevauche/,
    );
  });
  it('vérifie la passerelle donnée, et prend une adresse d’hôte saisie comme passerelle', () => {
    expect(() => plan('A ; 10.0.0.0/24 ; 10.0.1.1')).toThrow(/n'est pas dans le réseau/);
    expect(() => plan('A ; 10.0.0.0/24 ; 10.0.0.255')).toThrow(/diffusion/);
    const p = plan('A ; 10.0.0.254/24');
    expect(formatIPv4(p.sousReseaux[0].passerelle)).toBe('10.0.0.254');
    expect(p.notes.join(' ')).toMatch(/prise comme passerelle/);
    expect(formatIPv4(plan('A ; 10.0.0.0/24', { convention: 'derniere' }).sousReseaux[0].passerelle)).toBe(
      '10.0.0.254',
    );
  });
  it('nomme les interfaces selon la méthode et le modèle de routeur', () => {
    const wan = { adresse: parseIPv4('203.0.113.2'), prefixe: 30 };
    const trunk = plan('A ; VLAN 10 ; 10.0.0.0/24', { wan });
    expect(trunk.wan?.interface.court).toBe('G0/0/0');
    expect(trunk.trunk?.court).toBe('G0/0/1');
    expect(trunk.sousReseaux[0].interface).toEqual({ court: 'G0/0/1.10', long: 'GigabitEthernet0/0/1.10' });
    expect(trunk.wan?.voisin).toBe(parseIPv4('203.0.113.1'));
    const l3 = plan('A ; VLAN 10 ; 10.0.0.0/24', { methode: 'l3', equipement: '' });
    expect(l3.sousReseaux[0].interface.court).toBe('Vlan10');
    expect(l3.equipement).toBe('SW1');
    const routeur = plan('A ; 10.0.0.0/24\nB ; 10.0.1.0/24', { methode: 'routeur', nommage: 'fa0' });
    expect(routeur.sousReseaux.map((s) => s.interface.court)).toEqual(['Fa0/0', 'Fa0/1']);
  });
  it('avertit sans bloquer : VLAN 1, VLAN réservés, plage publique, trop de ports physiques', () => {
    const p = plan('A ; VLAN 1 ; 10.0.0.0/24\nB ; VLAN 1002 ; 10.0.1.0/24\nC ; VLAN 30 ; 8.8.8.0/24');
    const texte = p.avertissements.join(' ');
    expect(texte).toMatch(/VLAN 1 \(A\)/);
    expect(texte).toMatch(/1002 à 1005/);
    expect(texte).toMatch(/8\.8\.8\.0\/24 \(C\) n'est pas une plage privée/);
    const cinq = Array.from({ length: 5 }, (_, i) => `R${i} ; 10.0.${i}.0/24`).join('\n');
    expect(plan(cinq, { methode: 'routeur' }).avertissements.join(' ')).toMatch(/5 interfaces physiques/);
  });
  it('donne un hostname accepté par IOS', () => {
    expect(plan('A ; 10.0.0.0/24', { equipement: 'Routeur Édouard #1' }).hostname).toBe('Routeur-Edouard-1');
    expect(plan('A ; 10.0.0.0/24', { equipement: '1er étage' }).hostname).toBe('R-1er-etage');
  });
});

describe('configurationIOS', () => {
  it('configure les sous-interfaces 802.1Q, le trunk du commutateur et la route par défaut', () => {
    const p = plan('Admin ; VLAN 10 ; 192.168.10.0/24\nInvités ; VLAN 20 ; 192.168.20.0/24', {
      wan: { adresse: parseIPv4('203.0.113.2'), prefixe: 30 },
    });
    const [routeur, commutateur] = configurationIOS(p);
    expect(routeur.equipement).toBe('R1');
    expect(routeur.texte).toContain('interface GigabitEthernet0/0/1.10');
    expect(routeur.texte).toContain(' encapsulation dot1Q 10');
    expect(routeur.texte).toContain(' ip address 192.168.10.1 255.255.255.0');
    expect(routeur.texte).toContain('ip route 0.0.0.0 0.0.0.0 203.0.113.1');
    expect(routeur.texte).toMatch(/^!/);
    expect(routeur.texte).toMatch(/end\nwrite memory\n?$/);
    expect(commutateur.equipement).toBe('SW1');
    expect(commutateur.texte).toContain(' switchport mode trunk');
    expect(commutateur.texte).toMatch(/switchport trunk allowed vlan 10,20/);
  });
  it('active le routage et crée les SVI sur un commutateur de niveau 3', () => {
    const [config] = configurationIOS(plan('Admin ; VLAN 10 ; 10.0.0.0/24', { methode: 'l3', equipement: 'SW-CORE' }));
    expect(config.texte).toContain('ip routing');
    expect(config.texte).toContain('interface Vlan10');
    expect(config.texte).not.toContain('ip route 0.0.0.0');
  });
  it('n’écrit pas de nom saisi qui casserait la configuration', () => {
    const [config] = configurationIOS(plan('Admin\u0007 ; VLAN 10 ; 10.0.0.0/24'));
    expect(config.texte).not.toMatch(/\p{Cc}(?<!\n)/u);
  });
});

describe('dessin et exports', () => {
  const p = plan('Admin <b>&"\' ; VLAN 10 ; 192.168.10.0/24\nWi-Fi ; VLAN 20 ; 192.168.20.0/24', {
    titre: 'Plan <script>alert(1)</script>',
    wan: { adresse: parseIPv4('203.0.113.2'), prefixe: 30 },
  });
  it('produit un SVG autonome, accessible et signé, où le texte saisi est échappé', () => {
    for (const theme of /** @type {const} */ (['clair', 'sombre'])) {
      const svg = fichierSVG(p, theme);
      expect(svg.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<svg')).toBe(true);
      expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
      expect(svg).toContain('role="img"');
      expect(svg).toMatch(/<tspan>Généré sur<\/tspan><tspan [^>]*>labo-reseau\.fr<\/tspan>/);
      expect(svg).toContain('href="https://labo-reseau.fr/outils/schema-reseau.html"');
      expect(svg).not.toContain('<script');
      expect(svg).not.toContain('<b>');
      expect(svg).toContain('&lt;script&gt;');
      expect(svg).toContain(PALETTES[theme].fond);
    }
    const { largeur, hauteur } = dessinerSchema(p, { theme: 'clair' });
    expect(largeur).toBe(1280);
    expect(hauteur).toBeGreaterThan(400);
    expect(serialiserSVG(dessinerSchema(p, { theme: 'clair' }).racine)).not.toContain('<a ');
  });
  it('raccourcit un texte trop long avec des points de suspension', () => {
    expect(ajuster('Administration', 16, 1000)).toBe('Administration');
    const court = ajuster('Un nom de réseau beaucoup trop long pour la carte', 16, 120);
    expect(court.endsWith('…')).toBe(true);
    expect(court.length).toBeLessThan(20);
  });
  it('exporte le plan en CSV et en Markdown, et nomme les fichiers d’après le titre', () => {
    const csv = planCSV(p).split('\r\n');
    expect(csv[0]).toBe('Nom;VLAN;Réseau;Masque;Passerelle;Premier hôte;Dernier hôte;Diffusion;Hôtes;Interface');
    expect(csv[1]).toContain(';10;192.168.10.0/24;255.255.255.0;192.168.10.1;');
    expect(planMarkdown(p).split('\n')[1]).toMatch(/^\| --- \|/);
    expect(nomFichier(p, 'png')).toBe('plan-script-alert-1-script.png');
    expect(nomFichier({ ...p, titre: '!!!' }, 'svg')).toBe('schema-reseau.svg');
  });
  it('respecte les contrastes : pastilles ≥ 4,5:1, liens et équipements ≥ 3:1 sur le fond', () => {
    for (const palette of Object.values(PALETTES)) {
      for (const fond of palette.pastilles)
        expect(contraste(fond, palette.textePastille), fond).toBeGreaterThanOrEqual(4.5);
      for (const couleur of [
        ...palette.segments,
        palette.routeur,
        palette.commutateur,
        palette.niveau3,
        palette.lien,
      ]) {
        expect(contraste(couleur, palette.fond), couleur).toBeGreaterThanOrEqual(3);
      }
      expect(contraste(palette.texte, palette.surface)).toBeGreaterThanOrEqual(4.5);
      expect(contraste(palette.texteDoux, palette.surface)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('modèles', () => {
  it('donnent tous un plan valide, sans avertissement', () => {
    expect(modeles().map((m) => m.libelle)).toEqual([
      'Architecture PME 3 VLAN',
      'Campus multi-bâtiments',
      'Labo routage inter-VLAN',
    ]);
    for (const m of modeles()) {
      const p = construirePlan({ ...m, wan: lireWAN(m.wan), lignes: parseSousReseaux(m.reseaux) });
      expect(p.avertissements, m.libelle).toEqual([]);
      expect(configurationIOS(p).length).toBeGreaterThan(0);
    }
  });
  it('le premier est la saisie par défaut de la page', () => {
    const html = readFileSync(resolve(import.meta.dirname, '../outils/schema-reseau.html'), 'utf8');
    const [defaut] = modeles();
    const textarea = /<textarea id="reseaux"[^>]*>([\s\S]*?)<\/textarea>/.exec(html)?.[1];
    expect(textarea).toBe(defaut.reseaux);
    expect(html).toContain(`id="titre" name="titre" type="text" value="${defaut.titre}"`);
    expect(html).toContain(`id="equipement" name="equipement" type="text" value="${defaut.equipement}"`);
    expect(html).toContain(`id="wan" name="wan" type="text" value="${defaut.wan}"`);
    expect(html).toContain(`<option value="${defaut.methode}" selected>`);
    expect(html).toContain(`<option value="${defaut.nommage}" selected>`);
    expect(html).toContain(`<option value="${defaut.convention}" selected>`);
  });
});

describe('tableaux', () => {
  it('écrit un CSV pour tableur français, protégé contre l’injection de formules', () => {
    expect(
      tableauCSV([
        ['a', 'b;c', 'd"e'],
        ['=1+1', '-2', '@x'],
      ]),
    ).toBe('a;"b;c";"d""e"\r\n\'=1+1;\'-2;\'@x');
    expect(tableauCSV([['ligne\nsuivante']])).toBe('"ligne\nsuivante"');
  });
  it('écrit un tableau Markdown, barres et antislashs échappés, cellules vides en tiret', () => {
    expect(
      tableauMarkdown(
        ['Nom', 'Note'],
        [
          ['a|b', ''],
          ['c\\d', 'x'],
        ],
      ),
    ).toBe('| Nom | Note |\n| --- | --- |\n| a\\|b | — |\n| c\\\\d | x |');
  });
});
