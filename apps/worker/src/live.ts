import { AccountQueue, DEFAULT_SAFETY, MAX_DM_PER_PERSON_PER_DAY, compose, personKey, countEmoji, countWords, emptyState, safeName } from '../../../packages/core/src/index.js';
import { decryptToken } from './crypto.js';
import { sendLinkCard, sendWithButtons } from './buttons.js';
import { sendLink } from './track.js';
import { isFollowing, sendDm, sendPublicReply, type DmTarget, type SendOutcome } from './instagram.js';
import type { Db } from './db.js';
import { raiseAlert } from './alerts.js';
import type { Env } from './index.js';

interface Acc { handle?: string | null; id: string; workspace_id: string; ig_user_id: string | null; gap_seconds?: number | null; live_since?: string | null; daily_cap?: number | null; link_gap_seconds?: number | null; pub_gap_seconds?: number | null; person_daily_max?: number | null }
interface Job { id: string; comment_id: string; campaign_id: string | null; from_id: string | null; username: string | null; reel_id: string | null; comment_at: string; stage: string | null; recipient_id: string | null }
interface Camp { id: string; link_url: string; variants: string[]; template: string; flow?: string | null; gate_text?: string | null; gate_button?: string | null; reply_comment?: boolean | null; require_follow?: boolean | null; nudge_text?: string | null; status?: string | null; variant_seq?: number | null; follow_ok_button?: string | null; profile_button?: string | null; link_button?: string | null; link_mode?: string | null; track_clicks?: boolean | null; short_code?: string | null }
interface Hist { from_id: string | null; reel_id: string | null; sent_at: string; stage?: string | null }

const DAY = 86_400_000;
const STOP = new Set(['RATE_LIMIT', 'TOKEN_INVALID', 'BLOCKED']);
const iso = (ms: number) => new Date(ms).toISOString();
const clean = (v: string | undefined) => (v ?? '').trim();
const enc = encodeURIComponent;
const LEASE_MS = 20_000;
/** A person who tapped the button gets the link almost at once; first messages keep the full gap. */
export const LINK_FLOOR_SEC = 3;
const MAX_WAIT_MS = 12_000;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const claimRow = (db: Db, t: string, q: string, p: unknown): Promise<boolean> => (db.claim ? db.claim(t, q, p) : db.update(t, q, p));
/** One run per account at a time (cron and instant webhook runs must never overlap). */
async function lease(db: Db, accId: string, now: number): Promise<boolean> {
  const name = `live_lease:${accId}`;
  const q = `name=eq.${enc(name)}&at=lt.${iso(now - LEASE_MS)}`;
  if (await claimRow(db, 'heartbeat', q, { at: iso(now) })) return true;
  await db.insert('heartbeat', { name, at: iso(0), info: {} }, { onConflict: 'name', ignoreDuplicates: true });
  return claimRow(db, 'heartbeat', q, { at: iso(now) });
}
const inList = (ids: string[]) => `in.(${ids.join(',')})`;

/** Warm-up: week 1 gap 40 / 300 a day, week 2 gap 30 / 800 a day; the user can only slow down, never speed up. */
export function liveConfig(acc: Acc, now: number) {
  const days = acc.live_since ? (now - Date.parse(acc.live_since)) / DAY : 0;
  let gap: number = DEFAULT_SAFETY.gapSec;
  let daily: number = DEFAULT_SAFETY.dailyCap;
  let hourly: number = DEFAULT_SAFETY.hourlyCap;
  if (days < 7) { gap = 40; daily = 300; hourly = 40; } else if (days < 14) { gap = 30; daily = 800; hourly = 80; }
  if (acc.gap_seconds && acc.gap_seconds > gap) gap = acc.gap_seconds;
  if (acc.daily_cap && acc.daily_cap > 0) daily = Math.min(daily, acc.daily_cap);
  return { ...DEFAULT_SAFETY, gapSec: gap, dailyCap: daily, hourlyCap: hourly };
}

/** A custom message is used only if it is short, has at most 3 emoji and no link; otherwise the default is sent. */
const okCustom = (t: string): boolean => t.length <= 400 && countWords(t) <= 45 && countEmoji(t) <= 3 && !/https?:|www\.|\w\.(com|in|me|io|link|app|co)\b/i.test(t);

/** First message of the button flow: never contains a link. A custom text is used only if it is clean. */
export function gateText(camp: Camp, username: string | null, handle?: string | null, needFollow = false): string {
  const name = safeName(username);
  const h = safeName(handle);
  const custom = (camp.gate_text ?? '').trim();
  if (custom && okCustom(custom)) return custom.split('{name}').join(name ?? 'there').split('{handle}').join(h ? `@${h}` : 'us');
  if (needFollow) return `Hey${name ? ` ${name}` : ''}! \u{1F389} Follow ${h ? `@${h}` : 'us'} first, then tap the button below and your link is on its way \u{1F680}`;
  return `Hey${name ? ` ${name}` : ''}! \u{1F389} Thanks for commenting! Tap the button below and your link is on its way \u{1F680}`;
}
/** Errors that are about one comment only (Meta refuses a private reply to it, it already has one, or it was deleted). They say nothing about the account, so they must not stop Live sending. */
export function commentOnlyError(e: string | null | undefined): boolean {
  return !!e && /\/(2534025|10900|2018292)\b/.test(e);
}

const REFUSED: ((k: string) => string)[] = [
  (k) => `I couldn't DM you \u{1F615} Message me the word ${k} and I'll reply right away!`,
  (k) => `DM me the word ${k} and I'll send it over \u{1F64C}`,
  (k) => `Couldn't send you a DM! Message me ${k} and I'll reply asap \u{1F4E9}`,
];

/** Public reply used when Instagram refused the private reply: it asks the person to message us first. No link, no handle. */
export function refusedText(keywords: string[] | null | undefined, seed: string): string {
  const k = (keywords ?? []).map((x) => x.trim()).find((x) => /^[\p{L}\p{N}]{1,20}$/u.test(x)) ?? 'link';
  const n = [...seed].reduce((a, c) => a + c.charCodeAt(0), 0);
  return (REFUSED[n % REFUSED.length] ?? REFUSED[0]!)(k);
}

/** A user-written button title: max 20 chars, no links or handles. Otherwise null (default is used). */
export function okBtn(t?: string | null): string | null {
  const s = (t ?? '').trim();
  if (!s || s.length > 20 || /https?:|www\.|\.com|@/i.test(s)) return null;
  return s;
}

export const MAX_NUDGES = 3;
const NUDGES: ((h: string) => string)[] = [
  (h) => `Hold on! \u{1F440} I can't see you following ${h} yet. Tap Visit Profile, hit Follow, then press the button again \u{1F4AA}`,
  (h) => `Almost there! \u{1F64C} Follow ${h} first, then tap the button and your link lands right away \u{1F680}`,
  (h) => `Last try! \u{1F64F} Follow ${h}, come back and tap the button once more. Your link is waiting \u2728`,
];

/** The reminder sent when someone taps before following. Default texts rotate (n = reminders already sent); a custom text is used as written. */
export function nudgeText(camp: Camp, handle?: string | null, n = 0): string {
  const h = safeName(handle);
  const who = h ? `@${h}` : 'us';
  const custom = (camp.nudge_text ?? '').trim();
  if (custom && okCustom(custom)) return custom.split('{handle}').join(who);
  return (NUDGES[Math.abs(n) % NUDGES.length] ?? NUDGES[0]!)(who);
}
const buttonTitle = (camp: Camp): string => (camp.gate_button ?? '').trim().slice(0, 20) || 'Send me the link';

/** Live sending: at most one DM per account per cron tick. Off unless the LIVE_ENABLED secret is "true". Returns DB calls used. */
export async function runLive(raw: Db, env: Env, now: number, log: string[]): Promise<number> {
  if (clean(env.LIVE_ENABLED) !== 'true') return 0;
  let calls = 0;
  const db: Db = {
    select: <T,>(t: string, q: string) => { calls++; return raw.select<T>(t, q); },
    insert: (t, r, o) => { calls++; return raw.insert(t, r, o); },
    update: (t, q, p) => { calls++; return raw.update(t, q, p); },
    claim: (t, q, p) => { calls++; return raw.claim ? raw.claim(t, q, p) : raw.update(t, q, p); },
  };
  const accs = await db.select<Acc>('accounts', 'mode=eq.live&status=eq.active&select=*&limit=2');
  for (const acc of accs) {
    if (!(await lease(db, acc.id, now))) { log.push(`live ${acc.id.slice(0, 8)} busy`); continue; }
    try { await liveOne(db, env, acc, now, log); } catch (e) { log.push(`live error ${acc.id.slice(0, 8)} ${String(e).slice(0, 80)}`); }
    try { await pubReply(db, env, acc, now, log); } catch (e) { log.push(`pub error ${acc.id.slice(0, 8)} ${String(e).slice(0, 80)}`); }
    // Finished: free the lease at once, so a comment that arrives right now is not made to wait for the next cron run.
    await db.update('heartbeat', `name=eq.${enc(`live_lease:${acc.id}`)}`, { at: iso(0) });
  }
  return calls;
}

async function liveOne(db: Db, env: Env, acc: Acc, now0: number, log: string[]): Promise<void> {
  let now = now0;
  const id = acc.id;
  const tag = id.slice(0, 8);
  const stop = async (why: string) => {
    await db.update('accounts', `id=eq.${id}`, { mode: 'dry_run' });
    await raiseAlert(db, { key: `live_stopped:${id}`, kind: 'live_stopped', severity: 'critical', message: `Live sending stopped automatically: ${why}`, account_id: id, workspace_id: acc.workspace_id }, now);
    log.push(`LIVE STOPPED ${tag} ${why}`);
  };
  if (!acc.ig_user_id) { log.push(`live ${tag} no ig id`); return; }
  let jobs = await db.select<Job>('dm_jobs', `account_id=eq.${id}&status=eq.queued&order=comment_at.asc&limit=200&select=id,comment_id,campaign_id,from_id,username,reel_id,comment_at,stage,recipient_id`);
  if (jobs.length === 0) return;
  // The reads do not depend on each other: ask for all of them at once (one wait instead of six).
  const [recent, [tokRow], hist, optout, campRows, [qs]] = await Promise.all([
    db.select<{ status: string; error: string | null }>('dm_jobs', `account_id=eq.${id}&status=in.(sent,failed)&order=sent_at.desc.nullslast&limit=20&select=status,error`),
    db.select<{ token_enc: string }>('account_tokens', `account_id=eq.${id}&select=token_enc&limit=1`),
    db.select<Hist>('dm_jobs', `account_id=eq.${id}&status=eq.sent&sent_at=gte.${iso(now - DAY)}&order=sent_at.desc&limit=2000&select=from_id,reel_id,sent_at,stage`),
    db.select<{ ig_user_id: string }>('contacts', `account_id=eq.${id}&opted_out=eq.true&select=ig_user_id`),
    db.select<Camp>('campaigns', `account_id=eq.${id}&select=id,link_url,variants,template,flow,gate_text,gate_button,reply_comment,require_follow,nudge_text,status,variant_seq,follow_ok_button,profile_button,link_button,link_mode,track_clicks,short_code`),
    db.select<{ state: { nextAllowedAt?: number; runStart?: number | null } }>('queue_state', `account_id=eq.${id}&select=state&limit=1`),
  ]);
  if (recent.filter((r) => r.status === 'failed' && r.error !== 'compose_failed' && r.error !== 'sending' && !commentOnlyError(r.error)).length >= 3) { await stop('3 failures in last 20'); return; }
  if (!tokRow) { log.push(`live ${tag} no token`); return; }
  const token = await decryptToken(tokRow.token_enc, clean(env.TOKEN_KEY));
  const camps = new Map(campRows.map((c) => [c.id, c]));
  // A paused or removed automation sends nothing; its waiting jobs stay queued until it is resumed or they expire.
  jobs = jobs.filter((j) => { const st = camps.get(String(j.campaign_id))?.status; return st !== 'paused' && st !== 'archived'; });
  if (jobs.length === 0) return;
  const saved = qs?.state ?? {};

  const sentAt = hist.map((h) => Date.parse(h.sent_at)).reverse();
  const lastDm = new Map<string, number>();
  for (const h of [...hist].reverse()) if (h.from_id) lastDm.set(personKey(h.from_id, h.reel_id), Date.parse(h.sent_at));
  const q = new AccountQueue(liveConfig(acc, now), Math.random);
  q.state = { ...emptyState(), sentAt, lastSentAt: sentAt.length ? sentAt[sentAt.length - 1]! : null, nextAllowedAt: saved.nextAllowedAt ?? 0, runStart: saved.runStart ?? null };
  q.seed(lastDm, hist[0]?.reel_id ?? null, optout.map((o) => o.ig_user_id));
  const byId = new Map(jobs.map((j) => [j.id, j]));
  // The link message of the button flow is a reply to a person who already answered, so it has its own person key.
  const perPerson = new Map<string, number>();
  for (const h of hist) if (h.from_id && h.stage !== 'link') perPerson.set(h.from_id, (perPerson.get(h.from_id) ?? 0) + 1);
  const maxPer = acc.person_daily_max && acc.person_daily_max > 0 ? acc.person_daily_max : MAX_DM_PER_PERSON_PER_DAY;
  // People who tapped the button come first: while any link is waiting, first messages wait.
  const hasLink = jobs.some((j) => j.stage === 'link');
  for (const j of jobs) {
    if (j.stage === 'link') q.enqueue(j.id, j.reel_id ?? 'none', `${j.from_id ?? j.id}#link`, Date.parse(j.comment_at), j.from_id ?? j.id);
    else if (!hasLink && (perPerson.get(j.from_id ?? '') ?? 0) < maxPer) q.enqueue(j.id, j.reel_id ?? 'none', personKey(j.from_id ?? j.id, j.reel_id), Date.parse(j.comment_at), j.from_id ?? j.id);
  }

  // Short gap only for the link a person asked for (never below the hard floor); a first message never uses it.
  let touched = false;
  const origNext = q.state.nextAllowedAt;
  if (hasLink && q.state.lastSentAt) q.state.nextAllowedAt = Math.min(origNext, q.state.lastSentAt + Math.max(LINK_FLOOR_SEC, acc.link_gap_seconds ?? 0) * 1000);
  let p = q.prepare(now);
  // A short wait (a few seconds) is waited out here instead of being left for the next cron run.
  if (p.kind === 'wait' && p.reason === 'gap' && p.retryAt - now <= MAX_WAIT_MS) {
    const w = p.retryAt - now + 50;
    await sleep(w);
    now += w;
    p = q.prepare(now);
  }
  log.push(`live ${tag} jobs=${jobs.length} ${p.kind}${p.kind === 'wait' ? `:${p.reason}` : ''} +${Date.now() - now0}ms`);
  let stopWhy: string | null = null;
  if (p.kind === 'ready') {
    const row = byId.get(p.job.id)!;
    const isLink = row.stage === 'link';
    const camp = row.campaign_id ? camps.get(row.campaign_id) : undefined;
    const useGate = !isLink && camp?.flow === 'gate';
    const r = camp && !useGate ? compose({ template: camp.template, link: sendLink(camp, row.comment_id), variants: camp.variants, username: row.username, seq: camp.variant_seq ?? 0 }) : null;
    const nudge = !!(isLink && camp?.require_follow && row.recipient_id && (await isFollowing(row.recipient_id, token)) === false);
    const handle = safeName(acc.handle);
    const nudgeTries = nudge ? ((await db.select<{ tries: number | null }>('dm_gates', `account_id=eq.${id}&comment_id=eq.${enc(row.comment_id.replace(/:link[\d.]*$/, ''))}&select=tries&limit=1`))[0]?.tries ?? 0) : 0;
    const text = !camp ? null : nudge ? nudgeText(camp, acc.handle, nudgeTries) : useGate ? gateText(camp, row.username, acc.handle) : r && r.ok ? r.text : null;
    if (nudge && nudgeTries >= MAX_NUDGES) {
      // Reminders are used up: stay quiet. If they follow later and tap again, the link goes out at once.
      touched = true; q.complete(p.job, { ok: false, error: 'COMPOSE_FAILED' }, now);
      await db.update('dm_jobs', `id=eq.${row.id}`, { status: 'skipped', error: 'follow_nudge_limit' });
      await db.update('dm_gates', `account_id=eq.${id}&comment_id=eq.${enc(row.comment_id.replace(/:link[\d.]*$/, ''))}`, { status: 'waiting' });
    } else if (!camp || !text || (isLink && !row.recipient_id)) {
      touched = true; q.complete(p.job, { ok: false, error: 'COMPOSE_FAILED' }, now);
      await db.update('dm_jobs', `id=eq.${row.id}`, { status: 'failed', error: 'compose_failed' });
    } else if (await claimRow(db, 'dm_jobs', `id=eq.${row.id}&status=eq.queued`, { status: 'failed', error: 'sending', message: text, attempts: 1 })) {
      // Marked before the Meta call: a crash can never cause a second DM for the same job.
      const to: DmTarget = isLink ? { userId: row.recipient_id! } : { commentId: row.comment_id };
      let res: SendOutcome;
      let via = 'text';
      if (useGate || nudge) {
        const prof = handle ? { kind: 'url' as const, title: okBtn(camp.profile_button) ?? 'Visit Profile', url: `https://www.instagram.com/${handle}/` } : null;
        const tap = { kind: 'postback' as const, title: nudge ? (okBtn(camp.follow_ok_button) ?? "I'm following ✅") : buttonTitle(camp), payload: 'LINK' };
        const out = await sendWithButtons(acc.ig_user_id, token, to, text, nudge && prof ? [prof, tap] : [tap]);
        res = out.res;
        via = nudge ? `nudge_${out.via}` : out.via;
      } else if (camp && camp.link_mode !== 'plain' && (isLink || (r && r.ok))) {
        // The link goes in a card with an Open link button (the default). If Meta refuses the card, plain text with the link goes out.
        const out = await sendLinkCard(acc.ig_user_id, token, to, text, sendLink(camp, row.comment_id), okBtn(camp.link_button) ?? 'Open link');
        res = out.res;
        via = `link_${out.via}`;
      } else res = await sendDm(acc.ig_user_id, token, to, { text });
      touched = true; q.complete(p.job, res.ok ? { ok: true } : { ok: false, error: res.error }, Date.now());
      await db.update('dm_jobs', `id=eq.${row.id}`, res.ok ? { status: 'sent', sent_at: iso(Date.now()), error: nudge ? 'follow_nudge' : null, ...(!isLink && camp.reply_comment ? { pub_status: 'pending' } : {}) } : { status: 'failed', sent_at: iso(Date.now()), error: res.detail, ...(!isLink && camp.reply_comment && commentOnlyError(res.detail) ? { pub_status: 'pending' } : {}) });
      if (res.ok && !nudge && r && r.ok && r.source === 'variant' && camp) await db.update('campaigns', `id=eq.${camp.id}`, { variant_seq: (camp.variant_seq ?? 0) + 1 });
      if (!isLink) await db.update('comments', `comment_id=eq.${enc(row.comment_id)}`, { status: res.ok ? 'sent' : 'failed' });
      if (!res.ok && !isLink && row.from_id && commentOnlyError(res.detail)) {
        // Instagram refused the private reply. If this person messages us first, the normal button flow can then send the link.
        await db.insert('dm_gates', { workspace_id: acc.workspace_id, account_id: id, dm_job_id: row.id, comment_id: row.comment_id, igsid: row.from_id, campaign_id: camp.id, username: row.username, reel_id: row.reel_id, status: 'waiting', via: 'text' });
      }
      if (res.ok && useGate && row.from_id) {
        await db.insert('dm_gates', { workspace_id: acc.workspace_id, account_id: id, dm_job_id: row.id, comment_id: row.comment_id, igsid: row.from_id, campaign_id: camp.id, username: row.username, reel_id: row.reel_id, status: 'waiting', via });
      }
      const origComment = row.comment_id.replace(/:link[\d.]*$/, '');
      if (res.ok && isLink && !nudge) await db.update('dm_gates', `account_id=eq.${id}&comment_id=eq.${enc(origComment)}`, { status: 'delivered', delivered_at: iso(now) });
      if (res.ok && nudge) {
        const [gt] = await db.select<{ tries: number | null }>('dm_gates', `account_id=eq.${id}&comment_id=eq.${enc(origComment)}&select=tries&limit=1`);
        await db.update('dm_gates', `account_id=eq.${id}&comment_id=eq.${enc(origComment)}`, { status: 'waiting', replied_at: iso(now), tries: (gt?.tries ?? 0) + 1 });
      }
      if (!res.ok && STOP.has(res.error)) stopWhy = res.error;
      log.push(res.ok ? `sent ${tag} ${isLink ? 'link' : useGate ? `gate:${via}` : 'direct'} +${Date.now() - now0}ms` : `send failed ${tag} ${res.detail}`);
    }
  }
  const gone = q.all.filter((j) => j.status === 'expired' || j.status === 'skipped');
  for (const j of gone) await db.update('dm_jobs', `id=eq.${j.id}`, { status: 'skipped', error: j.status === 'expired' ? 'expired' : j.skipReason });
  const expired = gone.filter((j) => j.status === 'expired').map((j) => byId.get(j.id)!).filter((j) => j.stage !== 'link').map((j) => j.comment_id);
  if (expired.length) await db.update('comments', `comment_id=${inList(expired)}`, { status: 'expired' });
  await db.insert('queue_state', { account_id: id, state: { nextAllowedAt: touched ? q.state.nextAllowedAt : origNext, runStart: q.state.runStart }, updated_at: iso(now) }, { onConflict: 'account_id' });
  if (stopWhy) await stop(stopWhy);
}

const PUB_DEFAULTS = ['Sent! Check your DMs 📩', 'Done, check your inbox!', 'Just sent you a DM!', 'Check your DMs, it is there!'];
const PUB_PER_HOUR = 40;
const inQuiet = (now: number) => {
  const h = Math.floor(((now + 330 * 60_000) % DAY) / 3_600_000);
  return h >= DEFAULT_SAFETY.quietStartHour && h < DEFAULT_SAFETY.quietEndHour;
};

/** Public comment reply text: own variants only if clean (short, one emoji, no link, no @); the pick varies per comment. */
export function pubText(variants: string[] | null | undefined, commentId: string, seq?: number): string {
  const ok = (variants ?? []).map((v) => v.trim()).filter((v) => v && v.length <= 80 && countEmoji(v) <= 1 && !/https?:|www\.|@|\w\.(com|in|me|io|link|app|co)\b/i.test(v));
  const list = ok.length ? ok : PUB_DEFAULTS;
  if (typeof seq === 'number') return list[seq % list.length]!;
  let h = 0;
  for (const c of commentId) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return list[h % list.length]!;
}

/** At most one public reply per tick per account, only after the DM went out, with its own slower gap and hourly cap. */
export async function pubReply(db: Db, env: Env, acc: Acc, now: number, log: string[]): Promise<void> {
  if (inQuiet(now)) return;
  const [job] = await db.select<{ id: string; comment_id: string; campaign_id: string | null; status: string | null; error: string | null }>('dm_jobs', `account_id=eq.${acc.id}&pub_status=eq.pending&order=sent_at.asc&limit=1&select=id,comment_id,campaign_id,status,error`);
  if (!job) return;
  const recent = await db.select<{ pub_at: string }>('dm_jobs', `account_id=eq.${acc.id}&pub_status=eq.sent&pub_at=gte.${iso(now - 3_600_000)}&order=pub_at.desc&limit=60&select=pub_at`);
  const gap = Math.max(60, acc.pub_gap_seconds ?? 0) * 1000;
  if (recent.length >= PUB_PER_HOUR || (recent[0] && now - Date.parse(recent[0].pub_at) < gap)) return;
  const [camp] = job.campaign_id ? await db.select<{ reply_comment: boolean | null; reply_variants: string[] | null; status: string | null; reply_seq: number | null; keywords: string[] | null }>('campaigns', `id=eq.${job.campaign_id}&select=reply_comment,reply_variants,status,reply_seq,keywords&limit=1`) : [];
  if (!camp?.reply_comment || camp.status === 'paused' || camp.status === 'archived') { await db.update('dm_jobs', `id=eq.${job.id}`, { pub_status: 'skipped' }); return; }
  const [tok] = await db.select<{ token_enc: string }>('account_tokens', `account_id=eq.${acc.id}&select=token_enc&limit=1`);
  if (!tok || !acc.ig_user_id) return;
  const refused = job.status === 'failed' && commentOnlyError(job.error);
  const res = await sendPublicReply(job.comment_id, await decryptToken(tok.token_enc, clean(env.TOKEN_KEY)), refused ? refusedText(camp.keywords, job.comment_id) : pubText(camp.reply_variants, job.comment_id, camp.reply_seq ?? 0));
  await db.update('dm_jobs', `id=eq.${job.id}`, { pub_status: res.ok ? 'sent' : 'failed', pub_at: iso(now) });
  if (res.ok && !refused && job.campaign_id) await db.update('campaigns', `id=eq.${job.campaign_id}`, { reply_seq: (camp.reply_seq ?? 0) + 1 });
  log.push(res.ok ? `pub sent ${acc.id.slice(0, 8)}` : `pub failed ${acc.id.slice(0, 8)} ${res.detail}`);
  if (!res.ok && STOP.has(res.error)) {
    await db.update('campaigns', `id=eq.${job.campaign_id}`, { reply_comment: false });
    await raiseAlert(db, { key: `pub_problem:${acc.id}`, kind: 'pub_problem', severity: 'warn', message: `Public replies were switched off automatically: ${res.error}`, account_id: acc.id, workspace_id: acc.workspace_id }, now);
  }
}
