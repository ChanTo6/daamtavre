import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class AccountService {
  private readonly http = inject(HttpClient);

  /** Always succeeds, whether or not the address is registered - the API deliberately
   *  refuses to confirm which, so this can't be used to test a list of addresses. */
  forgotPassword(email: string): Observable<void> {
    return this.http.post<void>(`${environment.apiUrl}/account/forgot-password`, { email });
  }

  resetPassword(email: string, token: string, newPassword: string): Observable<void> {
    return this.http.post<void>(`${environment.apiUrl}/account/reset-password`, {
      email,
      token,
      newPassword,
    });
  }
}
