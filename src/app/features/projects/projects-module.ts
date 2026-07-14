import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

import { ProjectsRoutingModule } from './projects-routing-module';
import { ProjectList } from './project-list/project-list';
import { ProjectDetail } from './project-detail/project-detail';
import { ProjectCreate } from './project-create/project-create';
import { SharedModule } from '../../shared/shared-module';

@NgModule({
  declarations: [ProjectList, ProjectDetail, ProjectCreate],
  imports: [CommonModule, FormsModule, ReactiveFormsModule, SharedModule, ProjectsRoutingModule],
})
export class ProjectsModule {}
