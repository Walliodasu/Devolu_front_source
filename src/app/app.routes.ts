import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'atelier',
    loadComponent: () => import('./features/atelier/atelier').then((m) => m.Atelier),
    title: 'Atelier — Dévolu',
  },
];
