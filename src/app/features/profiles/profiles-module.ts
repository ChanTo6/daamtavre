import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { ProfilesRoutingModule } from './profiles-routing-module';
import { ProfileView } from './profile-view/profile-view';
import { ProfileEdit } from './profile-edit/profile-edit';

@NgModule({
  declarations: [ProfileView, ProfileEdit],
  imports: [CommonModule, ProfilesRoutingModule],
})
export class ProfilesModule {}
