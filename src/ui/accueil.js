import { icone } from './shared/icones.js';
import { creer, OUTILS } from './shared/layout.js';
import { element } from './shared/resultats.js';

element('cartes', HTMLUListElement).replaceChildren(
  ...OUTILS.map((outil, i) => {
    // --i décale l'animation d'apparition de chaque carte.
    const carte = creer('li', { class: 'carte', style: `--i: ${i}` });

    const entete = creer('div', { class: 'carte-entete' });
    const pastille = creer('span', { class: 'carte-icone', 'aria-hidden': 'true' });
    pastille.append(icone(outil.icone));
    entete.append(pastille, creer('span', { class: 'badge' }, outil.badge));

    const lien = creer('a', { href: import.meta.env.BASE_URL + outil.chemin }, outil.titre);
    const titre = creer('h3');
    titre.append(lien);

    const etiquettes = creer('ul', { class: 'etiquettes', 'aria-label': 'Notions' });
    etiquettes.append(...outil.etiquettes.map((e) => creer('li', {}, e)));

    carte.append(entete, titre, creer('p', {}, outil.description), etiquettes, icone('fleche', 'icone carte-fleche'));
    return carte;
  }),
);
