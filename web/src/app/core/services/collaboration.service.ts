import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CollaborationRequestDto,
  CreateCollaborationRequestRequest,
  PendingCollaborationSummaryDto,
} from '../models/collaboration-models';

@Injectable({ providedIn: 'root' })
export class CollaborationService {
  private http = inject(HttpClient);

  getRequestsForProject(projectId: number): Observable<CollaborationRequestDto[]> {
    return this.http.get<CollaborationRequestDto[]>(
      `${environment.apiUrl}/projects/${projectId}/collaboration-requests`
    );
  }

  createRequest(projectId: number, request: CreateCollaborationRequestRequest): Observable<CollaborationRequestDto> {
    return this.http.post<CollaborationRequestDto>(
      `${environment.apiUrl}/projects/${projectId}/collaboration-requests`,
      request
    );
  }

  acceptRequest(id: number): Observable<void> {
    return this.http.put<void>(`${environment.apiUrl}/collaboration-requests/${id}/accept`, {});
  }

  rejectRequest(id: number): Observable<void> {
    return this.http.put<void>(`${environment.apiUrl}/collaboration-requests/${id}/reject`, {});
  }

  withdrawRequest(id: number): Observable<void> {
    return this.http.delete<void>(`${environment.apiUrl}/collaboration-requests/${id}`);
  }

  getPendingSummary(): Observable<PendingCollaborationSummaryDto[]> {
    return this.http.get<PendingCollaborationSummaryDto[]>(
      `${environment.apiUrl}/collaboration-requests/pending-summary`
    );
  }
}
