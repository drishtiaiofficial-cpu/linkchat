import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';
// The helper file is a plain browser script, so run it the way a page would.
const ctx = { self: {} };
vm.runInNewContext(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'public', 'viewlogic.js'), 'utf8'), ctx);
const L = ctx.self.LC_VL;
const J = (o) => JSON.parse(JSON.stringify(o));
const NOW = Date.parse('2026-12-08T10:00:00Z');
const rows = [
  { comment_id: 'c1', status: 'sent', reel_id: 'r1', comment_at: '2026-12-08T09:00:00Z', pub_status: 'sent' },
  { comment_id: 'c1:link1.100', status: 'sent', reel_id: 'r1', comment_at: '2026-12-08T09:01:00Z' },
  { comment_id: 'c2', status: 'failed', error: '400/100/2534025 (#100)', reel_id: 'r1', comment_at: '2026-12-07T09:00:00Z', pub_status: 'sent' },
  { comment_id: 'c3', status: 'dry_run', reel_id: 'r2', comment_at: '2026-12-02T09:00:00Z' },
  { comment_id: 'c4', status: 'queued', reel_id: 'r2', comment_at: '2026-12-08T09:30:00Z' },
  { comment_id: 'c5', status: 'skipped', error: 'follow_nudge_limit', reel_id: 'r2', comment_at: '2026-11-20T09:00:00Z' },
];
test('split separates link jobs', () => {
  const s = L.split(rows);
  assert.equal(s.first.length, 5);
  assert.deepEqual(J(s.link), { c1: 'sent' });
  assert.equal(L.baseId('abc:link2.99'), 'abc');
  assert.equal(L.isLinkId('abc'), false);
});
test('kind and tally', () => {
  const s = L.split(rows);
  assert.equal(L.kind(s.first[0], s.link), 'sent');
  assert.equal(L.kind(s.first[1], s.link), 'blocked');
  assert.equal(L.kind(s.first[2], s.link), 'ready');
  assert.equal(L.kind(s.first[3], s.link), 'wait');
  const t = L.tally(s.first, s.link);
  assert.deepEqual(J(t), { total: 5, sent: 1, ready: 1, blocked: 2, wait: 1, got: 1, pub: 2, opened: 0, notOpened: 1 });
});
test('week has seven days and counts DMs', () => {
  const s = L.split(rows), w = L.week(s.first, NOW, 0);
  assert.equal(w.length, 7);
  assert.equal(w[6].n, 1);
  assert.equal(w[6].comments, 2);
  assert.equal(w[5].comments, 1);
  assert.equal(w[0].n, 1);
  assert.equal(L.best(w).n, 1);
  assert.equal(L.best(L.week([], NOW, 0)), null);
});
test('week respects the time zone', () => {
  const r = [{ comment_id: 'x', status: 'sent', comment_at: '2026-12-07T20:00:00Z' }];
  assert.equal(L.week(r, NOW, 0)[5].n, 1);
  assert.equal(L.week(r, NOW, 330)[5].n, 0);
  assert.equal(L.week(r, NOW, 330)[6].n, 1);
});
test('byReel groups and sorts by latest', () => {
  const s = L.split(rows), g = L.byReel(s.first, s.link);
  assert.deepEqual(J(g.map((x) => x.id)), ['r2', 'r1']);
  assert.equal(g[1].t.blocked, 1);
  assert.equal(g[0].t.total, 3);
});
test('ago, csv, why', () => {
  assert.equal(L.ago(NOW - 30000, NOW), 'just now');
  assert.equal(L.ago(NOW - 5 * 60000, NOW), '5 min ago');
  assert.equal(L.ago(NOW - 3 * 3600000, NOW), '3 hr ago');
  assert.equal(L.csv('=1+1'), '"\'=1+1"');
  assert.equal(L.csv('a"b'), '"a""b"');
  assert.match(L.why(rows[2]), /We replied under their comment/);
  assert.match(L.why(rows[5]), /follow/);
});
test('opened / not opened counts only people who got the link', () => {
  const s = L.split(rows), first = s.first;
  const got = Object.keys(s.link);
  assert.ok(got.length > 0);
  const opened = L.openedSet([{ comment_id: got[0] }, { comment_id: 'nobody' }, { comment_id: null }]);
  const t = L.tally(first, s.link, opened);
  assert.equal(t.opened, 1);
  assert.equal(t.notOpened, t.got - 1);
  const t0 = L.tally(first, s.link);
  assert.equal(t0.opened, 0);
  assert.equal(t0.notOpened, t0.got);
});
