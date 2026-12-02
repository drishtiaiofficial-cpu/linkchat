import { describe, it, expect } from 'vitest';
import { compose } from './composer.js';

const LINK = 'https://example.com/offer';

describe('variant rotation', () => {
  it('goes one after another and starts again after the last', () => {
    const variants = ['Alpha {link}', 'Bravo {link}', 'Charlie {link}'];
    const out = [0, 1, 2, 3, 4].map((seq) => {
      const r = compose({ template: 'Here {link}', link: LINK, variants, seq });
      return r.ok ? r.text.split(' ')[0] : '?';
    });
    expect(out).toEqual(['Alpha', 'Bravo', 'Charlie', 'Alpha', 'Bravo']);
  });
});
