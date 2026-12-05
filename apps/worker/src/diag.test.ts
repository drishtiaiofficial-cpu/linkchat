import { describe, it, expect } from 'vitest';
import { scrub } from './diag.js';

describe('scrub', () => {
  it('removes anything that looks like a token or secret, at any depth', () => {
    const out = scrub({ id: '1', access_token: 'abc', nested: { app_secret: 'x', ok: true, list: [{ token_value: 'y', n: 2 }] } });
    expect(out).toEqual({ id: '1', nested: { ok: true, list: [{ n: 2 }] } });
  });
});
