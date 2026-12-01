import { decryptToken } from './crypto.js';
import type { Db } from './db.js';
import { listMedia } from './instagram.js';
import { cors, json, userEmail, webOrigin } from './oauth.js';
import type { Env } from './index.js';

const clean = (v: string | undefined) => (v ?? '').trim();
const enc = encodeURIComponent;

/** POST /media {account_id}: recent posts and reels of one account, only for a signed-in owner/admin who may use that account. The token never leaves the Worker. */
export async function mediaList(request: Request, env: Env, db: Db): Promise<Response> {
  const o = webOrigin(env);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(o) });
  if (request.method !== 'POST' || request.headers.get('origin') !== o) return json({ error: 'not allowed' }, 403, o);
  const jwt = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  const email = jwt ? await userEmail(env, jwt) : null;
  if (!email) return json({ error: 'login required' }, 401, o);
  const body = (await request.json().catch(() => ({}))) as { account_id?: unknown };
  const accountId = typeof body.account_id === 'string' ? body.account_id : '';
  if (!/^[0-9a-f-]{36}$/i.test(accountId)) return json({ error: 'bad account' }, 400, o);
  const [adm] = await db.select<{ role: string }>('admins', `email=eq.${enc(email)}&status=eq.active&select=role&limit=1`);
  if (!adm || (adm.role !== 'owner' && adm.role !== 'admin')) return json({ error: 'not allowed' }, 403, o);
  const [acc] = await db.select<{ id: string; workspace_id: string; ig_user_id: string | null }>('accounts', `id=eq.${accountId}&select=id,workspace_id,ig_user_id&limit=1`);
  if (!acc || !acc.ig_user_id) return json({ error: 'account not connected' }, 404, o);
  let allowed = (await db.select<{ id: string }>('workspaces', `id=eq.${acc.workspace_id}&owner_email=eq.${enc(email)}&select=id&limit=1`)).length > 0;
  if (!allowed && adm.role === 'admin') allowed = (await db.select<{ account_id: string }>('account_access', `account_id=eq.${acc.id}&email=eq.${enc(email)}&select=account_id&limit=1`)).length > 0;
  if (!allowed) return json({ error: 'not allowed' }, 403, o);
  const [tok] = await db.select<{ token_enc: string }>('account_tokens', `account_id=eq.${acc.id}&select=token_enc&limit=1`);
  if (!tok) return json({ ok: false, detail: 'no token, reconnect the account' }, 200, o);
  const r = await listMedia(acc.ig_user_id, await decryptToken(tok.token_enc, clean(env.TOKEN_KEY)));
  return json(r, 200, o);
}
