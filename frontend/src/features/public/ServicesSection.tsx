
export function ServicesSection() {
  return (
    <section
      id="services"
      className="max-w-[1320px] mx-auto px-4 sm:px-8 py-16 border-b border-slate-200 dark:border-slate-800"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
        <div>
          <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
            02. Company Services
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            End-to-End Credit &amp; Portfolio Services
          </h2>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
          Designed for small enterprises requiring clear weekly installments and reliable branch
          support.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
        <div className="md:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7">
          <div className="text-xs font-mono text-slate-400">01</div>
          <h3 className="mt-2 text-xl font-semibold text-slate-900 dark:text-slate-100">
            Micro-Enterprise &amp; Solidarity Group Lending
          </h3>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Facilities from $5,000 to $300,000 for machinery, inventory restocking, and
            cooperative storage, backed by exact flat-rate schedules with zero hidden fees.
          </p>
          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-6 text-xs text-slate-500 dark:text-slate-400">
            <span>25 to 52 week terms</span>
            <span>·</span>
            <span>48-hour credit committee turnaround</span>
            <span>·</span>
            <span>Automated approval alerts</span>
          </div>
        </div>

        <div className="md:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7">
          <div className="text-xs font-mono text-slate-400">02</div>
          <h3 className="mt-2 text-xl font-semibold text-slate-900 dark:text-slate-100">
            Doorstep Field Officer Collections
          </h3>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Dedicated Field Officers collect weekly installments at your stall or workshop via
            cash or mobile transfer with instant receipt confirmation.
          </p>
        </div>

        <div className="md:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7">
          <div className="text-xs font-mono text-slate-400">03</div>
          <h3 className="mt-2 text-xl font-semibold text-slate-900 dark:text-slate-100">
            Member Savings &amp; Branch Cash Drawers
          </h3>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Compulsory member savings balances linked directly to each borrower profile and
            reconciled daily across our three regional branch vaults.
          </p>
        </div>

        <div className="md:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7">
          <div className="text-xs font-mono text-slate-400">04</div>
          <h3 className="mt-2 text-xl font-semibold text-slate-900 dark:text-slate-100">
            Real-Time Financial Statements &amp; Regulatory Reporting
          </h3>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Automated general ledger postings produce live income statements, balance sheets,
            and exportable PDF compliance reports for auditors and cooperative members.
          </p>
        </div>
      </div>
    </section>
  );
}
