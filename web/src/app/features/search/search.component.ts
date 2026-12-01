import { Component, OnInit, signal, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { forkJoin } from 'rxjs';
import { switchMap, distinctUntilChanged } from 'rxjs/operators';
import { ProjectsService } from '../../core/services/projects.service';
import { OpenProjectsService } from '../../core/services/open-projects.service';
import { MusicProjectSummaryDto, PROJECT_TYPE_LABELS } from '../../core/models/project-models';
import { toStarRating } from '../../shared/utils/star-rating';

@Component({
  selector: 'app-search',
  standalone: false,
  templateUrl: './search.component.html',
  styleUrl: './search.component.css',
})
export class SearchComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private projectsService = inject(ProjectsService);
  private openProjectsService = inject(OpenProjectsService);

  query = signal('');
  loading = signal(false);
  error = signal<string | null>(null);
  projects = signal<MusicProjectSummaryDto[]>([]);
  openProjects = signal<MusicProjectSummaryDto[]>([]);
  activeTab = signal<'projects' | 'open'>('projects');

  projectTypeLabels = PROJECT_TYPE_LABELS;

  ngOnInit(): void {
    this.route.queryParamMap.pipe(
      switchMap((params) => {
        const q = params.get('q') ?? '';
        this.query.set(q);
        this.loading.set(true);
        this.error.set(null);
        return forkJoin([
          this.projectsService.getProjects(q ? { search: q } : {}),
          this.openProjectsService.getOpenProjects(q ? { search: q } : {}),
        ]);
      }),
      distinctUntilChanged()
    ).subscribe({
      next: ([all, open]) => {
        this.projects.set(all.items);
        this.openProjects.set(open.items);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Failed to load search results.');
        this.loading.set(false);
      },
    });
  }

  stars(rating: number): { filled: boolean }[] {
    return toStarRating(rating);
  }
}
