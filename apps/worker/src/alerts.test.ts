import { describe, it, expect } from 'vitest';
import { watchdog } from './alerts.js';
import type { Db } from './db.js';

function setup(risky: boolean) {
  const writes: { table: string; data: Record<string, unknown> }[] = [];
  const db: Db = {
    select: async <T,>() => (risky ? [{ account_id: 'a1', workspace_id: 'w1' }] : []) as T[],
    insert: async (table, data) => { writes.push({ table, data: data as Record<string, unknown> }); return true; },
    update: async (table, _q, data) => { writes.push({ table, data: data as Record<string, unknown> }); return true; },
  };
  return { db, writes };
}

describe('watchdog', () => {
  it('raises a deadline warning on the 5 minute mark', async () => {
    const { db, writes } = setup(true);
    await watchdog(db, Date.parse('2026-11-30T15:00:00.000Z'), []);
    expect(writes.some((w) => w.table === 'alerts' && w.data.kind === 'deadline_risk')).toBe(true);
  });
  it('clears the warning when nothing is at risk', async () => {
    const { db, writes } = setup(false);
    await watchdog(db, Date.parse('2026-11-30T15:00:00.000Z'), []);
    expect(writes.some((w) => w.table === 'alerts' && w.data.resolved_at)).toBe(true);
  });
  it('does nothing between the 5 minute marks', async () => {
    const { db, writes } = setup(true);
    await watchdog(db, Date.parse('2026-11-30T15:01:00.000Z'), []);
    expect(writes).toHaveLength(0);
  });
});
