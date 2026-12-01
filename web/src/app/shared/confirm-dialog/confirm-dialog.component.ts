import { Component, ElementRef, HostListener, inject, viewChild, effect } from '@angular/core';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';

@Component({
  selector: 'app-confirm-dialog',
  standalone: false,
  templateUrl: './confirm-dialog.component.html',
  styleUrl: './confirm-dialog.component.css',
})
export class ConfirmDialogComponent {
  dialog = inject(ConfirmDialogService);
  private confirmButton = viewChild<ElementRef<HTMLButtonElement>>('confirmButton');

  constructor() {
    // The `autofocus` attribute only fires on initial page load, not when this dialog is
    // toggled into the DOM later via @if - moving focus explicitly is what actually makes
    // the confirm button reachable by keyboard as soon as the dialog opens.
    effect(() => {
      if (this.dialog.request()) {
        this.confirmButton()?.nativeElement.focus();
      }
    });
  }

  respond(result: boolean): void {
    this.dialog.respond(result);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.dialog.request()) {
      this.respond(false);
    }
  }
}
