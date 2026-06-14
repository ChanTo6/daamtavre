import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ProfileView } from './profile-view/profile-view';
import { ProfileEdit } from './profile-edit/profile-edit';
import { authGuard } from '../../core/guards/auth-guard';

const routes: Routes = [
  { path: '', redirectTo: 'me', pathMatch: 'full' },
  { path: 'me', component: ProfileEdit, canActivate: [authGuard] },
  { path: ':id', component: ProfileView },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ProfilesRoutingModule {}
