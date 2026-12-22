const API_PREFIX = '/api/v1';

export type QueryParams = Record<string, string | number | boolean | null | undefined>;

export interface Page<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

/** Any failed request. `code` is the API's stable error code; `status` is 0 when the server is unreachable. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly fields: Record<string, unknown> = {}
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

// The sign-in token itself is in an HttpOnly cookie, where an injected script cannot read it.
// This only counts sign-ins, so a late answer from an earlier session cannot end the current one.
let session = { active: false };
let handleSessionExpired: (() => void) | null = null;

export function setSignedIn(active: boolean): void {
  session = { active };
}

/** Called once when the server no longer accepts the current session. */
export function onSessionExpired(handler: (() => void) | null): void {
  handleSessionExpired = handler;
}

export function withQuery(path: string, params: QueryParams = {}): string {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') query.set(name, String(value));
  }
  const text = query.toString();
  return text ? `${path}?${text}` : path;
}

async function send(path: string, init: RequestInit): Promise<Response> {
  const headers = new Headers(init.headers);
  const sentIn = session;
  // Proves to the API that the request comes from this website and not from another one.
  headers.set('X-Requested-With', 'MeridianWeb');
  if (init.body) headers.set('Content-Type', 'application/json');

  const url = path.startsWith('/api/') ? path : `${API_PREFIX}${path}`;
  let response: Response;
  try {
    response = await fetch(url, { ...init, headers });
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0, 'network_error');
  }
  if (response.ok || response.status === 304) return response;

  if (response.status === 401 && sentIn.active && sentIn === session) {
    setSignedIn(false);
    handleSessionExpired?.();
  }
  throw await toApiError(response);
}

async function toApiError(response: Response): Promise<ApiError> {
  const body = await response.json().catch(() => ({}));
  const message = String(body.error || `The server could not complete the request (${response.status}).`)
    // "requested_amount: ..." reads better as "Requested amount: ..."
    .replace(/^([a-z][a-z0-9_]*): /, (_match, name: string) => {
      const label = name.replace(/_/g, ' ');
      return `${label.charAt(0).toUpperCase()}${label.slice(1)}: `;
    });
  return new ApiError(message, response.status, body.code || 'error', body.fields);
}

async function request<T>(method: string, path: string, body?: unknown, headers?: HeadersInit): Promise<T> {
  const response = await send(path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return (response.status === 204 ? undefined : await response.json()) as T;
}

export const api = {
  get: <T>(path: string, params?: QueryParams) => request<T>('GET', withQuery(path, params)),
  post: <T>(path: string, body?: unknown, headers?: HeadersInit) => request<T>('POST', path, body, headers),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  delete: (path: string) => request<void>('DELETE', path),
};

/** Conditional GET: `data` is null when nothing changed since `etag`. */
export async function getIfChanged<T>(
  path: string,
  etag: string | null
): Promise<{ data: T | null; etag: string | null }> {
  const response = await send(path, { headers: etag ? { 'If-None-Match': etag } : undefined });
  if (response.status === 304) return { data: null, etag };
  return { data: (await response.json()) as T, etag: response.headers.get('ETag') };
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}
