import { describe, it, expect } from 'vitest';
import { AccountQueue, DEFAULT_SAFETY, MAX_DM_PER_PERSON_PER_DAY, personKey } from './index.js';

const NOW = Date.parse('2026-12-01T14:00:00.000Z');

function run(jobs: { id: string; person: string; post: string }[]) {
  const q = new AccountQueue(DEFAULT_SAFETY, () => 0.5);
  for (const j of jobs) q.enqueue(j.id, j.post, personKey(j.person, j.post), NOW - 60_000, j.person);
  const sent: string[] = [];
  let t = NOW;
  for (let i = 0; i < 50; i++) {
    const s = q.step(t, () => ({ ok: true }));
    if (s.kind === 'sent') { sent.push(s.job.id); t += 1; } else if (s.kind === 'wait') t = s.retryAt; else break;
  }
  return { q, sent };
}

describe('person limit', () => {
  it('same person, different posts: both get a DM', () => {
    const { sent } = run([{ id: 'a', person: 'p', post: 'r1' }, { id: 'b', person: 'p', post: 'r2' }]);
    expect(sent.sort()).toEqual(['a', 'b']);
  });
  it('same person, same post twice: only the first', () => {
    const { q, sent } = run([{ id: 'a', person: 'p', post: 'r1' }, { id: 'c', person: 'p', post: 'r1' }]);
    expect(sent).toEqual(['a']);
    expect(q.all.find((j) => j.id === 'c')?.skipReason).toBe('person_limit');
  });
  it('an opted out person gets nothing on any post', () => {
    const q = new AccountQueue(DEFAULT_SAFETY, () => 0.5);
    q.seed(new Map(), null, ['p']);
    q.enqueue('a', 'r1', personKey('p', 'r1'), NOW - 60_000, 'p');
    expect(q.step(NOW, () => ({ ok: true })).kind).toBe('idle');
    expect(q.all[0]?.skipReason).toBe('opted_out');
  });
  it('the daily maximum per person is 3', () => {
    expect(MAX_DM_PER_PERSON_PER_DAY).toBe(3);
  });
});
