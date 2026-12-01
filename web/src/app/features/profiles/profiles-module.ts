import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';

import { ProfilesRoutingModule } from './profiles-routing-module';
import { ProfileView } from './profile-view/profile-view';
import { ProfileEdit } from './profile-edit/profile-edit';
import { SharedModule } from '../../shared/shared-module';

@NgModule({
  declarations: [ProfileView, ProfileEdit],
  imports: [CommonModule, ReactiveFormsModule, SharedModule, ProfilesRoutingModule],
})
export class ProfilesModule {}
