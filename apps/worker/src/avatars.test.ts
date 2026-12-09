import { afterEach, describe, expect, it, vi } from 'vitest';
import { getProfilePic } from './instagram.js';

afterEach(() => vi.unstubAllGlobals());

describe('getProfilePic', () => {
  it('returns an https picture url', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ profile_picture_url: 'https://cdn.example.com/a.jpg' }), { status: 200 }));
    expect(await getProfilePic('1', 't')).toBe('https://cdn.example.com/a.jpg');
  });
  it('ignores a missing or non-https url and errors', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ profile_picture_url: 'http://x/a.jpg' }), { status: 200 }));
    expect(await getProfilePic('1', 't')).toBeNull();
    vi.stubGlobal('fetch', async () => new Response('{}', { status: 400 }));
    expect(await getProfilePic('1', 't')).toBeNull();
  });
});
