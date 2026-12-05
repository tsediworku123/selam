import { getSupabaseAdmin } from '@/lib/supabase/admin';

type BucketEntry = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, BucketEntry>();

/**
 * Simple in-process sliding-window rate limiter.
 * Returns { allowed: true } or { allowed: false, retryAfterSeconds }.
 */
export function checkRateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
}): { allowed: true } | { allowed: false; retryAfterSeconds: number } {
  const now = Date.now();
  const existing = buckets.get(params.key);

  if (!existing || existing.resetAt <= now) {
    buckets.set(params.key, { count: 1, resetAt: now + params.windowMs });
    return { allowed: true };
  }

  if (existing.count >= params.limit) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((existing.resetAt - now) / 1000)
    );
    return { allowed: false, retryAfterSeconds };
  }

  existing.count += 1;
  return { allowed: true };
}

/**
 * Extracts a coarse client throttle identifier without storing raw IPs in audit logs.
 */
export function getThrottleKey(request: Request, scope: string): string {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const realIp = request.headers.get('x-real-ip')?.trim();
  const source = forwarded || realIp || 'local';
  return `${scope}:${source}`;
}

/**
 * Writes a privacy-minimized security/audit event without PII, IP addresses, or sensitive text.
 */
export async function writeAuditLog(params: {
  entityType: 'vault' | 'evidence' | 'report' | 'tracking' | 'ussd';
  entityId?: string | null;
  action: string;
  outcome: 'success' | 'denied' | 'error';
  channel?: 'web' | 'ussd' | 'system';
  metadata?: Record<string, string | number | boolean | null>;
}): Promise<void> {
  try {
    const admin = getSupabaseAdmin();
    await admin.from('report_audit_logs').insert({
      entity_type: params.entityType,
      entity_id: params.entityId ?? null,
      action: params.action,
      outcome: params.outcome,
      channel: params.channel ?? 'web',
      metadata: params.metadata ?? {},
    });
  } catch {
    // Audit log failures should not leak internal errors to the client.
  }
}
