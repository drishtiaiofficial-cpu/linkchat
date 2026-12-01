import type { Db } from './db.js';

const iso = (ms: number) => new Date(ms).toISOString();

export interface AlertIn { key: string; kind: string; severity: 'info' | 'warn' | 'critical'; message: string; workspace_id?: string | null; account_id?: string | null }

/** One open alert per key: raising it again only refreshes it. */
export async function raiseAlert(db: Db, a: AlertIn, now = Date.now()): Promise<void> {
  await db.insert('alerts', { ...a, last_at: iso(now), resolved_at: null }, { onConflict: 'key' });
}

/** Every 5th minute: warn when queued comments will expire within 12 hours; clear the warning when they no longer will. */
export async function watchdog(db: Db, now: number, log: string[]): Promise<void> {
  if (Math.floor(now / 60_000) % 5 !== 0) return;
  const risky = await db.select<{ account_id: string; workspace_id: string }>('dm_jobs', `status=eq.queued&deadline_at=lt.${encodeURIComponent(iso(now + 12 * 3_600_000))}&select=account_id,workspace_id&limit=5`);
  const seen = new Set<string>();
  for (const r of risky) {
    if (seen.has(r.account_id)) continue;
    seen.add(r.account_id);
    await raiseAlert(db, { key: `deadline_risk:${r.account_id}`, kind: 'deadline_risk', severity: 'warn', message: 'Some comments will expire within 12 hours before a DM can be sent.', account_id: r.account_id, workspace_id: r.workspace_id }, now);
  }
  if (seen.size === 0) await db.update('alerts', 'kind=eq.deadline_risk&resolved_at=is.null', { resolved_at: iso(now) });
  log.push(`watchdog risk=${seen.size}`);
}
