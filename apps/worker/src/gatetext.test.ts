import { describe, expect, it } from 'vitest';
import { gateText, nudgeText } from './live.js';

const camp = { id: 'k', link_url: 'https://example.com/x', variants: [], template: '', flow: 'gate', require_follow: true };

describe('custom messages', () => {
  it('uses a warm custom first message (up to 45 words, 3 emoji) and fills the name', () => {
    const t = gateText({ ...camp, gate_text: "Hey {name}! So glad you're here \u{1F60A} Tap below and I'll send you the access in just a moment ✨" }, 'alex', 'me');
    expect(t).toContain('Hey alex!');
    expect(t).toContain('access');
  });
  it('falls back to the default when the custom text has a link or too many emoji', () => {
    expect(gateText({ ...camp, gate_text: 'Go to example.com now' }, 'alex', 'me')).toContain('Tap the button');
    expect(gateText({ ...camp, gate_text: '\u{1F60A}\u{1F60A}\u{1F60A}\u{1F60A} hi' }, 'alex', 'me')).toContain('Tap the button');
  });
  it('asks to follow in the first message only when Meta says they do not follow', () => {
    expect(gateText({ ...camp }, 'alex', 'me', true)).toContain('Follow @me first');
    expect(gateText({ ...camp }, 'alex', 'me')).not.toContain('Follow @me');
  });
  it('custom follow reminder fills {handle}; a bad one falls back to the default', () => {
    expect(nudgeText({ ...camp, nudge_text: 'Almost! Follow {handle} then tap' }, 'me')).toBe('Almost! Follow @me then tap');
    expect(nudgeText({ ...camp, nudge_text: 'see example.com' }, 'me')).toContain('@me');
  });
});
