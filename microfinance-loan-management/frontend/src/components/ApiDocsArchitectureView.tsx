import React, { useEffect, useState } from 'react';
import { Play } from 'lucide-react';
import { apiRequest } from '../services/apiClient';

interface OpenApiSpec {
  info: { title: string; version: string; description: string };
  servers: Array<{ url: string; description: string }>;
  paths: Record<string, Record<string, { tags?: string[]; summary?: string }>>;
}

export const ApiDocsArchitectureView: React.FC = () => {
  const [tab, setTab] = useState<'openapi' | 'backend' | 'frontend'>('openapi');
  const [spec, setSpec] = useState<OpenApiSpec | null>(null);
  const [testPath, setTestPath] = useState('/analytics/dashboard');
  const [testOutput, setTestOutput] = useState<string>('');
  const [running, setRunning] = useState(false);

  const [files, setFiles] = useState<Array<{ path: string; size: number }>>([]);
  const [selectedFile, setSelectedFile] = useState<string>('config/settings/base.py');
  const [fileContent, setFileContent] = useState<string>('');

  useEffect(() => {
    apiRequest<OpenApiSpec>('/docs/openapi.json').then(setSpec).catch(() => {});
  }, []);

  useEffect(() => {
    if (tab === 'openapi') return;
    const scope = tab === 'frontend' ? 'frontend' : 'backend';
    apiRequest<{ files: Array<{ path: string; size: number }> }>(
      `/architecture/files?scope=${scope}`
    )
      .then((res) => {
        setFiles(res.files);
        if (res.files.length > 0) {
          const defaultFile =
            scope === 'backend'
              ? res.files.find((f) => f.path === 'config/settings/base.py')?.path || res.files[0].path
              : res.files.find((f) => f.path === 'vite.config.js')?.path || res.files[0].path;
          setSelectedFile(defaultFile);
        }
      })
      .catch(() => {});
  }, [tab]);

  useEffect(() => {
    if (tab === 'openapi' || !selectedFile) return;
    const scope = tab === 'frontend' ? 'frontend' : 'backend';
    apiRequest<{ content: string }>(
      `/architecture/file?scope=${scope}&path=${encodeURIComponent(selectedFile)}`
    )
      .then((res) => setFileContent(res.content))
      .catch(() => setFileContent(''));
  }, [tab, selectedFile]);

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

  const folderTitle =
    tab === 'frontend' ? 'microfinance-loan-management/' : 'microfinance_backend/';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
            API Documentation &amp; Separated Project Architecture
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Interactive OpenAPI 3.1 explorer plus separated microfinance_backend/ and
            microfinance-loan-management/ codebases
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          <button
            type="button"
            onClick={() => setTab('openapi')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
              tab === 'openapi'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            REST API Explorer
          </button>
          <button
            type="button"
            onClick={() => setTab('backend')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
              tab === 'backend'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Backend (Django + MySQL)
          </button>
          <button
            type="button"
            onClick={() => setTab('frontend')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
              tab === 'frontend'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Frontend (React + Vite)
          </button>
        </div>
      </div>

      {tab === 'openapi' && spec && (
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

      {tab !== 'openapi' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100">
              {folderTitle} ({files.length} files)
            </div>
            <div className="max-h-[540px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {files.map((f) => (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => setSelectedFile(f.path)}
                  className={`w-full text-left px-4 py-2 text-xs font-mono flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                    selectedFile === f.path
                      ? 'bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 font-medium'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span className="truncate">{f.path}</span>
                  <span className="text-[10px] text-slate-400 shrink-0 ml-2">{f.size}B</span>
                </button>
              ))}
            </div>
          </div>

          <div className="xl:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 p-5">
            <div className="pb-3 border-b border-slate-800 font-mono text-xs text-teal-300">
              {folderTitle}
              {selectedFile}
            </div>
            <pre className="mt-4 text-xs leading-relaxed overflow-auto max-h-[520px] text-slate-200">
              {fileContent}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
