import { signal } from '@angular/core';
import { Observable } from 'rxjs';
import { PagedResult } from '../core/models/project-models';
import { toStarRating } from './utils/star-rating';

/**
 * Shared loading/error/pagination state for the several near-identical list
 * pages (open-projects, trending, top-rated, project-list, my-uploads).
 * Subclasses only need to supply how to fetch a page and what to say if it fails.
 */
export abstract class ProjectListBase<T> {
  protected abstract fetchPage(page: number): Observable<PagedResult<T>>;
  protected abstract loadErrorMessage: string;

  projects = signal<T[]>([]);
  loading = signal(true);
  error = signal<string | null>(null);
  totalCount = 0;
  currentPage = 1;
  pageSize = 12;

  get paginatedItems(): T[] {
    return this.projects();
  }

  onPageChange(page: number): void {
    this.load(page);
  }

  load(page = 1): void {
    this.currentPage = page;
    this.loading.set(true);
    this.error.set(null);
    this.fetchPage(page).subscribe({
      next: (data) => {
        this.projects.set(data.items);
        this.totalCount = data.totalCount;
        this.loading.set(false);
      },
      error: () => {
        this.error.set(this.loadErrorMessage);
        this.loading.set(false);
      },
    });
  }

  stars(rating: number): { filled: boolean }[] {
    return toStarRating(rating);
  }
}
