import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CommentDto, CreateCommentRequest } from '../models/comment-models';

@Injectable({ providedIn: 'root' })
export class CommentsService {
  private http = inject(HttpClient);

  private base(projectId: number): string {
    return `${environment.apiUrl}/projects/${projectId}/comments`;
  }

  getComments(projectId: number): Observable<CommentDto[]> {
    return this.http.get<CommentDto[]>(this.base(projectId));
  }

  addComment(projectId: number, request: CreateCommentRequest): Observable<CommentDto> {
    return this.http.post<CommentDto>(this.base(projectId), request);
  }

  deleteComment(projectId: number, commentId: number): Observable<void> {
    return this.http.delete<void>(`${this.base(projectId)}/${commentId}`);
  }
}
