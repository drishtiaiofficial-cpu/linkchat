import { decryptToken } from './crypto.js';
import type { Db } from './db.js';
import { debugToken } from './instagram.js';
import { cors, json, userEmail, webOrigin } from './oauth.js';
import type { Env } from './index.js';

const clean = (v: string | undefined) => (v ?? '').trim();
const enc = encodeURIComponent;
const G = 'https://graph.facebook.com/v27.0';

/** Remove anything named like a token from an object before it is shown, in case Meta echoes it back. */
export function scrub(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(scrub);
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([k]) => !/token|secret/i.test(k)).map(([k, x]) => [k, scrub(x)]));
  }
  return v;
}

/** POST /diag {account_id}: owner only. Shows what Meta says about our token's real permissions and about the latest comments Meta refused. Never returns the token. */
async function diagInner(request: Request, env: Env, db: Db): Promise<Response> {
  const o = webOrigin(env);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(o) });
  if (request.method !== 'POST' || request.headers.get('origin') !== o) return json({ error: 'not allowed' }, 403, o);
  const jwt = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  const email = jwt ? await userEmail(env, jwt) : null;
  if (!email) return json({ ok: false, detail: 'Please sign in again.' }, 401, o);
  const [adm] = await db.select<{ role: string }>('admins', `email=eq.${enc(email)}&status=eq.active&select=role&limit=1`);
  if (!adm || adm.role !== 'owner') return json({ ok: false, detail: 'Owner only.' }, 403, o);
  const body = (await request.json().catch(() => ({}))) as { account_id?: unknown };
  const accountId = typeof body.account_id === 'string' ? body.account_id : '';
  if (!/^[0-9a-f-]{36}$/i.test(accountId)) return json({ ok: false, detail: 'bad account' }, 400, o);
  const [acc] = await db.select<{ id: string }>('accounts', `id=eq.${accountId}&select=id&limit=1`);
  const [tok] = acc ? await db.select<{ token_enc: string }>('account_tokens', `account_id=eq.${acc.id}&select=token_enc&limit=1`) : [];
  if (!acc || !tok) return json({ ok: false, detail: 'No token for this account. Reconnect it.' }, 200, o);
  const token = await decryptToken(tok.token_enc, clean(env.TOKEN_KEY));
  let permissions: unknown;
  try { permissions = await debugToken(clean(env.META_APP_ID), clean(env.APP_SECRET), token); } catch (e) { permissions = { error: String(e).slice(0, 200) }; }
  const failed = await db.select<{ comment_id: string; username: string | null; comment_at: string; error: string | null }>('dm_jobs', `account_id=eq.${acc.id}&error=like.*2534025*&select=comment_id,username,comment_at,error&order=comment_at.desc&limit=3`);
  const comments: unknown[] = [];
  for (const j of failed) {
    let status = 0;
    let meta: unknown;
    try {
      const r = await fetch(`${G}/${enc(j.comment_id)}?${new URLSearchParams({ fields: 'id,text,timestamp,username,from,hidden,parent_id', access_token: token })}`);
      status = r.status;
      meta = scrub(await r.json().catch(() => ({})));
    } catch (e) { meta = { error: String(e).slice(0, 200) }; }
    comments.push({ username: j.username, comment_at: j.comment_at, our_error: j.error, meta_status: status, meta_answer: meta });
  }
  return json({ ok: true, permissions: scrub(permissions), comments }, 200, o);
}

/** Same as above, but if anything inside fails the owner sees the reason instead of a blank error. */
export async function diagRoute(request: Request, env: Env, db: Db): Promise<Response> {
  try {
    return await diagInner(request, env, db);
  } catch (e) {
    return json({ ok: false, detail: 'Worker error: ' + String(e).slice(0, 300) }, 200, webOrigin(env));
  }
}
