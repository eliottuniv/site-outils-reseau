import { describe, expect, it } from 'vitest';
import { ErreurSaisie } from '../src/core/ipv4/index.js';
import { COCHE, ecrireEtat, LONGUEUR_MAX, lireEtat } from '../src/core/partage.js';

describe('lireEtat', () => {
  it('lit les clés attendues, avec ou sans « ? »', () => {
    expect([...lireEtat('?ip=10.0.0.0%2F8', ['ip'])]).toEqual([['ip', '10.0.0.0/8']]);
    expect([...lireEtat('ip=10.0.0.0/8', ['ip'])]).toEqual([['ip', '10.0.0.0/8']]);
  });

  it('ignore les clés inconnues et renvoie les valeurs dans l’ordre des clés', () => {
    const etat = lireEtat('?b=2&inconnue=x&a=1', ['a', 'b']);
    expect([...etat]).toEqual([
      ['a', '1'],
      ['b', '2'],
    ]);
  });

  it('garde la première occurrence d’une clé répétée', () => {
    expect(lireEtat('?ip=1.1.1.1&ip=2.2.2.2', ['ip']).get('ip')).toBe('1.1.1.1');
  });

  it('décode les espaces, « + », sauts de ligne et caractères accentués', () => {
    const etat = lireEtat('?besoins=LAN+%C3%A9l%C3%A8ves+100%0AServeurs+20&ip=10.0.0.0%20255.0.0.0', ['besoins', 'ip']);
    expect(etat.get('besoins')).toBe('LAN élèves 100\nServeurs 20');
    expect(etat.get('ip')).toBe('10.0.0.0 255.0.0.0');
  });

  it('accepte une valeur vide', () => {
    expect(lireEtat('?bin=', ['bin']).get('bin')).toBe('');
  });

  it('ignore une requête trop longue au lieu de la tronquer', () => {
    const valeur = 'a'.repeat(LONGUEUR_MAX - 3);
    expect(lireEtat(`?ip=${valeur}`, ['ip']).get('ip')).toBe(valeur);
    expect(lireEtat(`ip=${valeur}`, ['ip']).get('ip')).toBe(valeur);
    expect(lireEtat(`?ip=${valeur}a`, ['ip']).size).toBe(0);
  });

  it('ne plante pas sur une requête malformée', () => {
    // Séquence UTF-8 invalide : remplacée par U+FFFD, sans exception.
    expect(lireEtat('?ip=%E0%A4%A&=x&&', ['ip']).get('ip')).toBe('�%A');
    expect(lireEtat('', ['ip']).size).toBe(0);
  });

  it('ne lit que des propriétés propres (pas de __proto__ ou toString)', () => {
    expect(lireEtat('?__proto__=x&toString=y', ['ip']).size).toBe(0);
  });
});

describe('ecrireEtat', () => {
  const defauts = new Map([
    ['ip', '192.168.1.10/24'],
    ['31', ''],
  ]);

  it('omet les valeurs par défaut', () => {
    expect(
      ecrireEtat(
        [
          ['ip', '192.168.1.10/24'],
          ['31', ''],
        ],
        defauts,
      ),
    ).toBe('');
  });

  it('écrit les valeurs modifiées, encodées, dans l’ordre donné', () => {
    expect(
      ecrireEtat(
        [
          ['ip', '10.0.0.0/8'],
          ['31', COCHE],
        ],
        defauts,
      ),
    ).toBe('?ip=10.0.0.0%2F8&31=1');
  });

  it('écrit une valeur vidée si sa valeur par défaut ne l’est pas', () => {
    expect(ecrireEtat([['ip', '']], defauts)).toBe('?ip=');
  });

  it('écrit toujours une clé sans valeur par défaut, même vide', () => {
    expect(ecrireEtat([['bin', '']], defauts)).toBe('?bin=');
  });

  it('refuse un état trop long plutôt que de l’omettre en silence', () => {
    expect(ecrireEtat([['ip', 'a'.repeat(LONGUEUR_MAX - 3)]], defauts)).toHaveLength(LONGUEUR_MAX + 1);
    expect(() => ecrireEtat([['ip', 'a'.repeat(LONGUEUR_MAX - 2)]], defauts)).toThrow(ErreurSaisie);
  });

  it('mesure la longueur encodée, pas la longueur saisie', () => {
    // « é » devient %C3%A9 : 6 caractères dans l'URL.
    const valeur = 'é'.repeat(Math.floor(LONGUEUR_MAX / 6));
    expect(() => ecrireEtat([['x', valeur]], new Map())).toThrow(ErreurSaisie);
  });

  it('les limites de lecture et d’écriture concordent', () => {
    const lien = ecrireEtat([['ip', 'a'.repeat(LONGUEUR_MAX - 3)]], defauts);
    expect(lireEtat(lien, ['ip']).size).toBe(1);
  });
});

describe('aller-retour', () => {
  it('un lien restaure exactement les valeurs saisies', () => {
    const valeurs = /** @type {[string, string][]} */ ([
      ['reseau', '172.16.0.0 255.240.0.0'],
      ['besoins', 'Bâtiment A : 500\nWi-Fi & invités 100\n=cmd 2\n\n  50  '],
      ['31', COCHE],
    ]);
    const lien = ecrireEtat(valeurs, new Map([['31', '']]));
    expect([...lireEtat(lien, ['reseau', 'besoins', '31'])]).toEqual(valeurs);
  });

  it('les caractères spéciaux d’URL (#, &, %, +, ?) survivent', () => {
    const valeur = 'a#b&c=d%e+f?g/h';
    const lien = ecrireEtat([['x', valeur]], new Map());
    expect(lien).not.toContain('#');
    expect(lireEtat(lien, ['x']).get('x')).toBe(valeur);
  });
});
