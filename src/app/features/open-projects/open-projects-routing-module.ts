import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { OpenProjects } from './open-projects';

const routes: Routes = [{ path: '', component: OpenProjects }];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class OpenProjectsRoutingModule {}
