import type { Db } from './db.js';

/** Public address of the bot Worker, used for the optional short link that counts clicks. */
export const BOT_URL = 'https://linkchat-bot.drishtiai-official.workers.dev';

/** Job ids of the second message end in ':link...'. The click belongs to the original comment. */
export function commentOf(id: string | null | undefined): string | null {
  const c = String(id ?? '').replace(/:link[\d.]*$/, '');
  return /^[A-Za-z0-9_.-]{5,64}$/.test(c) ? c : null;
}

/** The link put into a DM. Clicks are always counted: our short link goes out and it sends the person on to the saved link. Never written by AI. */
export function sendLink(c: { link_url: string; short_code?: string | null }, commentId?: string | null): string {
  if (!c.short_code || !/^https:\/\//i.test(c.link_url)) return c.link_url;
  const who = commentOf(commentId);
  return `${BOT_URL}/r/${c.short_code}${who ? `?c=${encodeURIComponent(who)}` : ''}`;
}

const ROBOT = /bot|crawl|spider|facebookexternalhit|facebot|meta-external|preview|whatsapp|slurp/i;

/** GET /r/<code>: count the click (not for robots or link previews) and send the person on to the saved link. */
export async function redirect(request: Request, db: Db, code: string, run: (p: Promise<unknown>) => void): Promise<Response> {
  if (!/^[a-z0-9]{6,12}$/i.test(code)) return new Response('Not found', { status: 404 });
  const [c] = await db.select<{ id: string; account_id: string; link_url: string }>('campaigns', `short_code=eq.${code}&select=id,account_id,link_url&limit=1`);
  if (!c || !/^https:\/\//i.test(c.link_url)) return new Response('Not found', { status: 404 });
  const ua = request.headers.get('user-agent') ?? '';
  if (request.method === 'GET' && !ROBOT.test(ua)) run(db.insert('link_clicks', { campaign_id: c.id, account_id: c.account_id, comment_id: commentOf(new URL(request.url).searchParams.get('c')) }));
  return new Response(null, { status: 302, headers: { location: c.link_url, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
}
