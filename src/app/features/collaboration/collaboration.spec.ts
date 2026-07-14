import { ComponentFixture } from '@angular/core/testing';

import { Collaboration } from './collaboration';
import { configureComponentTestBed } from '../../core/testing/component-test-bed';

describe('Collaboration', () => {
  let component: Collaboration;
  let fixture: ComponentFixture<Collaboration>;

  beforeEach(async () => {
    fixture = await configureComponentTestBed(Collaboration);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
