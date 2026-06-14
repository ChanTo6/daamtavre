import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { OpenProjectsRoutingModule } from './open-projects-routing-module';
import { OpenProjects } from './open-projects';

@NgModule({
  declarations: [OpenProjects],
  imports: [CommonModule, OpenProjectsRoutingModule],
})
export class OpenProjectsModule {}
