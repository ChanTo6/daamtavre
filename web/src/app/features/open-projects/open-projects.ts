import { Component, OnInit, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { OpenProjectsService } from '../../core/services/open-projects.service';
import { MusicProjectSummaryDto, PagedResult, ProjectType, PROJECT_TYPE_LABELS } from '../../core/models/project-models';
import { ProjectListBase } from '../../shared/project-list-base';

@Component({
  selector: 'app-open-projects',
  standalone: false,
  templateUrl: './open-projects.html',
  styleUrl: './open-projects.css',
})
export class OpenProjects extends ProjectListBase<MusicProjectSummaryDto> implements OnInit {
  private openProjectsService = inject(OpenProjectsService);

  protected loadErrorMessage = 'Failed to load open projects.';

  filterType = '';
  filterGenre = '';
  filterSearch = '';

  projectTypeOptions = [
    { value: '', label: 'All Types' },
    { value: String(ProjectType.LyricsOnly), label: PROJECT_TYPE_LABELS[ProjectType.LyricsOnly] },
    { value: String(ProjectType.BeatOnly), label: PROJECT_TYPE_LABELS[ProjectType.BeatOnly] },
    { value: String(ProjectType.PartialBoth), label: PROJECT_TYPE_LABELS[ProjectType.PartialBoth] },
  ];

  projectTypeLabels = PROJECT_TYPE_LABELS;

  ngOnInit(): void {
    this.load();
  }

  protected fetchPage(page: number): Observable<PagedResult<MusicProjectSummaryDto>> {
    const params: { projectType?: ProjectType; genre?: string; search?: string; page: number; pageSize: number } = {
      page,
      pageSize: this.pageSize,
    };
    if (this.filterType !== '') params.projectType = Number(this.filterType) as ProjectType;
    if (this.filterGenre.trim()) params.genre = this.filterGenre.trim();
    if (this.filterSearch.trim()) params.search = this.filterSearch.trim();
    return this.openProjectsService.getOpenProjects(params);
  }
}
