import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { MyUploadDto, PagedResult } from '../models/project-models';

@Injectable({ providedIn: 'root' })
export class UploadsService {
  private http = inject(HttpClient);

  getMyUploads(page = 1, pageSize = 12): Observable<PagedResult<MyUploadDto>> {
    return this.http.get<PagedResult<MyUploadDto>>(`${environment.apiUrl}/uploads/mine`, {
      params: { page: String(page), pageSize: String(pageSize) },
    });
  }
}
