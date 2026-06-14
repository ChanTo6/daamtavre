import { ComponentFixture, TestBed } from '@angular/core/testing';

import { OpenProjects } from './open-projects';

describe('OpenProjects', () => {
  let component: OpenProjects;
  let fixture: ComponentFixture<OpenProjects>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [OpenProjects],
    }).compileComponents();

    fixture = TestBed.createComponent(OpenProjects);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
