import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { MyUploads } from './my-uploads';
import { authGuard } from '../../core/guards/auth-guard';

const routes: Routes = [{ path: '', component: MyUploads, canActivate: [authGuard] }];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class UploadsRoutingModule {}
