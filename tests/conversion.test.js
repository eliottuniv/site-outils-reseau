import { describe, expect, it } from 'vitest';
import { convertirAdresse, convertirMasque, convertirNombre, parseNombre } from '../src/core/conversion.js';
import { ErreurSaisie } from '../src/core/ipv4/index.js';

describe('convertirNombre', () => {
  it.each([
    ['dec', '192', { dec: '192', bin: '11000000', hex: 'C0' }],
    ['dec', '0', { dec: '0', bin: '00000000', hex: '00' }],
    ['dec', '256', { dec: '256', bin: '00000001 00000000', hex: '0100' }],
    ['bin', '1010', { dec: '10', bin: '00001010', hex: '0A' }],
    ['bin', '0b1111 1111', { dec: '255', bin: '11111111', hex: 'FF' }],
    ['hex', 'ff', { dec: '255', bin: '11111111', hex: 'FF' }],
    ['hex', '0xC0A8_010A', { dec: '3232235786', bin: '11000000 10101000 00000001 00001010', hex: 'C0A8010A' }],
  ])('%s « %s »', (base, texte, attendu) => {
    expect(convertirNombre(texte, /** @type {'dec' | 'bin' | 'hex'} */ (base))).toEqual(attendu);
  });

  it('gère les grands nombres sans perte (BigInt)', () => {
    expect(convertirNombre('FFFFFFFFFFFFFFFFFFFF', 'hex').dec).toBe('1208925819614629174706175');
  });

  it.each([
    ['dec', ''],
    ['dec', '12a'],
    ['dec', '-5'],
    ['dec', '1.5'],
    ['bin', '102'],
    ['bin', '0b'],
    ['hex', 'G1'],
    ['hex', '0x'],
  ])('rejette en %s « %s »', (base, texte) => {
    expect(() => parseNombre(texte, /** @type {'dec' | 'bin' | 'hex'} */ (base))).toThrow(ErreurSaisie);
  });
});

describe('convertirMasque', () => {
  it.each(['/26', '26', '255.255.255.192', ' 255.255.255.192 '])('« %s »', (texte) => {
    expect(convertirMasque(texte)).toEqual({
      prefixe: '/26',
      masque: '255.255.255.192',
      wildcard: '0.0.0.63',
      binaire: '11111111.11111111.11111111.11000000',
      nbAdresses: 64,
    });
  });

  it('/0', () => {
    expect(convertirMasque('/0')).toMatchObject({
      masque: '0.0.0.0',
      wildcard: '255.255.255.255',
      nbAdresses: 2 ** 32,
    });
  });

  it('rejette un masque non contigu', () => {
    expect(() => convertirMasque('255.0.255.0')).toThrow(ErreurSaisie);
  });
});

describe('convertirAdresse', () => {
  it('192.168.1.10', () => {
    expect(convertirAdresse('192.168.1.10')).toEqual({
      decimal: '3232235786',
      hex: '0xC0A8010A',
      binaire: '11000000.10101000.00000001.00001010',
    });
  });

  it('10.0.0.1 (hexadécimal complété à 8 chiffres)', () => {
    expect(convertirAdresse('10.0.0.1').hex).toBe('0x0A000001');
  });
});
