import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';
// The helper file is a plain browser script, so run it the way a page would.
const ctx = { self: {} };
vm.runInNewContext(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'public', 'planlogic.js'), 'utf8'), ctx);
const L = Object.fromEntries(Object.entries(ctx.self.LC_PL).map(([k, f]) => [k, (...a) => { const r = f(...a); return r === undefined ? r : JSON.parse(JSON.stringify(r)); }]));
const NOW = Date.parse('2026-12-07T10:00:00Z');
const day = (n) => new Date(NOW + n * 864e5).toISOString();

test('UTR: digits only, exactly 12', () => {
  assert.equal(L.cleanUtr('1234 5678-9012 99'), '123456789012');
  assert.equal(L.validUtr('123456789012'), true);
  assert.equal(L.validUtr('123 456 789 012'), true);
  assert.equal(L.validUtr('12345678901'), false);
  assert.equal(L.validUtr('12345678901a'), false);
  assert.equal(L.validUtr(''), false);
});
test('UPI link', () => {
  assert.equal(L.upiLink({ id: 'vipul@okbank', name: 'Vipul Kumar', amount: 499, note: 'LinkChat Pro' }), 'upi://pay?pa=vipul@okbank&pn=Vipul%20Kumar&am=499.00&cu=INR&tn=LinkChat%20Pro');
  assert.equal(L.upiLink({ id: 'bad id', amount: 5 }), '');
  assert.equal(L.upiLink({ id: 'a@b', amount: 0 }), '');
  assert.equal(L.upiLink({ id: 'a@b', amount: 'x' }), '');
});
test('plan label', () => {
  const plans = [{ key: 'pro', name: 'Pro' }, { key: 'free', name: 'Free' }];
  assert.deepEqual(L.chip({ plan: 'free' }, plans, NOW), { text: 'Free', tone: '' });
  assert.deepEqual(L.chip({ plan: 'pro', plan_expires_at: day(20) }, plans, NOW), { text: 'Pro', tone: 'ok' });
  assert.deepEqual(L.chip({ plan: 'pro', plan_expires_at: day(2) }, plans, NOW), { text: 'Pro · 2 days left', tone: 'warn' });
  assert.deepEqual(L.chip({ plan: 'pro', plan_expires_at: day(0.5) }, plans, NOW), { text: 'Pro · 1 day left', tone: 'warn' });
  assert.deepEqual(L.chip({ plan: 'pro', plan_expires_at: day(-0.2) }, plans, NOW), { text: 'Pro · ends today', tone: 'warn' });
  assert.deepEqual(L.chip(null, plans, NOW), { text: '', tone: '' });
  assert.equal(L.chip({ plan: 'gold' }, [], NOW).text, 'Gold');
});
test('limit lines', () => {
  assert.deepEqual(L.limitLines({ max_accounts: 1, daily_cap_per_account: 50 }), ['1 Instagram account', 'Up to 50 DMs a day for each account']);
  assert.equal(L.limitLines({ max_accounts: 3, daily_cap_per_account: 300 })[0], '3 Instagram accounts');
  assert.equal(L.limitLines({})[0], '1 Instagram account');
});
test('time ago', () => {
  assert.equal(L.timeAgo(new Date(NOW - 20e3).toISOString(), NOW), 'just now');
  assert.equal(L.timeAgo(new Date(NOW - 5 * 60e3).toISOString(), NOW), '5 min ago');
  assert.equal(L.timeAgo(new Date(NOW - 3 * 3600e3).toISOString(), NOW), '3 h ago');
  assert.equal(L.timeAgo(new Date(NOW - 2 * 864e5).toISOString(), NOW), '2 d ago');
  assert.equal(L.timeAgo('nonsense', NOW), '');
});
test('clean lines', () => {
  assert.deepEqual(L.cleanLines('  a \n\n b\n', 5, 10), ['a', 'b']);
  assert.equal(L.cleanLines('x'.repeat(100), 5, 60)[0].length, 60);
  assert.equal(L.cleanLines('1\n2\n3\n4', 2, 10).length, 2);
});
test('bell', () => {
  const rows = [{ level: 'good', read_at: null }, { level: 'bad', read_at: null }, { level: 'info', read_at: 'x' }];
  assert.equal(L.unreadCount(rows), 2);
  assert.equal(L.bellTone(rows), 'red');
  assert.equal(L.bellTone([{ level: 'good', read_at: null }]), 'plain');
  assert.equal(L.bellTone([{ level: 'bad', read_at: 'x' }]), '');
  assert.equal(L.bellTone([]), '');
});
test('payment error words', () => {
  assert.match(L.payError({ message: 'permission denied for table x' }), /sign in again/);
  assert.match(L.payError({ message: 'Could not find the function public.submit_payment', code: 'PGRST202' }), /not switched on/);
  assert.equal(L.payError({ message: 'The UTR must be exactly 12 digits.' }), 'The UTR must be exactly 12 digits.');
  assert.match(L.payError(null), /Something went wrong/);
});
