import React, { useEffect, useState } from 'react';
import { Play } from 'lucide-react';
import { apiRequest } from '@/lib/apiClient';

interface OpenApiSpec {
  info: { title: string; version: string; description: string };
  servers: Array<{ url: string; description: string }>;
  paths: Record<string, Record<string, { tags?: string[]; summary?: string }>>;
}

export const ApiDocsView: React.FC = () => {
  const [spec, setSpec] = useState<OpenApiSpec | null>(null);
  const [testPath, setTestPath] = useState('/analytics/dashboard');
  const [testOutput, setTestOutput] = useState<string>('');
  const [running, setRunning] = useState(false);

  useEffect(() => {
    apiRequest<OpenApiSpec>('/docs/openapi.json').then(setSpec).catch(() => {});
  }, []);

  const handleRunLiveGet = async (endpointPath: string) => {
    setTestPath(endpointPath);
    setRunning(true);
    try {
      const result = await apiRequest<unknown>(endpointPath);
      setTestOutput(JSON.stringify(result, null, 2));
    } catch (err) {
      setTestOutput(
        JSON.stringify({ error: err instanceof Error ? err.message : 'Request error' }, null, 2)
      );
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
            API Documentation
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Interactive OpenAPI 3.1 explorer
          </p>
        </div>
      </div>

      {spec && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
            {Object.entries(spec.paths).map(([pathKey, methods]) =>
              Object.entries(methods).map(([method, meta]) => {
                const isGet =
                  method.toLowerCase() === 'get' &&
                  !pathKey.includes('{') &&
                  !pathKey.includes('stream');
                return (
                  <div
                    key={`${method}-${pathKey}`}
                    className="px-5 py-3.5 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-xs font-semibold uppercase text-teal-700 dark:text-teal-400 w-12 shrink-0">
                          {method}
                        </span>
                        <span className="font-mono text-xs text-slate-900 dark:text-slate-100 truncate">
                          /api/v1{pathKey}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {meta.summary}
                      </p>
                    </div>
                    {isGet && (
                      <button
                        type="button"
                        onClick={() => handleRunLiveGet(pathKey)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                      >
                        <Play className="h-3 w-3" />
                        Try
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 p-5 flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="font-mono text-xs text-teal-300">GET /api/v1{testPath}</div>
              <span className="text-[11px] text-slate-400">
                {running ? 'Executing...' : 'Live Bearer Session'}
              </span>
            </div>
            <pre className="mt-4 text-[11px] leading-relaxed overflow-auto max-h-[540px] text-slate-200">
              {testOutput || 'Click "Try" on any GET endpoint to inspect live JSON response.'}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
