import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpEvent } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  MusicProjectSummaryDto,
  MusicProjectDetailDto,
  CreateMusicProjectRequest,
  UpdateMusicProjectRequest,
  ContributorDto,
  ProjectAssetDto,
  ProjectStatus,
  ProjectType,
  PagedResult,
  DashboardSummaryDto,
} from '../models/project-models';
import { buildQueryParams } from '../http/query-params';

@Injectable({ providedIn: 'root' })
export class ProjectsService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/projects`;

  getProjects(params: {
    status?: ProjectStatus;
    projectType?: ProjectType;
    genre?: string;
    mine?: boolean;
    search?: string;
    page?: number;
    pageSize?: number;
  }): Observable<PagedResult<MusicProjectSummaryDto>> {
    return this.http.get<PagedResult<MusicProjectSummaryDto>>(this.base, {
      params: buildQueryParams(params),
    });
  }

  getDashboardSummary(): Observable<DashboardSummaryDto> {
    return this.http.get<DashboardSummaryDto>(`${environment.apiUrl}/dashboard/summary`);
  }

  getProject(id: number): Observable<MusicProjectDetailDto> {
    return this.http.get<MusicProjectDetailDto>(`${this.base}/${id}`);
  }

  getContributors(id: number): Observable<ContributorDto[]> {
    return this.http.get<ContributorDto[]>(`${this.base}/${id}/contributors`);
  }

  getDerivatives(id: number): Observable<MusicProjectSummaryDto[]> {
    return this.http.get<MusicProjectSummaryDto[]>(`${this.base}/${id}/derivatives`);
  }

  createProject(request: CreateMusicProjectRequest): Observable<MusicProjectDetailDto> {
    return this.http.post<MusicProjectDetailDto>(this.base, request);
  }

  updateProject(id: number, request: UpdateMusicProjectRequest): Observable<void> {
    return this.http.put<void>(`${this.base}/${id}`, request);
  }

  deleteProject(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  publishProject(id: number): Observable<void> {
    return this.http.post<void>(`${this.base}/${id}/publish`, {});
  }

  unpublishProject(id: number): Observable<void> {
    return this.http.post<void>(`${this.base}/${id}/unpublish`, {});
  }

  /** Emits HttpEvent.UploadProgress events while the file streams up, then a final Response event with the created asset. */
  uploadAsset(id: number, file: File, assetType: number, notes?: string): Observable<HttpEvent<ProjectAssetDto>> {
    const form = new FormData();
    form.append('file', file);
    form.append('assetType', String(assetType));
    if (notes) form.append('notes', notes);
    return this.http.post<ProjectAssetDto>(`${this.base}/${id}/assets`, form, {
      reportProgress: true,
      observe: 'events',
    });
  }

  getAssetDownloadUrl(projectId: number, assetId: number): string {
    return `${this.base}/${projectId}/assets/${assetId}/download`;
  }
}
