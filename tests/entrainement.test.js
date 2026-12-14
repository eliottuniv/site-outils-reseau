import { describe, expect, it } from 'vitest';
import {
  appreciation,
  creerSerie,
  estCode,
  estNiveau,
  formatDuree,
  NB_QUESTIONS,
  NIVEAUX,
  texteBilan,
  verifierReponse,
} from '../src/core/entrainement/index.js';
import {
  calculerSousReseau,
  classeAdresse,
  masqueVersPrefixe,
  parseAdresseEtMasque,
  parseIPv4,
  typeAdresse,
} from '../src/core/ipv4/index.js';
import { parseIPv6, typeIPv6 } from '../src/core/ipv6/index.js';

/** @typedef {import('../src/core/entrainement/index.js').Question} Question */
/** @typedef {import('../src/core/entrainement/index.js').Niveau} Niveau */

const NIVEAUX_LISTE = /** @type {Niveau[]} */ (Object.keys(NIVEAUX));

/** Toutes les questions de `nb` séries de chaque niveau. */
function echantillon(nb = 300) {
  /** @type {{ niveau: Niveau, q: Question }[]} */
  const questions = [];
  for (const niveau of NIVEAUX_LISTE) {
    for (let i = 0; i < nb; i++) for (const q of creerSerie(niveau, `t${i}`)) questions.push({ niveau, q });
  }
  return questions;
}
const QUESTIONS = echantillon();

/**
 * Question écrite à la main, pour tester la vérification d'un genre de réponse.
 * @param {Question['attendu']['genre']} genre
 * @param {string} valeur
 * @param {string} [donnee]
 * @returns {Question}
 */
const q = (genre, valeur, donnee = '') => ({
  type: 'essai',
  consigne: 'Question ?',
  donnee,
  attendu: { genre, valeur },
  choix: [],
  format: '',
  etapes: [],
  lignes: [],
});

describe('creerSerie', () => {
  it('donne 10 questions, toujours les mêmes pour un même niveau et un même code', () => {
    for (const niveau of NIVEAUX_LISTE) {
      const serie = creerSerie(niveau, 'abc234');
      expect(serie).toHaveLength(NB_QUESTIONS);
      expect(creerSerie(niveau, 'abc234')).toEqual(serie);
      expect(creerSerie(niveau, 'abc235')).not.toEqual(serie);
    }
  });
  it('accepte chaque réponse attendue et propose toujours la bonne réponse parmi les choix', () => {
    for (const { q: question } of QUESTIONS) {
      expect(verifierReponse(question, question.attendu.valeur), JSON.stringify(question)).toEqual({
        juste: true,
        remarque: null,
      });
      if (question.choix.length > 0) {
        expect(question.choix).toContain(question.attendu.valeur);
        expect(new Set(question.choix).size).toBe(question.choix.length);
      }
    }
  });
  it('rédige des corrections complètes, sans valeur manquante', () => {
    for (const { q: question } of QUESTIONS) {
      expect(question.etapes.length, question.type).toBeGreaterThan(0);
      const texte = [question.consigne, question.donnee, ...question.etapes].join(' ');
      expect(texte, question.type).not.toMatch(/undefined|NaN|null|\[object/);
      for (const ligne of question.lignes) {
        const attendu = ligne.base === 'binaire' ? /^[01]+$/ : /^[0-9a-f]{32}$/;
        expect(ligne.chiffres, question.type).toMatch(attendu);
        if (ligne.coupure !== null) expect(ligne.coupure).toBeLessThanOrEqual(ligne.chiffres.length);
      }
    }
  });
  it('reste dans le programme de chaque niveau', () => {
    const types = (/** @type {Niveau} */ niveau) =>
      new Set(QUESTIONS.filter((x) => x.niveau === niveau).map((x) => x.q.type));
    expect(types('debutant')).toContain('classe');
    expect(types('debutant')).toContain('binaire-octet');
    expect([...types('debutant')].some((t) => t.startsWith('ipv6'))).toBe(false);
    expect([...types('intermediaire')].some((t) => t.startsWith('ipv6'))).toBe(false);
    for (const t of ['hote-valide', 'masque-valide', 'diffusion-31', 'ipv6-compresser', 'ipv6-type']) {
      expect(types('examen')).toContain(t);
    }
    // Chaque série d'examen compte cinq questions IPv6.
    for (let i = 0; i < 50; i++) {
      expect(creerSerie('examen', `e${i}`).filter((x) => x.type.startsWith('ipv6'))).toHaveLength(5);
    }
  });
  it('n’utilise au niveau Intermédiaire que des masques de /17 à /30', () => {
    for (const { niveau, q: question } of QUESTIONS) {
      if (niveau !== 'intermediaire') continue;
      // Le préfixe est dans la donnée (« 10.1.2.3/20 », « /20 »), dans la consigne (appartenance), ou c'est le masque donné.
      const ecrit = /\/(\d+)/.exec(`${question.donnee} ${question.consigne}`)?.[1];
      const prefixe = ecrit ?? String(masqueVersPrefixe(parseIPv4(question.donnee)));
      expect(Number(prefixe), question.donnee).toBeGreaterThanOrEqual(17);
      expect(Number(prefixe), question.donnee).toBeLessThanOrEqual(30);
    }
  });
});

describe('réponses attendues, recalculées indépendamment', () => {
  const de = (/** @type {string} */ type) => QUESTIONS.map((x) => x.q).filter((x) => x.type === type);

  it('réseau, diffusion, premier et dernier hôte', () => {
    const champ = /** @type {const} */ ({
      reseau: 'reseau',
      diffusion: 'broadcast',
      premier: 'premierHote',
      dernier: 'dernierHote',
    });
    for (const [type, cle] of Object.entries(champ)) {
      for (const question of de(type)) {
        const { adresse, prefixe } = parseAdresseEtMasque(question.donnee);
        const s = calculerSousReseau(adresse, prefixe);
        expect(adresse).not.toBe(s.reseau);
        expect(adresse).not.toBe(s.broadcast);
        expect(parseIPv4(question.attendu.valeur)).toBe(s[cle]);
      }
    }
  });
  it('appartenance : l’adresse proposée hors du réseau est juste à côté', () => {
    for (const question of de('appartenance')) {
      const [, reseau, prefixe] = /réseau (\S+)\/(\d+) \?/.exec(question.consigne) ?? [];
      const s = calculerSousReseau(parseIPv4(reseau), Number(prefixe));
      const x = parseIPv4(question.donnee);
      const dedans = (x & s.masque) >>> 0 === s.reseau;
      expect(question.attendu.valeur).toBe(dedans ? 'Oui' : 'Non');
      if (!dedans) {
        const taille = 2 ** (32 - Number(prefixe));
        expect(Math.min(Math.abs(x - s.reseau), Math.abs(x - (s.reseau + taille - 1)))).toBeLessThanOrEqual(
          taille + 41,
        );
      }
    }
  });
  it('classe, plage privée, masque valide, hôte attribuable et type IPv6', () => {
    for (const question of de('classe'))
      expect(question.attendu.valeur).toBe(classeAdresse(parseIPv4(question.donnee)));
    for (const question of de('privee')) {
      const privee = typeAdresse(parseIPv4(question.donnee)) === 'Privée (RFC 1918)';
      expect(question.attendu.valeur).toBe(privee ? 'Oui' : 'Non');
    }
    for (const question of de('masque-valide')) {
      let valide = true;
      try {
        masqueVersPrefixe(parseIPv4(question.donnee));
      } catch {
        valide = false;
      }
      expect(question.attendu.valeur, question.donnee).toBe(valide ? 'Oui' : 'Non');
    }
    for (const question of de('hote-valide')) {
      const { adresse, prefixe } = parseAdresseEtMasque(question.donnee);
      const s = calculerSousReseau(adresse, prefixe);
      expect(question.attendu.valeur).toBe(adresse === s.reseau || adresse === s.broadcast ? 'Non' : 'Oui');
    }
    for (const question of de('ipv6-type')) expect(question.attendu.valeur).toBe(typeIPv6(parseIPv6(question.donnee)));
  });
  it('propose les pièges : hôtes en .0 ou .255 valides, /31 sans diffusion, masques non contigus', () => {
    const hotes = de('hote-valide');
    expect(hotes.some((x) => x.attendu.valeur === 'Oui' && /\.(0|255)\//.test(x.donnee))).toBe(true);
    expect(de('diffusion-31').some((x) => x.attendu.valeur === 'Aucune (RFC 3021)')).toBe(true);
    expect(de('masque-valide').some((x) => x.attendu.valeur === 'Non')).toBe(true);
    expect(de('hotes').some((x) => x.donnee.startsWith('/31') && x.attendu.valeur === '2')).toBe(true);
  });
});

describe('verifierReponse', () => {
  it('refuse une réponse vide', () => {
    expect(verifierReponse(q('ipv4', '10.0.0.0'), '  ')).toEqual({ juste: false, remarque: 'Aucune réponse.' });
  });
  it('lit une adresse avec des espaces ou suivie de son préfixe', () => {
    const question = q('ipv4', '192.168.10.64');
    expect(verifierReponse(question, ' 192.168.10.64 ').juste).toBe(true);
    expect(verifierReponse(question, '192.168.10.64/26').juste).toBe(true);
    expect(verifierReponse(question, '192.168.10.65').juste).toBe(false);
    expect(verifierReponse(question, '192.168.10').remarque).toMatch(/4 nombres/);
  });
  it('demande le masque en décimal pointé, pas en préfixe', () => {
    const question = q('masque', '255.255.240.0');
    expect(verifierReponse(question, '255.255.240.0').juste).toBe(true);
    expect(verifierReponse(question, '/20')).toEqual({
      juste: false,
      remarque: 'La question demande le masque en décimal pointé, par exemple 255.255.240.0.',
    });
  });
  it('accepte un préfixe avec ou sans barre oblique', () => {
    const question = q('prefixe', '/20');
    expect(verifierReponse(question, '/20').juste).toBe(true);
    expect(verifierReponse(question, '20').juste).toBe(true);
    expect(verifierReponse(question, '/ 20').juste).toBe(true);
    expect(verifierReponse(question, '255.255.240.0').remarque).toMatch(/préfixe/);
  });
  it('lit les nombres avec séparateurs de milliers ou en puissance de 2', () => {
    const question = q('nombre', '65536');
    for (const saisie of ['65536', '65 536', '65 536', '2^16'])
      expect(verifierReponse(question, saisie).juste).toBe(true);
    expect(verifierReponse(question, '65534').juste).toBe(false);
    expect(verifierReponse(question, 'beaucoup').remarque).toMatch(/nombre entier/);
  });
  it('exige les 8 bits d’un octet, zéros de tête compris', () => {
    const question = q('binaire', '00110000');
    expect(verifierReponse(question, '0011 0000').juste).toBe(true);
    expect(verifierReponse(question, '110000')).toEqual({
      juste: false,
      remarque: 'Bonne valeur, mais il faut 8 bits, zéros de tête compris.',
    });
    expect(verifierReponse(question, '0011002').remarque).toBe('Écrivez uniquement des 0 et des 1.');
  });
  it('compare un choix au texte exact de la réponse', () => {
    expect(verifierReponse(q('choix', 'Oui'), 'Oui').juste).toBe(true);
    expect(verifierReponse(q('choix', 'Oui'), 'Non').juste).toBe(false);
  });

  describe('forme canonique IPv6 (RFC 5952)', () => {
    const question = q('ipv6-canonique', '2001:db8::1:0:0:2', '2001:0db8:0000:0000:0001:0000:0000:0002');
    it('accepte seulement la forme canonique', () => {
      expect(verifierReponse(question, '2001:db8::1:0:0:2')).toEqual({ juste: true, remarque: null });
    });
    it('explique la règle non respectée par une adresse juste mais mal écrite', () => {
      const remarque = (/** @type {string} */ saisie) => verifierReponse(question, saisie).remarque;
      expect(verifierReponse(question, '2001:DB8::1:0:0:2').juste).toBe(false);
      expect(remarque('2001:DB8::1:0:0:2')).toMatch(/minuscules/);
      expect(remarque('2001:0db8::1:0:0:2')).toMatch(/zéros en tête/);
      expect(remarque('2001:db8:0:0:1:0:0:2')).toMatch(/plus longue suite/);
      expect(remarque('2001:db8:0:0:1::2')).toMatch(/première suite/);
    });
    it('distingue une autre adresse et une saisie qui n’est pas une adresse', () => {
      expect(verifierReponse(question, '2001:db8::1:0:0:3')).toEqual({ juste: false, remarque: null });
      expect(verifierReponse(question, '2001:db8:::1').remarque).toBe('Ce n’est pas une adresse IPv6 valide.');
    });
    it('refuse « :: » à la place d’un seul groupe nul', () => {
      const isole = q('ipv6-canonique', '2001:db8:1:0:2:3:4:5');
      expect(verifierReponse(isole, '2001:db8:1::2:3:4:5').remarque).toMatch(/un seul groupe nul/);
    });
    it('demande que « :: » remplace la plus longue suite', () => {
      const longue = q('ipv6-canonique', '2001:db8:0:0:1::');
      expect(verifierReponse(longue, '2001:db8::1:0:0:0').remarque).toMatch(/plus longue suite/);
    });
  });

  it('exige la forme complète, majuscules acceptées', () => {
    const question = q('ipv6-etendue', '2001:0db8:0000:0000:0000:0000:0000:0001');
    expect(verifierReponse(question, '2001:0DB8:0000:0000:0000:0000:0000:0001').juste).toBe(true);
    expect(verifierReponse(question, '2001:db8::1').remarque).toMatch(/forme complète/);
  });
  it('lit un préfixe IPv6 avec ou sans sa longueur', () => {
    const question = q('ipv6-prefixe', '2001:db8:1200::/40', '2001:db8:12ab:cd::1/40');
    expect(verifierReponse(question, '2001:db8:1200::/40').juste).toBe(true);
    expect(verifierReponse(question, '2001:0db8:1200:0000::').juste).toBe(true);
    expect(verifierReponse(question, '2001:db8:1200::/48').remarque).toBe(
      'La longueur du préfixe ne change pas : /40.',
    );
    expect(verifierReponse(question, '2001:db8:12ab:cd::1').remarque).toMatch(/passer à 0/);
    expect(verifierReponse(question, '2001:db8:1300::')).toEqual({ juste: false, remarque: null });
  });
});

describe('bilan', () => {
  it('écrit la durée en secondes, puis en minutes', () => {
    expect(formatDuree(0)).toBe('1 s');
    expect(formatDuree(48_400)).toBe('48 s');
    expect(formatDuree(192_000)).toBe('3 min 12 s');
  });
  it('adapte l’appréciation au score', () => {
    expect(appreciation(10, 10)).toMatch(/^Sans faute/);
    expect(appreciation(8, 10)).toMatch(/^Très bon/);
    expect(appreciation(5, 10)).toMatch(/^Bonne base/);
    expect(appreciation(2, 10)).toMatch(/^Relisez/);
  });
  it('donne un texte à partager : niveau, score, une case par question et lien du défi', () => {
    const lien = 'https://labo-reseau.fr/outils/entrainement.html?niveau=examen&defi=abc234';
    const texte = texteBilan({
      niveau: 'examen',
      resultats: [true, true, false, true, true, true, true, false, true, true],
      duree: 192_000,
      lien,
    });
    const lignes = texte.split('\n');
    expect(lignes).toHaveLength(4);
    expect(lignes[0]).toContain('Examen R&T');
    expect(lignes[1]).toBe('Score : 8/10 en 3 min 12 s');
    expect([...lignes[2]].filter((c) => c === '🟩')).toHaveLength(8);
    expect([...lignes[2]].filter((c) => c === '🟥')).toHaveLength(2);
    expect(lignes[3].endsWith(lien)).toBe(true);
  });
  it('reconnaît les niveaux et les codes de série d’un lien', () => {
    expect(estNiveau('examen')).toBe(true);
    expect(estNiveau('toString')).toBe(false);
    expect(estCode('abc234')).toBe(true);
    for (const code of ['', 'abc', 'ABC234', 'abc 234', '<script>', 'a'.repeat(17)]) expect(estCode(code)).toBe(false);
  });
});
