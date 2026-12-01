import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { CollaborationRoutingModule } from './collaboration-routing-module';
import { Collaboration } from './collaboration';
import { SharedModule } from '../../shared/shared-module';

@NgModule({
  declarations: [Collaboration],
  imports: [CommonModule, SharedModule, CollaborationRoutingModule],
})
export class CollaborationModule {}
