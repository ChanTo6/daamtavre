import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { CommunityRoutingModule } from './community-routing-module';
import { Trending } from './trending/trending';
import { TopRated } from './top-rated/top-rated';
import { SharedModule } from '../../shared/shared-module';

@NgModule({
  declarations: [Trending, TopRated],
  imports: [CommonModule, FormsModule, SharedModule, CommunityRoutingModule],
})
export class CommunityModule {}
