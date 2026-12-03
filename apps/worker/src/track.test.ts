import { describe, it, expect } from 'vitest';
import { sendLink } from './track.js';

describe('sendLink', () => {
  it('uses the saved link unless click counting is on', () => {
    expect(sendLink({ link_url: 'https://a.example/x' })).toBe('https://a.example/x');
    expect(sendLink({ link_url: 'https://a.example/x', track_clicks: true, short_code: 'abc12345' })).toMatch(/\/r\/abc12345$/);
    expect(sendLink({ link_url: 'http://a.example/x', track_clicks: true, short_code: 'abc12345' })).toBe('http://a.example/x');
    expect(sendLink({ link_url: 'https://a.example/x', track_clicks: true, short_code: null })).toBe('https://a.example/x');
  });
});
