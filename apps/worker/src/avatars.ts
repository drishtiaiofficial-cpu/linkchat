import { decryptToken } from './crypto.js';
import { getProfilePic } from './instagram.js';
import type { Db } from './db.js';
import type { Env } from './index.js';

const HOURS = 3_600_000;
const clean = (v: string | undefined) => (v ?? '').trim();

/** Cron helper: refresh the profile picture of the one account that needs it most (never more than one call per tick). */
export async function refreshAvatar(db: Db, env: Env, now: number, log: string[]): Promise<void> {
  const old = new Date(now - 12 * HOURS).toISOString();
  const [acc] = await db.select<{ id: string; ig_user_id: string }>('accounts', `ig_user_id=not.is.null&or=(avatar_at.is.null,avatar_at.lt.${encodeURIComponent(old)})&order=avatar_at.asc.nullsfirst&select=id,ig_user_id&limit=1`);
  if (!acc) return;
  const [tok] = await db.select<{ token_enc: string }>('account_tokens', `account_id=eq.${acc.id}&select=token_enc&limit=1`);
  const patch: { avatar_at: string; avatar_url?: string } = { avatar_at: new Date(now).toISOString() };
  if (tok) {
    try {
      const url = await getProfilePic(acc.ig_user_id, await decryptToken(tok.token_enc, clean(env.TOKEN_KEY)));
      if (url) patch.avatar_url = url;
      else log.push(`avatar none ${acc.id.slice(0, 8)}`);
    } catch (e) { log.push(`avatar error ${String(e).slice(0, 60)}`); }
  }
  await db.update('accounts', `id=eq.${acc.id}`, patch);
}
