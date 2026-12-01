import { afterEach, describe, expect, it, vi } from 'vitest';
import { buttonMessage, chipMessage, sendWithButtons } from './buttons.js';

const btns = [{ kind: 'url' as const, title: 'Visit Profile', url: 'https://www.instagram.com/abc/' }, { kind: 'postback' as const, title: "I'm following ✅", payload: 'LINK' }];

describe('button message', () => {
  it('builds a Meta button template', () => {
    const m = buttonMessage('Hi', btns) as { attachment: { type: string; payload: { template_type: string; buttons: { type: string }[] } } };
    expect(m.attachment.type).toBe('template');
    expect(m.attachment.payload.template_type).toBe('button');
    expect(m.attachment.payload.buttons.map((b) => b.type)).toEqual(['web_url', 'postback']);
  });
  it('chips keep only tap buttons', () => {
    const m = chipMessage('Hi', btns) as { quick_replies: unknown[] };
    expect(m.quick_replies).toHaveLength(1);
  });
});

describe('sendWithButtons fallback', () => {
  afterEach(() => vi.unstubAllGlobals());
  const reply = (ok: boolean, status = 400, code = 100) => ({ ok, status, json: async () => ({ error: { code, message: 'x' } }) });

  it('uses the card when Meta accepts it', async () => {
    const f = vi.fn().mockResolvedValue(reply(true, 200));
    vi.stubGlobal('fetch', f);
    const r = await sendWithButtons('1', 't', { userId: 'u' }, 'Hi', btns);
    expect(r.via).toBe('card');
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('falls back card -> chips -> text', async () => {
    const f = vi.fn().mockResolvedValueOnce(reply(false)).mockResolvedValueOnce(reply(false)).mockResolvedValueOnce(reply(true, 200));
    vi.stubGlobal('fetch', f);
    const r = await sendWithButtons('1', 't', { userId: 'u' }, 'Hi', btns);
    expect(r.via).toBe('text');
    expect(r.res.ok).toBe(true);
    expect(f).toHaveBeenCalledTimes(3);
  });
  it('stops on rate limit without trying again', async () => {
    const f = vi.fn().mockResolvedValue(reply(false, 429, 4));
    vi.stubGlobal('fetch', f);
    const r = await sendWithButtons('1', 't', { userId: 'u' }, 'Hi', btns);
    expect(r.res.ok).toBe(false);
    expect(f).toHaveBeenCalledTimes(1);
  });
});
