import { Component, OnInit, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { CommunityService } from '../../../core/services/community.service';
import { MusicProjectSummaryDto, PagedResult, ProjectType, PROJECT_TYPE_LABELS } from '../../../core/models/project-models';
import { ProjectListBase } from '../../../shared/project-list-base';

@Component({
  selector: 'app-top-rated',
  standalone: false,
  templateUrl: './top-rated.html',
  styleUrl: './top-rated.css',
})
export class TopRated extends ProjectListBase<MusicProjectSummaryDto> implements OnInit {
  private communityService = inject(CommunityService);

  protected loadErrorMessage = 'Failed to load top-rated projects.';

  filterType = '';
  filterGenre = '';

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
    const params: { projectType?: ProjectType; genre?: string; page: number; pageSize: number } = {
      page,
      pageSize: this.pageSize,
    };
    if (this.filterType !== '') params.projectType = Number(this.filterType) as ProjectType;
    if (this.filterGenre.trim()) params.genre = this.filterGenre.trim();
    return this.communityService.getTopRated(params);
  }
}
