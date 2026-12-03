import type { Db } from './db.js';

/** Public address of the bot Worker, used for the optional short link that counts clicks. */
export const BOT_URL = 'https://linkchat-bot.drishtiai-official.workers.dev';

/** The link put into a DM: the saved link, or our short link when the campaign counts clicks. Never written by AI. */
export function sendLink(c: { link_url: string; track_clicks?: boolean | null; short_code?: string | null }): string {
  return c.track_clicks && c.short_code && /^https:\/\//i.test(c.link_url) ? `${BOT_URL}/r/${c.short_code}` : c.link_url;
}

const ROBOT = /bot|crawl|spider|facebookexternalhit|facebot|meta-external|preview|whatsapp|slurp/i;

/** GET /r/<code>: count the click (not for robots or link previews) and send the person on to the saved link. */
export async function redirect(request: Request, db: Db, code: string, run: (p: Promise<unknown>) => void): Promise<Response> {
  if (!/^[a-z0-9]{6,12}$/i.test(code)) return new Response('Not found', { status: 404 });
  const [c] = await db.select<{ id: string; account_id: string; link_url: string }>('campaigns', `short_code=eq.${code}&select=id,account_id,link_url&limit=1`);
  if (!c || !/^https:\/\//i.test(c.link_url)) return new Response('Not found', { status: 404 });
  const ua = request.headers.get('user-agent') ?? '';
  if (request.method === 'GET' && !ROBOT.test(ua)) run(db.insert('link_clicks', { campaign_id: c.id, account_id: c.account_id }));
  return new Response(null, { status: 302, headers: { location: c.link_url, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
}
