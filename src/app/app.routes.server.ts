import { RenderMode, ServerRoute } from '@angular/ssr';

// Intentionally app-shell only: every route renders client-side after hydration.
// Server-rendering the data pages would require the SSR Node process to call the
// API over an absolute URL, which depends on production deployment topology we
// don't control here. Revisit if SEO on public pages becomes a requirement.
export const serverRoutes: ServerRoute[] = [
  {
    path: '**',
    renderMode: RenderMode.Client
  }
];
