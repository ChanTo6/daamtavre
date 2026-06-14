import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { ProjectsRoutingModule } from './projects-routing-module';
import { ProjectList } from './project-list/project-list';
import { ProjectDetail } from './project-detail/project-detail';
import { ProjectCreate } from './project-create/project-create';

@NgModule({
  declarations: [ProjectList, ProjectDetail, ProjectCreate],
  imports: [CommonModule, ProjectsRoutingModule],
})
export class ProjectsModule {}
