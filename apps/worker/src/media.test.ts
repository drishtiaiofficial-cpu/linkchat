import { afterEach, describe, expect, it, vi } from 'vitest';
import { mediaList } from './media.js';
import { encryptToken } from './crypto.js';
import type { Db } from './db.js';
import type { Env } from './index.js';

const KEY = btoa('A'.repeat(32));
const ID = '11111111-1111-1111-1111-111111111111';
const env: Env = { APP_SECRET: 's', VERIFY_TOKEN: 't', SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_KEY: 'k', TOKEN_KEY: KEY, WEB_URL: 'https://app.example.com' };
afterEach(() => vi.unstubAllGlobals());

async function mkDb(owner = true): Promise<Db> {
  const tok = await encryptToken('SECRET_TOKEN', KEY);
  return {
    select: async <T,>(t: string) => {
      if (t === 'admins') return [{ role: 'owner' }] as T[];
      if (t === 'accounts') return [{ id: ID, workspace_id: 'w1', ig_user_id: '99' }] as T[];
      if (t === 'workspaces') return (owner ? [{ id: 'w1' }] : []) as T[];
      if (t === 'account_tokens') return [{ token_enc: tok }] as T[];
      return [] as T[];
    },
    insert: async () => true,
    update: async () => true,
  };
}
const req = (origin: string | null, auth: string | null, body: unknown = { account_id: ID }) => {
  const h: Record<string, string> = { 'content-type': 'application/json' };
  if (origin) h.origin = origin;
  if (auth) h.authorization = auth;
  return new Request('https://bot.example.com/media', { method: 'POST', headers: h, body: JSON.stringify(body) });
};
function stubFetch(graph: () => Response) {
  vi.stubGlobal('fetch', async (u: string) => (String(u).includes('/auth/v1/user') ? new Response(JSON.stringify({ email: 'o@x.com' }), { status: 200 }) : graph()));
}

describe('POST /media', () => {
  it('rejects a wrong origin and a missing login', async () => {
    stubFetch(() => new Response('{}'));
    expect((await mediaList(req('https://evil.com', 'Bearer j'), env, await mkDb())).status).toBe(403);
    expect((await mediaList(req('https://app.example.com', null), env, await mkDb())).status).toBe(401);
  });
  it('rejects an account the user does not own', async () => {
    stubFetch(() => new Response('{}'));
    expect((await mediaList(req('https://app.example.com', 'Bearer j'), env, await mkDb(false))).status).toBe(403);
  });
  it('returns posts and reels and never the token', async () => {
    stubFetch(() => new Response(JSON.stringify({ data: [{ id: 'm1', caption: 'My reel', media_type: 'VIDEO', media_product_type: 'REELS', permalink: 'https://www.instagram.com/reel/x/', thumbnail_url: 'https://cdn/t.jpg', timestamp: '2026-12-01T10:00:00+0000' }] }), { status: 200 }));
    const res = await mediaList(req('https://app.example.com', 'Bearer j'), env, await mkDb());
    const text = await res.text();
    expect(text).not.toContain('SECRET_TOKEN');
    const j = JSON.parse(text) as { ok: boolean; items: { id: string; kind: string }[] };
    expect(j.ok).toBe(true);
    expect(j.items[0]).toMatchObject({ id: 'm1', kind: 'Reel' });
  });
  it('reports a Meta permission error as text instead of failing', async () => {
    stubFetch(() => new Response(JSON.stringify({ error: { code: 10, message: 'Permission denied' } }), { status: 400 }));
    const j = (await (await mediaList(req('https://app.example.com', 'Bearer j'), env, await mkDb())).json()) as { ok: boolean; detail: string };
    expect(j.ok).toBe(false);
    expect(j.detail).toContain('Permission denied');
  });
});
