import { API_BASE } from './config';
import { readToken } from '../auth/token-storage';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Set by AuthProvider so a 401 anywhere can drop the session exactly once, centrally. */
let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

/**
 * The API returns errors in three different shapes depending on the layer that produced
 * them: a bare string (`BadRequest("You cannot rate your own project.")`), a string array
 * (Identity's `result.Errors.Select(e => e.Description)`), and RFC7807 ProblemDetails with
 * a `errors` dictionary (model validation). Components should never have to know which.
 */
function extractMessage(body: unknown, status: number): string {
  if (typeof body === 'string' && body.trim()) return body.trim();

  if (Array.isArray(body) && body.length > 0) {
    return (
      body.filter((item) => typeof item === 'string').join('\n') || `Request failed (${status}).`
    );
  }

  if (body && typeof body === 'object') {
    const problem = body as { title?: string; detail?: string; errors?: Record<string, string[]> };
    if (problem.errors) {
      const flattened = Object.values(problem.errors).flat();
      if (flattened.length > 0) return flattened.join('\n');
    }
    if (problem.detail) return problem.detail;
    if (problem.title) return problem.title;
  }

  if (status === 401) return 'Your session has expired. Please sign in again.';
  if (status === 403) return "You don't have permission to do that.";
  if (status === 404) return 'Not found.';
  if (status === 429) return 'Too many requests. Please slow down and try again.';
  if (status >= 500) return 'Something went wrong on our end. Please try again.';
  return `Request failed (${status}).`;
}

async function parseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  /** Pre-built FormData for multipart uploads; skips JSON encoding. */
  formData?: FormData;
  query?: Record<string, string | number | boolean | null | undefined>;
  /** Endpoints that are fine to call anonymously still send the token when there is one. */
  signal?: AbortSignal;
}

export function buildQuery(params: RequestOptions['query']): string {
  if (!params) return '';
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined || value === '') continue;
    search.append(key, String(value));
  }
  const serialized = search.toString();
  return serialized ? `?${serialized}` : '';
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, formData, query, signal } = options;
  const token = await readToken();

  const headers: Record<string, string> = {
    Accept: 'application/json',
    // Tells AuthController to hand back the JWT in the response body instead of setting a
    // cookie this client has no way to store or send.
    'X-Client-Type': 'native',
  };

  if (token) headers.Authorization = `Bearer ${token}`;
  // Content-Type for FormData is deliberately left unset: fetch has to generate it itself
  // so it can append the multipart boundary.
  if (body !== undefined && !formData) headers['Content-Type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}${buildQuery(query)}`, {
      method,
      headers,
      body: formData ?? (body === undefined ? undefined : JSON.stringify(body)),
      signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error;
    throw new ApiError(0, "Can't reach the server. Check your connection and try again.");
  }

  if (response.status === 401) {
    onUnauthorized?.();
    throw new ApiError(401, 'Your session has expired. Please sign in again.');
  }

  if (response.status === 204) return undefined as T;

  const parsed = await parseBody(response);

  if (!response.ok) {
    throw new ApiError(response.status, extractMessage(parsed, response.status));
  }

  return parsed as T;
}

/**
 * Uploads via XMLHttpRequest rather than fetch, purely for the progress events - fetch
 * exposes no upload progress in either React Native or the browser, and a 50MB audio file
 * on a phone connection needs a progress bar rather than a spinner that sits there for a
 * minute. Everything else (auth header, error normalization) matches `request`.
 */
export function uploadWithProgress<T>(
  path: string,
  formData: FormData,
  onProgress: (percent: number) => void,
): { promise: Promise<T>; abort: () => void } {
  const xhr = new XMLHttpRequest();

  const promise = new Promise<T>((resolve, reject) => {
    void (async () => {
      // Without this catch, a failed keychain read would reject the inner async function
      // with nobody listening - the outer promise would never settle and the upload button
      // would sit spinning forever.
      let token: string | null;
      try {
        token = await readToken();
      } catch {
        reject(new ApiError(0, 'Could not read your session. Please sign in again.'));
        return;
      }

      xhr.open('POST', `${API_BASE}${path}`);
      xhr.setRequestHeader('Accept', 'application/json');
      xhr.setRequestHeader('X-Client-Type', 'native');
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          onProgress(Math.round((100 * event.loaded) / event.total));
        }
      };

      xhr.onload = () => {
        let parsed: unknown = null;
        try {
          parsed = xhr.responseText ? JSON.parse(xhr.responseText) : null;
        } catch {
          parsed = xhr.responseText;
        }

        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(parsed as T);
          return;
        }
        if (xhr.status === 401) onUnauthorized?.();
        reject(new ApiError(xhr.status, extractMessage(parsed, xhr.status)));
      };

      xhr.onerror = () =>
        reject(new ApiError(0, "Can't reach the server. Check your connection and try again."));
      xhr.onabort = () => reject(new ApiError(0, 'Upload cancelled.'));

      xhr.send(formData);
    })();
  });

  return { promise, abort: () => xhr.abort() };
}

export const api = {
  get: <T>(path: string, query?: RequestOptions['query'], signal?: AbortSignal) =>
    request<T>(path, { query, signal }),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body }),
  put: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PUT', body }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
  postForm: <T>(path: string, formData: FormData) => request<T>(path, { method: 'POST', formData }),
};
