import { describe, it, expect, vi, afterEach } from 'vitest';
import { pubReply, pubText } from './live.js';
import { encryptToken } from './crypto.js';
import type { Db } from './db.js';
import type { Env } from './index.js';

const KEY = btoa('A'.repeat(32));
const NOW = Date.parse('2026-12-01T14:00:00.000Z');
const env: Env = { APP_SECRET: 's', VERIFY_TOKEN: 't', SUPABASE_URL: 'https://x', SUPABASE_SERVICE_KEY: 'k', TOKEN_KEY: KEY };
const acc = { id: 'a1', workspace_id: 'w1', ig_user_id: '99' };
afterEach(() => vi.unstubAllGlobals());

async function setup(recent: unknown[] = []) {
  const tok = await encryptToken('TOK', KEY);
  const writes: { table: string; data: Record<string, unknown> }[] = [];
  const db: Db = {
    select: async <T,>(t: string, q: string) => {
      if (t === 'dm_jobs' && q.includes('pub_status=eq.pending')) return [{ id: 'j1', comment_id: 'c1', campaign_id: 'k1' }] as T[];
      if (t === 'dm_jobs') return recent as T[];
      if (t === 'campaigns') return [{ reply_comment: true, reply_variants: null }] as T[];
      if (t === 'account_tokens') return [{ token_enc: tok }] as T[];
      return [] as T[];
    },
    insert: async (table, data) => { writes.push({ table, data: data as Record<string, unknown> }); return true; },
    update: async (table, _q, data) => { writes.push({ table, data: data as Record<string, unknown> }); return true; },
  };
  return { db, writes };
}

describe('public comment reply', () => {
  it('replies to the comment and marks it sent', async () => {
    let url = '';
    vi.stubGlobal('fetch', async (u: string) => { url = String(u); return new Response('{}', { status: 200 }); });
    const { db, writes } = await setup();
    await pubReply(db, env, acc, NOW, []);
    expect(url).toContain('/c1/replies');
    expect(writes.some((w) => w.table === 'dm_jobs' && w.data.pub_status === 'sent')).toBe(true);
  });
  it('waits for the 60 second gap', async () => {
    const f = vi.fn();
    vi.stubGlobal('fetch', f);
    const { db } = await setup([{ pub_at: new Date(NOW - 20_000).toISOString() }]);
    await pubReply(db, env, acc, NOW, []);
    expect(f).not.toHaveBeenCalled();
  });
  it('never sends a link or a mention publicly', () => {
    const t = pubText(['Get it at https://x.com', 'Hi @someone', 'Check your DMs'], 'c9');
    expect(t).toBe('Check your DMs');
  });
});
