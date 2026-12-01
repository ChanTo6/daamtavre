import { Injectable, computed, inject, signal } from '@angular/core';
import { Subscription, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { CollaborationService } from './collaboration.service';

export interface NotificationItem {
  projectId: number;
  projectTitle: string;
  count: number;
}

const SEEN_KEY = 'daamtavre_notif_seen';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private collaborationService = inject(CollaborationService);

  pendingItems = signal<NotificationItem[]>([]);
  totalPending = computed(() => this.pendingItems().reduce((s, i) => s + i.count, 0));

  private seenCount = signal<number>(
    typeof localStorage !== 'undefined' ? Number(localStorage.getItem(SEEN_KEY) ?? 0) : 0
  );

  unread = computed(() => Math.max(0, this.totalPending() - this.seenCount()));

  private loadSubscription: Subscription | null = null;

  load(): void {
    this.loadSubscription?.unsubscribe();
    this.loadSubscription = this.collaborationService.getPendingSummary().pipe(
      catchError(() => of([]))
    ).subscribe((items) => {
      this.pendingItems.set(items.map(i => ({
        projectId: i.projectId,
        projectTitle: i.projectTitle,
        count: i.pendingCount,
      })));
    });
  }

  markSeen(): void {
    const total = this.totalPending();
    this.seenCount.set(total);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SEEN_KEY, String(total));
    }
  }
}
