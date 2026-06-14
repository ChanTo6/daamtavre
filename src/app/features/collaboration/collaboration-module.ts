import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { CollaborationRoutingModule } from './collaboration-routing-module';
import { Collaboration } from './collaboration';

@NgModule({
  declarations: [Collaboration],
  imports: [CommonModule, CollaborationRoutingModule],
})
export class CollaborationModule {}
