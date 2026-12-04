import { describe, it, expect } from 'vitest';
import { commentOnlyError } from './live.js';

describe('commentOnlyError', () => {
  it('knows errors that only concern one comment', () => {
    expect(commentOnlyError('400/100/2534025 (#100) The comment is invalid for a private reply')).toBe(true);
    expect(commentOnlyError('400/100/2018292 (#100) Invalid comment_id parameter')).toBe(true);
    expect(commentOnlyError('400/10/10900 already replied')).toBe(true);
  });
  it('does not hide account-level errors', () => {
    expect(commentOnlyError('400/613/ rate limit')).toBe(false);
    expect(commentOnlyError('401/190/ token expired')).toBe(false);
    expect(commentOnlyError(null)).toBe(false);
  });
});
