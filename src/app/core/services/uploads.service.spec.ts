import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { UploadsService } from './uploads.service';
import { environment } from '../../../environments/environment';
import { AssetType, AssetUploadStatus, MyUploadDto } from '../models/project-models';

describe('UploadsService', () => {
  let service: UploadsService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
    });
    service = TestBed.inject(UploadsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('getMyUploads fetches a page of the current user uploads', () => {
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
    let result: { items: MyUploadDto[]; totalCount: number } | undefined;
    service.getMyUploads(1, 12).subscribe((res) => (result = res));

    const req = httpMock.expectOne(
      (r) => r.url === `${environment.apiUrl}/uploads/mine` && r.params.get('page') === '1' && r.params.get('pageSize') === '12',
    );
    expect(req.request.method).toBe('GET');
    req.flush({ items: uploads, totalCount: 1, page: 1, pageSize: 12 });

    expect(result?.items).toEqual(uploads);
    expect(result?.totalCount).toBe(1);
  });

  it('propagates an error when the request fails', () => {
    let error: unknown;
    service.getMyUploads().subscribe({
      error: (err) => (error = err),
    });

    const req = httpMock.expectOne((r) => r.url === `${environment.apiUrl}/uploads/mine`);
    req.flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(error).toBeTruthy();
  });
});
