import type { NextFunction, Request, Response } from 'express';
import { hashToken } from './crypto.ts';
import { db, type UserRole } from './db.ts';

export interface AuthenticatedUser {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
  branchId: number | null;
  branchName: string | null;
  twoFactorEnabled: boolean;
  twoFactorRequired: boolean;
  sessionId: string;
}

export interface AuthedRequest extends Request {
  authUser?: AuthenticatedUser;
}

export function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || '127.0.0.1';
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

export function authenticateToken(token: string): AuthenticatedUser | null {
  const tokenHash = hashToken(token);
  const now = new Date().toISOString();

  const row = db
    .prepare(
      `SELECT
         s.id as session_id,
         s.expires_at,
         s.revoked_at,
         u.id as user_id,
         u.full_name,
         u.email,
         u.role,
         u.branch_id,
         u.is_active,
         u.two_factor_enabled,
         u.two_factor_required,
         b.name as branch_name
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN branches b ON b.id = u.branch_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as
    | {
        session_id: string;
        expires_at: string;
        revoked_at: string | null;
        user_id: number;
        full_name: string;
        email: string;
        role: UserRole;
        branch_id: number | null;
        is_active: number;
        two_factor_enabled: number;
        two_factor_required: number;
        branch_name: string | null;
      }
    | undefined;

  if (!row) return null;
  if (row.revoked_at !== null) return null;
  if (row.expires_at < now) return null;
  if (row.is_active !== 1) return null;

  db.prepare('UPDATE sessions SET last_seen_at = ? WHERE id = ?').run(now, row.session_id);

  return {
    id: row.user_id,
    fullName: row.full_name,
    email: row.email,
    role: row.role,
    branchId: row.branch_id,
    branchName: row.branch_name,
    twoFactorEnabled: row.two_factor_enabled === 1,
    twoFactorRequired: row.two_factor_required === 1,
    sessionId: row.session_id,
  };
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Provide Authorization: Bearer token.' });
    return;
  }
  const user = authenticateToken(token);
  if (!user) {
    res.status(401).json({ error: 'Invalid, expired, or revoked session.' });
    return;
  }
  req.authUser = user;
  next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(req.authUser.role)) {
      res.status(403).json({
        error: `Forbidden: role "${req.authUser.role}" lacks permission for this action.`,
      });
      return;
    }
    next();
  };
}

// Real-time SSE client registry
type SseClient = { id: string; res: Response; role: UserRole };
const sseClients = new Map<string, SseClient>();

export function registerSseClient(id: string, res: Response, role: UserRole): void {
  sseClients.set(id, { id, res, role });
}

export function unregisterSseClient(id: string): void {
  sseClients.delete(id);
}

export function broadcastAnalyticsEvent(eventType: string, payload: Record<string, unknown>): void {
  const frame = `event: ${eventType}\ndata: ${JSON.stringify({
    type: eventType,
    timestamp: new Date().toISOString(),
    ...payload,
  })}\n\n`;

  for (const [id, client] of sseClients.entries()) {
    try {
      client.res.write(frame);
    } catch {
      sseClients.delete(id);
    }
  }
}
