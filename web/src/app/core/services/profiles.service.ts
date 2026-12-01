import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ProfileDto, UpdateProfileRequest } from '../models/profile-models';

@Injectable({ providedIn: 'root' })
export class ProfilesService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/profiles`;

  getMyProfile(): Observable<ProfileDto> {
    return this.http.get<ProfileDto>(`${this.base}/me`);
  }

  getProfile(userId: string): Observable<ProfileDto> {
    return this.http.get<ProfileDto>(`${this.base}/${userId}`);
  }

  updateProfile(request: UpdateProfileRequest): Observable<void> {
    return this.http.put<void>(`${this.base}/me`, request);
  }
}
