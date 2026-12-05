import { describe, it, expect } from 'vitest';
import { refusedText } from './live.js';

describe('refusedText', () => {
  it('names the keyword, stays short, and has no link or handle', () => {
    for (const seed of ['a', 'b', 'c', 'dd', 'ee']) {
      const t = refusedText(['price', 'link'], seed);
      expect(t).toContain('price');
      expect(t.length).toBeLessThanOrEqual(80);
      expect(t).not.toMatch(/https?:|www\.|@/);
      expect((t.match(/\p{Extended_Pictographic}/gu) ?? []).length).toBeLessThanOrEqual(1);
    }
  });
  it('falls back to link when the keywords are not plain words', () => {
    expect(refusedText(['bad word!', ''], 'x')).toContain('link');
    expect(refusedText(null, 'x')).toContain('link');
  });
});
