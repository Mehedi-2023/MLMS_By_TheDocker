import type { ReactNode } from 'react';
import { ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
import vaultEditorialImage from '@/assets/images/vault-editorial.jpg';
import { Notice } from '@/components/Notice';

interface AuthLayoutProps {
  /** Text over the picture. */
  area: string;
  headline: string;
  points: [string, string];
  title: string;
  subtitle: string;
  /** Shown beside the title. */
  actions?: ReactNode;
  notice?: string | null;
  onCancel: () => void;
  children: ReactNode;
}

/** Page frame shared by the customer and the admin sign-in pages. */
export function AuthLayout(props: AuthLayoutProps) {
  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-slate-50 dark:bg-slate-950">
      <div className="relative lg:col-span-5 min-h-[280px] lg:min-h-screen overflow-hidden bg-slate-900">
        <img src={vaultEditorialImage} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-slate-950/30" />
        <div className="relative z-10 flex h-full flex-col justify-between p-8 lg:p-12 text-white">
          <div>
            <button
              type="button"
              onClick={props.onCancel}
              className="mb-6 inline-flex items-center gap-2 text-xs font-medium text-slate-200 hover:text-white transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Meridian Website
            </button>
            <p className="text-xs font-medium tracking-wider text-teal-300">{props.area}</p>
            <h1 className="mt-3 text-3xl lg:text-4xl font-semibold tracking-tight leading-tight text-balance">
              {props.headline}
            </h1>
          </div>
          <div className="space-y-4 border-t border-white/15 pt-6 text-sm text-slate-200">
            <div className="flex items-start gap-3">
              <ShieldCheck className="h-4 w-4 text-teal-300 shrink-0 mt-0.5" />
              <p>{props.points[0]}</p>
            </div>
            <div className="flex items-start gap-3">
              <Lock className="h-4 w-4 text-teal-300 shrink-0 mt-0.5" />
              <p>{props.points[1]}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">{props.title}</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{props.subtitle}</p>
            </div>
            {props.actions}
          </div>
          {props.notice && (
            <div className="mt-5">
              <Notice type="warn">{props.notice}</Notice>
            </div>
          )}
          {props.children}
        </div>
      </div>
    </div>
  );
}
