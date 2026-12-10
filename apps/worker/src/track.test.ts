import { describe, it, expect } from 'vitest';
import { sendLink, commentOf } from './track.js';

describe('sendLink', () => {
  it('always sends the short link when there is a code and the saved link is https', () => {
    expect(sendLink({ link_url: 'https://a.example/x', short_code: 'abc12345' })).toMatch(/\/r\/abc12345$/);
    expect(sendLink({ link_url: 'https://a.example/x', short_code: 'abc12345' }, '17900000000001')).toMatch(/\/r\/abc12345\?c=17900000000001$/);
    expect(sendLink({ link_url: 'https://a.example/x', short_code: 'abc12345' }, '17900000000001:link1.5')).toMatch(/\?c=17900000000001$/);
  });
  it('falls back to the saved link when it cannot be counted', () => {
    expect(sendLink({ link_url: 'https://a.example/x' })).toBe('https://a.example/x');
    expect(sendLink({ link_url: 'http://a.example/x', short_code: 'abc12345' })).toBe('http://a.example/x');
    expect(sendLink({ link_url: 'https://a.example/x', short_code: null })).toBe('https://a.example/x');
  });
  it('commentOf keeps only safe ids', () => {
    expect(commentOf('179000000:link')).toBe('179000000');
    expect(commentOf('a b<script>')).toBeNull();
    expect(commentOf(null)).toBeNull();
  });
});
