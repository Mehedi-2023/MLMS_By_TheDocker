import { Building2 } from 'lucide-react';

export function PortalFooter() {
  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-8 py-12 grid grid-cols-1 md:grid-cols-3 gap-10">
        {/* Column 1: Company Logo and Address */}
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2.5 font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            <span className="h-7 w-7 rounded-md bg-teal-700 text-white flex items-center justify-center text-sm font-bold">
              M
            </span>
            <span>Meridian Microfinance</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            142 Market Street, Suite 400, Central Metro District
            <br />
            Northern Hub: 88 Civic Plaza · East Basin: 215 Harvest Way
            <br />
            support@meridian-mlms.example · +1 (555) 234-8900
          </p>
        </div>

        {/* Column 2: Repeated Navbar Links */}
        <div>
          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Navigation
          </div>
          <ul className="grid grid-cols-2 gap-y-2 gap-x-6 text-xs text-slate-600 dark:text-slate-400">
            <li>
              <a href="#home" className="hover:text-slate-900 dark:hover:text-white">
                Home
              </a>
            </li>
            <li>
              <a href="#blog" className="hover:text-slate-900 dark:hover:text-white">
                Blog
              </a>
            </li>
            <li>
              <a href="#about" className="hover:text-slate-900 dark:hover:text-white">
                About
              </a>
            </li>
            <li>
              <a href="#services" className="hover:text-slate-900 dark:hover:text-white">
                Services
              </a>
            </li>
            <li>
              <a href="#rates" className="hover:text-slate-900 dark:hover:text-white">
                Loan Rates
              </a>
            </li>
            <li>
              <a href="#apply" className="hover:text-slate-900 dark:hover:text-white">
                Apply for Loan
              </a>
            </li>
          </ul>
        </div>

        {/* Column 3: Social Media Logos */}
        <div>
          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Connect with Meridian
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Follow quarterly cooperative disclosures, agricultural credit reports, and branch
            notices.
          </p>
          <div className="flex items-center gap-3">
            <a
              href="#blog"
              aria-label="LinkedIn"
              className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-teal-700 hover:text-teal-700 transition-colors"
            >
              <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z" />
              </svg>
            </a>
            <a
              href="#blog"
              aria-label="X"
              className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-teal-700 hover:text-teal-700 transition-colors"
            >
              <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
            </a>
            <a
              href="#blog"
              aria-label="Facebook"
              className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-teal-700 hover:text-teal-700 transition-colors"
            >
              <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 2.04c-5.5 0-10 4.49-10 10.02 0 5 3.66 9.15 8.44 9.9v-7H7.9v-2.9h2.54V9.85c0-2.51 1.49-3.89 3.78-3.89 1.09 0 2.23.19 2.23.19v2.47h-1.26c-1.24 0-1.63.77-1.63 1.56v1.88h2.78l-.45 2.9h-2.33v7a10 10 0 0 0 8.44-9.9c0-5.53-4.5-10.02-10-10.02Z" />
              </svg>
            </a>
            <a
              href="#blog"
              aria-label="YouTube"
              className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-teal-700 hover:text-teal-700 transition-colors"
            >
              <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.38.55A3.02 3.02 0 0 0 .5 6.19 31.6 31.6 0 0 0 0 12a31.6 31.6 0 0 0 .5 5.81 3.02 3.02 0 0 0 2.12 2.14c1.88.55 9.38.55 9.38.55s7.5 0 9.38-.55a3.02 3.02 0 0 0 2.12-2.14A31.6 31.6 0 0 0 24 12a31.6 31.6 0 0 0-.5-5.81ZM9.54 15.57V8.43L15.82 12l-6.28 3.57Z" />
              </svg>
            </a>
            <a
              href="#about"
              aria-label="Branches"
              className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-teal-700 hover:text-teal-700 transition-colors"
            >
              <Building2 className="h-4 w-4" />
            </a>
          </div>
        </div>
      </div>
      <div className="border-t border-slate-100 dark:border-slate-800 py-4 px-4 sm:px-8 max-w-[1320px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>© {new Date().getFullYear()} Meridian Microfinance Cooperative</span>
        <span>Regulated Community Lending · Encrypted Client Registry</span>
      </div>
    </footer>
  );
}
