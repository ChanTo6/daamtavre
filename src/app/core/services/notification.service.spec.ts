import { TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import { NotificationService } from './notification.service';
import { CollaborationService } from './collaboration.service';
import { PendingCollaborationSummaryDto } from '../models/collaboration-models';

describe('NotificationService', () => {
  function setup(getPendingSummary: () => ReturnType<CollaborationService['getPendingSummary']>) {
    TestBed.configureTestingModule({
      providers: [{ provide: CollaborationService, useValue: { getPendingSummary } }],
    });
    return TestBed.inject(NotificationService);
  }

  it('exposes totalPending derived from the loaded items', () => {
    const items: PendingCollaborationSummaryDto[] = [
      { projectId: 1, projectTitle: 'A', pendingCount: 2 },
      { projectId: 2, projectTitle: 'B', pendingCount: 3 },
    ];
    const service = setup(() => of(items));

    service.load();

    expect(service.totalPending()).toBe(5);
  });

  it('ignores a stale in-flight request when load() is called again before it resolves', () => {
    const first$ = new Subject<PendingCollaborationSummaryDto[]>();
    const calls = [
      first$.asObservable(),
      of([{ projectId: 9, projectTitle: 'Fresh', pendingCount: 1 }]),
    ];
    let call = 0;
    const service = setup(() => calls[call++] as ReturnType<CollaborationService['getPendingSummary']>);

    service.load();
    service.load();
    first$.next([{ projectId: 1, projectTitle: 'Stale', pendingCount: 99 }]);

    expect(service.totalPending()).toBe(1);
    expect(service.pendingItems()[0].projectTitle).toBe('Fresh');
  });
});
