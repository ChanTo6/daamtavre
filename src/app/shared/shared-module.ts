import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

import { ToastComponent } from './toast/toast.component';
import { SkeletonComponent } from './skeleton/skeleton.component';
import { EmptyStateComponent } from './empty-state/empty-state.component';
import { PaginationComponent } from './pagination/pagination.component';
import { ConfirmDialogComponent } from './confirm-dialog/confirm-dialog.component';

@NgModule({
  declarations: [
    ToastComponent,
    SkeletonComponent,
    EmptyStateComponent,
    PaginationComponent,
    ConfirmDialogComponent,
  ],
  imports: [CommonModule, RouterModule],
  exports: [
    ToastComponent,
    SkeletonComponent,
    EmptyStateComponent,
    PaginationComponent,
    ConfirmDialogComponent,
    RouterModule,
  ],
})
export class SharedModule {}
