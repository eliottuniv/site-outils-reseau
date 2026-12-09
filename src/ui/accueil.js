import { creer, OUTILS } from './shared/layout.js';
import { element } from './shared/resultats.js';

element('cartes', HTMLUListElement).replaceChildren(
  ...OUTILS.map((outil) => {
    const lien = creer('a', { href: import.meta.env.BASE_URL + outil.chemin }, outil.titre);
    const titre = creer('h2');
    titre.append(lien);
    const carte = creer('li', { class: 'carte' });
    carte.append(titre, creer('p', {}, outil.description));
    return carte;
  }),
);
