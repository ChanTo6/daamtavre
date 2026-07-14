import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { OpenProjectsRoutingModule } from './open-projects-routing-module';
import { OpenProjects } from './open-projects';
import { SharedModule } from '../../shared/shared-module';

@NgModule({
  declarations: [OpenProjects],
  imports: [CommonModule, FormsModule, SharedModule, OpenProjectsRoutingModule],
})
export class OpenProjectsModule {}
