import { describe, it, expect } from 'vitest';
import { MAX_NUDGES, nudgeText } from './live.js';

const camp = { id: 'c', link_url: 'https://a.example', variants: [], template: '' } as never;

describe('follow reminders', () => {
  it('rotate through different default texts and always name the account', () => {
    const t = [0, 1, 2].map((n) => nudgeText(camp, 'me', n));
    expect(new Set(t).size).toBe(3);
    t.forEach((x) => expect(x).toContain('@me'));
    expect(nudgeText(camp, 'me', 3)).toBe(t[0]);
  });
  it('use a custom text as written for every reminder', () => {
    const c = { id: 'c', link_url: 'https://a.example', variants: [], template: '', nudge_text: 'Please follow {handle} first' } as never;
    expect(nudgeText(c, 'me', 0)).toBe('Please follow @me first');
    expect(nudgeText(c, 'me', 2)).toBe('Please follow @me first');
  });
  it('stops after three reminders', () => {
    expect(MAX_NUDGES).toBe(3);
  });
});
