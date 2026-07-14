import { ChangeDetectionStrategy, Component, OnInit, signal, inject } from '@angular/core';
import { ProjectsService } from '../../core/services/projects.service';
import { CollaborationService } from '../../core/services/collaboration.service';
import { ToastService } from '../../core/services/toast.service';
import { NotificationService } from '../../core/services/notification.service';
import { MusicProjectSummaryDto } from '../../core/models/project-models';
import { CollaborationRequestDto, CollaborationStatus } from '../../core/models/collaboration-models';

interface ProjectWithRequests {
  project: MusicProjectSummaryDto;
  requests: CollaborationRequestDto[] | null;
  expanded: boolean;
  loading: boolean;
  pendingCount: number;
}

function computePendingCount(requests: CollaborationRequestDto[] | null): number {
  return requests?.filter((r) => r.status === CollaborationStatus.Pending).length ?? 0;
}

@Component({
  selector: 'app-collaboration',
  standalone: false,
  templateUrl: './collaboration.html',
  styleUrl: './collaboration.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Collaboration implements OnInit {
  private projectsService = inject(ProjectsService);
  private collaborationService = inject(CollaborationService);
  private toast = inject(ToastService);
  private notifService = inject(NotificationService);

  items = signal<ProjectWithRequests[]>([]);
  loading = signal(true);
  error = signal<string | null>(null);

  CollaborationStatus = CollaborationStatus;

  ngOnInit(): void {
    this.error.set(null);
    this.projectsService.getProjects({ mine: true }).subscribe({
      next: (projects) => {
        this.items.set(
          projects.items.map((p) => ({
            project: p,
            requests: null,
            expanded: false,
            loading: false,
            pendingCount: 0,
          })),
        );
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Failed to load collaboration requests.');
        this.loading.set(false);
      },
    });
  }

  private updateItem(projectId: number, changes: Partial<ProjectWithRequests>): void {
    this.items.update((items) =>
      items.map((i) => {
        if (i.project.id !== projectId) return i;
        const updated = { ...i, ...changes };
        return 'requests' in changes ? { ...updated, pendingCount: computePendingCount(updated.requests) } : updated;
      }),
    );
  }

  private updateRequest(projectId: number, requestId: number, changes: Partial<CollaborationRequestDto>): void {
    this.items.update((items) =>
      items.map((i) => {
        if (i.project.id !== projectId) return i;
        const requests = i.requests?.map((r) => (r.id === requestId ? { ...r, ...changes } : r)) ?? null;
        return { ...i, requests, pendingCount: computePendingCount(requests) };
      }),
    );
  }

  toggle(item: ProjectWithRequests): void {
    const expanded = !item.expanded;
    this.updateItem(item.project.id, { expanded });
    if (expanded && item.requests === null) {
      this.updateItem(item.project.id, { loading: true });
      this.collaborationService.getRequestsForProject(item.project.id).subscribe({
        next: (reqs) => this.updateItem(item.project.id, { requests: reqs, loading: false }),
        error: () => this.updateItem(item.project.id, { requests: [], loading: false }),
      });
    }
  }

  accept(item: ProjectWithRequests, req: CollaborationRequestDto): void {
    this.collaborationService.acceptRequest(req.id).subscribe({
      next: () => {
        this.updateRequest(item.project.id, req.id, { status: CollaborationStatus.Accepted });
        this.toast.show(`Accepted request from ${req.requesterDisplayName}`, 'success');
        this.notifService.load();
      },
      error: () => this.toast.show('Failed to accept request.', 'error'),
    });
  }

  reject(item: ProjectWithRequests, req: CollaborationRequestDto): void {
    this.collaborationService.rejectRequest(req.id).subscribe({
      next: () => {
        this.updateRequest(item.project.id, req.id, { status: CollaborationStatus.Rejected });
        this.toast.show(`Rejected request from ${req.requesterDisplayName}`, 'info');
        this.notifService.load();
      },
      error: () => this.toast.show('Failed to reject request.', 'error'),
    });
  }

  statusLabel(status: CollaborationStatus): string {
    return { [CollaborationStatus.Pending]: 'Pending', [CollaborationStatus.Accepted]: 'Accepted', [CollaborationStatus.Rejected]: 'Rejected', [CollaborationStatus.Withdrawn]: 'Withdrawn' }[status] ?? '';
  }
}
