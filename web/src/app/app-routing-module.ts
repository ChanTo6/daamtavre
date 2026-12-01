import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

const routes: Routes = [
  {
    path: 'auth',
    loadChildren: () => import('./features/auth/auth-module').then((m) => m.AuthModule),
  },
  {
    path: 'dashboard',
    loadChildren: () =>
      import('./features/dashboard/dashboard-module').then((m) => m.DashboardModule),
  },
  {
    path: 'projects',
    loadChildren: () => import('./features/projects/projects-module').then((m) => m.ProjectsModule),
  },
  {
    path: 'open-projects',
    loadChildren: () =>
      import('./features/open-projects/open-projects-module').then((m) => m.OpenProjectsModule),
  },
  {
    path: 'community',
    loadChildren: () =>
      import('./features/community/community-module').then((m) => m.CommunityModule),
  },
  {
    path: 'profiles',
    loadChildren: () => import('./features/profiles/profiles-module').then((m) => m.ProfilesModule),
  },
  {
    path: 'collaboration',
    loadChildren: () =>
      import('./features/collaboration/collaboration-module').then((m) => m.CollaborationModule),
  },
  {
    path: 'search',
    loadChildren: () => import('./features/search/search-module').then((m) => m.SearchModule),
  },
  {
    path: 'uploads',
    loadChildren: () => import('./features/uploads/uploads-module').then((m) => m.UploadsModule),
  },
  { path: '', redirectTo: 'open-projects', pathMatch: 'full' },
  { path: '**', redirectTo: 'open-projects' },
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule],
})
export class AppRoutingModule {}
