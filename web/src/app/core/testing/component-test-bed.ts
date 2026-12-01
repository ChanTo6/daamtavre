import { ComponentFixture, TestBed, TestModuleMetadata } from '@angular/core/testing';
import { RouterModule } from '@angular/router';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA, Type } from '@angular/core';

/**
 * Sets up TestBed for one of the NgModule-declared standalone:false components in this
 * app, with the boilerplate (router, HttpClientTestingModule, NO_ERRORS_SCHEMA) that
 * nearly every component spec needs. Extra imports/providers/schemas can be supplied
 * and are merged in (extra imports are appended after the defaults).
 */
export async function configureComponentTestBed<T>(
  component: Type<T>,
  overrides: Partial<TestModuleMetadata> = {},
): Promise<ComponentFixture<T>> {
  await TestBed.configureTestingModule({
    declarations: [component],
    imports: [RouterModule.forRoot([]), HttpClientTestingModule, ...(overrides.imports ?? [])],
    providers: overrides.providers ?? [],
    schemas: [NO_ERRORS_SCHEMA],
  }).compileComponents();

  return TestBed.createComponent(component);
}
