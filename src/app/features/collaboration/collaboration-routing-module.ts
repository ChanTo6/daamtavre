import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { Collaboration } from './collaboration';
import { authGuard } from '../../core/guards/auth-guard';

const routes: Routes = [{ path: '', component: Collaboration, canActivate: [authGuard] }];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class CollaborationRoutingModule {}
