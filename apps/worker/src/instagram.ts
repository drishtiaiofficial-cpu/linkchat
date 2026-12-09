const V = 'v27.0';
const G = `https://graph.facebook.com/${V}`;

export function authUrl(appId: string, configId: string, redirectUri: string, state: string): string {
  const q = new URLSearchParams({ client_id: appId, config_id: configId, display: 'popup', override_default_response_type: 'true', redirect_uri: redirectUri, response_type: 'code', state, prompt: 'login' });
  return `https://www.facebook.com/dialog/oauth?${q}`;
}

async function readJson(res: Response, what: string): Promise<Record<string, unknown>> {
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new Error(`${what} failed ${res.status}: ${JSON.stringify(body.error ?? '').slice(0, 150)}`);
  return body;
}

export async function exchangeCode(appId: string, secret: string, redirectUri: string, code: string): Promise<{ token: string; expiresIn: number | null }> {
  const q = new URLSearchParams({ client_id: appId, client_secret: secret, redirect_uri: redirectUri, code });
  const b = await readJson(await fetch(`${G}/oauth/access_token?${q}`), 'code exchange');
  const token = b.access_token as string | undefined;
  if (!token) throw new Error('no token in exchange response');
  return { token, expiresIn: typeof b.expires_in === 'number' ? b.expires_in : null };
}

export interface MediaItem { id: string; kind: string; caption: string; permalink: string; thumb: string | null; at: string }

/** Recent posts and reels, for the post picker. Falls back to fewer fields if Meta refuses some. */
export async function listMedia(igId: string, token: string): Promise<{ ok: true; items: MediaItem[] } | { ok: false; detail: string }> {
  let detail = 'unknown';
  for (const fields of ['id,caption,media_type,media_product_type,permalink,thumbnail_url,media_url,timestamp', 'id,caption,media_type,permalink,timestamp']) {
    const q = new URLSearchParams({ fields, limit: '30', access_token: token });
    let res: Response;
    try { res = await fetch(`${G}/${igId}/media?${q}`); } catch { return { ok: false, detail: 'network' }; }
    const b = (await res.json().catch(() => ({}))) as { data?: Record<string, unknown>[]; error?: { code?: number; message?: string } };
    if (res.ok) {
      const str = (v: unknown): string => (typeof v === 'string' ? v : '');
      const items = (b.data ?? []).filter((d) => d.id).map((d) => {
        const product = str(d.media_product_type);
        const type = str(d.media_type);
        const kind = product === 'REELS' ? 'Reel' : type === 'VIDEO' ? 'Video' : type === 'CAROUSEL_ALBUM' ? 'Carousel' : 'Post';
        return { id: String(d.id), kind, caption: str(d.caption).replace(/\s+/g, ' ').slice(0, 100), permalink: str(d.permalink), thumb: str(d.thumbnail_url) || (type !== 'VIDEO' ? str(d.media_url) : '') || null, at: str(d.timestamp) };
      });
      return { ok: true, items };
    }
    const code = b.error?.code ?? 0;
    detail = `${res.status}/${code} ${String(b.error?.message ?? '').replace(/\s+/g, ' ').slice(0, 150)}`.trim();
    if (res.status === 429 || [4, 17, 32, 613, 190, 102].includes(code)) break;
  }
  return { ok: false, detail };
}

export async function getAccounts(token: string): Promise<{ id: string; username: string }[]> {
  const q = new URLSearchParams({ fields: 'id,username', access_token: token });
  const b = await readJson(await fetch(`${G}/me/assigned_instagram_accounts?${q}`), 'accounts');
  const data = Array.isArray(b.data) ? (b.data as Record<string, unknown>[]) : [];
  return data.filter((d) => d.id).map((d) => ({ id: String(d.id), username: String(d.username ?? '') }));
}

export async function subscribeWebhooks(igId: string, token: string): Promise<boolean> {
  const q = new URLSearchParams({ subscribed_fields: 'comments,messages,messaging_postbacks', access_token: token });
  return (await fetch(`${G}/${igId}/subscribed_apps?${q}`, { method: 'POST' })).ok;
}

export async function debugToken(appId: string, secret: string, token: string): Promise<{ valid: boolean; type: string; expiresAt: number | null; scopes: string[] }> {
  const q = new URLSearchParams({ input_token: token, access_token: `${appId}|${secret}` });
  const b = await readJson(await fetch(`${G}/debug_token?${q}`), 'debug token');
  const d = (b.data ?? {}) as Record<string, unknown>;
  return { valid: d.is_valid === true, type: String(d.type ?? ''), expiresAt: typeof d.expires_at === 'number' ? d.expires_at : null, scopes: Array.isArray(d.scopes) ? (d.scopes as string[]) : [] };
}

export async function getIgUser(igId: string, token: string): Promise<{ ok: boolean; status: number; username: string }> {
  const q = new URLSearchParams({ fields: 'id,username', access_token: token });
  const res = await fetch(`${G}/${igId}?${q}`);
  const b = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: res.ok, status: res.status, username: String(b.username ?? '') };
}

export type SendOutcome = { ok: true } | { ok: false; error: string; detail: string };
export type DmTarget = { commentId: string } | { userId: string };

export async function sendDm(igId: string, token: string, to: DmTarget, message: Record<string, unknown>): Promise<SendOutcome> {
  const q = new URLSearchParams({ access_token: token });
  const recipient = 'commentId' in to ? { comment_id: to.commentId } : { id: to.userId };
  let res: Response;
  try {
    res = await fetch(`${G}/${igId}/messages?${q}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ recipient, message }) });
  } catch { return { ok: false, error: 'NETWORK', detail: 'network' }; }
  if (res.ok) return { ok: true };
  const b = (await res.json().catch(() => ({}))) as { error?: { code?: number; error_subcode?: number; message?: string } };
  const code = b.error?.code ?? 0;
  const detail = `${res.status}/${code}/${b.error?.error_subcode ?? 0} ${String(b.error?.message ?? '').replace(/\s+/g, ' ').slice(0, 150)}`.trim();
  if (res.status === 429 || [4, 17, 32, 613].includes(code)) return { ok: false, error: 'RATE_LIMIT', detail };
  if (code === 190 || code === 102) return { ok: false, error: 'TOKEN_INVALID', detail };
  if (code === 368) return { ok: false, error: 'BLOCKED', detail };
  return { ok: false, error: 'SEND_FAILED', detail };
}

export const sendPrivateReply = (igId: string, token: string, commentId: string, text: string): Promise<SendOutcome> => sendDm(igId, token, { commentId }, { text });

export async function getSubscribedFields(igId: string, token: string): Promise<string[] | null> {
  const q = new URLSearchParams({ access_token: token });
  const res = await fetch(`${G}/${igId}/subscribed_apps?${q}`);
  if (!res.ok) return null;
  const b = (await res.json().catch(() => ({}))) as { data?: { subscribed_fields?: string[] }[] };
  return (b.data ?? []).flatMap((d) => d.subscribed_fields ?? []);
}

/** Debug probe: does Meta's API see the conversation with this person? Returns ids and times only, never text. */
export async function probeConversation(igId: string, userId: string, token: string): Promise<Record<string, unknown>> {
  const q = new URLSearchParams({ platform: 'instagram', user_id: userId, fields: 'messages.limit(3){from,created_time}', access_token: token });
  const res = await fetch(`${G}/${igId}/conversations?${q}`);
  const b = (await res.json().catch(() => ({}))) as { data?: { messages?: { data?: { from?: { id?: string }; created_time?: string }[] } }[]; error?: { message?: string } };
  if (!res.ok) return { ok: false, status: res.status, err: String(b.error?.message ?? '').slice(0, 100) };
  const msgs = (b.data ?? []).flatMap((c) => c.messages?.data ?? []);
  return { ok: true, convos: (b.data ?? []).length, msgs: msgs.map((m) => `${m.from?.id ?? '?'}@${m.created_time ?? '?'}`) };
}

/** Recent messages in the conversation with one person (used only as a backup when the webhook does not arrive). */
export async function listRecentFromUser(igId: string, userId: string, token: string): Promise<{ from: string; at: number; text: string }[] | null> {
  const q = new URLSearchParams({ platform: 'instagram', user_id: userId, fields: 'messages.limit(10){from,created_time,message}', access_token: token });
  const res = await fetch(`${G}/${igId}/conversations?${q}`);
  if (!res.ok) return null;
  const b = (await res.json().catch(() => ({}))) as { data?: { messages?: { data?: { from?: { id?: string }; created_time?: string; message?: string }[] } }[] };
  return (b.data ?? []).flatMap((c) => c.messages?.data ?? []).map((m) => ({ from: m.from?.id ?? '', at: Date.parse(String(m.created_time ?? '').replace(/([+-]\d\d)(\d\d)$/, '$1:$2')), text: m.message ?? '' }));
}

export async function sendPublicReply(commentId: string, token: string, text: string): Promise<SendOutcome> {
  const q = new URLSearchParams({ access_token: token });
  let res: Response;
  try {
    res = await fetch(`${G}/${commentId}/replies?${q}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: text }) });
  } catch { return { ok: false, error: 'NETWORK', detail: 'network' }; }
  if (res.ok) return { ok: true };
  const b = (await res.json().catch(() => ({}))) as { error?: { code?: number; error_subcode?: number; message?: string } };
  const code = b.error?.code ?? 0;
  const detail = `${res.status}/${code}/${b.error?.error_subcode ?? 0} ${String(b.error?.message ?? '').replace(/\s+/g, ' ').slice(0, 150)}`.trim();
  if (res.status === 429 || [4, 17, 32, 613].includes(code)) return { ok: false, error: 'RATE_LIMIT', detail };
  if (code === 190 || code === 102) return { ok: false, error: 'TOKEN_INVALID', detail };
  if (code === 368) return { ok: false, error: 'BLOCKED', detail };
  return { ok: false, error: 'SEND_FAILED', detail };
}

/** Debug probe: can our token read the follow status of a person who interacted with us? Returns flags only. */
export async function probeFollow(userId: string, token: string): Promise<Record<string, unknown>> {
  const q = new URLSearchParams({ fields: 'username,is_user_follow_business,is_business_follow_user', access_token: token });
  const res = await fetch(`${G}/${userId}?${q}`);
  const b = (await res.json().catch(() => ({}))) as { username?: string; is_user_follow_business?: boolean; is_business_follow_user?: boolean; error?: { code?: number; message?: string } };
  if (!res.ok) return { ok: false, status: res.status, code: b.error?.code ?? 0, err: String(b.error?.message ?? '').slice(0, 100) };
  return { ok: true, user: b.username ?? null, follows_us: b.is_user_follow_business ?? null, we_follow: b.is_business_follow_user ?? null };
}

/** Does this person follow the business? true / false, or null when Meta would not tell us. */
export async function isFollowing(userId: string, token: string): Promise<boolean | null> {
  const q = new URLSearchParams({ fields: 'is_user_follow_business', access_token: token });
  const res = await fetch(`${G}/${userId}?${q}`);
  if (!res.ok) return null;
  const b = (await res.json().catch(() => ({}))) as { is_user_follow_business?: boolean };
  return typeof b.is_user_follow_business === 'boolean' ? b.is_user_follow_business : null;
}

/** Profile picture URL of a connected Instagram account, or null. The URL is short-lived, so it is refreshed. */
export async function getProfilePic(igId: string, token: string): Promise<string | null> {
  const q = new URLSearchParams({ fields: 'profile_picture_url', access_token: token });
  const res = await fetch(`${G}/${igId}?${q}`);
  if (!res.ok) return null;
  const b = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  const u = typeof b.profile_picture_url === 'string' ? b.profile_picture_url : '';
  return /^https:\/\/[^\s]{8,1900}$/.test(u) ? u : null;
}
