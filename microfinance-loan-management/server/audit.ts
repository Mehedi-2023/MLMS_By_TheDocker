import { sha256Hex } from './crypto.ts';
import { db } from './db.ts';

export interface AuditEntryInput {
  actorId?: number | null;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string | number;
  ipAddress: string;
  metadata?: Record<string, unknown>;
}

export function recordAuditLog(input: AuditEntryInput): void {
  const now = new Date().toISOString();
  const metadataJson = JSON.stringify(input.metadata ?? {});

  const tx = db.transaction(() => {
    const lastRow = db
      .prepare('SELECT integrity_hash FROM audit_logs ORDER BY id DESC LIMIT 1')
      .get() as { integrity_hash: string } | undefined;

    const prevHash = lastRow?.integrity_hash ?? 'GENESIS_00000000000000000000000000000000';
    const canonical = [
      prevHash,
      now,
      String(input.actorId ?? 'system'),
      input.actorEmail,
      input.actorRole,
      input.action,
      input.entityType,
      String(input.entityId),
      input.ipAddress,
      metadataJson,
    ].join('|');

    const integrityHash = sha256Hex(canonical);

    db.prepare(
      `INSERT INTO audit_logs (
        actor_id, actor_email, actor_role, action, entity_type, entity_id,
        ip_address, metadata_json, prev_hash, integrity_hash, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      input.actorId ?? null,
      input.actorEmail,
      input.actorRole,
      input.action,
      input.entityType,
      String(input.entityId),
      input.ipAddress,
      metadataJson,
      prevHash,
      integrityHash,
      now
    );
  });

  tx();
}

export function verifyAuditLogChain(): {
  valid: boolean;
  totalEntries: number;
  brokenAtId: number | null;
} {
  const rows = db.prepare('SELECT * FROM audit_logs ORDER BY id ASC').all() as Array<{
    id: number;
    actor_id: number | null;
    actor_email: string;
    actor_role: string;
    action: string;
    entity_type: string;
    entity_id: string;
    ip_address: string;
    metadata_json: string;
    prev_hash: string;
    integrity_hash: string;
    created_at: string;
  }>;

  let expectedPrev = 'GENESIS_00000000000000000000000000000000';
  for (const row of rows) {
    if (row.prev_hash !== expectedPrev) {
      return { valid: false, totalEntries: rows.length, brokenAtId: row.id };
    }
    const canonical = [
      row.prev_hash,
      row.created_at,
      String(row.actor_id ?? 'system'),
      row.actor_email,
      row.actor_role,
      row.action,
      row.entity_type,
      row.entity_id,
      row.ip_address,
      row.metadata_json,
    ].join('|');
    const recomputed = sha256Hex(canonical);
    if (recomputed !== row.integrity_hash) {
      return { valid: false, totalEntries: rows.length, brokenAtId: row.id };
    }
    expectedPrev = row.integrity_hash;
  }

  return { valid: true, totalEntries: rows.length, brokenAtId: null };
}
