
export function AboutSection() {
  return (
    <section
      id="about"
      className="max-w-[1320px] mx-auto px-4 sm:px-8 py-16 border-b border-slate-200 dark:border-slate-800"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-5">
          <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
            01. About the Company
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
            Community Credit Built on Auditable Accountability.
          </h2>
          <p className="mt-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Meridian Microfinance Cooperative operates across three regional offices to provide
            artisans, market vendors, and smallholder agricultural cooperatives with transparent
            working capital and doorstep repayment servicing.
          </p>
        </div>

        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Five-Role Institutional Governance
            </div>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Applications are originated by Loan Officers, underwritten independently by
              Approving Officers, disbursed by Cashiers, and serviced weekly by Field Officers
              under Administrator oversight.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Cryptographic Privacy &amp; Compliance
            </div>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Borrower KYC records are stored encrypted. Staff sign in with two-factor verification, and hash-chained audit logs support statutory review.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
