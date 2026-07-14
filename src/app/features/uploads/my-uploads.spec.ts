import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { of } from 'rxjs';

import { MyUploads } from './my-uploads';
import { RealtimeService } from '../../core/services/realtime.service';
import { environment } from '../../../environments/environment';
import { AssetType, AssetUploadStatus, MyUploadDto } from '../../core/models/project-models';
import { configureComponentTestBed } from '../../core/testing/component-test-bed';

describe('MyUploads', () => {
  let component: MyUploads;
  let fixture: ComponentFixture<MyUploads>;
  let httpMock: HttpTestingController;

  const uploads: MyUploadDto[] = [
    {
      id: 1,
      projectId: 10,
      projectTitle: 'My Song',
      assetType: AssetType.FullTrack,
      fileName: 'track.mp3',
      fileSizeBytes: 2048,
      uploadStatus: AssetUploadStatus.Approved,
      rejectionReason: null,
      uploadedAt: '2024-01-01T00:00:00Z',
    },
  ];

  beforeEach(async () => {
    fixture = await configureComponentTestBed(MyUploads, {
      providers: [
        {
          provide: RealtimeService,
          useValue: { ensureConnected: () => undefined, assetStatusChanged$: of() },
        },
      ],
    });
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create', () => {
    fixture.detectChanges();
    const req = httpMock.expectOne((r) => r.url === `${environment.apiUrl}/uploads/mine`);
    req.flush({ items: [], totalCount: 0, page: 1, pageSize: 12 });
    expect(component).toBeTruthy();
  });

  it('loads uploads and stops the loading state on success', () => {
    fixture.detectChanges();
    const req = httpMock.expectOne((r) => r.url === `${environment.apiUrl}/uploads/mine`);
    req.flush({ items: uploads, totalCount: uploads.length, page: 1, pageSize: 12 });

    expect(component.loading()).toBe(false);
    expect(component.projects()).toEqual(uploads);
    expect(component.totalCount).toBe(uploads.length);
  });

  it('sets an error message when the request fails', () => {
    fixture.detectChanges();
    const req = httpMock.expectOne((r) => r.url === `${environment.apiUrl}/uploads/mine`);
    req.flush('Server error', { status: 500, statusText: 'Internal Server Error' });

    expect(component.loading()).toBe(false);
    expect(component.projects()).toEqual([]);
    expect(component.error()).toBe('Failed to load uploads.');
  });

  it('formatSize renders bytes, kilobytes and megabytes', () => {
    expect(component.formatSize(500)).toBe('500 B');
    expect(component.formatSize(2048)).toBe('2.0 KB');
    expect(component.formatSize(5 * 1024 * 1024)).toBe('5.0 MB');
  });
});
