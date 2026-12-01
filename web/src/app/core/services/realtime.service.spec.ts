import { TestBed } from '@angular/core/testing';
import { RealtimeService } from './realtime.service';
import { ToastService } from './toast.service';

// Exercises our integration with signalR (reacting to start()/reconnect events), not the
// library's own transport/URL-resolution logic - HubConnectionBuilder normally needs a real
// browser location to resolve relative hub URLs, which jsdom doesn't fully provide.
const handlers: Record<string, (...args: unknown[]) => void> = {};
const fakeConnection = {
  on: vi.fn(),
  onreconnecting: vi.fn((cb: () => void) => (handlers['reconnecting'] = cb)),
  onreconnected: vi.fn((cb: () => void) => (handlers['reconnected'] = cb)),
  onclose: vi.fn((cb: () => void) => (handlers['close'] = cb)),
  start: vi.fn(),
};
vi.mock('@microsoft/signalr', () => ({
  HubConnectionBuilder: class {
    withUrl() {
      return this;
    }
    withAutomaticReconnect() {
      return this;
    }
    build() {
      return fakeConnection;
    }
  },
}));

describe('RealtimeService', () => {
  function setup() {
    const show = vi.fn();
    TestBed.configureTestingModule({
      providers: [{ provide: ToastService, useValue: { show } }],
    });
    return { service: TestBed.inject(RealtimeService), show };
  }

  beforeEach(() => {
    fakeConnection.start.mockReset();
  });

  it('sets connectionState to connected when the hub connects successfully', async () => {
    fakeConnection.start.mockResolvedValue(undefined);
    const { service } = setup();

    service.ensureConnected();
    await Promise.resolve();
    await Promise.resolve();

    expect(service.connectionState()).toBe('connected');
  });

  it('falls back to disconnected and toasts when the hub is unreachable', async () => {
    fakeConnection.start.mockRejectedValue(new Error('network error'));
    const { service, show } = setup();

    service.ensureConnected();
    await Promise.resolve();
    await Promise.resolve();

    expect(service.connectionState()).toBe('disconnected');
    expect(show).toHaveBeenCalledWith(expect.stringContaining("Couldn't establish"), 'error');
  });

  it('reflects reconnecting/reconnected/closed transitions and toasts on reconnect', () => {
    fakeConnection.start.mockResolvedValue(undefined);
    const { service, show } = setup();
    service.ensureConnected();

    handlers['reconnecting']();
    expect(service.connectionState()).toBe('reconnecting');

    handlers['reconnected']();
    expect(service.connectionState()).toBe('connected');
    expect(show).toHaveBeenCalledWith(expect.stringContaining('restored'), 'info');

    handlers['close']();
    expect(service.connectionState()).toBe('disconnected');
  });

  it('is idempotent - calling ensureConnected twice only builds one connection', () => {
    fakeConnection.start.mockResolvedValue(undefined);
    const { service } = setup();

    service.ensureConnected();
    service.ensureConnected();

    expect(fakeConnection.start).toHaveBeenCalledTimes(1);
  });
});
