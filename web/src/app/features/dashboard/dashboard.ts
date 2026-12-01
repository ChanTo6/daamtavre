import { ChangeDetectionStrategy, Component, OnInit, signal, inject } from '@angular/core';
import { forkJoin } from 'rxjs';
import { ProjectsService } from '../../core/services/projects.service';
import { AuthService } from '../../core/services/auth';
import {
  MusicProjectSummaryDto,
  DashboardSummaryDto,
  PROJECT_TYPE_LABELS,
  PROJECT_STATUS_LABELS,
} from '../../core/models/project-models';
import { toStarRating } from '../../shared/utils/star-rating';

export interface DashboardProjectRow extends MusicProjectSummaryDto {
  starsDisplay: { filled: boolean }[];
}

@Component({
  selector: 'app-dashboard',
  standalone: false,
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Dashboard implements OnInit {
  private projectsService = inject(ProjectsService);
  auth = inject(AuthService);

  projects = signal<DashboardProjectRow[]>([]);
  summary = signal<DashboardSummaryDto | null>(null);
  loading = signal(true);
  error = signal<string | null>(null);

  projectTypeLabels = PROJECT_TYPE_LABELS;
  projectStatusLabels = PROJECT_STATUS_LABELS;

  ngOnInit(): void {
    this.error.set(null);
    forkJoin({
      summary: this.projectsService.getDashboardSummary(),
      projects: this.projectsService.getProjects({ mine: true }),
    }).subscribe({
      next: (data) => {
        this.summary.set(data.summary);
        this.projects.set(
          data.projects.items.map((p) => ({ ...p, starsDisplay: toStarRating(p.averageRating) })),
        );
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Failed to load dashboard.');
        this.loading.set(false);
      },
    });
  }

  get published(): number { return this.summary()?.publishedCount ?? 0; }
  get drafts(): number { return this.summary()?.draftCount ?? 0; }
}
