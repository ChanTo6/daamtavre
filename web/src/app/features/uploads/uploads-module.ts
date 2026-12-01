import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { UploadsRoutingModule } from './uploads-routing-module';
import { MyUploads } from './my-uploads';
import { SharedModule } from '../../shared/shared-module';

@NgModule({
  declarations: [MyUploads],
  imports: [CommonModule, SharedModule, UploadsRoutingModule],
})
export class UploadsModule {}
