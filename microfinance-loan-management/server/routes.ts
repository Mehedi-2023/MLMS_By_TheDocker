import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router, type Request, type Response } from 'express';
import QRCode from 'qrcode';
import { recordAuditLog, verifyAuditLogChain } from './audit.ts';
import {
  authenticateToken,
  broadcastAnalyticsEvent,
  getClientIp,
  registerSseClient,
  requireAuth,
  requireRole,
  unregisterSseClient,
  type AuthedRequest,
} from './auth.ts';
import { calculateFlatLoanQuote, generateRepaymentSchedule } from './calculations.ts';
import {
  decryptField,
  encryptField,
  generateOpaqueToken,
  hashPassword,
  hashToken,
  isProductionEncryptionKeyConfigured,
  maskIdentifier,
  verifyPassword,
} from './crypto.ts';
import { ALL_ACCOUNT_ROLES, db, ROLES, type UserRole } from './db.ts';
import { dispatchEmailAlert, isSmtpConfigured } from './mailer.ts';
import { openApiSpec } from './openapi.ts';
import { ensureBaseConfiguration, seedSamplePortfolio } from './seed.ts';
import {
  buildOtpAuthUri,
  generateBackupCodes,
  generateBase32Secret,
  verifyTotpCode,
} from './totp.ts';

ensureBaseConfiguration();

export const apiRouter = Router();

function createSessionForUser(userId: number, req: Request, twoFactorVerified: boolean): {
  token: string;
  sessionId: string;
  expiresAt: string;
} {
  const token = generateOpaqueToken(32);
  const tokenHash = hashToken(token);
  const sessionId = `SES-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
  const now = new Date();
  const expires = new Date(now.getTime() + 12 * 60 * 60 * 1000);

  db.prepare(
    `INSERT INTO sessions (
      id, user_id, token_hash, ip_address, user_agent,
      two_factor_verified, expires_at, last_seen_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    sessionId,
    userId,
    tokenHash,
    getClientIp(req),
    String(req.headers['user-agent'] || 'Unknown').slice(0, 180),
    twoFactorVerified ? 1 : 0,
    expires.toISOString(),
    now.toISOString(),
    now.toISOString()
  );

  return { token, sessionId, expiresAt: expires.toISOString() };
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function formatUserResponse(row: {
  id: number;
  full_name: string;
  email: string;
  role: UserRole;
  branch_id: number | null;
  branch_name?: string | null;
  is_active: number;
  two_factor_enabled: number;
  two_factor_required: number;
  last_login_at: string | null;
  created_at: string;
}) {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    role: row.role,
    branchId: row.branch_id,
    branchName: row.branch_name ?? null,
    isActive: row.is_active === 1,
    twoFactorEnabled: row.two_factor_enabled === 1,
    twoFactorRequired: row.two_factor_required === 1,
    lastLoginAt: row.last_login_at,
    createdAt: row.created_at,
  };
}

// ---------- AUTHENTICATION & 2FA ----------

apiRouter.get('/auth/status', (_req: Request, res: Response) => {
  ensureBaseConfiguration();
  const adminCount = (
    db.prepare(`SELECT COUNT(*) as c FROM users WHERE role = 'Administrator'`).get() as {
      c: number;
    }
  ).c;
  const totalUsers = (db.prepare(`SELECT COUNT(*) as c FROM users`).get() as { c: number }).c;
  const branches = db
    .prepare('SELECT id, code, name, region FROM branches ORDER BY id ASC')
    .all();

  res.json({
    initialized: adminCount > 0,
    hasAdmin: adminCount > 0,
    totalUsers,
    envPasscodeConfigured: Boolean(process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim()),
    encryptionKeyConfigured: isProductionEncryptionKeyConfigured(),
    smtpConfigured: isSmtpConfigured(),
    roles: ROLES,
    branches,
  });
});

apiRouter.post('/auth/bootstrap', async (req: Request, res: Response) => {
  ensureBaseConfiguration();
  const { fullName, email, password, branchId, passcode, seedDemoData } = req.body ?? {};

  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(fullName || '').trim();
  const cleanPassword = String(password || '');

  if (!cleanName || !isValidEmail(cleanEmail) || cleanPassword.length < 8) {
    res.status(400).json({
      error: 'Valid full name, email address, and password (minimum 8 characters) are required.',
    });
    return;
  }

  const configuredPasscode = process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim();
  if (configuredPasscode) {
    const provided = Buffer.from(String(passcode || ''));
    const expected = Buffer.from(configuredPasscode);
    if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) {
      res.status(403).json({ error: 'Invalid administrator setup passcode.' });
      return;
    }
  }

  const branches = db.prepare('SELECT id, name FROM branches ORDER BY id ASC').all() as Array<{
    id: number;
    name: string;
  }>;
  const targetBranchId = Number(branchId) || branches[0]?.id || 1;

  try {
    const createdUserId = db.transaction(() => {
      const existingAdmins = (
        db.prepare(`SELECT COUNT(*) as c FROM users WHERE role = 'Administrator'`).get() as {
          c: number;
        }
      ).c;
      if (existingAdmins > 0) {
        throw new Error('ADMIN_ALREADY_CLAIMED');
      }

      const existingEmail = db
        .prepare('SELECT id FROM users WHERE email = ?')
        .get(cleanEmail) as { id: number } | undefined;
      if (existingEmail) {
        throw new Error('EMAIL_EXISTS');
      }

      const now = new Date().toISOString();
      const info = db
        .prepare(
          `INSERT INTO users (
            full_name, email, password_hash, role, branch_id,
            is_active, two_factor_enabled, two_factor_required, last_login_at, created_at
          ) VALUES (?, ?, ?, 'Administrator', ?, 1, 0, 1, ?, ?)`
        )
        .run(cleanName, cleanEmail, hashPassword(cleanPassword), targetBranchId, now, now);

      const userId = Number(info.lastInsertRowid);
      if (seedDemoData !== false) {
        seedSamplePortfolio(userId);
      }
      return userId;
    })();

    const session = createSessionForUser(createdUserId, req, false);
    recordAuditLog({
      actorId: createdUserId,
      actorEmail: cleanEmail,
      actorRole: 'Administrator',
      action: 'ADMIN_BOOTSTRAP_CLAIMED',
      entityType: 'user',
      entityId: createdUserId,
      ipAddress: getClientIp(req),
      metadata: { seedDemoData: seedDemoData !== false, branchId: targetBranchId },
    });

    const userRow = db
      .prepare(
        `SELECT u.*, b.name as branch_name FROM users u LEFT JOIN branches b ON b.id = u.branch_id WHERE u.id = ?`
      )
      .get(createdUserId) as any;

    res.status(201).json({
      token: session.token,
      expiresAt: session.expiresAt,
      user: formatUserResponse(userRow),
    });
  } catch (err) {
    if (err instanceof Error && err.message === 'ADMIN_ALREADY_CLAIMED') {
      res.status(409).json({ error: 'Administrator account has already been initialized.' });
      return;
    }
    if (err instanceof Error && err.message === 'EMAIL_EXISTS') {
      res.status(409).json({ error: 'Email address is already registered.' });
      return;
    }
    res.status(500).json({ error: 'Failed to initialize administrator account.' });
  }
});

apiRouter.post('/auth/register', async (req: Request, res: Response) => {
  ensureBaseConfiguration();
  const { fullName, email, password, role, branchId } = req.body ?? {};
  const cleanName = String(fullName || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPassword = String(password || '');
  const requestedRole = String(role || '') as UserRole;

  if (!cleanName || !isValidEmail(cleanEmail) || cleanPassword.length < 8) {
    res.status(400).json({
      error: 'Full name, valid email, and password (minimum 8 characters) are required.',
    });
    return;
  }
  if (!ALL_ACCOUNT_ROLES.includes(requestedRole)) {
    res.status(400).json({ error: 'Please select a valid role.' });
    return;
  }

  const adminCount = (
    db.prepare(`SELECT COUNT(*) as c FROM users WHERE role = 'Administrator'`).get() as {
      c: number;
    }
  ).c;

  if (requestedRole === 'Administrator' && adminCount > 0) {
    res.status(403).json({
      error:
        'Administrator accounts can only be provisioned by an existing Administrator in User Management.',
    });
    return;
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const branches = db.prepare('SELECT id FROM branches ORDER BY id ASC').all() as Array<{
    id: number;
  }>;
  const assignedBranchId = Number(branchId) || branches[0]?.id || 1;
  const now = new Date().toISOString();

  const info = db
    .prepare(
      `INSERT INTO users (
        full_name, email, password_hash, role, branch_id,
        is_active, two_factor_enabled, two_factor_required, last_login_at, created_at
      ) VALUES (?, ?, ?, ?, ?, 1, 0, 1, ?, ?)`
    )
    .run(cleanName, cleanEmail, hashPassword(cleanPassword), requestedRole, assignedBranchId, now, now);

  const userId = Number(info.lastInsertRowid);
  const session = createSessionForUser(userId, req, false);

  recordAuditLog({
    actorId: userId,
    actorEmail: cleanEmail,
    actorRole: requestedRole,
    action: 'USER_REGISTERED',
    entityType: 'user',
    entityId: userId,
    ipAddress: getClientIp(req),
    metadata: { assignedRole: requestedRole, branchId: assignedBranchId },
  });

  const userRow = db
    .prepare(
      `SELECT u.*, b.name as branch_name FROM users u LEFT JOIN branches b ON b.id = u.branch_id WHERE u.id = ?`
    )
    .get(userId) as any;

  res.status(201).json({
    token: session.token,
    expiresAt: session.expiresAt,
    user: formatUserResponse(userRow),
  });
});

apiRouter.post('/auth/login', async (req: Request, res: Response) => {
  const { email, password } = req.body ?? {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPassword = String(password || '');

  if (!cleanEmail || !cleanPassword) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const user = db
    .prepare(
      `SELECT u.*, b.name as branch_name
       FROM users u
       LEFT JOIN branches b ON b.id = u.branch_id
       WHERE u.email = ?`
    )
    .get(cleanEmail) as any;

  if (!user) {
    recordAuditLog({
      actorId: null,
      actorEmail: cleanEmail,
      actorRole: 'Anonymous',
      action: 'AUTH_LOGIN_FAILED',
      entityType: 'auth',
      entityId: cleanEmail,
      ipAddress: getClientIp(req),
      metadata: { reason: 'unknown_email' },
    });
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  if (user.is_active !== 1) {
    res.status(403).json({ error: 'Account is suspended. Contact an Administrator.' });
    return;
  }

  const now = new Date();
  if (user.locked_until && new Date(user.locked_until) > now) {
    res.status(423).json({ error: 'Account temporarily locked due to repeated failed attempts.' });
    return;
  }

  const ok = verifyPassword(cleanPassword, user.password_hash);
  if (!ok) {
    const attempts = (user.failed_login_attempts || 0) + 1;
    const lockUntil =
      attempts >= 5 ? new Date(now.getTime() + 10 * 60 * 1000).toISOString() : null;
    db.prepare('UPDATE users SET failed_login_attempts = ?, locked_until = ? WHERE id = ?').run(
      attempts,
      lockUntil,
      user.id
    );

    recordAuditLog({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'AUTH_LOGIN_FAILED',
      entityType: 'user',
      entityId: user.id,
      ipAddress: getClientIp(req),
      metadata: { attempts },
    });

    if (attempts >= 3) {
      const admins = db
        .prepare(`SELECT email FROM users WHERE role = 'Administrator' AND is_active = 1`)
        .all() as Array<{ email: string }>;
      for (const adm of admins) {
        await dispatchEmailAlert({
          ruleCode: 'FAILED_LOGIN_SPIKE',
          recipientEmail: adm.email,
          subject: `Security Alert: ${attempts} Failed Sign-In Attempts on ${user.email}`,
          body: `User ${user.email} (${user.role}) recorded ${attempts} consecutive failed password attempts from IP ${getClientIp(req)} at ${now.toISOString()}.`,
          triggeredBy: user.id,
        });
      }
    }

    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  db.prepare('UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = ?').run(
    user.id
  );

  // If 2FA is active, return challenge token
  if (user.two_factor_enabled === 1 && user.totp_secret_enc) {
    const challengeToken = generateOpaqueToken(24);
    const challengeId = `CHG-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
    const expiresAt = new Date(now.getTime() + 5 * 60 * 1000).toISOString();

    db.prepare(
      `INSERT INTO two_factor_challenges (
        id, user_id, token_hash, ip_address, user_agent, expires_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      challengeId,
      user.id,
      hashToken(challengeToken),
      getClientIp(req),
      String(req.headers['user-agent'] || 'Unknown').slice(0, 180),
      expiresAt,
      now.toISOString()
    );

    recordAuditLog({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'AUTH_2FA_CHALLENGE_ISSUED',
      entityType: 'user',
      entityId: user.id,
      ipAddress: getClientIp(req),
    });

    res.json({
      requires2fa: true,
      challengeToken,
      email: user.email,
      expiresAt,
    });
    return;
  }

  db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(now.toISOString(), user.id);
  const session = createSessionForUser(user.id, req, false);

  recordAuditLog({
    actorId: user.id,
    actorEmail: user.email,
    actorRole: user.role,
    action: 'AUTH_LOGIN_SUCCESS',
    entityType: 'session',
    entityId: session.sessionId,
    ipAddress: getClientIp(req),
    metadata: { twoFactorEnabled: false },
  });

  res.json({
    requires2fa: false,
    token: session.token,
    expiresAt: session.expiresAt,
    user: formatUserResponse(user),
  });
});

apiRouter.post('/auth/2fa/challenge', (req: Request, res: Response) => {
  const { challengeToken, code } = req.body ?? {};
  const cleanCode = String(code || '').trim();
  if (!challengeToken || !cleanCode) {
    res.status(400).json({ error: 'Challenge token and 6-digit verification code are required.' });
    return;
  }

  const nowIso = new Date().toISOString();
  const challenge = db
    .prepare(
      `SELECT * FROM two_factor_challenges
       WHERE token_hash = ? AND used_at IS NULL AND expires_at >= ?`
    )
    .get(hashToken(String(challengeToken)), nowIso) as any;

  if (!challenge) {
    res.status(401).json({ error: '2FA challenge expired or already used. Please sign in again.' });
    return;
  }

  const user = db
    .prepare(
      `SELECT u.*, b.name as branch_name
       FROM users u
       LEFT JOIN branches b ON b.id = u.branch_id
       WHERE u.id = ?`
    )
    .get(challenge.user_id) as any;

  if (!user || !user.totp_secret_enc) {
    res.status(401).json({ error: '2FA configuration not found.' });
    return;
  }

  const secret = decryptField(user.totp_secret_enc);
  let verified = verifyTotpCode(secret, cleanCode, 1);
  let usedBackupCode = false;

  if (!verified && user.backup_codes_json) {
    const hashes: string[] = JSON.parse(user.backup_codes_json);
    const candidateHash = hashToken(cleanCode.toUpperCase());
    const idx = hashes.indexOf(candidateHash);
    if (idx !== -1) {
      verified = true;
      usedBackupCode = true;
      hashes.splice(idx, 1);
      db.prepare('UPDATE users SET backup_codes_json = ? WHERE id = ?').run(
        JSON.stringify(hashes),
        user.id
      );
    }
  }

  if (!verified) {
    recordAuditLog({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'AUTH_2FA_FAILED',
      entityType: 'user',
      entityId: user.id,
      ipAddress: getClientIp(req),
    });
    res.status(401).json({ error: 'Invalid 2FA verification code.' });
    return;
  }

  db.prepare('UPDATE two_factor_challenges SET used_at = ? WHERE id = ?').run(
    nowIso,
    challenge.id
  );
  db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(nowIso, user.id);

  const session = createSessionForUser(user.id, req, true);
  recordAuditLog({
    actorId: user.id,
    actorEmail: user.email,
    actorRole: user.role,
    action: 'AUTH_2FA_LOGIN_SUCCESS',
    entityType: 'session',
    entityId: session.sessionId,
    ipAddress: getClientIp(req),
    metadata: { usedBackupCode },
  });

  res.json({
    token: session.token,
    expiresAt: session.expiresAt,
    user: formatUserResponse(user),
  });
});

apiRouter.get('/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
  const userRow = db
    .prepare(
      `SELECT u.*, b.name as branch_name FROM users u LEFT JOIN branches b ON b.id = u.branch_id WHERE u.id = ?`
    )
    .get(req.authUser!.id) as any;

  res.json({ user: formatUserResponse(userRow) });
});

apiRouter.post('/auth/logout', requireAuth, (req: AuthedRequest, res: Response) => {
  const now = new Date().toISOString();
  db.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?').run(
    now,
    req.authUser!.sessionId
  );
  recordAuditLog({
    actorId: req.authUser!.id,
    actorEmail: req.authUser!.email,
    actorRole: req.authUser!.role,
    action: 'AUTH_LOGOUT',
    entityType: 'session',
    entityId: req.authUser!.sessionId,
    ipAddress: getClientIp(req),
  });
  res.json({ ok: true });
});

apiRouter.post('/auth/2fa/setup', requireAuth, async (req: AuthedRequest, res: Response) => {
  const secret = generateBase32Secret(20);
  const otpauthUri = buildOtpAuthUri(req.authUser!.email, secret);
  const qrDataUrl = await QRCode.toDataURL(otpauthUri, { width: 200, margin: 1 });
  const backupCodes = generateBackupCodes(6);
  const hashedBackupCodes = backupCodes.map((c) => hashToken(c));

  db.prepare(
    'UPDATE users SET pending_totp_secret_enc = ?, backup_codes_json = ? WHERE id = ?'
  ).run(encryptField(secret), JSON.stringify(hashedBackupCodes), req.authUser!.id);

  recordAuditLog({
    actorId: req.authUser!.id,
    actorEmail: req.authUser!.email,
    actorRole: req.authUser!.role,
    action: 'AUTH_2FA_SETUP_INITIATED',
    entityType: 'user',
    entityId: req.authUser!.id,
    ipAddress: getClientIp(req),
  });

  res.json({
    secret,
    otpauthUri,
    qrDataUrl,
    backupCodes,
  });
});

apiRouter.post('/auth/2fa/verify-setup', requireAuth, (req: AuthedRequest, res: Response) => {
  const { code } = req.body ?? {};
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.authUser!.id) as any;
  if (!user?.pending_totp_secret_enc) {
    res.status(400).json({ error: 'No pending 2FA setup found. Start setup first.' });
    return;
  }

  const secret = decryptField(user.pending_totp_secret_enc);
  if (!verifyTotpCode(secret, String(code || ''), 1)) {
    res.status(400).json({ error: 'Invalid 6-digit authenticator code. Try the current code.' });
    return;
  }

  db.prepare(
    `UPDATE users
     SET totp_secret_enc = ?, pending_totp_secret_enc = NULL, two_factor_enabled = 1
     WHERE id = ?`
  ).run(user.pending_totp_secret_enc, req.authUser!.id);

  db.prepare('UPDATE sessions SET two_factor_verified = 1 WHERE id = ?').run(
    req.authUser!.sessionId
  );

  recordAuditLog({
    actorId: req.authUser!.id,
    actorEmail: req.authUser!.email,
    actorRole: req.authUser!.role,
    action: 'AUTH_2FA_ENABLED',
    entityType: 'user',
    entityId: req.authUser!.id,
    ipAddress: getClientIp(req),
  });

  res.json({ ok: true, twoFactorEnabled: true });
});

apiRouter.post('/auth/2fa/disable', requireAuth, (req: AuthedRequest, res: Response) => {
  const { password } = req.body ?? {};
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.authUser!.id) as any;
  if (!user || !verifyPassword(String(password || ''), user.password_hash)) {
    res.status(401).json({ error: 'Current password is required to disable 2FA.' });
    return;
  }

  db.prepare(
    `UPDATE users
     SET two_factor_enabled = 0, totp_secret_enc = NULL, pending_totp_secret_enc = NULL, backup_codes_json = NULL
     WHERE id = ?`
  ).run(req.authUser!.id);

  recordAuditLog({
    actorId: req.authUser!.id,
    actorEmail: req.authUser!.email,
    actorRole: req.authUser!.role,
    action: 'AUTH_2FA_DISABLED',
    entityType: 'user',
    entityId: req.authUser!.id,
    ipAddress: getClientIp(req),
  });

  res.json({ ok: true, twoFactorEnabled: false });
});

apiRouter.get('/auth/sessions', requireAuth, (req: AuthedRequest, res: Response) => {
  const rows = db
    .prepare(
      `SELECT id, ip_address, user_agent, two_factor_verified, expires_at, last_seen_at, revoked_at, created_at
       FROM sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`
    )
    .all(req.authUser!.id) as Array<any>;

  res.json({
    currentSessionId: req.authUser!.sessionId,
    sessions: rows.map((r) => ({
      id: r.id,
      ipAddress: r.ip_address,
      userAgent: r.user_agent,
      twoFactorVerified: r.two_factor_verified === 1,
      expiresAt: r.expires_at,
      lastSeenAt: r.last_seen_at,
      revokedAt: r.revoked_at,
      createdAt: r.created_at,
      isCurrent: r.id === req.authUser!.sessionId,
    })),
  });
});

apiRouter.delete('/auth/sessions/:sessionId', requireAuth, (req: AuthedRequest, res: Response) => {
  const targetId = String(req.params.sessionId);
  const now = new Date().toISOString();
  const info = db
    .prepare('UPDATE sessions SET revoked_at = ? WHERE id = ? AND user_id = ?')
    .run(now, targetId, req.authUser!.id);

  if (info.changes === 0) {
    res.status(404).json({ error: 'Session not found.' });
    return;
  }

  recordAuditLog({
    actorId: req.authUser!.id,
    actorEmail: req.authUser!.email,
    actorRole: req.authUser!.role,
    action: 'SESSION_REVOKED',
    entityType: 'session',
    entityId: targetId,
    ipAddress: getClientIp(req),
  });

  res.json({ ok: true });
});

// ---------- USER MANAGEMENT & RBAC (ADMINISTRATOR) ----------

apiRouter.get('/users', requireAuth, requireRole('Administrator'), (_req: AuthedRequest, res: Response) => {
  const rows = db
    .prepare(
      `SELECT u.*, b.name as branch_name
       FROM users u
       LEFT JOIN branches b ON b.id = u.branch_id
       ORDER BY u.id ASC`
    )
    .all() as Array<any>;

  res.json({ users: rows.map(formatUserResponse), roles: ROLES });
});

apiRouter.post('/users', requireAuth, requireRole('Administrator'), async (req: AuthedRequest, res: Response) => {
  const { fullName, email, password, role, branchId, twoFactorRequired } = req.body ?? {};
  const cleanName = String(fullName || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPassword = String(password || '');
  const assignedRole = String(role || '') as UserRole;

  if (!cleanName || !isValidEmail(cleanEmail) || cleanPassword.length < 8) {
    res.status(400).json({ error: 'Valid name, email, and 8+ character password are required.' });
    return;
  }
  if (!(ROLES as readonly string[]).includes(assignedRole)) {
    res.status(400).json({ error: 'Invalid role selected.' });
    return;
  }
  if (db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail)) {
    res.status(409).json({ error: 'User with this email already exists.' });
    return;
  }

  const now = new Date().toISOString();
  const info = db
    .prepare(
      `INSERT INTO users (
        full_name, email, password_hash, role, branch_id,
        is_active, two_factor_enabled, two_factor_required, created_at
      ) VALUES (?, ?, ?, ?, ?, 1, 0, ?, ?)`
    )
    .run(
      cleanName,
      cleanEmail,
      hashPassword(cleanPassword),
      assignedRole,
      Number(branchId) || 1,
      twoFactorRequired === false ? 0 : 1,
      now
    );

  const newId = Number(info.lastInsertRowid);
  recordAuditLog({
    actorId: req.authUser!.id,
    actorEmail: req.authUser!.email,
    actorRole: req.authUser!.role,
    action: 'ADMIN_USER_CREATED',
    entityType: 'user',
    entityId: newId,
    ipAddress: getClientIp(req),
    metadata: { email: cleanEmail, role: assignedRole, branchId: Number(branchId) || 1 },
  });

  await dispatchEmailAlert({
    ruleCode: 'ADMIN_ROLE_CHANGE',
    recipientEmail: cleanEmail,
    subject: `Meridian MLMS Account Provisioned (${assignedRole})`,
    body: `Hello ${cleanName}, an Administrator has created your Meridian MLMS account with the role "${assignedRole}". Please sign in and enroll Two-Factor Authentication.`,
    triggeredBy: req.authUser!.id,
  });

  const userRow = db
    .prepare(
      `SELECT u.*, b.name as branch_name FROM users u LEFT JOIN branches b ON b.id = u.branch_id WHERE u.id = ?`
    )
    .get(newId) as any;

  res.status(201).json({ user: formatUserResponse(userRow) });
});

apiRouter.patch('/users/:id', requireAuth, requireRole('Administrator'), async (req: AuthedRequest, res: Response) => {
  const targetId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId) as any;
  if (!existing) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const { role, branchId, isActive, twoFactorRequired, newPassword } = req.body ?? {};
  const nextRole = role !== undefined ? (String(role) as UserRole) : existing.role;
  if (!ALL_ACCOUNT_ROLES.includes(nextRole)) {
    res.status(400).json({ error: 'Invalid role.' });
    return;
  }

  if (existing.id === req.authUser!.id && isActive === false) {
    res.status(400).json({ error: 'You cannot suspend your own active Administrator account.' });
    return;
  }

  const nextBranchId = branchId !== undefined ? Number(branchId) : existing.branch_id;
  const nextActive = isActive !== undefined ? (isActive ? 1 : 0) : existing.is_active;
  const next2faReq =
    twoFactorRequired !== undefined ? (twoFactorRequired ? 1 : 0) : existing.two_factor_required;
  const nextPasswordHash =
    typeof newPassword === 'string' && newPassword.length >= 8
      ? hashPassword(newPassword)
      : existing.password_hash;

  db.prepare(
    `UPDATE users
     SET role = ?, branch_id = ?, is_active = ?, two_factor_required = ?, password_hash = ?
     WHERE id = ?`
  ).run(nextRole, nextBranchId, nextActive, next2faReq, nextPasswordHash, targetId);

  if (nextActive === 0) {
    db.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(
      new Date().toISOString(),
      targetId
    );
  }

  recordAuditLog({
    actorId: req.authUser!.id,
    actorEmail: req.authUser!.email,
    actorRole: req.authUser!.role,
    action: 'ADMIN_USER_UPDATED',
    entityType: 'user',
    entityId: targetId,
    ipAddress: getClientIp(req),
    metadata: {
      previousRole: existing.role,
      newRole: nextRole,
      isActive: nextActive === 1,
      passwordReset: Boolean(newPassword),
    },
  });

  if (existing.role !== nextRole) {
    await dispatchEmailAlert({
      ruleCode: 'ADMIN_ROLE_CHANGE',
      recipientEmail: existing.email,
      subject: `Role Assignment Updated to ${nextRole}`,
      body: `Administrator ${req.authUser!.email} updated your role from ${existing.role} to ${nextRole}.`,
      triggeredBy: req.authUser!.id,
    });
  }

  const updated = db
    .prepare(
      `SELECT u.*, b.name as branch_name FROM users u LEFT JOIN branches b ON b.id = u.branch_id WHERE u.id = ?`
    )
    .get(targetId) as any;

  res.json({ user: formatUserResponse(updated) });
});

// ---------- BRANCHES & LOAN PRODUCTS ----------

apiRouter.get('/branches', requireAuth, (_req: AuthedRequest, res: Response) => {
  const branches = db.prepare('SELECT * FROM branches ORDER BY id ASC').all();
  res.json({ branches });
});

apiRouter.get('/loan-products', requireAuth, (_req: AuthedRequest, res: Response) => {
  const products = db.prepare('SELECT * FROM loan_products ORDER BY id ASC').all();
  res.json({ products });
});

apiRouter.post('/loan-products', requireAuth, requireRole('Administrator'), (req: AuthedRequest, res: Response) => {
  const { code, name, interestRatePct, termWeeks, minAmount, maxAmount, processingFeePct, graceDays } =
    req.body ?? {};
  const cleanCode = String(code || '').trim().toUpperCase();
  const cleanName = String(name || '').trim();
  const rate = Number(interestRatePct);
  const term = Number(termWeeks);
  const minAmt = Number(minAmount);
  const maxAmt = Number(maxAmount);
  const feePct = Number(processingFeePct ?? 1.5);
  const grace = Number(graceDays ?? 3);

  if (!cleanCode || !cleanName || !(rate > 0) || !(term > 0) || !(minAmt > 0) || maxAmt < minAmt) {
    res.status(400).json({ error: 'Invalid loan product parameters.' });
    return;
  }

  if (db.prepare('SELECT id FROM loan_products WHERE code = ?').get(cleanCode)) {
    res.status(409).json({ error: 'Loan product code already exists.' });
    return;
  }

  const info = db
    .prepare(
      `INSERT INTO loan_products (
        code, name, interest_method, interest_rate_pct, term_weeks,
        min_amount, max_amount, processing_fee_pct, grace_days, is_active, created_at
      ) VALUES (?, ?, 'FLAT', ?, ?, ?, ?, ?, ?, 1, ?)`
    )
    .run(cleanCode, cleanName, rate, term, minAmt, maxAmt, feePct, grace, new Date().toISOString());

  const id = Number(info.lastInsertRowid);
  recordAuditLog({
    actorId: req.authUser!.id,
    actorEmail: req.authUser!.email,
    actorRole: req.authUser!.role,
    action: 'LOAN_PRODUCT_CREATED',
    entityType: 'loan_product',
    entityId: id,
    ipAddress: getClientIp(req),
    metadata: { code: cleanCode, rate, term },
  });

  const product = db.prepare('SELECT * FROM loan_products WHERE id = ?').get(id);
  res.status(201).json({ product });
});

apiRouter.post('/loans/quote', requireAuth, (req: Request, res: Response) => {
  const { principalAmount, interestRatePct, termWeeks, processingFeePct } = req.body ?? {};
  const p = Number(principalAmount);
  const r = Number(interestRatePct);
  const t = Number(termWeeks);
  const f = Number(processingFeePct ?? 1.5);

  if (!(p > 0) || !(r >= 0) || !(t > 0)) {
    res.status(400).json({ error: 'Principal, interest rate, and term weeks must be positive.' });
    return;
  }
  res.json({ quote: calculateFlatLoanQuote(p, r, t, f) });
});

// ---------- MEMBERS (AES-256-GCM ENCRYPTED PII) ----------

apiRouter.get('/members', requireAuth, (req: AuthedRequest, res: Response) => {
  const rows = db
    .prepare(
      `SELECT m.*, b.name as branch_name, u.full_name as field_officer_name,
        (SELECT COUNT(*) FROM loans l WHERE l.member_id = m.id AND l.status IN ('ACTIVE', 'OVERDUE')) as active_loans_count,
        (SELECT COALESCE(SUM(l.outstanding_balance), 0) FROM loans l WHERE l.member_id = m.id AND l.status IN ('ACTIVE', 'OVERDUE')) as total_outstanding
       FROM members m
       JOIN branches b ON b.id = m.branch_id
       LEFT JOIN users u ON u.id = m.assigned_field_officer_id
       ORDER BY m.id DESC`
    )
    .all() as Array<any>;

  const canDecryptPii = ['Administrator', 'Loan Officer', 'Approving Officer'].includes(
    req.authUser!.role
  );

  const members = rows.map((r) => ({
    id: r.id,
    memberCode: r.member_code,
    fullName: r.full_name,
    nationalIdMasked: r.national_id_masked,
    phoneMasked: r.phone_masked,
    nationalId: canDecryptPii ? decryptField(r.national_id_enc) : r.national_id_masked,
    phone: canDecryptPii ? decryptField(r.phone_enc) : r.phone_masked,
    address: canDecryptPii ? decryptField(r.address_enc) : 'Encrypted (Restricted)',
    bankAccount: canDecryptPii ? maskIdentifier(decryptField(r.bank_account_enc), 4) : 'Encrypted',
    email: r.email,
    occupation: r.occupation,
    monthlyIncome: r.monthly_income,
    branchId: r.branch_id,
    branchName: r.branch_name,
    fieldOfficerName: r.field_officer_name,
    kycStatus: r.kyc_status,
    savingsBalance: r.savings_balance,
    activeLoansCount: r.active_loans_count,
    totalOutstanding: r.total_outstanding,
    createdAt: r.created_at,
  }));

  res.json({ members });
});

apiRouter.post(
  '/members',
  requireAuth,
  requireRole('Administrator', 'Loan Officer', 'Field Officer'),
  (req: AuthedRequest, res: Response) => {
    const {
      fullName,
      nationalId,
      phone,
      address,
      bankAccount,
      email,
      occupation,
      monthlyIncome,
      branchId,
      savingsBalance,
    } = req.body ?? {};

    const cleanName = String(fullName || '').trim();
    const cleanNid = String(nationalId || '').trim();
    const cleanPhone = String(phone || '').trim();
    const cleanAddr = String(address || '').trim();
    const cleanBank = String(bankAccount || 'ACCT-PENDING').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanOcc = String(occupation || '').trim();
    const income = Number(monthlyIncome);

    if (!cleanName || !cleanNid || !cleanPhone || !cleanAddr || !isValidEmail(cleanEmail) || !(income > 0)) {
      res.status(400).json({ error: 'All member KYC fields and valid monthly income are required.' });
      return;
    }

    const seq =
      (db.prepare('SELECT COALESCE(MAX(id), 0) as m FROM members').get() as { m: number }).m + 1001;
    const memberCode = `MEM-${seq}`;
    const now = new Date().toISOString();

    const info = db
      .prepare(
        `INSERT INTO members (
          member_code, full_name, national_id_enc, national_id_masked,
          phone_enc, phone_masked, address_enc, bank_account_enc,
          email, occupation, monthly_income, branch_id, assigned_field_officer_id,
          kyc_status, savings_balance, created_by, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'VERIFIED', ?, ?, ?)`
      )
      .run(
        memberCode,
        cleanName,
        encryptField(cleanNid),
        maskIdentifier(cleanNid, 4),
        encryptField(cleanPhone),
        maskIdentifier(cleanPhone, 4),
        encryptField(cleanAddr),
        encryptField(cleanBank),
        cleanEmail,
        cleanOcc || 'Micro-Enterprise',
        income,
        Number(branchId) || req.authUser!.branchId || 1,
        req.authUser!.id,
        Number(savingsBalance) || 0,
        req.authUser!.id,
        now
      );

    const newId = Number(info.lastInsertRowid);
    recordAuditLog({
      actorId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'MEMBER_ONBOARDED_ENCRYPTED',
      entityType: 'member',
      entityId: memberCode,
      ipAddress: getClientIp(req),
      metadata: { fullName: cleanName, branchId: Number(branchId) || 1 },
    });

    broadcastAnalyticsEvent('portfolio_updated', { entity: 'member', id: newId });
    res.status(201).json({ id: newId, memberCode });
  }
);

// ---------- LOAN APPLICATIONS & APPROVAL WORKFLOW ----------

apiRouter.get('/loan-applications', requireAuth, (_req: AuthedRequest, res: Response) => {
  const rows = db
    .prepare(
      `SELECT la.*, m.full_name as member_name, m.member_code,
              p.name as product_name, p.interest_rate_pct, p.term_weeks, p.processing_fee_pct,
              b.name as branch_name,
              su.full_name as submitted_by_name,
              ru.full_name as reviewed_by_name
       FROM loan_applications la
       JOIN members m ON m.id = la.member_id
       JOIN loan_products p ON p.id = la.product_id
       JOIN branches b ON b.id = la.branch_id
       LEFT JOIN users su ON su.id = la.submitted_by
       LEFT JOIN users ru ON ru.id = la.reviewed_by
       ORDER BY la.id DESC`
    )
    .all() as Array<any>;

  const applications = rows.map((r) => ({
    ...r,
    quote: calculateFlatLoanQuote(
      r.requested_amount,
      r.interest_rate_pct,
      r.term_weeks,
      r.processing_fee_pct
    ),
  }));

  res.json({ applications });
});

apiRouter.post(
  '/loan-applications',
  requireAuth,
  requireRole('Administrator', 'Loan Officer'),
  (req: AuthedRequest, res: Response) => {
    const { memberId, productId, requestedAmount, purpose, riskGrade } = req.body ?? {};
    const member = db.prepare('SELECT * FROM members WHERE id = ?').get(Number(memberId)) as any;
    const product = db
      .prepare('SELECT * FROM loan_products WHERE id = ? AND is_active = 1')
      .get(Number(productId)) as any;
    const amount = Number(requestedAmount);

    if (!member || !product) {
      res.status(404).json({ error: 'Selected member or active loan product not found.' });
      return;
    }
    if (amount < product.min_amount || amount > product.max_amount) {
      res.status(400).json({
        error: `Requested amount must be between ${product.min_amount} and ${product.max_amount} for ${product.name}.`,
      });
      return;
    }

    const seq =
      (db.prepare('SELECT COALESCE(MAX(id), 0) as m FROM loan_applications').get() as { m: number })
        .m + 101;
    const appNumber = `APP-2026-${seq}`;
    const now = new Date().toISOString();

    const info = db
      .prepare(
        `INSERT INTO loan_applications (
          application_number, member_id, product_id, branch_id, requested_amount,
          purpose, status, risk_grade, submitted_by, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'PENDING_REVIEW', ?, ?, ?)`
      )
      .run(
        appNumber,
        member.id,
        product.id,
        member.branch_id,
        amount,
        String(purpose || 'Working capital expansion').trim(),
        ['LOW', 'MEDIUM', 'HIGH'].includes(String(riskGrade)) ? String(riskGrade) : 'LOW',
        req.authUser!.id,
        now
      );

    const newId = Number(info.lastInsertRowid);
    recordAuditLog({
      actorId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'LOAN_APPLICATION_SUBMITTED',
      entityType: 'loan_application',
      entityId: appNumber,
      ipAddress: getClientIp(req),
      metadata: { memberCode: member.member_code, amount, productCode: product.code },
    });

    broadcastAnalyticsEvent('portfolio_updated', { entity: 'loan_application', id: newId });
    res.status(201).json({ id: newId, applicationNumber: appNumber });
  }
);

apiRouter.post(
  '/loan-applications/:id/approve',
  requireAuth,
  requireRole('Administrator', 'Approving Officer'),
  async (req: AuthedRequest, res: Response) => {
    const appId = Number(req.params.id);
    const { reviewNotes } = req.body ?? {};
    const now = new Date().toISOString();

    try {
      const result = db.transaction(() => {
        const app = db
          .prepare('SELECT * FROM loan_applications WHERE id = ?')
          .get(appId) as any;
        if (!app) throw new Error('NOT_FOUND');
        if (app.status !== 'PENDING_REVIEW') throw new Error('ALREADY_DECIDED');

        const product = db
          .prepare('SELECT * FROM loan_products WHERE id = ?')
          .get(app.product_id) as any;
        const member = db.prepare('SELECT * FROM members WHERE id = ?').get(app.member_id) as any;

        const quote = calculateFlatLoanQuote(
          app.requested_amount,
          product.interest_rate_pct,
          product.term_weeks,
          product.processing_fee_pct
        );

        db.prepare(
          `UPDATE loan_applications
           SET status = 'APPROVED', reviewed_by = ?, review_notes = ?, reviewed_at = ?
           WHERE id = ?`
        ).run(req.authUser!.id, String(reviewNotes || 'Approved for disbursement'), now, appId);

        const loanSeq =
          (db.prepare('SELECT COALESCE(MAX(id), 0) as m FROM loans').get() as { m: number }).m +
          201;
        const loanNumber = `LN-2026-${loanSeq}`;

        const loanInfo = db
          .prepare(
            `INSERT INTO loans (
              loan_number, application_id, member_id, product_id, branch_id, field_officer_id,
              principal_amount, interest_rate_pct, interest_amount, processing_fee, total_payable,
              term_weeks, weekly_installment, paid_amount, outstanding_balance,
              status, days_past_due, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 'READY_FOR_DISBURSEMENT', 0, ?)`
          )
          .run(
            loanNumber,
            appId,
            app.member_id,
            app.product_id,
            app.branch_id,
            member.assigned_field_officer_id || req.authUser!.id,
            quote.principalAmount,
            quote.interestRatePct,
            quote.interestAmount,
            quote.processingFee,
            quote.totalPayable,
            quote.termWeeks,
            quote.weeklyInstallment,
            quote.totalPayable,
            now
          );

        return {
          loanId: Number(loanInfo.lastInsertRowid),
          loanNumber,
          memberEmail: member.email,
          memberName: member.full_name,
          principal: quote.principalAmount,
          appNumber: app.application_number,
        };
      })();

      recordAuditLog({
        actorId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'LOAN_APPLICATION_APPROVED',
        entityType: 'loan_application',
        entityId: result.appNumber,
        ipAddress: getClientIp(req),
        metadata: { loanNumber: result.loanNumber, principal: result.principal },
      });

      await dispatchEmailAlert({
        ruleCode: 'LOAN_APPROVED',
        recipientEmail: result.memberEmail,
        subject: `Loan Application ${result.appNumber} Approved`,
        body: `Dear ${result.memberName}, your loan application (${result.appNumber}) for ${result.principal.toLocaleString()} has been approved and staged as ${result.loanNumber} for cashier disbursement.`,
        triggeredBy: req.authUser!.id,
      });

      broadcastAnalyticsEvent('portfolio_updated', { entity: 'loan', id: result.loanId });
      res.json({ ok: true, loanId: result.loanId, loanNumber: result.loanNumber });
    } catch (err) {
      if (err instanceof Error && err.message === 'NOT_FOUND') {
        res.status(404).json({ error: 'Loan application not found.' });
        return;
      }
      if (err instanceof Error && err.message === 'ALREADY_DECIDED') {
        res.status(409).json({ error: 'Loan application has already been reviewed.' });
        return;
      }
      res.status(500).json({ error: 'Failed to approve loan application.' });
    }
  }
);

apiRouter.post(
  '/loan-applications/:id/reject',
  requireAuth,
  requireRole('Administrator', 'Approving Officer'),
  (req: AuthedRequest, res: Response) => {
    const appId = Number(req.params.id);
    const { reviewNotes } = req.body ?? {};
    const app = db.prepare('SELECT * FROM loan_applications WHERE id = ?').get(appId) as any;
    if (!app) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
    if (app.status !== 'PENDING_REVIEW') {
      res.status(409).json({ error: 'Application has already been reviewed.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare(
      `UPDATE loan_applications
       SET status = 'REJECTED', reviewed_by = ?, review_notes = ?, reviewed_at = ?
       WHERE id = ?`
    ).run(req.authUser!.id, String(reviewNotes || 'Declined by credit committee'), now, appId);

    recordAuditLog({
      actorId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'LOAN_APPLICATION_REJECTED',
      entityType: 'loan_application',
      entityId: app.application_number,
      ipAddress: getClientIp(req),
      metadata: { reason: reviewNotes || 'Declined' },
    });

    broadcastAnalyticsEvent('portfolio_updated', { entity: 'loan_application', id: appId });
    res.json({ ok: true });
  }
);

// ---------- LOANS & DISBURSEMENT ----------

apiRouter.get('/loans', requireAuth, (_req: AuthedRequest, res: Response) => {
  const loans = db
    .prepare(
      `SELECT l.*, m.full_name as member_name, m.member_code, m.phone_masked,
              p.name as product_name, b.name as branch_name,
              fo.full_name as field_officer_name
       FROM loans l
       JOIN members m ON m.id = l.member_id
       JOIN loan_products p ON p.id = l.product_id
       JOIN branches b ON b.id = l.branch_id
       LEFT JOIN users fo ON fo.id = l.field_officer_id
       ORDER BY l.id DESC`
    )
    .all();

  res.json({ loans });
});

apiRouter.get('/loans/:id/schedule', requireAuth, (req: AuthedRequest, res: Response) => {
  const loanId = Number(req.params.id);
  const loan = db.prepare('SELECT * FROM loans WHERE id = ?').get(loanId);
  if (!loan) {
    res.status(404).json({ error: 'Loan not found.' });
    return;
  }
  const schedule = db
    .prepare('SELECT * FROM loan_schedules WHERE loan_id = ? ORDER BY installment_no ASC')
    .all(loanId);
  res.json({ loan, schedule });
});

apiRouter.post(
  '/loans/:id/disburse',
  requireAuth,
  requireRole('Administrator', 'Cashier / Collection Staff'),
  async (req: AuthedRequest, res: Response) => {
    const loanId = Number(req.params.id);
    const now = new Date().toISOString();

    try {
      const outcome = db.transaction(() => {
        const loan = db.prepare('SELECT * FROM loans WHERE id = ?').get(loanId) as any;
        if (!loan) throw new Error('NOT_FOUND');
        if (loan.status !== 'READY_FOR_DISBURSEMENT') throw new Error('INVALID_STATUS');

        const branch = db.prepare('SELECT * FROM branches WHERE id = ?').get(loan.branch_id) as any;
        const member = db.prepare('SELECT * FROM members WHERE id = ?').get(loan.member_id) as any;
        if (branch.cash_drawer_balance < loan.principal_amount) {
          throw new Error('INSUFFICIENT_BRANCH_CASH');
        }

        const schedule = generateRepaymentSchedule(
          now,
          loan.principal_amount,
          loan.interest_amount,
          loan.term_weeks
        );

        const insertSched = db.prepare(
          `INSERT INTO loan_schedules (
            loan_id, installment_no, due_date, principal_due, interest_due, total_due, paid_amount, status
          ) VALUES (?, ?, ?, ?, ?, ?, 0, 'PENDING')`
        );
        for (const inst of schedule) {
          insertSched.run(
            loanId,
            inst.installmentNo,
            inst.dueDate,
            inst.principalDue,
            inst.interestDue,
            inst.totalDue
          );
        }

        db.prepare(
          `UPDATE loans
           SET status = 'ACTIVE', disbursed_by = ?, disbursed_at = ?, next_due_date = ?
           WHERE id = ?`
        ).run(req.authUser!.id, now, schedule[0]?.dueDate || null, loanId);

        db.prepare('UPDATE branches SET cash_drawer_balance = cash_drawer_balance - ? WHERE id = ?').run(
          loan.principal_amount,
          loan.branch_id
        );

        const seqBase =
          (db.prepare('SELECT COALESCE(MAX(id), 0) as m FROM ledger_entries').get() as { m: number })
            .m + 1;

        db.prepare(
          `INSERT INTO ledger_entries (
            entry_code, branch_id, account_type, direction, amount,
            reference_type, reference_id, description, created_by, created_at
          ) VALUES (?, ?, 'LOAN_PRINCIPAL_RECEIVABLE', 'DEBIT', ?, 'LOAN_DISBURSEMENT', ?, ?, ?, ?)`
        ).run(
          `LDG-${String(seqBase).padStart(5, '0')}`,
          loan.branch_id,
          loan.principal_amount,
          loan.loan_number,
          `Disbursed loan ${loan.loan_number} to ${member.full_name}`,
          req.authUser!.id,
          now
        );

        db.prepare(
          `INSERT INTO ledger_entries (
            entry_code, branch_id, account_type, direction, amount,
            reference_type, reference_id, description, created_by, created_at
          ) VALUES (?, ?, 'FEE_INCOME', 'CREDIT', ?, 'PROCESSING_FEE', ?, ?, ?, ?)`
        ).run(
          `LDG-${String(seqBase + 1).padStart(5, '0')}`,
          loan.branch_id,
          loan.processing_fee,
          loan.loan_number,
          `Origination fee collected on ${loan.loan_number}`,
          req.authUser!.id,
          now
        );

        return { loan, member };
      })();

      recordAuditLog({
        actorId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'LOAN_DISBURSED',
        entityType: 'loan',
        entityId: outcome.loan.loan_number,
        ipAddress: getClientIp(req),
        metadata: {
          principal: outcome.loan.principal_amount,
          memberCode: outcome.member.member_code,
        },
      });

      if (outcome.loan.principal_amount >= 50000) {
        const admins = db
          .prepare(`SELECT email FROM users WHERE role = 'Administrator' AND is_active = 1`)
          .all() as Array<{ email: string }>;
        for (const adm of admins) {
          await dispatchEmailAlert({
            ruleCode: 'LARGE_DISBURSEMENT',
            recipientEmail: adm.email,
            subject: `High-Value Disbursement Executed: ${outcome.loan.loan_number}`,
            body: `Cashier ${req.authUser!.email} disbursed ${outcome.loan.principal_amount.toLocaleString()} for ${outcome.member.full_name} (${outcome.loan.loan_number}).`,
            triggeredBy: req.authUser!.id,
          });
        }
      }

      broadcastAnalyticsEvent('disbursement_recorded', {
        loanNumber: outcome.loan.loan_number,
        amount: outcome.loan.principal_amount,
      });

      res.json({ ok: true, loanNumber: outcome.loan.loan_number });
    } catch (err) {
      if (err instanceof Error && err.message === 'NOT_FOUND') {
        res.status(404).json({ error: 'Loan not found.' });
        return;
      }
      if (err instanceof Error && err.message === 'INVALID_STATUS') {
        res.status(409).json({ error: 'Loan is not staged for disbursement.' });
        return;
      }
      if (err instanceof Error && err.message === 'INSUFFICIENT_BRANCH_CASH') {
        res.status(400).json({ error: 'Insufficient branch cash drawer balance for disbursement.' });
        return;
      }
      res.status(500).json({ error: 'Failed to disburse loan.' });
    }
  }
);

// ---------- REPAYMENTS (FIELD OFFICER & CASHIER ENTRY) ----------

apiRouter.get('/repayments', requireAuth, (_req: AuthedRequest, res: Response) => {
  const repayments = db
    .prepare(
      `SELECT r.*, l.loan_number, m.full_name as member_name, m.member_code,
              b.name as branch_name, u.full_name as collector_name, u.role as collector_role
       FROM repayments r
       JOIN loans l ON l.id = r.loan_id
       JOIN members m ON m.id = r.member_id
       JOIN branches b ON b.id = r.branch_id
       LEFT JOIN users u ON u.id = r.collected_by
       ORDER BY r.id DESC
       LIMIT 200`
    )
    .all();

  res.json({ repayments });
});

apiRouter.post(
  '/repayments',
  requireAuth,
  requireRole('Administrator', 'Field Officer', 'Cashier / Collection Staff'),
  async (req: AuthedRequest, res: Response) => {
    const { loanId, amount, paymentChannel, notes } = req.body ?? {};
    const payAmount = Math.round(Number(amount) * 100) / 100;
    const channel = String(paymentChannel || 'FIELD_CASH');

    if (!(payAmount > 0)) {
      res.status(400).json({ error: 'Payment amount must be greater than zero.' });
      return;
    }

    const now = new Date().toISOString();

    try {
      const result = db.transaction(() => {
        const loan = db.prepare('SELECT * FROM loans WHERE id = ?').get(Number(loanId)) as any;
        if (!loan) throw new Error('LOAN_NOT_FOUND');
        if (!['ACTIVE', 'OVERDUE'].includes(loan.status)) throw new Error('LOAN_NOT_ACTIVE');
        if (payAmount > loan.outstanding_balance + 0.01) {
          throw new Error('EXCEEDS_OUTSTANDING');
        }

        const member = db.prepare('SELECT * FROM members WHERE id = ?').get(loan.member_id) as any;

        const interestRatio =
          loan.total_payable > 0 ? loan.interest_amount / loan.total_payable : 0;
        const interestComponent = Math.round(payAmount * interestRatio * 100) / 100;
        const principalComponent = Math.round((payAmount - interestComponent) * 100) / 100;

        const nextPaid = Math.round((loan.paid_amount + payAmount) * 100) / 100;
        const nextOutstanding = Math.max(
          0,
          Math.round((loan.total_payable - nextPaid) * 100) / 100
        );

        // Allocate payment across unpaid installments
        let remainingToApply = payAmount;
        const pendingInst = db
          .prepare(
            `SELECT * FROM loan_schedules
             WHERE loan_id = ? AND status != 'PAID'
             ORDER BY installment_no ASC`
          )
          .all(loan.id) as Array<any>;

        for (const inst of pendingInst) {
          if (remainingToApply <= 0.009) break;
          const owed = Math.round((inst.total_due - inst.paid_amount) * 100) / 100;
          const applied = Math.min(owed, remainingToApply);
          const newInstPaid = Math.round((inst.paid_amount + applied) * 100) / 100;
          const newStatus = newInstPaid >= inst.total_due - 0.01 ? 'PAID' : inst.status;
          db.prepare('UPDATE loan_schedules SET paid_amount = ?, status = ? WHERE id = ?').run(
            newInstPaid,
            newStatus,
            inst.id
          );
          remainingToApply = Math.round((remainingToApply - applied) * 100) / 100;
        }

        const nextOpen = db
          .prepare(
            `SELECT due_date, status FROM loan_schedules
             WHERE loan_id = ? AND status != 'PAID'
             ORDER BY installment_no ASC LIMIT 1`
          )
          .get(loan.id) as { due_date: string; status: string } | undefined;

        const nextLoanStatus =
          nextOutstanding <= 0.01
            ? 'CLOSED'
            : nextOpen && nextOpen.status === 'OVERDUE'
              ? 'OVERDUE'
              : 'ACTIVE';

        const nextDpd = nextLoanStatus === 'ACTIVE' || nextLoanStatus === 'CLOSED' ? 0 : loan.days_past_due;

        db.prepare(
          `UPDATE loans
           SET paid_amount = ?, outstanding_balance = ?, status = ?, days_past_due = ?, next_due_date = ?
           WHERE id = ?`
        ).run(
          nextPaid,
          nextOutstanding,
          nextLoanStatus,
          nextDpd,
          nextOpen?.due_date || null,
          loan.id
        );

        db.prepare('UPDATE branches SET cash_drawer_balance = cash_drawer_balance + ? WHERE id = ?').run(
          payAmount,
          loan.branch_id
        );

        const rSeq =
          (db.prepare('SELECT COALESCE(MAX(id), 0) as m FROM repayments').get() as { m: number }).m +
          1;
        const receiptNumber = `RCP-${String(rSeq).padStart(5, '0')}`;

        const repInfo = db
          .prepare(
            `INSERT INTO repayments (
              receipt_number, loan_id, member_id, branch_id, amount,
              principal_component, interest_component, payment_channel,
              collected_by, notes, collected_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            receiptNumber,
            loan.id,
            loan.member_id,
            loan.branch_id,
            payAmount,
            principalComponent,
            interestComponent,
            channel,
            req.authUser!.id,
            String(notes || 'Field/Cashier collection entry').trim(),
            now
          );

        const lSeq =
          (db.prepare('SELECT COALESCE(MAX(id), 0) as m FROM ledger_entries').get() as { m: number })
            .m + 1;

        db.prepare(
          `INSERT INTO ledger_entries (
            entry_code, branch_id, account_type, direction, amount,
            reference_type, reference_id, description, created_by, created_at
          ) VALUES (?, ?, 'INTEREST_INCOME', 'CREDIT', ?, 'REPAYMENT', ?, ?, ?, ?)`
        ).run(
          `LDG-${String(lSeq).padStart(5, '0')}`,
          loan.branch_id,
          interestComponent,
          receiptNumber,
          `Interest income on ${receiptNumber} (${loan.loan_number})`,
          req.authUser!.id,
          now
        );

        return {
          repaymentId: Number(repInfo.lastInsertRowid),
          receiptNumber,
          loanNumber: loan.loan_number,
          memberEmail: member.email,
          memberName: member.full_name,
          nextOutstanding,
          nextLoanStatus,
        };
      })();

      recordAuditLog({
        actorId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'REPAYMENT_RECORDED',
        entityType: 'repayment',
        entityId: result.receiptNumber,
        ipAddress: getClientIp(req),
        metadata: {
          loanNumber: result.loanNumber,
          amount: payAmount,
          channel,
          remainingBalance: result.nextOutstanding,
        },
      });

      broadcastAnalyticsEvent('repayment_recorded', {
        receiptNumber: result.receiptNumber,
        loanNumber: result.loanNumber,
        amount: payAmount,
        collectorRole: req.authUser!.role,
      });

      res.status(201).json(result);
    } catch (err) {
      if (err instanceof Error && err.message === 'LOAN_NOT_FOUND') {
        res.status(404).json({ error: 'Loan not found.' });
        return;
      }
      if (err instanceof Error && err.message === 'LOAN_NOT_ACTIVE') {
        res.status(400).json({ error: 'Repayments can only be posted to Active or Overdue loans.' });
        return;
      }
      if (err instanceof Error && err.message === 'EXCEEDS_OUTSTANDING') {
        res.status(400).json({ error: 'Payment amount exceeds remaining outstanding balance.' });
        return;
      }
      res.status(500).json({ error: 'Failed to record repayment.' });
    }
  }
);

// ---------- REAL-TIME ANALYTICS DASHBOARD & SSE STREAM ----------

function buildAnalyticsPayload() {
  const loanAgg = db
    .prepare(
      `SELECT
         COUNT(*) as total_loans,
         SUM(CASE WHEN status IN ('ACTIVE', 'OVERDUE') THEN 1 ELSE 0 END) as active_loans,
         SUM(CASE WHEN status = 'OVERDUE' THEN 1 ELSE 0 END) as overdue_loans,
         SUM(CASE WHEN status = 'READY_FOR_DISBURSEMENT' THEN 1 ELSE 0 END) as ready_disbursement_count,
         COALESCE(SUM(CASE WHEN status IN ('ACTIVE', 'OVERDUE', 'CLOSED') THEN principal_amount ELSE 0 END), 0) as total_disbursed_principal,
         COALESCE(SUM(CASE WHEN status IN ('ACTIVE', 'OVERDUE') THEN outstanding_balance ELSE 0 END), 0) as active_outstanding,
         COALESCE(SUM(CASE WHEN status = 'OVERDUE' THEN outstanding_balance ELSE 0 END), 0) as par_amount,
         COALESCE(SUM(paid_amount), 0) as total_collected
       FROM loans`
    )
    .get() as any;

  const pendingApps = (
    db
      .prepare(`SELECT COUNT(*) as c FROM loan_applications WHERE status = 'PENDING_REVIEW'`)
      .get() as { c: number }
  ).c;

  const memberStats = db
    .prepare(
      `SELECT COUNT(*) as total_members, COALESCE(SUM(savings_balance), 0) as total_savings FROM members`
    )
    .get() as { total_members: number; total_savings: number };

  const branchBreakdown = db
    .prepare(
      `SELECT b.id, b.code, b.name, b.region, b.cash_drawer_balance,
              COUNT(DISTINCT m.id) as member_count,
              COALESCE(SUM(CASE WHEN l.status IN ('ACTIVE', 'OVERDUE') THEN l.outstanding_balance ELSE 0 END), 0) as outstanding_portfolio,
              COALESCE(SUM(l.paid_amount), 0) as collected_total
       FROM branches b
       LEFT JOIN members m ON m.branch_id = b.id
       LEFT JOIN loans l ON l.branch_id = b.id
       GROUP BY b.id
       ORDER BY b.id ASC`
    )
    .all();

  const repaymentByChannel = db
    .prepare(
      `SELECT payment_channel as channel, COUNT(*) as count, COALESCE(SUM(amount), 0) as total
       FROM repayments GROUP BY payment_channel`
    )
    .all();

  const recentRepayments = db
    .prepare(
      `SELECT r.receipt_number, r.amount, r.payment_channel, r.collected_at,
              l.loan_number, m.full_name as member_name, u.full_name as collector_name
       FROM repayments r
       JOIN loans l ON l.id = r.loan_id
       JOIN members m ON m.id = r.member_id
       LEFT JOIN users u ON u.id = r.collected_by
       ORDER BY r.id DESC LIMIT 8`
    )
    .all();

  const incomeAgg = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN account_type = 'INTEREST_INCOME' THEN amount ELSE 0 END), 0) as interest_income,
         COALESCE(SUM(CASE WHEN account_type = 'FEE_INCOME' THEN amount ELSE 0 END), 0) as fee_income
       FROM ledger_entries`
    )
    .get() as { interest_income: number; fee_income: number };

  // Build weekly collection vs disbursement trend (last 8 weeks)
  const weeklyTrend: Array<{ label: string; disbursed: number; collected: number }> = [];
  const now = new Date();
  for (let w = 7; w >= 0; w--) {
    const start = new Date(now.getTime() - (w + 1) * 7 * 86400_000);
    const end = new Date(now.getTime() - w * 7 * 86400_000);
    const label = `W-${w === 0 ? 'Now' : w}`;

    const dSum = (
      db
        .prepare(
          `SELECT COALESCE(SUM(principal_amount), 0) as s FROM loans
           WHERE disbursed_at >= ? AND disbursed_at < ?`
        )
        .get(start.toISOString(), end.toISOString()) as { s: number }
    ).s;

    const cSum = (
      db
        .prepare(
          `SELECT COALESCE(SUM(amount), 0) as s FROM repayments
           WHERE collected_at >= ? AND collected_at < ?`
        )
        .get(start.toISOString(), end.toISOString()) as { s: number }
    ).s;

    weeklyTrend.push({
      label,
      disbursed: Math.round(dSum * 100) / 100,
      collected: Math.round(cSum * 100) / 100,
    });
  }

  const activeOut = loanAgg.active_outstanding || 0;
  const parPct = activeOut > 0 ? Math.round((loanAgg.par_amount / activeOut) * 10000) / 100 : 0;
  const totalPayableActive =
    (
      db
        .prepare(
          `SELECT COALESCE(SUM(total_payable), 0) as s FROM loans WHERE status IN ('ACTIVE', 'OVERDUE', 'CLOSED')`
        )
        .get() as { s: number }
    ).s || 0;
  const collectionRatePct =
    totalPayableActive > 0
      ? Math.round((loanAgg.total_collected / totalPayableActive) * 10000) / 100
      : 100;

  return {
    generatedAt: new Date().toISOString(),
    kpis: {
      totalMembers: memberStats.total_members,
      totalSavings: memberStats.total_savings,
      activeLoans: loanAgg.active_loans || 0,
      overdueLoans: loanAgg.overdue_loans || 0,
      pendingApplications: pendingApps,
      readyForDisbursement: loanAgg.ready_disbursement_count || 0,
      totalDisbursedPrincipal: loanAgg.total_disbursed_principal || 0,
      activeOutstandingPortfolio: activeOut,
      totalCollected: loanAgg.total_collected || 0,
      parAmount: loanAgg.par_amount || 0,
      parRatioPct: parPct,
      collectionRatePct,
      interestIncome: Math.round(incomeAgg.interest_income * 100) / 100,
      feeIncome: Math.round(incomeAgg.fee_income * 100) / 100,
    },
    branchBreakdown,
    repaymentByChannel,
    weeklyTrend,
    recentRepayments,
  };
}

apiRouter.get('/analytics/dashboard', requireAuth, (_req: AuthedRequest, res: Response) => {
  res.json(buildAnalyticsPayload());
});

apiRouter.get('/analytics/stream', (req: Request, res: Response) => {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (!token) {
    res.status(401).json({ error: 'Bearer token required for analytics stream.' });
    return;
  }
  const user = authenticateToken(token);
  if (!user) {
    res.status(401).json({ error: 'Invalid session.' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const clientId = `SSE-${crypto.randomBytes(6).toString('hex')}`;
  registerSseClient(clientId, res, user.role);
  res.write(`event: connected\ndata: ${JSON.stringify({ clientId, role: user.role })}\n\n`);

  const keepAlive = setInterval(() => {
    try {
      res.write(`: heartbeat ${Date.now()}\n\n`);
    } catch {
      clearInterval(keepAlive);
    }
  }, 20000);

  req.on('close', () => {
    clearInterval(keepAlive);
    unregisterSseClient(clientId);
  });
});

// ---------- FINANCIAL STATEMENTS & COMPLIANCE REPORTS ----------

apiRouter.get('/accounting/statements', requireAuth, (_req: AuthedRequest, res: Response) => {
  const analytics = buildAnalyticsPayload();
  const cashOnHand = (
    db.prepare('SELECT COALESCE(SUM(cash_drawer_balance), 0) as s FROM branches').get() as {
      s: number;
    }
  ).s;

  const principalCollected = (
    db.prepare('SELECT COALESCE(SUM(principal_component), 0) as s FROM repayments').get() as {
      s: number;
    }
  ).s;

  const ledgerEntries = db
    .prepare(
      `SELECT le.*, b.name as branch_name, u.full_name as created_by_name
       FROM ledger_entries le
       JOIN branches b ON b.id = le.branch_id
       LEFT JOIN users u ON u.id = le.created_by
       ORDER BY le.id DESC LIMIT 100`
    )
    .all();

  const netPrincipalReceivable = Math.max(
    0,
    Math.round((analytics.kpis.totalDisbursedPrincipal - principalCollected) * 100) / 100
  );
  const totalRevenue =
    Math.round((analytics.kpis.interestIncome + analytics.kpis.feeIncome) * 100) / 100;
  const loanLossProvision = Math.round(analytics.kpis.parAmount * 0.25 * 100) / 100;
  const operatingNetSurplus = Math.round((totalRevenue - loanLossProvision) * 100) / 100;

  res.json({
    generatedAt: new Date().toISOString(),
    incomeStatement: {
      interestIncome: analytics.kpis.interestIncome,
      originationFeeIncome: analytics.kpis.feeIncome,
      totalOperatingRevenue: totalRevenue,
      loanLossProvision25PctPar: loanLossProvision,
      netOperatingIncome: operatingNetSurplus,
    },
    balanceSheet: {
      assets: {
        branchCashDrawers: Math.round(cashOnHand * 100) / 100,
        grossLoanPrincipalReceivable: netPrincipalReceivable,
        totalAssets: Math.round((cashOnHand + netPrincipalReceivable) * 100) / 100,
      },
      liabilitiesAndEquity: {
        memberCompulsorySavings: analytics.kpis.totalSavings,
        loanLossReserve: loanLossProvision,
        retainedSurplusAndCapital: Math.round(
          (cashOnHand + netPrincipalReceivable - analytics.kpis.totalSavings - loanLossProvision) *
            100
        ) / 100,
      },
    },
    branchCashDrawers: analytics.branchBreakdown,
    ledgerEntries,
  });
});

apiRouter.get(
  '/reports/export',
  requireAuth,
  requireRole('Administrator', 'Approving Officer', 'Loan Officer', 'Cashier / Collection Staff'),
  (req: AuthedRequest, res: Response) => {
    const reportType = String(req.query.type || 'PORTFOLIO_COMPLIANCE');
    const analytics = buildAnalyticsPayload();
    const loans = db
      .prepare(
        `SELECT l.loan_number, m.member_code, m.full_name as member_name, m.kyc_status,
                b.name as branch_name, p.name as product_name,
                l.principal_amount, l.interest_amount, l.total_payable,
                l.paid_amount, l.outstanding_balance, l.status, l.days_past_due, l.disbursed_at
         FROM loans l
         JOIN members m ON m.id = l.member_id
         JOIN branches b ON b.id = l.branch_id
         JOIN loan_products p ON p.id = l.product_id
         ORDER BY l.id DESC`
      )
      .all();

    const auditSummary = verifyAuditLogChain();

    recordAuditLog({
      actorId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'COMPLIANCE_REPORT_EXPORTED',
      entityType: 'report',
      entityId: reportType,
      ipAddress: getClientIp(req),
      metadata: { reportType, recordCount: loans.length },
    });

    res.json({
      reportType,
      generatedAt: new Date().toISOString(),
      generatedBy: `${req.authUser!.fullName} (${req.authUser!.role})`,
      analytics,
      loans,
      auditIntegrity: auditSummary,
    });
  }
);

// ---------- AUTOMATED EMAIL ALERTS ----------

apiRouter.get('/alerts', requireAuth, (_req: AuthedRequest, res: Response) => {
  const rules = db.prepare('SELECT * FROM alert_rules ORDER BY id ASC').all();
  const alerts = db.prepare('SELECT * FROM email_alerts ORDER BY id DESC LIMIT 60').all();
  res.json({ smtpConfigured: isSmtpConfigured(), rules, alerts });
});

apiRouter.patch(
  '/alerts/rules/:id',
  requireAuth,
  requireRole('Administrator'),
  (req: AuthedRequest, res: Response) => {
    const id = Number(req.params.id);
    const { isEnabled, thresholdValue } = req.body ?? {};
    const existing = db.prepare('SELECT * FROM alert_rules WHERE id = ?').get(id) as any;
    if (!existing) {
      res.status(404).json({ error: 'Alert rule not found.' });
      return;
    }

    const nextEnabled = isEnabled !== undefined ? (isEnabled ? 1 : 0) : existing.is_enabled;
    const nextThreshold =
      thresholdValue !== undefined ? Number(thresholdValue) : existing.threshold_value;

    db.prepare('UPDATE alert_rules SET is_enabled = ?, threshold_value = ?, updated_at = ? WHERE id = ?').run(
      nextEnabled,
      nextThreshold,
      new Date().toISOString(),
      id
    );

    recordAuditLog({
      actorId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'ALERT_RULE_UPDATED',
      entityType: 'alert_rule',
      entityId: existing.rule_code,
      ipAddress: getClientIp(req),
      metadata: { isEnabled: nextEnabled === 1, thresholdValue: nextThreshold },
    });

    res.json({ ok: true });
  }
);

apiRouter.post(
  '/alerts/run-overdue-scan',
  requireAuth,
  requireRole('Administrator', 'Loan Officer', 'Field Officer'),
  async (req: AuthedRequest, res: Response) => {
    const overdueLoans = db
      .prepare(
        `SELECT l.loan_number, l.outstanding_balance, l.days_past_due, m.full_name, m.email
         FROM loans l
         JOIN members m ON m.id = l.member_id
         WHERE l.status = 'OVERDUE'`
      )
      .all() as Array<any>;

    const dispatched: Array<{ loanNumber: string; alertCode: string; status: string }> = [];
    for (const row of overdueLoans) {
      const resAlert = await dispatchEmailAlert({
        ruleCode: 'OVERDUE_REPAYMENT',
        recipientEmail: row.email,
        subject: `Repayment Reminder: Loan ${row.loan_number} (${row.days_past_due} Days Past Due)`,
        body: `Dear ${row.full_name}, your microfinance loan ${row.loan_number} has an outstanding balance of ${row.outstanding_balance.toLocaleString()} and is ${row.days_past_due} days past due. Please contact your branch Field Officer to settle the overdue installment.`,
        triggeredBy: req.authUser!.id,
      });
      dispatched.push({
        loanNumber: row.loan_number,
        alertCode: resAlert.alertCode,
        status: resAlert.deliveryStatus,
      });
    }

    recordAuditLog({
      actorId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'OVERDUE_EMAIL_SCAN_EXECUTED',
      entityType: 'notification',
      entityId: String(dispatched.length),
      ipAddress: getClientIp(req),
      metadata: { count: dispatched.length },
    });

    res.json({ scanned: overdueLoans.length, dispatched });
  }
);

// ---------- AUDIT LOGS & CRYPTOGRAPHIC VERIFICATION ----------

apiRouter.get(
  '/audit-logs',
  requireAuth,
  requireRole('Administrator', 'Approving Officer'),
  (req: AuthedRequest, res: Response) => {
    const actionFilter = String(req.query.action || '').trim();
    const rows = actionFilter
      ? db
          .prepare('SELECT * FROM audit_logs WHERE action LIKE ? ORDER BY id DESC LIMIT 150')
          .all(`%${actionFilter}%`)
      : db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 150').all();

    res.json({ logs: rows });
  }
);

apiRouter.get(
  '/audit-logs/verify',
  requireAuth,
  requireRole('Administrator'),
  (req: AuthedRequest, res: Response) => {
    const verification = verifyAuditLogChain();
    recordAuditLog({
      actorId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'AUDIT_CHAIN_VERIFIED',
      entityType: 'audit_logs',
      entityId: String(verification.totalEntries),
      ipAddress: getClientIp(req),
      metadata: verification,
    });
    res.json(verification);
  }
);

// ---------- API DOCS & ARCHITECTURE EXPLORER ----------

apiRouter.get('/docs/openapi.json', (_req: Request, res: Response) => {
  res.json(openApiSpec);
});

function listDirectoryFiles(rootDir: string): Array<{ path: string; size: number }> {
  if (!fs.existsSync(rootDir)) return [];
  const collected: Array<{ path: string; size: number }> = [];
  function walk(dir: string) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (['__pycache__', 'venv', 'node_modules', 'dist'].includes(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else {
        const rel = path.relative(rootDir, full).replace(/\\/g, '/');
        collected.push({ path: rel, size: fs.statSync(full).size });
      }
    }
  }
  walk(rootDir);
  collected.sort((a, b) => a.path.localeCompare(b.path));
  return collected;
}

apiRouter.get('/architecture/files', requireAuth, (req: AuthedRequest, res: Response) => {
  const scope = req.query.scope === 'frontend' ? 'microfinance-loan-management' : 'microfinance_backend';
  const rootDir = path.resolve(process.cwd(), scope);
  res.json({ scope, files: listDirectoryFiles(rootDir) });
});

apiRouter.get('/architecture/file', requireAuth, (req: AuthedRequest, res: Response) => {
  const scope = req.query.scope === 'frontend' ? 'microfinance-loan-management' : 'microfinance_backend';
  const relPath = String(req.query.path || '');
  const rootDir = path.resolve(process.cwd(), scope);
  const resolved = path.resolve(rootDir, relPath);

  if (!relPath || !resolved.startsWith(rootDir + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'File not found.' });
    return;
  }

  res.json({ scope, path: relPath, content: fs.readFileSync(resolved, 'utf8') });
});

apiRouter.get('/architecture/django-files', requireAuth, (_req: AuthedRequest, res: Response) => {
  const djangoRoot = path.resolve(process.cwd(), 'microfinance_backend');
  res.json({ files: listDirectoryFiles(djangoRoot) });
});

apiRouter.get('/architecture/django-file', requireAuth, (req: AuthedRequest, res: Response) => {
  const relPath = String(req.query.path || '');
  const djangoRoot = path.resolve(process.cwd(), 'microfinance_backend');
  const resolved = path.resolve(djangoRoot, relPath);

  if (!relPath || !resolved.startsWith(djangoRoot + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'File not found.' });
    return;
  }

  res.json({ path: relPath, content: fs.readFileSync(resolved, 'utf8') });
});

// ---------- PUBLIC PORTAL CATALOG & BORROWER LOAN APPLICATION ----------

apiRouter.get('/public/catalog', (_req: Request, res: Response) => {
  ensureBaseConfiguration();
  const products = db
    .prepare('SELECT * FROM loan_products WHERE is_active = 1 ORDER BY min_amount ASC')
    .all();
  const branches = db
    .prepare('SELECT id, code, name, region, address FROM branches ORDER BY id ASC')
    .all();
  res.json({ products, branches });
});

apiRouter.post('/public/quote', (req: Request, res: Response) => {
  const { principalAmount, interestRatePct, termWeeks, processingFeePct } = req.body ?? {};
  const p = Number(principalAmount);
  const r = Number(interestRatePct);
  const t = Number(termWeeks);
  const f = Number(processingFeePct ?? 1.5);
  if (!(p > 0) || !(r >= 0) || !(t > 0)) {
    res.status(400).json({ error: 'Invalid quote parameters.' });
    return;
  }
  res.json({ quote: calculateFlatLoanQuote(p, r, t, f) });
});

apiRouter.post('/public/apply-loan', requireAuth, (req: AuthedRequest, res: Response) => {
  const {
    productId,
    branchId,
    requestedAmount,
    purpose,
    nationalId,
    phone,
    address,
    occupation,
    monthlyIncome,
  } = req.body ?? {};

  const product = db
    .prepare('SELECT * FROM loan_products WHERE id = ? AND is_active = 1')
    .get(Number(productId)) as any;
  const amount = Number(requestedAmount);
  const income = Number(monthlyIncome || 15000);

  if (!product) {
    res.status(404).json({ error: 'Selected loan product not found.' });
    return;
  }
  if (amount < product.min_amount || amount > product.max_amount) {
    res.status(400).json({
      error: `Requested amount must be between $${product.min_amount.toLocaleString()} and $${product.max_amount.toLocaleString()} for ${product.name}.`,
    });
    return;
  }

  const cleanPurpose = String(purpose || '').trim();
  if (!cleanPurpose) {
    res.status(400).json({ error: 'Please describe your loan purpose.' });
    return;
  }

  const now = new Date().toISOString();
  const targetBranchId = Number(branchId) || req.authUser!.branchId || 1;

  try {
    const result = db.transaction(() => {
      let member = db
        .prepare('SELECT * FROM members WHERE email = ?')
        .get(req.authUser!.email) as any;

      if (!member) {
        const cleanNid = String(nationalId || '').trim();
        const cleanPhone = String(phone || '').trim();
        const cleanAddr = String(address || '').trim();
        if (!cleanNid || !cleanPhone || !cleanAddr) {
          throw new Error('KYC_REQUIRED');
        }
        const mSeq =
          (db.prepare('SELECT COALESCE(MAX(id), 0) as m FROM members').get() as { m: number }).m +
          1001;
        const memberCode = `MEM-${mSeq}`;
        const mInfo = db
          .prepare(
            `INSERT INTO members (
              member_code, full_name, national_id_enc, national_id_masked,
              phone_enc, phone_masked, address_enc, bank_account_enc,
              email, occupation, monthly_income, branch_id, assigned_field_officer_id,
              kyc_status, savings_balance, created_by, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 'VERIFIED', 0, ?, ?)`
          )
          .run(
            memberCode,
            req.authUser!.fullName,
            encryptField(cleanNid),
            maskIdentifier(cleanNid, 4),
            encryptField(cleanPhone),
            maskIdentifier(cleanPhone, 4),
            encryptField(cleanAddr),
            encryptField('SELF-SERVICE-ONBOARD'),
            req.authUser!.email,
            String(occupation || 'Independent Business').trim(),
            income,
            targetBranchId,
            req.authUser!.id,
            now
          );
        member = db
          .prepare('SELECT * FROM members WHERE id = ?')
          .get(Number(mInfo.lastInsertRowid));
      }

      const appSeq =
        (db.prepare('SELECT COALESCE(MAX(id), 0) as m FROM loan_applications').get() as { m: number })
          .m + 101;
      const appNumber = `APP-2026-${appSeq}`;

      const appInfo = db
        .prepare(
          `INSERT INTO loan_applications (
            application_number, member_id, product_id, branch_id, requested_amount,
            purpose, status, risk_grade, submitted_by, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, 'PENDING_REVIEW', 'LOW', ?, ?)`
        )
        .run(
          appNumber,
          member.id,
          product.id,
          member.branch_id,
          amount,
          cleanPurpose,
          req.authUser!.id,
          now
        );

      return {
        applicationId: Number(appInfo.lastInsertRowid),
        applicationNumber: appNumber,
        memberCode: member.member_code,
      };
    })();

    recordAuditLog({
      actorId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'BORROWER_LOAN_APPLICATION_SUBMITTED',
      entityType: 'loan_application',
      entityId: result.applicationNumber,
      ipAddress: getClientIp(req),
      metadata: { memberCode: result.memberCode, amount, productCode: product.code },
    });

    broadcastAnalyticsEvent('portfolio_updated', {
      entity: 'loan_application',
      id: result.applicationId,
    });

    res.status(201).json(result);
  } catch (err) {
    if (err instanceof Error && err.message === 'KYC_REQUIRED') {
      res.status(400).json({
        error: 'National ID, phone number, and street address are required for first-time applicants.',
      });
      return;
    }
    res.status(500).json({ error: 'Unable to submit loan application.' });
  }
});

apiRouter.get('/public/my-applications', requireAuth, (req: AuthedRequest, res: Response) => {
  const member = db
    .prepare(
      `SELECT id, member_code, full_name, national_id_masked, phone_masked, occupation, monthly_income, kyc_status, savings_balance
       FROM members WHERE email = ?`
    )
    .get(req.authUser!.email) as any;

  const applications = db
    .prepare(
      `SELECT la.*, p.name as product_name, p.interest_rate_pct, p.term_weeks, b.name as branch_name
       FROM loan_applications la
       JOIN loan_products p ON p.id = la.product_id
       JOIN branches b ON b.id = la.branch_id
       LEFT JOIN members m ON m.id = la.member_id
       WHERE la.submitted_by = ? OR m.email = ?
       ORDER BY la.id DESC`
    )
    .all(req.authUser!.id, req.authUser!.email);

  const loans = member
    ? db
        .prepare(
          `SELECT l.*, p.name as product_name, b.name as branch_name
           FROM loans l
           JOIN loan_products p ON p.id = l.product_id
           JOIN branches b ON b.id = l.branch_id
           WHERE l.member_id = ?
           ORDER BY l.id DESC`
        )
        .all(member.id)
    : [];

  res.json({ member: member || null, applications, loans });
});
