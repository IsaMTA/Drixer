import { guestOnly, requireSession } from './features/auth/services/auth.guards';
import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestOnly],
    loadComponent: () => import('./features/auth/pages/login/login').then((m) => m.Login),
  },
  {
    path: 'register',
    canActivate: [guestOnly],
    loadComponent: () => import('./features/auth/pages/register/register').then((m) => m.Register),
  },
  {
    path: '',
    canActivate: [requireSession],
    canActivateChild: [requireSession],
    loadComponent: () => import('./layout/main-layout/main-layout').then((m) => m.MainLayout),
    children: [
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/pages/dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'wardrobe',
        loadComponent: () =>
          import('./features/wardrobe/pages/wardrobe-list/wardrobe-list').then(
            (m) => m.WardrobeList,
          ),
      },
      {
        path: 'wardrobe/new',
        loadComponent: () =>
          import('./features/wardrobe/pages/wardrobe-form/wardrobe-form').then(
            (m) => m.WardrobeForm,
          ),
      },
      {
        path: 'wardrobe/:id/edit',
        loadComponent: () =>
          import('./features/wardrobe/pages/wardrobe-form/wardrobe-form').then(
            (m) => m.WardrobeForm,
          ),
      },
      {
        path: 'wardrobe/categories',
        loadComponent: () =>
          import('./features/wardrobe/pages/category-management/category-management').then(
            (m) => m.CategoryManagement,
          ),
      },
      {
        path: 'outfits/generate',
        loadComponent: () =>
          import('./features/outfits/pages/outfit-generator/outfit-generator').then(
            (m) => m.OutfitGenerator,
          ),
      },
      {
        path: 'outfits/saved',
        loadComponent: () =>
          import('./features/outfits/pages/saved-outfits/saved-outfits').then(
            (m) => m.SavedOutfits,
          ),
      },
      {
        path: 'profile',
        loadComponent: () =>
          import('./features/profile/pages/profile/profile').then((m) => m.Profile),
      },
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'wardrobe',
      },
    ],
  },
  {
    path: '**',
    redirectTo: 'login',
  },
];
