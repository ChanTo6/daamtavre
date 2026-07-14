import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { MusicProjectSummaryDto, PagedResult, ProjectType } from '../models/project-models';
import { buildQueryParams } from '../http/query-params';

@Injectable({ providedIn: 'root' })
export class OpenProjectsService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/open-projects`;

  getOpenProjects(params: {
    projectType?: ProjectType;
    genre?: string;
    search?: string;
    page?: number;
    pageSize?: number;
  } = {}): Observable<PagedResult<MusicProjectSummaryDto>> {
    return this.http.get<PagedResult<MusicProjectSummaryDto>>(this.base, {
      params: buildQueryParams(params),
    });
  }
}
