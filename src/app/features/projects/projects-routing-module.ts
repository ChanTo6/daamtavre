import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ProjectList } from './project-list/project-list';
import { ProjectDetail } from './project-detail/project-detail';
import { ProjectCreate } from './project-create/project-create';
import { authGuard } from '../../core/guards/auth-guard';

const routes: Routes = [
  { path: '', component: ProjectList },
  { path: 'create', component: ProjectCreate, canActivate: [authGuard] },
  { path: ':id', component: ProjectDetail },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ProjectsRoutingModule {}
