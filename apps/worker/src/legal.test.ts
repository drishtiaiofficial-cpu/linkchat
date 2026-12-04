import { describe, it, expect } from 'vitest';
import { legalPage } from './legal.js';

describe('legalPage', () => {
  it('shows the email and hides the phone unless the owner made it public', () => {
    const hidden = legalPage('privacy', { email: 'help@example.com', phone: '+91 99999 00000', showPhone: false });
    expect(hidden).toContain('help@example.com');
    expect(hidden).not.toContain('99999');
    const shown = legalPage('terms', { email: 'help@example.com', phone: '+91 99999 00000', showPhone: true });
    expect(shown).toContain('+91 99999 00000');
  });
  it('escapes anything typed into the contact details', () => {
    const html = legalPage('data-deletion', { email: 'a<script>x</script>@b.com', phone: '', showPhone: false });
    expect(html).not.toContain('<script>x');
    expect(html).toContain('&lt;script&gt;');
  });
  it('says so when no contact is set yet', () => {
    expect(legalPage('privacy', { email: '', phone: '', showPhone: false })).toContain('being set up');
  });
});
