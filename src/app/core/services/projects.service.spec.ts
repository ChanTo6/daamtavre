import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { ProjectsService } from './projects.service';
import { environment } from '../../../environments/environment';
import { ProjectType } from '../models/project-models';

describe('ProjectsService', () => {
  let service: ProjectsService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
    });
    service = TestBed.inject(ProjectsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('getProjects sends mine=true as a query param and returns the paged result', () => {
    let result: unknown;
    service.getProjects({ mine: true }).subscribe((res) => (result = res));

    const req = httpMock.expectOne(
      (r) => r.url === `${environment.apiUrl}/projects` && r.params.get('mine') === 'true',
    );
    expect(req.request.method).toBe('GET');
    const paged = { items: [], totalCount: 0, page: 1, pageSize: 20 };
    req.flush(paged);

    expect(result).toEqual(paged);
  });

  it('createProject posts the request body and returns the created project', () => {
    const request = {
      title: 'My Song',
      description: null,
      genre: null,
      projectType: ProjectType.LyricsOnly,
      isOpenForRemix: false,
    };
    let result: unknown;
    service.createProject(request).subscribe((res) => (result = res));

    const req = httpMock.expectOne(`${environment.apiUrl}/projects`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(request);
    const created = { id: 1, ...request };
    req.flush(created);

    expect(result).toEqual(created);
  });

  it('propagates an error response from getDashboardSummary', () => {
    let error: unknown;
    service.getDashboardSummary().subscribe({
      error: (err) => (error = err),
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/dashboard/summary`);
    req.flush('Server error', { status: 500, statusText: 'Internal Server Error' });

    expect(error).toBeTruthy();
  });
});
