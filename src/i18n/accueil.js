/** Accueil : aperçu en direct du calculateur de sous-réseau et exemples calculés de la vitrine. */

import { dictionnaire } from './index.js';

/** @typedef {import('./index.js').Valeur} Valeur */

const fr = {
  apercu: {
    reseau: 'Réseau',
    masque: 'Masque',
    premier: 'Première adresse utilisable',
    dernier: 'Dernière adresse utilisable',
    diffusion: 'Diffusion',
    hotes: 'Hôtes utilisables',
  },
  besoinsVlsm: 'LAN utilisateurs 100\nWi-Fi invités 50\nServeurs 20\nLiaison routeurs 2',
  legendeVlsm: (/** @type {Valeur} */ reseau) =>
    `Exemple calculé : ${reseau} découpé pour 100, 50 et 20 hôtes, plus une liaison entre deux routeurs.`,
  colonnesVlsm: ['Sous-réseau', 'Réseau', 'Hôtes'],
  legendeIpv6: 'Exemple calculé : une adresse de documentation, compressée selon la RFC 5952 puis écrite en entier.',
  compressee: 'Compressée',
  complete: 'Complète',
  type: 'Type',
  prefixe: 'Réseau /64',
};

/** @type {typeof fr} */
const en = {
  apercu: {
    reseau: 'Network',
    masque: 'Mask',
    premier: 'First usable address',
    dernier: 'Last usable address',
    diffusion: 'Broadcast',
    hotes: 'Usable hosts',
  },
  besoinsVlsm: 'Office LAN 100\nGuest Wi-Fi 50\nServers 20\nRouter link 2',
  legendeVlsm: (reseau) =>
    `Calculated example: ${reseau} split for 100, 50 and 20 hosts, plus a link between two routers.`,
  colonnesVlsm: ['Subnet', 'Network', 'Hosts'],
  legendeIpv6: 'Calculated example: a documentation address, compressed as RFC 5952 requires, then written in full.',
  compressee: 'Compressed',
  complete: 'Full',
  type: 'Type',
  prefixe: '/64 network',
};

/** Textes dans la langue de la page, ou dans la langue demandée au build. */
export const textes = dictionnaire(fr, en);
