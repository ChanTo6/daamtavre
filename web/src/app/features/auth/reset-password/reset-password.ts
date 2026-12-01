import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AccountService } from '../../../core/services/account.service';
import { ToastService } from '../../../core/services/toast.service';

/**
 * Target of the emailed reset link.
 *
 * The link is an https URL rather than a custom scheme on purpose: any Android app can
 * register a custom scheme and intercept it, which would hand password reset tokens to
 * whoever asked. An https link opens here, and only opens in the mobile app instead if that
 * app has proved it owns the domain via App Links.
 */
@Component({
  selector: 'app-reset-password',
  standalone: false,
  templateUrl: './reset-password.html',
  styleUrl: './reset-password.css',
})
export class ResetPassword {
  private readonly fb = inject(FormBuilder);
  private readonly accountService = inject(AccountService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);

  readonly email = this.route.snapshot.queryParamMap.get('email') ?? '';
  readonly token = this.route.snapshot.queryParamMap.get('token') ?? '';

  readonly form = this.fb.nonNullable.group({
    newPassword: ['', [Validators.required, Validators.minLength(8)]],
  });

  readonly submitting = signal(false);
  readonly errorMessage = signal<string | null>(null);

  submit(): void {
    if (this.form.invalid || !this.token) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);

    this.accountService
      .resetPassword(this.email, this.token, this.form.getRawValue().newPassword)
      .subscribe({
        next: () => {
          this.toast.show('Password changed. Sign in with your new one.', 'success');
          this.router.navigateByUrl('/auth/login');
        },
        error: (err: HttpErrorResponse) => {
          this.submitting.set(false);
          this.errorMessage.set(
            typeof err.error === 'string'
              ? err.error
              : 'That reset link is invalid or has expired.',
          );
        },
      });
  }
}
