import { useCallback, useEffect, useRef, useState } from 'react';
import { getIfChanged } from '@/lib/apiClient';
import type { PortfolioAnalytics } from '@/types';

const POLL_INTERVAL_MS = 15_000;

/** Dashboard figures, polled while the tab is visible. Unchanged data costs the server an empty 304. */
export function usePortfolioAnalytics(enabled: boolean) {
  const [data, setData] = useState<PortfolioAnalytics | null>(null);
  const [loading, setLoading] = useState(false);
  const [live, setLive] = useState(false);
  const etag = useRef<string | null>(null);
  // Bumped on sign-out, so a late reply cannot show one user's figures to the next.
  const generation = useRef(0);

  const refresh = useCallback(async () => {
    const started = generation.current;
    setLoading(true);
    try {
      const result = await getIfChanged<PortfolioAnalytics>('/reports/analytics/', etag.current);
      if (started !== generation.current) return;
      if (result.data) setData(result.data);
      etag.current = result.etag;
      setLive(true);
    } catch {
      if (started === generation.current) setLive(false);
    } finally {
      if (started === generation.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void refresh();
    const refreshIfVisible = () => {
      if (!document.hidden) void refresh();
    };
    const timer = setInterval(refreshIfVisible, POLL_INTERVAL_MS);
    document.addEventListener('visibilitychange', refreshIfVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshIfVisible);
      generation.current += 1;
      etag.current = null;
      setData(null);
      setLive(false);
      setLoading(false);
    };
  }, [enabled, refresh]);

  return { data, loading, live, refresh };
}
