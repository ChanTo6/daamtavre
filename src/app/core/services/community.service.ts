import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { MusicProjectSummaryDto, PagedResult, ProjectType } from '../models/project-models';
import { buildQueryParams } from '../http/query-params';

interface CommunityListParams {
  projectType?: ProjectType;
  genre?: string;
  page?: number;
  pageSize?: number;
}

@Injectable({ providedIn: 'root' })
export class CommunityService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/community`;

  getTrending(params: CommunityListParams = {}): Observable<PagedResult<MusicProjectSummaryDto>> {
    return this.http.get<PagedResult<MusicProjectSummaryDto>>(`${this.base}/trending`, {
      params: buildQueryParams(params),
    });
  }

  getTopRated(params: CommunityListParams = {}): Observable<PagedResult<MusicProjectSummaryDto>> {
    return this.http.get<PagedResult<MusicProjectSummaryDto>>(`${this.base}/top-rated`, {
      params: buildQueryParams(params),
    });
  }
}
