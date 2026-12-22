import { ArrowRight } from 'lucide-react';
import heroCooperativeFinanceImage from '@/assets/images/hero-cooperative-finance.jpg';
import type { Catalog } from '@/types';

export function HeroSection({ catalog }: { catalog: Catalog }) {
  const percentages = catalog.products.map((p) => Number(p.interest_rate_pct));
  const low = Math.min(...percentages);
  const high = Math.max(...percentages);
  const rates = percentages.length === 0 ? '-' : low === high ? `${low}%` : `${low}%–${high}%`;

  return (
    <section
      id="home"
      className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
    >
      <div className="max-w-[1320px] mx-auto px-4 sm:px-8 py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center">
          <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
            Meridian Microfinance Cooperative · Regulated Regional Credit
          </p>
          <h1 className="mt-3 text-4xl lg:text-5xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.1] text-balance">
            Transparent Working Capital for Local Enterprises and Producers.
          </h1>
          <p className="mt-5 text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
            Explore fixed flat-rate loan products, read field reports from our regional
            branches, register your account, and submit a verified loan application online.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <a
              href="#apply"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              Apply for a Loan
              <ArrowRight className="h-4 w-4" />
            </a>
            <a
              href="#rates"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              View Loan Rate Cards
            </a>
          </div>

          <div className="mt-10 pt-6 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-6 text-xs">
            <div>
              <div className="font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {rates}
              </div>
              <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                Fixed flat rates per term
              </div>
            </div>
            <div>
              <div className="font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {catalog.branches.length} Branches
              </div>
              <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                Regional offices
              </div>
            </div>
            <div>
              <div className="font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                Encrypted
              </div>
              <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                KYC records &amp; 2FA
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="h-full min-h-[320px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800">
            <img
              src={heroCooperativeFinanceImage}
              alt="Meridian Microfinance Cooperative Consultation Hall"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
