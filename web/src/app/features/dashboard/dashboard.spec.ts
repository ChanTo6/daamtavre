import { ComponentFixture } from '@angular/core/testing';

import { Dashboard } from './dashboard';
import { configureComponentTestBed } from '../../core/testing/component-test-bed';

describe('Dashboard', () => {
  let component: Dashboard;
  let fixture: ComponentFixture<Dashboard>;

  beforeEach(async () => {
    fixture = await configureComponentTestBed(Dashboard);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
