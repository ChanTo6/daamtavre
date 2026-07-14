import { ComponentFixture } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';

import { OpenProjects } from './open-projects';
import { configureComponentTestBed } from '../../core/testing/component-test-bed';

describe('OpenProjects', () => {
  let component: OpenProjects;
  let fixture: ComponentFixture<OpenProjects>;

  beforeEach(async () => {
    fixture = await configureComponentTestBed(OpenProjects, { imports: [FormsModule] });
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
