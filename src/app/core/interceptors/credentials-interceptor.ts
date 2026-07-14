import { HttpInterceptorFn } from '@angular/common/http';

/** Auth relies on the access_token/XSRF-TOKEN cookies set by the API. The browser only
 * attaches cookies to cross-origin requests when withCredentials is set, which matters
 * once the frontend and API are deployed on different domains (e.g. staging/prod). */
export const credentialsInterceptor: HttpInterceptorFn = (req, next) =>
  next(req.clone({ withCredentials: true }));
