import { useEffect, useState } from 'react';
import { Play } from 'lucide-react';
import { Button } from '@/components/form';
import { Notice } from '@/components/Notice';
import { api, errorMessage } from '@/lib/apiClient';

interface OpenApiSpec {
  paths: Record<string, Record<string, { description?: string; operationId?: string }>>;
}

const METHODS = ['get', 'post', 'put', 'patch', 'delete'];

export function ApiDocsView() {
  const [spec, setSpec] = useState<OpenApiSpec | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [testPath, setTestPath] = useState<string | null>(null);
  const [output, setOutput] = useState('');

  useEffect(() => {
    api
      .get<OpenApiSpec>('/api/schema/', { format: 'json' })
      .then(setSpec)
      .catch((err) => setError(errorMessage(err)));
  }, []);

  const tryEndpoint = async (path: string) => {
    setTestPath(path);
    setOutput('Loading...');
    try {
      setOutput(JSON.stringify(await api.get<unknown>(path), null, 2));
    } catch (err) {
      setOutput(errorMessage(err));
    }
  };

  const endpoints = Object.entries(spec?.paths ?? {}).flatMap(([path, methods]) =>
    METHODS.filter((method) => methods[method]).map((method) => ({ path, method, ...methods[method] }))
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">API Documentation</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Generated from the Django API. “Try” runs a GET request with your own access.
        </p>
      </div>

      {error && <Notice type="err">{error}</Notice>}
      {!spec && !error && <p className="text-xs text-slate-500">Loading...</p>}

      {spec && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
            {endpoints.map(({ path, method, description, operationId }) => (
              <div key={`${method}-${path}`} className="px-5 py-3.5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5 font-mono text-xs">
                    <span className="font-semibold uppercase text-teal-700 dark:text-teal-400 w-12 shrink-0">
                      {method}
                    </span>
                    <span className="text-slate-900 dark:text-slate-100 truncate">{path}</span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{description || operationId}</p>
                </div>
                {method === 'get' && !path.includes('{') && (
                  <Button variant="secondary" onClick={() => tryEndpoint(path)} size="sm">
                    <Play className="h-3 w-3" />
                    Try
                  </Button>
                )}
              </div>
            ))}
          </div>

          <div className="xl:col-span-5 xl:sticky xl:top-6 rounded-xl border border-slate-800 bg-slate-950 text-slate-100 p-5">
            <div className="pb-3 border-b border-slate-800 font-mono text-xs text-teal-300 truncate">
              {testPath ? `GET ${testPath}` : 'Response'}
            </div>
            <pre className="mt-4 text-[11px] leading-relaxed overflow-auto max-h-[540px] text-slate-200">
              {output || 'Click "Try" on any GET endpoint to see its response.'}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
