import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ProjectRatingSummaryDto, RateProjectRequest } from '../models/rating-models';

@Injectable({ providedIn: 'root' })
export class RatingsService {
  private http = inject(HttpClient);

  private base(projectId: number): string {
    return `${environment.apiUrl}/projects/${projectId}/rating`;
  }

  getRating(projectId: number): Observable<ProjectRatingSummaryDto> {
    return this.http.get<ProjectRatingSummaryDto>(this.base(projectId));
  }

  rateProject(projectId: number, request: RateProjectRequest): Observable<ProjectRatingSummaryDto> {
    return this.http.put<ProjectRatingSummaryDto>(this.base(projectId), request);
  }

  removeRating(projectId: number): Observable<void> {
    return this.http.delete<void>(this.base(projectId));
  }
}
