import { calculateFlatLoanQuote, generateRepaymentSchedule } from './calculations.ts';
import { encryptField, maskIdentifier } from './crypto.ts';
import { db } from './db.ts';

export function ensureBaseConfiguration(): void {
  const now = new Date().toISOString();

  const branchCount = (db.prepare('SELECT COUNT(*) as c FROM branches').get() as { c: number }).c;
  if (branchCount === 0) {
    const insertBranch = db.prepare(
      `INSERT INTO branches (code, name, region, address, cash_drawer_balance, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    insertBranch.run('BR-HQ-01', 'Central Metro Branch', 'Metro Core', '142 Market Street, Suite 400', 485000, now);
    insertBranch.run('BR-NTH-02', 'Northern Cooperative Hub', 'North Valley', '88 Civic Plaza, North District', 290000, now);
    insertBranch.run('BR-EST-03', 'Eastern Agri-Trade Office', 'East Basin', '215 Harvest Way, East Sector', 215000, now);
  }

  const productCount = (db.prepare('SELECT COUNT(*) as c FROM loan_products').get() as { c: number }).c;
  if (productCount === 0) {
    const insertProd = db.prepare(
      `INSERT INTO loan_products (
        code, name, interest_method, interest_rate_pct, term_weeks,
        min_amount, max_amount, processing_fee_pct, grace_days, is_active, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insertProd.run('LP-MICRO-50', 'Micro-Enterprise 50W', 'FLAT', 12.0, 50, 5000, 150000, 1.5, 3, 1, now);
    insertProd.run('LP-AGRI-36', 'Seasonal Agri-Credit 36W', 'FLAT', 10.5, 36, 10000, 200000, 1.0, 5, 1, now);
    insertProd.run('LP-WORK-25', 'Working Capital Express 25W', 'FLAT', 9.0, 25, 5000, 75000, 1.25, 2, 1, now);
    insertProd.run('LP-GROUP-52', 'Solidarity Group Growth 52W', 'FLAT', 11.5, 52, 15000, 300000, 1.5, 3, 1, now);
  }

  const ruleCount = (db.prepare('SELECT COUNT(*) as c FROM alert_rules').get() as { c: number }).c;
  if (ruleCount === 0) {
    const insertRule = db.prepare(
      `INSERT INTO alert_rules (rule_code, name, trigger_event, recipient_role, threshold_value, is_enabled, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    insertRule.run('OVERDUE_REPAYMENT', 'Overdue Installment Reminder', 'INSTALLMENT_OVERDUE_DAYS', 'Field Officer', 3, 1, now);
    insertRule.run('LARGE_DISBURSEMENT', 'High-Value Disbursement Notice', 'LOAN_DISBURSED_AMOUNT', 'Administrator', 50000, 1, now);
    insertRule.run('LOAN_APPROVED', 'Credit Approval Notification', 'LOAN_APPLICATION_APPROVED', 'Cashier / Collection Staff', 0, 1, now);
    insertRule.run('FAILED_LOGIN_SPIKE', 'Security Failed Login Alert', 'AUTH_FAILED_ATTEMPTS', 'Administrator', 3, 1, now);
    insertRule.run('ADMIN_ROLE_CHANGE', 'RBAC Privilege & Role Audit Alert', 'USER_ROLE_MODIFIED', 'Administrator', 0, 1, now);
  }
}

export function seedSamplePortfolio(adminUserId: number): void {
  const existingMembers = (db.prepare('SELECT COUNT(*) as c FROM members').get() as { c: number }).c;
  if (existingMembers > 0) return;

  const branches = db.prepare('SELECT id, code FROM branches ORDER BY id ASC').all() as Array<{
    id: number;
    code: string;
  }>;
  const products = db.prepare('SELECT * FROM loan_products ORDER BY id ASC').all() as Array<{
    id: number;
    code: string;
    interest_rate_pct: number;
    term_weeks: number;
    processing_fee_pct: number;
  }>;

  if (branches.length === 0 || products.length === 0) return;

  const memberSeeds = [
    { name: 'Amara Okafor', nid: 'NID-88412094', phone: '+1-555-0142', addr: '41 Acacia Lane, Metro Core', bank: 'ACCT-4402-9811', email: 'amara.okafor@example.com', occ: 'Tailoring & Apparel', income: 18500, branchIdx: 0, savings: 6400 },
    { name: 'Mateo Mendoza', nid: 'NID-77193022', phone: '+1-555-0188', addr: '19 Riverbend Rd, North Valley', bank: 'ACCT-9012-3310', email: 'mateo.mendoza@example.com', occ: 'Produce Wholesale', income: 24000, branchIdx: 1, savings: 9200 },
    { name: 'Fatima Al-Mansoor', nid: 'NID-66320184', phone: '+1-555-0165', addr: '72 Cedar Ave, Metro Core', bank: 'ACCT-2219-6704', email: 'fatima.almansoor@example.com', occ: 'Artisanal Bakery', income: 21500, branchIdx: 0, savings: 7800 },
    { name: 'Samuel Boateng', nid: 'NID-55209411', phone: '+1-555-0191', addr: '104 Mill Rd, East Basin', bank: 'ACCT-7780-1192', email: 'samuel.boateng@example.com', occ: 'Grain & Seed Supply', income: 28000, branchIdx: 2, savings: 11500 },
    { name: 'Priya Nair', nid: 'NID-44901827', phone: '+1-555-0124', addr: '8 Elmwood Ct, North Valley', bank: 'ACCT-3391-5502', email: 'priya.nair@example.com', occ: 'Cold-Chain Dairy', income: 26500, branchIdx: 1, savings: 8900 },
    { name: 'Lukas Novak', nid: 'NID-33817265', phone: '+1-555-0177', addr: '310 Foundry St, Metro Core', bank: 'ACCT-6612-8421', email: 'lukas.novak@example.com', occ: 'Bicycle Repair & Parts', income: 16200, branchIdx: 0, savings: 4300 },
    { name: 'Mei-Ling Zhou', nid: 'NID-22749103', phone: '+1-555-0153', addr: '55 Harbor View, East Basin', bank: 'ACCT-1184-7720', email: 'meiling.zhou@example.com', occ: 'Eco-Packaging Craft', income: 22800, branchIdx: 2, savings: 8100 },
    { name: 'Gabriel Santos', nid: 'NID-11938472', phone: '+1-555-0136', addr: '27 Orchard St, North Valley', bank: 'ACCT-5529-4018', email: 'gabriel.santos@example.com', occ: 'Mobile Solar Kiosk', income: 19400, branchIdx: 1, savings: 5750 },
  ];

  const now = new Date();
  const insertMember = db.prepare(
    `INSERT INTO members (
      member_code, full_name, national_id_enc, national_id_masked,
      phone_enc, phone_masked, address_enc, bank_account_enc,
      email, occupation, monthly_income, branch_id, assigned_field_officer_id,
      kyc_status, savings_balance, created_by, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const memberIds: number[] = [];
  memberSeeds.forEach((m, idx) => {
    const branchId = branches[m.branchIdx % branches.length].id;
    const code = `MEM-${String(1001 + idx)}`;
    const info = insertMember.run(
      code,
      m.name,
      encryptField(m.nid),
      maskIdentifier(m.nid, 4),
      encryptField(m.phone),
      maskIdentifier(m.phone, 4),
      encryptField(m.addr),
      encryptField(m.bank),
      m.email,
      m.occ,
      m.income,
      branchId,
      adminUserId,
      'VERIFIED',
      m.savings,
      adminUserId,
      now.toISOString()
    );
    memberIds.push(Number(info.lastInsertRowid));
  });

  const loanConfigs = [
    { memberIdx: 0, productIdx: 0, principal: 50000, weeksAgo: 14, paidInstallments: 14, status: 'ACTIVE', dpd: 0, purpose: 'Industrial sewing machines & fabric inventory' },
    { memberIdx: 1, productIdx: 1, principal: 75000, weeksAgo: 10, paidInstallments: 10, status: 'ACTIVE', dpd: 0, purpose: 'Refrigerated delivery van retrofit' },
    { memberIdx: 2, productIdx: 2, principal: 30000, weeksAgo: 12, paidInstallments: 10, status: 'OVERDUE', dpd: 14, purpose: 'Deck oven expansion & flour stock' },
    { memberIdx: 3, productIdx: 3, principal: 120000, weeksAgo: 18, paidInstallments: 18, status: 'ACTIVE', dpd: 0, purpose: 'Seasonal cooperative seed silo' },
    { memberIdx: 4, productIdx: 0, principal: 50000, weeksAgo: 8, paidInstallments: 6, status: 'OVERDUE', dpd: 11, purpose: 'Solar milk chiller installation' },
    { memberIdx: 5, productIdx: 2, principal: 25000, weeksAgo: 25, paidInstallments: 25, status: 'CLOSED', dpd: 0, purpose: 'E-bike diagnostic workbench' },
    { memberIdx: 6, productIdx: 0, principal: 65000, weeksAgo: 2, paidInstallments: 0, status: 'READY_FOR_DISBURSEMENT', dpd: 0, purpose: 'Pulp molding press tooling' },
    { memberIdx: 7, productIdx: 1, principal: 45000, weeksAgo: 1, paidInstallments: 0, status: 'PENDING_APPLICATION', dpd: 0, purpose: 'Battery charging hub expansion' },
  ];

  const insertApp = db.prepare(
    `INSERT INTO loan_applications (
      application_number, member_id, product_id, branch_id, requested_amount,
      purpose, status, risk_grade, submitted_by, reviewed_by, review_notes, reviewed_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const insertLoan = db.prepare(
    `INSERT INTO loans (
      loan_number, application_id, member_id, product_id, branch_id, field_officer_id,
      principal_amount, interest_rate_pct, interest_amount, processing_fee, total_payable,
      term_weeks, weekly_installment, paid_amount, outstanding_balance, status, days_past_due,
      disbursed_by, disbursed_at, next_due_date, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const insertSchedule = db.prepare(
    `INSERT INTO loan_schedules (
      loan_id, installment_no, due_date, principal_due, interest_due, total_due, paid_amount, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const insertRepayment = db.prepare(
    `INSERT INTO repayments (
      receipt_number, loan_id, member_id, branch_id, amount, principal_component,
      interest_component, payment_channel, collected_by, notes, collected_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const insertLedger = db.prepare(
    `INSERT INTO ledger_entries (
      entry_code, branch_id, account_type, direction, amount,
      reference_type, reference_id, description, created_by, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  let receiptSeq = 1;
  let ledgerSeq = 1;

  loanConfigs.forEach((cfg, idx) => {
    const memberId = memberIds[cfg.memberIdx];
    const memberBranchId = (db.prepare('SELECT branch_id FROM members WHERE id = ?').get(memberId) as { branch_id: number }).branch_id;
    const product = products[cfg.productIdx];
    const createdDate = new Date(now.getTime() - cfg.weeksAgo * 7 * 86400_000);
    const appNum = `APP-2026-${String(101 + idx)}`;

    if (cfg.status === 'PENDING_APPLICATION') {
      insertApp.run(
        appNum,
        memberId,
        product.id,
        memberBranchId,
        cfg.principal,
        cfg.purpose,
        'PENDING_REVIEW',
        'LOW',
        adminUserId,
        null,
        null,
        null,
        createdDate.toISOString()
      );
      return;
    }

    const appInfo = insertApp.run(
      appNum,
      memberId,
      product.id,
      memberBranchId,
      cfg.principal,
      cfg.purpose,
      'APPROVED',
      cfg.dpd > 0 ? 'MEDIUM' : 'LOW',
      adminUserId,
      adminUserId,
      'Approved after cashflow & KYC verification',
      createdDate.toISOString(),
      createdDate.toISOString()
    );
    const appId = Number(appInfo.lastInsertRowid);
    const quote = calculateFlatLoanQuote(
      cfg.principal,
      product.interest_rate_pct,
      product.term_weeks,
      product.processing_fee_pct
    );

    if (cfg.status === 'READY_FOR_DISBURSEMENT') {
      insertLoan.run(
        `LN-2026-${String(201 + idx)}`,
        appId,
        memberId,
        product.id,
        memberBranchId,
        adminUserId,
        quote.principalAmount,
        quote.interestRatePct,
        quote.interestAmount,
        quote.processingFee,
        quote.totalPayable,
        quote.termWeeks,
        quote.weeklyInstallment,
        0,
        quote.totalPayable,
        'READY_FOR_DISBURSEMENT',
        0,
        null,
        null,
        null,
        createdDate.toISOString()
      );
      return;
    }

    const schedule = generateRepaymentSchedule(
      createdDate.toISOString(),
      quote.principalAmount,
      quote.interestAmount,
      quote.termWeeks
    );

    let paidAmount = 0;
    for (let i = 0; i < cfg.paidInstallments && i < schedule.length; i++) {
      paidAmount += schedule[i].totalDue;
    }
    paidAmount = Math.round(paidAmount * 100) / 100;
    const outstanding = Math.max(0, Math.round((quote.totalPayable - paidAmount) * 100) / 100);
    const nextInst = schedule[cfg.paidInstallments];

    const loanNum = `LN-2026-${String(201 + idx)}`;
    const loanInfo = insertLoan.run(
      loanNum,
      appId,
      memberId,
      product.id,
      memberBranchId,
      adminUserId,
      quote.principalAmount,
      quote.interestRatePct,
      quote.interestAmount,
      quote.processingFee,
      quote.totalPayable,
      quote.termWeeks,
      quote.weeklyInstallment,
      paidAmount,
      outstanding,
      cfg.status,
      cfg.dpd,
      adminUserId,
      createdDate.toISOString(),
      nextInst ? nextInst.dueDate : null,
      createdDate.toISOString()
    );
    const loanId = Number(loanInfo.lastInsertRowid);

    // Ledger entries for disbursement and processing fee
    insertLedger.run(
      `LDG-${String(ledgerSeq++).padStart(5, '0')}`,
      memberBranchId,
      'LOAN_PRINCIPAL_RECEIVABLE',
      'DEBIT',
      quote.principalAmount,
      'LOAN_DISBURSEMENT',
      loanNum,
      `Disbursed principal for ${loanNum}`,
      adminUserId,
      createdDate.toISOString()
    );
    insertLedger.run(
      `LDG-${String(ledgerSeq++).padStart(5, '0')}`,
      memberBranchId,
      'FEE_INCOME',
      'CREDIT',
      quote.processingFee,
      'PROCESSING_FEE',
      loanNum,
      `Origination fee for ${loanNum}`,
      adminUserId,
      createdDate.toISOString()
    );

    schedule.forEach((inst, sIdx) => {
      const isPaid = sIdx < cfg.paidInstallments;
      const isOverdue = !isPaid && new Date(inst.dueDate) < now;
      insertSchedule.run(
        loanId,
        inst.installmentNo,
        inst.dueDate,
        inst.principalDue,
        inst.interestDue,
        inst.totalDue,
        isPaid ? inst.totalDue : 0,
        isPaid ? 'PAID' : isOverdue ? 'OVERDUE' : 'PENDING'
      );

      if (isPaid) {
        const payDate = new Date(new Date(inst.dueDate).getTime());
        const receiptNum = `RCP-${String(receiptSeq++).padStart(5, '0')}`;
        insertRepayment.run(
          receiptNum,
          loanId,
          memberId,
          memberBranchId,
          inst.totalDue,
          inst.principalDue,
          inst.interestDue,
          sIdx % 3 === 0 ? 'MOBILE_MONEY' : sIdx % 2 === 0 ? 'FIELD_CASH' : 'BANK_TRANSFER',
          adminUserId,
          `Installment #${inst.installmentNo} collection`,
          payDate.toISOString()
        );
        insertLedger.run(
          `LDG-${String(ledgerSeq++).padStart(5, '0')}`,
          memberBranchId,
          'INTEREST_INCOME',
          'CREDIT',
          inst.interestDue,
          'REPAYMENT',
          receiptNum,
          `Interest recognized on ${receiptNum}`,
          adminUserId,
          payDate.toISOString()
        );
      }
    });
  });

  // Also add one pending loan application for immediate approval queue testing
  insertApp.run(
    'APP-2026-109',
    memberIds[0],
    products[2].id,
    branches[0].id,
    35000,
    'Additional embroidery unit & packaging expansion',
    'PENDING_REVIEW',
    'LOW',
    adminUserId,
    null,
    null,
    null,
    now.toISOString()
  );
}
