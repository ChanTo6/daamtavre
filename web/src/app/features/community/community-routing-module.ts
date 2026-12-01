import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { Trending } from './trending/trending';
import { TopRated } from './top-rated/top-rated';

const routes: Routes = [
  { path: '', redirectTo: 'trending', pathMatch: 'full' },
  { path: 'trending', component: Trending },
  { path: 'top-rated', component: TopRated },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class CommunityRoutingModule {}
