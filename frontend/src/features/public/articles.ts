import agriCooperativeImage from '@/assets/images/agri-cooperative.jpg';
import artisanTailorImage from '@/assets/images/artisan-tailor.jpg';
import vaultEditorialImage from '@/assets/images/vault-editorial.jpg';

export interface BlogArticle {
  id: string;
  category: string;
  readTime: string;
  publishedAt: string;
  title: string;
  excerpt: string;
  image: string;
  paragraphs: string[];
}

export const BLOG_ARTICLES: BlogArticle[] = [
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
    title: 'Protecting Member Identity with Encryption and Five-Role Governance',
    excerpt:
      'Inside our segregated underwriting architecture where loan origination, committee approval, and cash disbursement are strictly separated.',
    image: vaultEditorialImage,
    paragraphs: [
      'Financial inclusion requires institutional-grade privacy. Meridian encrypts sensitive member identifiers—including national ID numbers, phone records, residential addresses, and payout accounts—before storage.',
      'Equally important is internal separation of duties: Loan Officers onboard members and submit applications, Approving Officers conduct independent credit review, Cashiers execute branch disbursements, and Field Officers record doorstep collections.',
      'Every administrative action, login verification, and compliance export is chained into a tamper-evident audit log.',
    ],
  },
];
