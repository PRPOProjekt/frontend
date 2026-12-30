import { Routes } from '@angular/router';

/** Zemljevid in predogled se naložita šele, ko ju potrebujemo. */
export const routes: Routes = [
  {
    path: 'obmocja/:id/izvoz',
    title: 'Tabela za teren',
    loadComponent: () => import('./izvoz/izvoz').then((m) => m.Izvoz),
  },
  {
    path: '',
    loadComponent: () => import('./karta/karta').then((m) => m.Karta),
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Novo območje',
        loadComponent: () => import('./obmocja/novo-obmocje').then((m) => m.NovoObmocje),
      },
      {
        path: 'obmocja',
        title: 'Shranjena območja',
        loadComponent: () => import('./obmocja/shranjena-obmocja').then((m) => m.ShranjenaObmocja),
      },
      {
        path: 'obmocja/:id',
        title: 'Območje',
        loadComponent: () => import('./obmocja/obmocje').then((m) => m.Obmocje),
      },
      {
        path: 'uvozi',
        title: 'Uvoz podatkov',
        loadComponent: () => import('./uvozi/uvozi').then((m) => m.Uvozi),
      },
    ],
  },
  {
    path: '**',
    title: 'Te strani ni',
    loadComponent: () => import('./skupno/ni-najdeno').then((m) => m.NiNajdeno),
  },
];
