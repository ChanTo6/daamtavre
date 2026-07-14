import { Component, OnInit, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ProjectsService } from '../../../core/services/projects.service';
import { AuthService } from '../../../core/services/auth';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmDialogService } from '../../../core/services/confirm-dialog.service';
import {
  MusicProjectSummaryDto,
  PagedResult,
  ProjectType,
  ProjectStatus,
  PROJECT_TYPE_LABELS,
  PROJECT_STATUS_LABELS,
} from '../../../core/models/project-models';
import { ProjectListBase } from '../../../shared/project-list-base';

@Component({
  selector: 'app-project-list',
  standalone: false,
  templateUrl: './project-list.html',
  styleUrl: './project-list.css',
})
export class ProjectList extends ProjectListBase<MusicProjectSummaryDto> implements OnInit {
  private projectsService = inject(ProjectsService);
  private toast = inject(ToastService);
  private confirmDialog = inject(ConfirmDialogService);
  auth = inject(AuthService);

  protected loadErrorMessage = 'Failed to load projects.';

  mineOnly = false;
  filterStatus = '';
  filterType = '';
  filterGenre = '';
  filterSearch = '';

  projectTypeOptions = [
    { value: '', label: 'All Types' },
    { value: String(ProjectType.LyricsOnly), label: PROJECT_TYPE_LABELS[ProjectType.LyricsOnly] },
    { value: String(ProjectType.BeatOnly), label: PROJECT_TYPE_LABELS[ProjectType.BeatOnly] },
    { value: String(ProjectType.PartialBoth), label: PROJECT_TYPE_LABELS[ProjectType.PartialBoth] },
  ];

  statusOptions = [
    { value: '', label: 'All Statuses' },
    { value: String(ProjectStatus.Open), label: PROJECT_STATUS_LABELS[ProjectStatus.Open] },
    { value: String(ProjectStatus.InProgress), label: PROJECT_STATUS_LABELS[ProjectStatus.InProgress] },
    { value: String(ProjectStatus.Completed), label: PROJECT_STATUS_LABELS[ProjectStatus.Completed] },
    { value: String(ProjectStatus.Closed), label: PROJECT_STATUS_LABELS[ProjectStatus.Closed] },
  ];

  projectTypeLabels = PROJECT_TYPE_LABELS;
  projectStatusLabels = PROJECT_STATUS_LABELS;

  ngOnInit(): void {
    this.load();
  }

  protected fetchPage(page: number): Observable<PagedResult<MusicProjectSummaryDto>> {
    const params: Parameters<ProjectsService['getProjects']>[0] = {
      page,
      pageSize: this.pageSize,
    };
    if (this.mineOnly) params.mine = true;
    if (this.filterStatus !== '') params.status = Number(this.filterStatus) as ProjectStatus;
    if (this.filterType !== '') params.projectType = Number(this.filterType) as ProjectType;
    if (this.filterGenre.trim()) params.genre = this.filterGenre.trim();
    if (this.filterSearch.trim()) params.search = this.filterSearch.trim();
    return this.projectsService.getProjects(params);
  }

  toggleMine(): void {
    this.mineOnly = !this.mineOnly;
    this.load();
  }

  isOwner(p: MusicProjectSummaryDto): boolean {
    return p.ownerId === this.auth.currentUser()?.userId;
  }

  publish(p: MusicProjectSummaryDto, event: Event): void {
    event.preventDefault();
    this.projectsService.publishProject(p.id).subscribe({
      next: () => { this.toast.show(`"${p.title}" published!`, 'success'); this.load(this.currentPage); },
      error: () => this.toast.show('Failed to publish project.', 'error'),
    });
  }

  unpublish(p: MusicProjectSummaryDto, event: Event): void {
    event.preventDefault();
    this.projectsService.unpublishProject(p.id).subscribe({
      next: () => { this.toast.show(`"${p.title}" unpublished.`, 'info'); this.load(this.currentPage); },
      error: () => this.toast.show('Failed to unpublish project.', 'error'),
    });
  }

  async deleteProject(p: MusicProjectSummaryDto, event: Event): Promise<void> {
    event.preventDefault();
    const confirmed = await this.confirmDialog.confirm(`Delete "${p.title}"? This cannot be undone.`);
    if (!confirmed) return;
    this.projectsService.deleteProject(p.id).subscribe({
      next: () => { this.toast.show(`"${p.title}" deleted.`, 'info'); this.load(this.currentPage); },
      error: () => this.toast.show('Could not delete project.', 'error'),
    });
  }
}
