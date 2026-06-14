import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { CommunityRoutingModule } from './community-routing-module';
import { Trending } from './trending/trending';
import { TopRated } from './top-rated/top-rated';

@NgModule({
  declarations: [Trending, TopRated],
  imports: [CommonModule, CommunityRoutingModule],
})
export class CommunityModule {}
