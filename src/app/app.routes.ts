import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'atelier',
    loadComponent: () => import('./features/atelier/atelier').then((m) => m.Atelier),
    title: 'Atelier — Dévolu',
  },
  {
    path: 'cas',
    loadComponent: () => import('./features/cas/cas').then((m) => m.Cas),
    title: 'Saisie du cas — Dévolu',
  },
  {
    path: 'resultat',
    loadComponent: () => import('./features/resultat/resultat').then((m) => m.Resultat),
    title: 'Résultat — Dévolu',
  },
  {
    path: 'conversation',
    loadComponent: () => import('./features/conversation/conversation').then((m) => m.Conversation),
    title: 'Conversation — Dévolu',
  },
];
