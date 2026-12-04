import type { Db } from './db.js';

const esc = (t: string) => t.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);

export interface Contact { email: string; phone: string; showPhone: boolean }
export type LegalKind = 'privacy' | 'terms' | 'data-deletion';

/** Public contact details, set by the owner in the Owner Console. */
export async function loadContact(db: Db): Promise<Contact> {
  const [r] = await db.select<{ value: { email?: string; phone?: string; show_phone?: boolean } | null }>('app_settings', 'key=eq.contact&select=value&limit=1');
  const v = r?.value ?? {};
  return { email: (v.email ?? '').trim(), phone: (v.phone ?? '').trim(), showPhone: v.show_phone === true };
}

function contactHtml(c: Contact): string {
  const parts: string[] = [];
  if (c.email) parts.push(`Email: <b>${esc(c.email)}</b>`);
  if (c.phone && c.showPhone) parts.push(`Customer care: <b>${esc(c.phone)}</b>`);
  return parts.length ? parts.join('<br>') : 'Contact details are being set up.';
}

const STYLE = 'body{font:16px/1.6 system-ui,-apple-system,sans-serif;max-width:720px;margin:0 auto;padding:24px;color:#54341F;background:#F7EEE3}h1,h2{font-family:Georgia,serif}a{color:#A66C42}small{color:#8A6B54}';
const UPDATED = '<small>Last updated: 4 December 2026</small>';
const NAV = '<p><a href="/privacy">Privacy Policy</a> · <a href="/terms">Terms of Service</a> · <a href="/data-deletion">Data deletion</a></p>';

const PRIVACY = (c: Contact) => `<h1>LinkChat Privacy Policy</h1>${UPDATED}
<p>LinkChat is a tool that sends a private reply (a direct message) to people who comment on the Instagram posts of the account owner who uses it. This page explains what data we handle.</p>
<h2>What we receive</h2>
<ul><li>From Instagram, through the official Meta API: comments on the connected account's posts and reels, the commenter's Instagram username and ID, the comment ID, and timestamps.</li>
<li>From the account owner: sign-in email, the Instagram account they connect, and the keywords, links and message texts they set up.</li></ul>
<h2>What we do with it</h2>
<ul><li>We match comments with the owner's keywords and send the private reply and link the owner configured, only to people who commented.</li>
<li>We show the owner a list of comments and the delivery status of each message, and counts of link clicks when the owner turns that on.</li>
<li>We keep access tokens encrypted. We do not sell data and we do not use Meta data for advertising.</li>
<li>If the owner adds their own AI key, only the caption of their post is sent to the AI provider they chose, to help write message templates. Comments and usernames are not sent.</li></ul>
<h2>Where it is stored</h2>
<p>Data is stored with our infrastructure providers (Supabase for the database and Cloudflare for hosting). It is kept while the account is active.</p>
<h2>Your choices and deletion</h2>
<p>You can stop receiving messages by replying "stop". You can remove LinkChat's access in Instagram under Settings, Apps and websites. To have your data deleted, see <a href="/data-deletion">our data deletion page</a>.</p>
<h2>Contact</h2><p>${contactHtml(c)}</p>`;

const TERMS = (c: Contact) => `<h1>LinkChat Terms of Service</h1>${UPDATED}
<p>LinkChat helps an Instagram account owner reply privately to people who comment on their posts. By using LinkChat you agree to the following.</p>
<ul><li>You may connect only Instagram accounts that you own or manage.</li>
<li>Messages are sent only to people who commented, through the official Meta API, within Meta's rules (one private reply per comment, within 7 days of the comment).</li>
<li>You are responsible for the links and message texts you set up. Do not send spam, illegal, misleading or harmful content.</li>
<li>We may pause or remove access if these terms or Meta's rules are broken.</li>
<li>The service is provided as it is. We cannot guarantee that Instagram will always allow messages to be delivered.</li></ul>
<h2>Contact</h2><p>${contactHtml(c)}</p>`;

const DELETION = (c: Contact) => `<h1>Delete your data from LinkChat</h1>${UPDATED}
<h2>If you commented on a post and want your data removed</h2>
<p>Contact us with the subject "Delete my data" and your Instagram username. We will remove the comments and messages linked to that username within 7 days and reply when it is done.</p>
<h2>If you are a LinkChat account owner</h2>
<p>Contact us from the email you sign in with. We will disconnect your Instagram account and delete your saved tokens, automations, stored comments and messages within 7 days.</p>
<h2>Remove access yourself</h2>
<p>In Instagram, open Settings, then Apps and websites, and remove LinkChat. This stops all further access immediately.</p>
<h2>Contact</h2><p>${contactHtml(c)}</p>`;

export function legalPage(kind: LegalKind, c: Contact): string {
  const body = kind === 'privacy' ? PRIVACY(c) : kind === 'terms' ? TERMS(c) : DELETION(c);
  const title = kind === 'privacy' ? 'LinkChat Privacy Policy' : kind === 'terms' ? 'LinkChat Terms of Service' : 'LinkChat Data Deletion';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>${STYLE}</style></head><body>${body}${NAV}</body></html>`;
}

export async function legalResponse(db: Db, kind: LegalKind): Promise<Response> {
  return new Response(legalPage(kind, await loadContact(db)), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300', 'x-content-type-options': 'nosniff' } });
}
