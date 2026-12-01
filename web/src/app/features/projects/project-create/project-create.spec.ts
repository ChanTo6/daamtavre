import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, RouterModule } from '@angular/router';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';

import { ProjectCreate } from './project-create';
import { environment } from '../../../../environments/environment';
import { ProjectType } from '../../../core/models/project-models';

describe('ProjectCreate', () => {
  let component: ProjectCreate;
  let fixture: ComponentFixture<ProjectCreate>;
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ProjectCreate],
      imports: [RouterModule.forRoot([]), HttpClientTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(ProjectCreate);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('is invalid until the required title is filled in', () => {
    expect(component.form.invalid).toBe(true);

    component.form.patchValue({ title: 'My Song' });

    expect(component.form.valid).toBe(true);
  });

  it('does not submit while the form is invalid', () => {
    component.submit();

    httpMock.expectNone(`${environment.apiUrl}/projects`);
  });

  it('submits the form and navigates to the created project on success', () => {
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    component.form.patchValue({
      title: 'My Song',
      description: 'A great track',
      genre: 'Jazz',
      projectType: ProjectType.LyricsOnly,
      isOpenForRemix: true,
    });

    component.submit();

    expect(component.submitting()).toBe(true);
    const req = httpMock.expectOne(`${environment.apiUrl}/projects`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      title: 'My Song',
      description: 'A great track',
      genre: 'Jazz',
      projectType: ProjectType.LyricsOnly,
      isOpenForRemix: true,
    });

    req.flush({ id: 42 });

    expect(navigateSpy).toHaveBeenCalledWith(['/projects', 42]);
  });

  it('surfaces an error message and stops submitting when the request fails', () => {
    component.form.patchValue({ title: 'My Song' });

    component.submit();

    const req = httpMock.expectOne(`${environment.apiUrl}/projects`);
    req.flush({ message: 'Title already in use.' }, { status: 400, statusText: 'Bad Request' });

    expect(component.submitting()).toBe(false);
    expect(component.error()).toBe('Title already in use.');
  });
});
