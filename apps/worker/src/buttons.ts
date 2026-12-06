import { sendDm, type DmTarget, type SendOutcome } from './instagram.js';

export interface Btn { kind: 'postback' | 'url'; title: string; payload?: string; url?: string }

const clip = (s: string, n: number): string => s.trim().slice(0, n);

/** Meta Button Template: the buttons sit inside the message bubble (ManyChat style). 1-3 buttons, text up to 640 characters. */
export function buttonMessage(text: string, buttons: Btn[]): Record<string, unknown> {
  const list = buttons.slice(0, 3).map((b) => (b.kind === 'url' ? { type: 'web_url', url: b.url, title: clip(b.title, 20) } : { type: 'postback', payload: b.payload ?? 'LINK', title: clip(b.title, 20) }));
  return { attachment: { type: 'template', payload: { template_type: 'button', text: text.slice(0, 640), buttons: list } } };
}

/** Fallback 1: quick-reply chips (only the tap buttons, not URL buttons). */
export function chipMessage(text: string, buttons: Btn[]): Record<string, unknown> {
  const chips = buttons.filter((b) => b.kind === 'postback').slice(0, 13).map((b) => ({ content_type: 'text', title: clip(b.title, 20), payload: b.payload ?? 'LINK' }));
  return { text, quick_replies: chips };
}

/** The words of a link message without the link itself (the link goes into the button). */
export function leadText(text: string, url: string): string {
  const t = text.split(url).join(' ').replace(/[ \t]{2,}/g, ' ').replace(/\s+([,!.?:])/g, '$1').trim().replace(/[:\-\u2013\u2014]+$/, '').trim();
  return t || 'Here you go \u{1F447}';
}

/** The link DM: a card with an Open link button. If Meta refuses the card, plain text with the link alone on its own line (so it always turns blue). */
export async function sendLinkCard(igId: string, token: string, to: DmTarget, text: string, url: string, title = 'Open link'): Promise<{ res: SendOutcome; via: string }> {
  const lead = leadText(text, url);
  const res = await sendDm(igId, token, to, buttonMessage(lead, [{ kind: 'url', title, url }]));
  if (res.ok || res.error !== 'SEND_FAILED') return { res, via: 'card' };
  return { res: await sendDm(igId, token, to, { text: `${lead}\n\n${url}` }), via: 'text' };
}

/** Tries the button card, then chips, then plain text. Only a plain SEND_FAILED moves to the next try; rate limits and token errors stop at once. */
export async function sendWithButtons(igId: string, token: string, to: DmTarget, text: string, buttons: Btn[]): Promise<{ res: SendOutcome; via: string }> {
  let res = await sendDm(igId, token, to, buttonMessage(text, buttons));
  if (res.ok || res.error !== 'SEND_FAILED') return { res, via: 'card' };
  res = await sendDm(igId, token, to, chipMessage(text, buttons));
  if (res.ok || res.error !== 'SEND_FAILED') return { res, via: 'button' };
  res = await sendDm(igId, token, to, { text: `${text} Reply YES.` });
  return { res, via: 'text' };
}
