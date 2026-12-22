import { useCallback, useEffect, useState } from 'react';
import { ApiError, api, errorMessage, withQuery, type Page, type QueryParams } from './apiClient';

export interface PagedList<T> {
  items: T[];
  count: number;
  page: number;
  pageCount: number;
  loading: boolean;
  error: string | null;
  setPage: (page: number) => void;
  reload: () => void;
}

/**
 * Loads one page of a list endpoint. Changing a filter goes back to page 1.
 * Changing `revision` reloads, for lists that depend on another part of the screen.
 */
export function usePagedList<T>(
  path: string,
  params: QueryParams = {},
  pageSize = 25,
  revision = 0
): PagedList<T> {
  const query = withQuery(path, { ...params, page_size: pageSize });
  const [position, setPosition] = useState({ query, page: 1 });
  const page = position.query === query ? position.page : 1;
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{ items: T[]; count: number }>({ items: [], count: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    setLoading(true);
    api
      .get<Page<T>>(`${query}&page=${page}`)
      .then((data) => {
        if (!current) return;
        setResult({ items: data.results, count: data.count });
        setError(null);
      })
      .catch((err) => {
        if (!current) return;
        // The last page can disappear when its only row changes state.
        if (page > 1 && err instanceof ApiError && err.status === 404) setPosition({ query, page: 1 });
        else setError(errorMessage(err));
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [query, page, version, revision]);

  return {
    ...result,
    page,
    pageCount: Math.max(1, Math.ceil(result.count / pageSize)),
    loading,
    error,
    setPage: useCallback((next: number) => setPosition({ query, page: next }), [query]),
    reload: useCallback(() => setVersion((value) => value + 1), []),
  };
}
