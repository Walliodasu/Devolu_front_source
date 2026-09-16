import { Routes } from '@angular/router';

export const routes: Routes = [
  // Aucun écran d'accueil dédié pour ce POC : `/cas` (le début du parcours — saisir le cas avant
  // de pouvoir calculer quoi que ce soit) est la destination la plus utile pour `/`, plutôt qu'un
  // routeur qui ne matche rien et laisse `<router-outlet>` vide (voir app.html).
  { path: '', redirectTo: 'cas', pathMatch: 'full' },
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
