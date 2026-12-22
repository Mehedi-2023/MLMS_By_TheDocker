export const openApiSpec = {
  openapi: '3.1.0',
  info: {
    title: 'Meridian Microfinance Loan Management API',
    version: '1.0.0',
    description:
      'REST API contract aligned between the live Express runtime and the modular Django 5.1 + MySQL 8+ backend (drf-spectacular). Supports 5-role RBAC, scrypt password auth, RFC 6238 TOTP 2FA, AES-256-GCM encrypted PII storage, atomic disbursements/repayments, real-time SSE analytics, automated email alerts, and hash-chained audit logs.',
  },
  servers: [
    { url: '/api/v1', description: 'Live Node.js / Express API Gateway' },
    { url: 'http://localhost:8000/api/v1', description: 'Django DRF + MySQL 8+ Reference Server' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'Opaque / JWT Session Token',
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/auth/status': {
      get: {
        tags: ['Authentication & 2FA'],
        summary: 'Check initialization & Administrator bootstrap state',
        security: [],
        responses: { '200': { description: 'Initialization status' } },
      },
    },
    '/auth/bootstrap': {
      post: {
        tags: ['Authentication & 2FA'],
        summary: 'First-run Administrator account claim & optional portfolio seed',
        security: [],
        responses: { '201': { description: 'Administrator created and session issued' } },
      },
    },
    '/auth/register': {
      post: {
        tags: ['Authentication & 2FA'],
        summary: 'Register user with assigned role and scrypt password hash',
        security: [],
        responses: { '201': { description: 'Account created' } },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Authentication & 2FA'],
        summary: 'Authenticate email & password (returns Bearer token or 2FA challenge)',
        security: [],
        responses: { '200': { description: 'Authenticated or 2FA challenge required' } },
      },
    },
    '/auth/2fa/setup': {
      post: {
        tags: ['Authentication & 2FA'],
        summary: 'Generate encrypted TOTP secret, QR code data URL, and backup codes',
        responses: { '200': { description: 'TOTP provisioning payload' } },
      },
    },
    '/auth/2fa/verify-setup': {
      post: {
        tags: ['Authentication & 2FA'],
        summary: 'Confirm 6-digit TOTP code to activate 2FA on user account',
        responses: { '200': { description: '2FA enabled' } },
      },
    },
    '/auth/2fa/challenge': {
      post: {
        tags: ['Authentication & 2FA'],
        summary: 'Verify 6-digit TOTP or backup code during login challenge',
        security: [],
        responses: { '200': { description: 'Session Bearer token issued' } },
      },
    },
    '/auth/sessions': {
      get: {
        tags: ['Authentication & 2FA'],
        summary: 'List active sessions for current user',
        responses: { '200': { description: 'Active session list' } },
      },
    },
    '/users': {
      get: {
        tags: ['User Management & RBAC'],
        summary: 'List all users with roles, branches, and 2FA status (Administrator only)',
        responses: { '200': { description: 'User directory' } },
      },
      post: {
        tags: ['User Management & RBAC'],
        summary: 'Create staff user with explicit role assignment (Administrator only)',
        responses: { '201': { description: 'User created' } },
      },
    },
    '/users/{id}': {
      patch: {
        tags: ['User Management & RBAC'],
        summary: 'Update user role, branch, active state, or 2FA policy (Administrator only)',
        responses: { '200': { description: 'User updated and audit logged' } },
      },
    },
    '/analytics/dashboard': {
      get: {
        tags: ['Real-Time Analytics'],
        summary: 'Portfolio KPIs, PAR>30, branch metrics, monthly trends, and recent ledger activity',
        responses: { '200': { description: 'Analytics payload' } },
      },
    },
    '/analytics/stream': {
      get: {
        tags: ['Real-Time Analytics'],
        summary: 'Server-Sent Events (SSE) live stream of repayments, disbursements, and alerts',
        responses: { '200': { description: 'text/event-stream' } },
      },
    },
    '/members': {
      get: {
        tags: ['Members & Encrypted KYC'],
        summary: 'List members with masked PII and decrypted authorized detail',
        responses: { '200': { description: 'Member portfolio list' } },
      },
      post: {
        tags: ['Members & Encrypted KYC'],
        summary: 'Onboard member with AES-256-GCM encrypted NID, phone, address, and bank account',
        responses: { '201': { description: 'Member created' } },
      },
    },
    '/loan-products': {
      get: {
        tags: ['Loan Products & Applications'],
        summary: 'List active microfinance loan products',
        responses: { '200': { description: 'Product catalog' } },
      },
      post: {
        tags: ['Loan Products & Applications'],
        summary: 'Create loan product (Administrator only)',
        responses: { '201': { description: 'Product created' } },
      },
    },
    '/loan-applications': {
      get: {
        tags: ['Loan Products & Applications'],
        summary: 'List loan applications in review queue',
        responses: { '200': { description: 'Loan applications' } },
      },
      post: {
        tags: ['Loan Products & Applications'],
        summary: 'Submit new loan application (Loan Officer / Administrator)',
        responses: { '201': { description: 'Application submitted' } },
      },
    },
    '/loan-applications/{id}/approve': {
      post: {
        tags: ['Loan Products & Applications'],
        summary: 'Approve application and stage loan for disbursement (Approving Officer / Administrator)',
        responses: { '200': { description: 'Loan approved' } },
      },
    },
    '/loans': {
      get: {
        tags: ['Loans & Repayments'],
        summary: 'List loans with flat-rate schedule totals and delinquency status',
        responses: { '200': { description: 'Loan portfolio' } },
      },
    },
    '/loans/{id}/disburse': {
      post: {
        tags: ['Loans & Repayments'],
        summary: 'Disburse approved loan, generate repayment schedule, post ledger entries, trigger alert',
        responses: { '200': { description: 'Loan disbursed' } },
      },
    },
    '/repayments': {
      get: {
        tags: ['Loans & Repayments'],
        summary: 'List consumer repayment receipts',
        responses: { '200': { description: 'Repayment ledger' } },
      },
      post: {
        tags: ['Loans & Repayments'],
        summary: 'Record consumer payment entry (Field Officer / Cashier / Administrator)',
        responses: { '201': { description: 'Payment recorded & balances updated' } },
      },
    },
    '/accounting/statements': {
      get: {
        tags: ['Financial Statements & Compliance'],
        summary: 'Real-time Income Statement, Portfolio Balance Sheet, and Branch Cash Drawer Summary',
        responses: { '200': { description: 'Financial statements' } },
      },
    },
    '/reports/export': {
      get: {
        tags: ['Financial Statements & Compliance'],
        summary: 'Fetch compliance, PAR, or financial dataset for PDF/CSV export (audit logged)',
        responses: { '200': { description: 'Structured export dataset' } },
      },
    },
    '/alerts': {
      get: {
        tags: ['Automated Email Alerts'],
        summary: 'List automated email alert logs and trigger rules',
        responses: { '200': { description: 'Alerts & rules' } },
      },
    },
    '/audit-logs': {
      get: {
        tags: ['Audit Logs & Security'],
        summary: 'Query immutable administrative and financial audit log trail',
        responses: { '200': { description: 'Audit logs' } },
      },
    },
    '/audit-logs/verify': {
      get: {
        tags: ['Audit Logs & Security'],
        summary: 'Verify SHA-256 hash-chain integrity across all audit log entries',
        responses: { '200': { description: 'Verification report' } },
      },
    },
  },
};
