import { Routes } from '@angular/router';

// Record pages live at /<kind>/:id and are lazy-loaded from pages/<kind>/.
// Movie, Series and Episode pages come in a later ticket; until then their links fall through to Coming soon.
export const routes: Routes = [
  { path: '', title: 'Marvel Database', loadComponent: () => import('./pages/home/home').then((m) => m.HomePage) },
  { path: 'people/:id', loadComponent: () => import('./pages/person/person-page').then((m) => m.PersonPageComponent) },
  {
    path: 'characters/:id',
    loadComponent: () => import('./pages/character/character-page').then((m) => m.CharacterPageComponent),
  },
  {
    path: 'people',
    title: 'People · Marvel Database',
    data: { heading: 'People' },
    loadComponent: () => import('./pages/coming-soon/coming-soon').then((m) => m.ComingSoonPage),
  },
  {
    path: 'characters',
    title: 'Characters · Marvel Database',
    data: { heading: 'Characters' },
    loadComponent: () => import('./pages/coming-soon/coming-soon').then((m) => m.ComingSoonPage),
  },
  {
    path: '**',
    title: 'Not showing · Marvel Database',
    loadComponent: () => import('./pages/coming-soon/coming-soon').then((m) => m.ComingSoonPage),
  },
];
