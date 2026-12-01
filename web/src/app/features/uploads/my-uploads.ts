import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import { UploadsService } from '../../core/services/uploads.service';
import { RealtimeService } from '../../core/services/realtime.service';
import {
  MyUploadDto,
  PagedResult,
  AssetUploadStatus,
  ASSET_TYPE_LABELS,
  ASSET_UPLOAD_STATUS_LABELS,
} from '../../core/models/project-models';
import { ProjectListBase } from '../../shared/project-list-base';
import { formatSize } from '../../shared/utils/format';

@Component({
  selector: 'app-my-uploads',
  standalone: false,
  templateUrl: './my-uploads.html',
  styleUrl: './my-uploads.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyUploads extends ProjectListBase<MyUploadDto> implements OnInit {
  private uploadsService = inject(UploadsService);
  private realtime = inject(RealtimeService);
  private destroyRef = inject(DestroyRef);

  protected loadErrorMessage = 'Failed to load uploads.';

  assetTypeLabels = ASSET_TYPE_LABELS;
  uploadStatusLabels = ASSET_UPLOAD_STATUS_LABELS;
  AssetUploadStatus = AssetUploadStatus;

  ngOnInit(): void {
    this.load();

    this.realtime.ensureConnected();
    this.realtime.assetStatusChanged$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((event) => {
      this.projects.update((uploads) =>
        uploads.map((u) =>
          u.id === event.assetId
            ? { ...u, uploadStatus: event.uploadStatus, rejectionReason: event.rejectionReason }
            : u,
        ),
      );
    });
  }

  protected fetchPage(page: number): Observable<PagedResult<MyUploadDto>> {
    return this.uploadsService.getMyUploads(page, this.pageSize);
  }

  formatSize(bytes: number): string {
    return formatSize(bytes);
  }
}
