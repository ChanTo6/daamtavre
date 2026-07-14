import { Injectable, signal } from '@angular/core';
import { Subject } from 'rxjs';

export interface ConfirmRequest {
  message: string;
  confirmLabel: string;
  cancelLabel: string;
}

@Injectable({ providedIn: 'root' })
export class ConfirmDialogService {
  private resolver: Subject<boolean> | null = null;

  readonly request = signal<ConfirmRequest | null>(null);

  confirm(
    message: string,
    options: { confirmLabel?: string; cancelLabel?: string } = {},
  ): Promise<boolean> {
    this.resolver?.next(false);
    this.resolver = new Subject<boolean>();
    this.request.set({
      message,
      confirmLabel: options.confirmLabel ?? 'Delete',
      cancelLabel: options.cancelLabel ?? 'Cancel',
    });
    return new Promise((resolve) => {
      this.resolver!.subscribe((result) => resolve(result));
    });
  }

  respond(result: boolean): void {
    this.request.set(null);
    this.resolver?.next(result);
    this.resolver?.complete();
    this.resolver = null;
  }
}
