import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./features/accueil/accueil').then((m) => m.Accueil),
    title: 'Dévolu — simulateur de succession sourcé',
  },
  {
    path: 'cas',
    loadComponent: () => import('./features/cas/cas').then((m) => m.Cas),
    title: 'Décrire le cas — Dévolu',
  },
  {
    path: 'resultat',
    loadComponent: () => import('./features/resultat/resultat').then((m) => m.Resultat),
    title: 'Résultat — Dévolu',
  },
  {
    path: 'conversation',
    loadComponent: () => import('./features/conversation/conversation').then((m) => m.Conversation),
    title: 'Conversation guidée — Dévolu',
  },
  {
    path: 'atelier',
    loadComponent: () => import('./features/atelier/atelier').then((m) => m.Atelier),
    title: 'Design system — Dévolu',
  },
  // Une URL inconnue renvoie à l'accueil plutôt qu'à une page vide : `<router-outlet>` ne rend
  // rien quand aucune route ne correspond — c'est ainsi que `/` affichait une page blanche avant
  // qu'il ait sa propre route.
  { path: '**', redirectTo: '' },
];
