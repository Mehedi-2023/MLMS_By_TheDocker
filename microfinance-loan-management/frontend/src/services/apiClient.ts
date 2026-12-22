let inMemoryBearerToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryBearerToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryBearerToken;
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryBearerToken) {
    headers.set('Authorization', `Bearer ${inMemoryBearerToken}`);
  }

  const response = await fetch(`/api/v1${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data as T;
}

export function subscribeAnalyticsStream(
  onEvent: (eventType: string, data: Record<string, unknown>) => void,
  onStatusChange?: (connected: boolean) => void
): () => void {
  const controller = new AbortController();
  let stopped = false;

  async function connect() {
    if (!inMemoryBearerToken || stopped) return;
    try {
      const response = await fetch('/api/v1/analytics/stream', {
        headers: {
          Authorization: `Bearer ${inMemoryBearerToken}`,
        },
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        onStatusChange?.(false);
        return;
      }

      onStatusChange?.(true);
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (!stopped) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const blocks = buffer.split('\n\n');
        buffer = blocks.pop() || '';
        for (const block of blocks) {
          if (!block.trim() || block.startsWith(':')) continue;
          let eventType = 'message';
          let dataLine = '';
          for (const line of block.split('\n')) {
            if (line.startsWith('event:')) eventType = line.slice(6).trim();
            if (line.startsWith('data:')) dataLine += line.slice(5).trim();
          }
          if (dataLine) {
            try {
              onEvent(eventType, JSON.parse(dataLine));
            } catch {
              // ignore malformed frame
            }
          }
        }
      }
    } catch {
      onStatusChange?.(false);
    }
  }

  connect();

  return () => {
    stopped = true;
    controller.abort();
  };
}
