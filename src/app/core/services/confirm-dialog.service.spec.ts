import { TestBed } from '@angular/core/testing';
import { ConfirmDialogService } from './confirm-dialog.service';

describe('ConfirmDialogService', () => {
  let service: ConfirmDialogService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ConfirmDialogService);
  });

  it('has no pending request initially', () => {
    expect(service.request()).toBeNull();
  });

  it('resolves true and clears the request when confirmed', async () => {
    const promise = service.confirm('Delete this?');
    expect(service.request()?.message).toBe('Delete this?');

    service.respond(true);

    expect(await promise).toBe(true);
    expect(service.request()).toBeNull();
  });

  it('resolves false when cancelled', async () => {
    const promise = service.confirm('Delete this?');
    service.respond(false);
    expect(await promise).toBe(false);
  });

  it('cancels a pending confirmation when a new one is requested', async () => {
    const first = service.confirm('First?');
    const second = service.confirm('Second?');

    expect(await first).toBe(false);
    expect(service.request()?.message).toBe('Second?');

    service.respond(true);
    expect(await second).toBe(true);
  });
});
