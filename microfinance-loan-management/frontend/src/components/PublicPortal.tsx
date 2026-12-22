import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Calculator,
  CheckCircle2,
  ChevronRight,
  LayoutDashboard,
  Lock,
  LogOut,
  Moon,
  Shield,
  Sun,
  User,
  X,
} from 'lucide-react';
import agriCooperativeImage from '../../../src/assets/images/blog_agri_cooperative_1796880432060.jpg';
import artisanTailorImage from '../../../src/assets/images/blog_artisan_tailor_1796880432014.jpg';
import heroCooperativeFinanceImage from '../../../src/assets/images/hero_cooperative_finance_1796880431641.jpg';
import vaultEditorialImage from '../../../src/assets/images/microfinance_vault_editorial_1796878788347.jpg';
import { apiRequest } from '../services/apiClient';
import type { Branch, FlatLoanQuote, LoanProduct, UserProfile } from '../types';

interface BlogArticle {
  id: string;
  category: string;
  readTime: string;
  publishedAt: string;
  title: string;
  excerpt: string;
  image: string;
  paragraphs: string[];
}

const BLOG_ARTICLES: BlogArticle[] = [
  {
    id: 'flat-rate-transparency',
    category: 'Lending Methodology',
    readTime: '4 min read',
    publishedAt: 'December 2026',
    title: 'How Transparent Flat-Rate Schedules Eliminate Hidden Borrowing Costs',
    excerpt:
      'Every Meridian borrower receives a week-by-week principal and interest schedule prior to disbursement—no compounding penalties or surprise fees.',
    image: artisanTailorImage,
    paragraphs: [
      'Small workshop owners and neighborhood retailers need predictable weekly cash outflows. Traditional credit lines often obscure effective borrowing costs behind variable fees and compounding daily interest.',
      'At Meridian, every loan quote uses fixed flat-rate math verified to the cent: a $50,000 working-capital facility at 12% over 50 weeks generates exactly $6,000 in total interest and a fixed $1,120 weekly installment from week one through week fifty.',
      'Field Officers collect installments directly at the business premises or via mobile transfer, issuing instant digital receipts tied to an immutable audit ledger.',
    ],
  },
  {
    id: 'agri-cooperative-resilience',
    category: 'Regional Impact',
    readTime: '5 min read',
    publishedAt: 'November 2026',
    title: 'Financing Seasonal Grain Storage Across the Northern & Eastern Hubs',
    excerpt:
      'How 36-week harvest-aligned credit allows cooperative growers to hold grain until market prices stabilize rather than selling at harvest lows.',
    image: agriCooperativeImage,
    paragraphs: [
      'Across our Northern Cooperative Hub and Eastern Agri-Trade Office, independent growers historically faced liquidity pressure immediately after harvest, forcing sales at seasonal price troughs.',
      'Our Seasonal Agri-Credit 36W product pairs a 5-day grace window with flexible regional branch disbursement so cooperatives can invest in dry storage and cold-chain equipment.',
      'Over the past four quarters, borrower retention across agricultural solidarity groups reached 96.4% while compulsory member savings grew steadily alongside active loans.',
    ],
  },
  {
    id: 'encrypted-kyc-stewardship',
    category: 'Security & Governance',
    readTime: '3 min read',
    publishedAt: 'October 2026',
    title: 'Protecting Member Identity with AES-256 Encryption and Five-Role Governance',
    excerpt:
      'Inside our segregated underwriting architecture where loan origination, committee approval, and cash disbursement are strictly separated.',
    image: vaultEditorialImage,
    paragraphs: [
      'Financial inclusion requires institutional-grade privacy. Meridian encrypts sensitive member identifiers—including national ID numbers, phone records, residential addresses, and payout accounts—using AES-256-GCM before storage.',
      'Equally important is internal separation of duties: Loan Officers onboard members and submit applications, Approving Officers conduct independent credit review, Cashiers execute branch disbursements, and Field Officers record doorstep collections.',
      'Every administrative action, login verification, and compliance export is chained into a tamper-evident SHA-256 audit log.',
    ],
  },
];

interface PublicPortalProps {
  user: UserProfile | null;
  darkMode: boolean;
  onToggleDark: () => void;
  onOpenAuth: (initialMode: 'login' | 'register' | 'bootstrap') => void;
  onOpenWorkspace: () => void;
  onOpenSecurity: () => void;
  onLogout: () => void;
}

export const PublicPortal: React.FC<PublicPortalProps> = ({
  user,
  darkMode,
  onToggleDark,
  onOpenAuth,
  onOpenWorkspace,
  onOpenSecurity,
  onLogout,
}) => {
  const [products, setProducts] = useState<LoanProduct[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [activeArticle, setActiveArticle] = useState<BlogArticle | null>(null);

  // Loan calculator & application form state
  const [selectedProductId, setSelectedProductId] = useState<number>(0);
  const [selectedBranchId, setSelectedBranchId] = useState<number>(1);
  const [requestedAmount, setRequestedAmount] = useState('50000');
  const [quote, setQuote] = useState<FlatLoanQuote | null>(null);
  const [purpose, setPurpose] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [occupation, setOccupation] = useState('');
  const [monthlyIncome, setMonthlyIncome] = useState('20000');
  const [submitting, setSubmitting] = useState(false);
  const [applyFeedback, setApplyFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Logged-in user's own applications
  const [myData, setMyData] = useState<{
    member: any;
    applications: Array<any>;
    loans: Array<any>;
  } | null>(null);

  useEffect(() => {
    apiRequest<{ products: LoanProduct[]; branches: Branch[] }>('/public/catalog')
      .then((res) => {
        setProducts(res.products);
        setBranches(res.branches);
        if (res.products.length > 0) setSelectedProductId(res.products[0].id);
        if (res.branches.length > 0) setSelectedBranchId(res.branches[0].id);
      })
      .catch(() => {});
  }, []);

  const loadMyApplications = () => {
    if (!user) {
      setMyData(null);
      return;
    }
    apiRequest<{ member: any; applications: Array<any>; loans: Array<any> }>(
      '/public/my-applications'
    )
      .then(setMyData)
      .catch(() => {});
  };

  useEffect(() => {
    loadMyApplications();
  }, [user]);

  useEffect(() => {
    const prod = products.find((p) => p.id === selectedProductId);
    const amt = Number(requestedAmount);
    if (!prod || !(amt > 0)) return;
    apiRequest<{ quote: FlatLoanQuote }>('/public/quote', {
      method: 'POST',
      body: JSON.stringify({
        principalAmount: amt,
        interestRatePct: prod.interest_rate_pct,
        termWeeks: prod.term_weeks,
        processingFeePct: prod.processing_fee_pct,
      }),
    })
      .then((res) => setQuote(res.quote))
      .catch(() => {});
  }, [selectedProductId, requestedAmount, products]);

  const handleSelectRateCard = (prod: LoanProduct) => {
    setSelectedProductId(prod.id);
    const defaultAmt = Math.min(Math.max(50000, prod.min_amount), prod.max_amount);
    setRequestedAmount(String(defaultAmt));
    const el = document.getElementById('apply');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleApplyLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth('register');
      return;
    }
    setSubmitting(true);
    setApplyFeedback(null);
    try {
      const res = await apiRequest<{ applicationNumber: string; memberCode: string }>(
        '/public/apply-loan',
        {
          method: 'POST',
          body: JSON.stringify({
            productId: selectedProductId,
            branchId: selectedBranchId,
            requestedAmount: Number(requestedAmount),
            purpose,
            nationalId,
            phone,
            address,
            occupation,
            monthlyIncome: Number(monthlyIncome),
          }),
        }
      );
      setApplyFeedback({
        type: 'ok',
        text: `Application ${res.applicationNumber} submitted under member ID ${res.memberCode}. Our credit committee will review your file shortly.`,
      });
      setPurpose('');
      loadMyApplications();
    } catch (err) {
      setApplyFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to submit loan application.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const isStaff = user && user.role !== 'Borrower / Client';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* HEADER / NAVBAR */}
      <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
          {/* Left side: Logo */}
          <a
            href="#home"
            className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            <span className="h-7 w-7 rounded-md bg-teal-700 text-white flex items-center justify-center text-sm font-bold">
              M
            </span>
            <span>Meridian</span>
          </a>

          {/* Right side: Nav Links (Home, Blog, About, Services, Rates) + Auth/Profile */}
          <div className="flex items-center gap-6 sm:gap-8">
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
              <a
                href="#home"
                className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Home
              </a>
              <a
                href="#blog"
                className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Blog
              </a>
              <a
                href="#about"
                className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                About
              </a>
              <a
                href="#services"
                className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Services
              </a>
              <a
                href="#rates"
                className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Loan Rates
              </a>
            </nav>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onToggleDark}
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                aria-label="Toggle theme"
              >
                {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              {!user ? (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register')}
                    className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                  >
                    Registration
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('login')}
                    className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                  >
                    Sign In
                  </button>
                </>
              ) : (
                <div className="relative flex items-center gap-2">
                  {isStaff && (
                    <button
                      type="button"
                      onClick={onOpenWorkspace}
                      className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium whitespace-nowrap shrink-0"
                    >
                      <LayoutDashboard className="h-3.5 w-3.5" />
                      Workspace
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setProfileMenuOpen((v) => !v)}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    <User className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                    <span>Profile</span>
                  </button>

                  {profileMenuOpen && (
                    <div className="absolute right-0 top-12 w-64 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg p-3 z-50 text-xs space-y-2">
                      <div className="pb-2 border-b border-slate-100 dark:border-slate-800">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {user.fullName}
                        </div>
                        <div className="text-slate-500 truncate">{user.email}</div>
                        <div className="text-teal-700 dark:text-teal-400 font-medium mt-0.5">
                          {user.role}
                        </div>
                      </div>

                      {isStaff && (
                        <button
                          type="button"
                          onClick={() => {
                            setProfileMenuOpen(false);
                            onOpenWorkspace();
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left font-medium"
                        >
                          <LayoutDashboard className="h-3.5 w-3.5" />
                          Open Operations Dashboard
                        </button>
                      )}

                      <a
                        href="#apply"
                        onClick={() => setProfileMenuOpen(false)}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left font-medium"
                      >
                        <Calculator className="h-3.5 w-3.5" />
                        Apply for Loan / My Status
                      </a>

                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onOpenSecurity();
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left font-medium"
                      >
                        <Shield className="h-3.5 w-3.5" />
                        2FA Security &amp; Sessions
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onLogout();
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 dark:text-red-400 text-left font-medium"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Sign Out
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* HERO SECTION */}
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
              Explore fixed flat-rate loan products, read field reports from our three regional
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
                  9.0%–12.0%
                </div>
                <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                  Fixed flat annual rates
                </div>
              </div>
              <div>
                <div className="font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  3 Branches
                </div>
                <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                  Metro, North &amp; East hubs
                </div>
              </div>
              <div>
                <div className="font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  AES-256
                </div>
                <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                  Encrypted KYC &amp; 2FA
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

      {/* MAIN SECTION */}
      <main className="flex-1">
        {/* DIV 1: ABOUT THE COMPANY */}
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
                  All borrower KYC records are protected with AES-256-GCM encryption, authenticator
                  two-factor verification, and SHA-256 hash-chained audit logs for statutory review.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* DIV 2: COMPANY SERVICES */}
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

        {/* DIV 3: LOAN RATE CARDS */}
        <section
          id="rates"
          className="max-w-[1320px] mx-auto px-4 sm:px-8 py-16 border-b border-slate-200 dark:border-slate-800"
        >
          <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
                03. Loan Rate Cards
              </p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                Published Flat-Rate Credit Schedules
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select any loan tier to pre-fill the application calculator below.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
            {products.map((p) => {
              const samplePrincipal = Math.min(Math.max(50000, p.min_amount), p.max_amount);
              const sampleInterest = (samplePrincipal * p.interest_rate_pct) / 100;
              const sampleWeekly = Math.round(((samplePrincipal + sampleInterest) / p.term_weeks) * 100) / 100;

              return (
                <div
                  key={p.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      {p.code} · {p.term_weeks} Weeks
                    </div>
                    <h3 className="mt-1.5 text-lg font-semibold text-slate-900 dark:text-slate-100">
                      {p.name}
                    </h3>
                    <div className="mt-4 flex items-baseline gap-1.5">
                      <span className="text-3xl font-semibold font-mono tabular-nums text-teal-700 dark:text-teal-400">
                        {p.interest_rate_pct}%
                      </span>
                      <span className="text-xs text-slate-500">flat rate / term</span>
                    </div>

                    <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Loan Range</span>
                        <span className="font-mono tabular-nums font-medium">
                          ${p.min_amount.toLocaleString()} – ${p.max_amount.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Origination Fee</span>
                        <span className="font-mono tabular-nums">{p.processing_fee_pct}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Grace Window</span>
                        <span className="font-mono tabular-nums">{p.grace_days} days</span>
                      </div>
                      <div className="flex justify-between pt-1 text-slate-800 dark:text-slate-200">
                        <span>Example (${samplePrincipal.toLocaleString()})</span>
                        <span className="font-mono tabular-nums font-semibold">
                          ${sampleWeekly.toLocaleString()}/wk
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSelectRateCard(p)}
                    className="mt-6 w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-teal-700 hover:text-white hover:border-teal-700 text-xs font-medium transition-colors whitespace-nowrap"
                  >
                    Apply with {p.code}
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* BLOG SECTION */}
        <section
          id="blog"
          className="max-w-[1320px] mx-auto px-4 sm:px-8 py-16 border-b border-slate-200 dark:border-slate-800"
        >
          <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
                04. Company Journal &amp; Field Stories
              </p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                Inside Meridian Operations
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Read how our lending model, agricultural cooperatives, and security controls work.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {BLOG_ARTICLES.map((post) => (
              <article
                key={post.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[4/3] bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <img
                      src={post.image}
                      alt={post.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-6">
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>{post.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{post.publishedAt}</span>
                      <span aria-hidden="true">·</span>
                      <span>{post.readTime}</span>
                    </div>
                    <h3 className="mt-2.5 text-lg font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                      {post.title}
                    </h3>
                    <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {post.excerpt}
                    </p>
                  </div>
                </div>
                <div className="px-6 pb-6">
                  <button
                    type="button"
                    onClick={() => setActiveArticle(post)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap"
                  >
                    Read Full Story
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* APPLY FOR LOAN SECTION */}
        <section id="apply" className="max-w-[1320px] mx-auto px-4 sm:px-8 py-16">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
            <div className="xl:col-span-5">
              <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
                05. Borrower Loan Application
              </p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
                Apply Online After Registering Your Account
              </h2>
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Register as a Borrower or staff member, preview your exact weekly installment, and
                submit your loan request directly to our credit committee.
              </p>

              {quote && (
                <div className="mt-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
                  <div className="text-xs font-medium text-slate-500">
                    Calculated Flat-Rate Schedule Preview
                  </div>
                  <div className="grid grid-cols-2 gap-4 text-xs">
                    <div>
                      <div className="text-slate-500">Principal</div>
                      <div className="text-base font-mono font-semibold tabular-nums mt-0.5">
                        ${quote.principalAmount.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Total Interest ({quote.interestRatePct}%)</div>
                      <div className="text-base font-mono font-semibold tabular-nums mt-0.5">
                        ${quote.interestAmount.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Total Payable</div>
                      <div className="text-base font-mono font-semibold tabular-nums mt-0.5">
                        ${quote.totalPayable.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Weekly ({quote.termWeeks} weeks)</div>
                      <div className="text-base font-mono font-semibold tabular-nums text-teal-700 dark:text-teal-400 mt-0.5">
                        ${quote.weeklyInstallment.toLocaleString()}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8">
              {!user ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    <Lock className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                    Registration Required to Submit a Loan Application
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    Create a Borrower account (or sign in with an existing account) so we can
                    protect your KYC identity with AES-256 encryption and track your application
                    status in real time.
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => onOpenAuth('register')}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium whitespace-nowrap"
                    >
                      Register to Apply
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenAuth('login')}
                      className="px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      Already Registered? Sign In
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleApplyLoan} className="space-y-4 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Submit Loan Application
                      </div>
                      <div className="text-xs text-slate-500">
                        Applicant: {user.fullName} ({user.email})
                      </div>
                    </div>
                  </div>

                  {applyFeedback && (
                    <div
                      className={`rounded-lg border px-4 py-3 text-xs flex items-start gap-2 ${
                        applyFeedback.type === 'ok'
                          ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
                          : 'border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300'
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{applyFeedback.text}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium mb-1">Loan Product</label>
                      <select
                        value={selectedProductId}
                        onChange={(e) => setSelectedProductId(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                      >
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.interest_rate_pct}% / {p.term_weeks}w)
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Servicing Branch</label>
                      <select
                        value={selectedBranchId}
                        onChange={(e) => setSelectedBranchId(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                      >
                        {branches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">
                        Requested Principal ($)
                      </label>
                      <input
                        type="number"
                        required
                        min="1000"
                        value={requestedAmount}
                        onChange={(e) => setRequestedAmount(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
                      />
                    </div>
                  </div>

                  {!myData?.member && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <div>
                        <label className="block text-xs font-medium mb-1">
                          National ID (AES-256 Encrypted)
                        </label>
                        <input
                          required
                          value={nationalId}
                          onChange={(e) => setNationalId(e.target.value)}
                          placeholder="NID-4091827"
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">
                          Phone Number (AES-256 Encrypted)
                        </label>
                        <input
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+1-555-0192"
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">
                          Business / Home Address
                        </label>
                        <input
                          required
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          placeholder="28 Commerce Row"
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium mb-1">Occupation</label>
                          <input
                            required
                            value={occupation}
                            onChange={(e) => setOccupation(e.target.value)}
                            placeholder="Retail Trade"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium mb-1">Monthly Income</label>
                          <input
                            type="number"
                            required
                            value={monthlyIncome}
                            onChange={(e) => setMonthlyIncome(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium mb-1">Purpose of Loan</label>
                    <input
                      required
                      value={purpose}
                      onChange={(e) => setPurpose(e.target.value)}
                      placeholder="e.g. Purchase commercial sewing equipment & fabric stock"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium disabled:opacity-60 whitespace-nowrap"
                  >
                    {submitting ? 'Submitting Application...' : 'Submit Loan Application'}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </form>
              )}

              {/* User's Submitted Applications */}
              {user && myData && myData.applications.length > 0 && (
                <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
                    Your Submitted Loan Applications
                  </h3>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg text-xs">
                    {myData.applications.map((app) => (
                      <div
                        key={app.id}
                        className="px-4 py-3 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-mono font-medium text-slate-900 dark:text-slate-100">
                            {app.application_number} · {app.product_name}
                          </div>
                          <div className="text-slate-500">
                            {app.purpose} · {app.branch_name}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-mono font-semibold tabular-nums">
                            ${Number(app.requested_amount).toLocaleString()}
                          </div>
                          <div
                            className={`font-medium ${
                              app.status === 'APPROVED'
                                ? 'text-emerald-600'
                                : app.status === 'REJECTED'
                                  ? 'text-red-600'
                                  : 'text-amber-600'
                            }`}
                          >
                            {app.status.replace(/_/g, ' ')}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* 3-COLUMN FOOTER */}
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
          <span>Regulated Community Lending · AES-256 Encrypted Client Registry</span>
        </div>
      </footer>

      {/* BLOG ARTICLE READER MODAL */}
      {activeArticle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4">
          <div className="w-full max-w-2xl max-h-[88vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="aspect-[16/9] bg-slate-100 dark:bg-slate-800 relative">
              <img
                src={activeArticle.image}
                alt={activeArticle.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setActiveArticle(null)}
                className="absolute top-4 right-4 p-2 rounded-lg bg-slate-950/70 text-white hover:bg-slate-950"
                aria-label="Close article"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-6 sm:p-8 space-y-4">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>{activeArticle.category}</span>
                <span aria-hidden="true">·</span>
                <span>{activeArticle.publishedAt}</span>
                <span aria-hidden="true">·</span>
                <span>{activeArticle.readTime}</span>
              </div>
              <h2 className="text-2xl font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                {activeArticle.title}
              </h2>
              <div className="space-y-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed pt-2">
                {activeArticle.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => setActiveArticle(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                >
                  Close Article
                </button>
                <a
                  href="#apply"
                  onClick={() => setActiveArticle(null)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium"
                >
                  Apply for a Loan
                  <ArrowRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
