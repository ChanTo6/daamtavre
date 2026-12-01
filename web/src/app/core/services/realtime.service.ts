import { Injectable, inject, PLATFORM_ID, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import * as signalR from '@microsoft/signalr';
import { Subject } from 'rxjs';
import { AssetStatusChangedEvent } from '../models/project-models';
import { environment } from '../../../environments/environment';
import { ToastService } from './toast.service';

export type RealtimeConnectionState = 'connected' | 'reconnecting' | 'disconnected';

/** Pushes live asset-scan status updates from the API's UploadStatusHub. Lazily connects
 * on first use since the hub requires an authenticated session (cookie-based). */
@Injectable({ providedIn: 'root' })
export class RealtimeService {
  private isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private toast = inject(ToastService);
  private connection: signalR.HubConnection | null = null;
  private connectPromise: Promise<void> | null = null;

  private readonly assetStatusChangedSubject = new Subject<AssetStatusChangedEvent>();
  readonly assetStatusChanged$ = this.assetStatusChangedSubject.asObservable();

  /** Lets components show a "live updates paused" indicator instead of silently missing
   * events during a dropped connection - withAutomaticReconnect() handles the retry itself,
   * but gave callers no visibility into whether it was actually still connected. */
  readonly connectionState = signal<RealtimeConnectionState>('disconnected');

  /** Idempotent - safe to call from multiple components. No-op during SSR. */
  ensureConnected(): void {
    if (!this.isBrowser || this.connection) return;

    const connection = new signalR.HubConnectionBuilder()
      .withUrl(environment.hubUrl, { withCredentials: true })
      .withAutomaticReconnect()
      .build();

    connection.on('AssetStatusChanged', (payload: AssetStatusChangedEvent) => {
      this.assetStatusChangedSubject.next(payload);
    });

    connection.onreconnecting(() => {
      this.connectionState.set('reconnecting');
    });

    connection.onreconnected(() => {
      this.connectionState.set('connected');
      // Events that fired while disconnected aren't replayed by the hub, so a reconnect
      // is the best signal callers get that their view of asset statuses may be stale.
      this.toast.show('Live updates restored.', 'info');
    });

    connection.onclose(() => {
      this.connectionState.set('disconnected');
    });

    this.connection = connection;
    this.connectPromise = connection.start().then(
      () => this.connectionState.set('connected'),
      (err) => {
        console.error('SignalR connection failed', err);
        this.connectionState.set('disconnected');
        this.toast.show("Couldn't establish a live connection for upload status updates.", 'error');
      },
    );
  }
}
