import { afterEach, describe, expect, it, vi } from 'vitest';
import { leadText, sendLinkCard } from './buttons.js';
import { extractMessages } from './webhook.js';

describe('link message', () => {
  it('takes the link out of the words (it goes into the button)', () => {
    expect(leadText('Hey sam, here is your link https://example.com/x', 'https://example.com/x')).toBe('Hey sam, here is your link');
    expect(leadText('https://example.com/x', 'https://example.com/x')).toContain('Here you go');
  });
});

describe('link button name', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('uses the name the user chose, and Open link by default', async () => {
    const bodies: string[] = [];
    vi.stubGlobal('fetch', async (_u: string, init: RequestInit) => { bodies.push(String(init.body)); return new Response('{}', { status: 200 }); });
    await sendLinkCard('1', 't', { userId: 'u' }, 'Here you go https://example.com/x', 'https://example.com/x', 'Get the guide');
    await sendLinkCard('1', 't', { userId: 'u' }, 'Here you go https://example.com/x', 'https://example.com/x');
    expect(bodies[0]).toContain('"title":"Get the guide"');
    expect(bodies[1]).toContain('"title":"Open link"');
  });
});

describe('messages inside changes', () => {
  it('reads a message and a button tap sent as changes, and drops our own echo', () => {
    const p = { object: 'instagram', entry: [{ id: '99', changes: [
      { field: 'messages', value: { sender: { id: 'u1' }, recipient: { id: '99' }, message: { mid: 'm1', text: 'hi' } } },
      { field: 'messaging_postbacks', value: { sender: { id: 'u2' }, recipient: { id: '99' }, postback: { mid: 'm2', title: 'Send me the link', payload: 'LINK' } } },
      { field: 'messages', value: { sender: { id: '99' }, recipient: { id: 'u3' }, message: { mid: 'm3', text: 'x', is_echo: true } } },
    ] }] };
    expect(extractMessages(p).map((m) => `${m.sender_id}:${m.text}`)).toEqual(['u1:hi', 'u2:Send me the link']);
  });
});
