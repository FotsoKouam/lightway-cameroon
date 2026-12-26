import { Routes } from '@angular/router';
import { authGuard } from './guards/auth-guard';
import { LayoutAdmin } from './layouts/layout-admin/layout-admin';
import { PageConnexion } from './views/connexion/page-connexion/page-connexion';
import { PageDashboard } from './views/dashboard/page-dashboard/page-dashboard';
import { PageProfil } from './views/profil/page-profil/page-profil';
import { PageModifierProfil } from './views/profil/page-modifier-profil/page-modifier-profil';
import { PageMotDePasse } from './views/profil/page-mot-de-passe/page-mot-de-passe';
import { PageDetailCompte } from './views/comptes/page-detail-compte/page-detail-compte';
import { PageCreerAdmin } from './views/comptes/page-creer-admin/page-creer-admin';
import { PageJournal } from './views/journal/page-journal/page-journal';

export const routes: Routes = [
  { path: 'connexion', component: PageConnexion, title: 'Connexion · LightWay Admin' },
  {
    path: '',
    component: LayoutAdmin,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: PageDashboard, title: 'Comptes · LightWay Admin' },
      { path: 'journal', component: PageJournal, title: 'Journal · LightWay Admin' },
      { path: 'comptes/creer-admin', component: PageCreerAdmin, title: 'Nouvel administrateur · LightWay Admin' },
      { path: 'comptes/:identifiant', component: PageDetailCompte, title: 'Détail du compte · LightWay Admin' },
      { path: 'profil', component: PageProfil, title: 'Mon profil · LightWay Admin' },
      { path: 'profil/modifier', component: PageModifierProfil },
      { path: 'profil/mot-de-passe', component: PageMotDePasse },
    ],
  },
  { path: '**', redirectTo: '' },
];