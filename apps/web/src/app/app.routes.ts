import { Routes } from '@angular/router';
import { authGuard } from './guards/auth-guard';
import { LayoutAdmin } from './layouts/layout-admin/layout-admin';
import { PageConnexion } from './views/connexion/page-connexion/page-connexion';
import { PageDashboard } from './views/dashboard/page-dashboard/page-dashboard';
import { PageProfil } from './views/profil/page-profil/page-profil';
import { PageModifierProfil } from './views/profil/page-modifier-profil/page-modifier-profil';
import { PageMotDePasse } from './views/profil/page-mot-de-passe/page-mot-de-passe';

export const routes: Routes = [
  { path: 'connexion', component: PageConnexion },
  {
    path: '',
    component: LayoutAdmin,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: PageDashboard },
      { path: 'profil', component: PageProfil },
      { path: 'profil/modifier', component: PageModifierProfil },
      { path: 'profil/mot-de-passe', component: PageMotDePasse },
    ],
  },
  { path: '**', redirectTo: '' },
];