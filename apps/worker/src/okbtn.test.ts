import { describe, it, expect } from 'vitest';
import { okBtn } from './live.js';

describe('okBtn', () => {
  it('accepts a short plain title and trims it', () => {
    expect(okBtn('  Done, following  ')).toBe('Done, following');
  });
  it('rejects empty, long, link or handle titles', () => {
    expect(okBtn('')).toBeNull();
    expect(okBtn(null)).toBeNull();
    expect(okBtn('a'.repeat(21))).toBeNull();
    expect(okBtn('see https://x.co')).toBeNull();
    expect(okBtn('@someone')).toBeNull();
  });
});
