import { ErrorHandler, NgModule, PLATFORM_ID, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { BrowserModule, provideClientHydration, withEventReplay } from '@angular/platform-browser';
import { provideHttpClient, withInterceptors, withFetch, withXsrfConfiguration } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import * as Sentry from '@sentry/angular';

import { AppRoutingModule } from './app-routing-module';
import { App } from './app';
import { SharedModule } from './shared/shared-module';
import { errorInterceptor } from './core/interceptors/error-interceptor';
import { credentialsInterceptor } from './core/interceptors/credentials-interceptor';
import { AuthService } from './core/services/auth';

@NgModule({
  declarations: [
    App
  ],
  imports: [
    BrowserModule,
    AppRoutingModule,
    FormsModule,
    SharedModule
  ],
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideClientHydration(withEventReplay()),
    provideAppInitializer(() => inject(AuthService).refreshSession()),
    provideHttpClient(
      withFetch(),
      withXsrfConfiguration({ cookieName: 'XSRF-TOKEN', headerName: 'X-XSRF-TOKEN' }),
      withInterceptors([credentialsInterceptor, errorInterceptor]),
    ),
    {
      // SSR has no Sentry client (initialized only in the browser entry point, main.ts),
      // so fall back to the default handler there instead of registering Sentry's.
      provide: ErrorHandler,
      useFactory: (platformId: object) =>
        isPlatformBrowser(platformId) ? Sentry.createErrorHandler({ showDialog: false }) : new ErrorHandler(),
      deps: [PLATFORM_ID],
    },
    Sentry.TraceService,
    provideAppInitializer(() => {
      // Instantiating TraceService (it only subscribes to router events; harmless during
      // SSR since no Sentry client is initialized there) wires route changes into
      // performance traces alongside the browserTracingIntegration set up in main.ts.
      if (isPlatformBrowser(inject(PLATFORM_ID))) {
        inject(Sentry.TraceService);
      }
    }),
  ],
  bootstrap: [App]
})
export class AppModule { }
