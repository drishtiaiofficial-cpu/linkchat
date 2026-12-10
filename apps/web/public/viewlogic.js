/* Pure helpers for Home and People screens. No page code here, so they can be tested. */
(function (root, make) {
  var m = make();
  if (typeof module === 'object' && module.exports) module.exports = m; else root.LC_VL = m;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var DAY = 864e5;
  function isLinkId(id) { return String(id).indexOf(':link') > 0; }
  function baseId(id) { id = String(id); var i = id.indexOf(':link'); return i > 0 ? id.slice(0, i) : id; }
  /** Splits raw dm_jobs rows into first-message jobs and a map of comments that already got the link. */
  function split(rows) {
    var link = {}, first = [];
    (rows || []).forEach(function (j) {
      var id = String(j.comment_id);
      if (isLinkId(id)) { if (j.status === 'sent' || j.status === 'dry_run') link[baseId(id)] = j.status; }
      else first.push(j);
    });
    return { first: first, link: link };
  }
  /** One word for what happened to a comment: sent, ready, blocked, wait. */
  function kind(j, link) {
    var id = String(j.comment_id), e = String(j.error || '');
    if (link && link[id] === 'sent') return 'sent';
    if (link && link[id] === 'dry_run') return 'ready';
    if (j.status === 'sent') return 'sent';
    if (j.status === 'dry_run') return 'ready';
    if (j.status === 'queued' || j.status === 'waiting') return 'wait';
    if (/2534025/.test(e) || j.status === 'failed' || j.status === 'skipped' || j.status === 'expired') return 'blocked';
    return 'wait';
  }
  /** Turns link_clicks rows into a set of comment ids whose link was opened. */
  function openedSet(rows) {
    var o = {};
    (rows || []).forEach(function (x) { if (x && x.comment_id) o[String(x.comment_id)] = 1; });
    return o;
  }
  function tally(first, link, opened) {
    var t = { total: first.length, sent: 0, ready: 0, blocked: 0, wait: 0, got: 0, pub: 0, opened: 0, notOpened: 0 };
    first.forEach(function (j) {
      var k = kind(j, link); t[k]++;
      if (link && link[String(j.comment_id)]) {
        t.got++;
        if (opened && opened[String(j.comment_id)]) t.opened++; else t.notOpened++;
      }
      if (j.pub_status === 'sent') t.pub++;
    });
    return t;
  }
  /** Seven buckets, oldest first, ending on the day of `now`. Local midnight via the offset in minutes. */
  function week(first, now, tzMin) {
    var off = (tzMin == null ? 0 : tzMin) * 60000, start = Math.floor((now + off) / DAY) * DAY - 6 * DAY, out = [];
    for (var i = 0; i < 7; i++) out.push({ t: start + i * DAY - off, n: 0, comments: 0 });
    first.forEach(function (j) {
      var ts = Date.parse(j.comment_at); if (!isFinite(ts)) return;
      var d = Math.floor((ts + off) / DAY) * DAY - start; if (d < 0) return;
      var ix = Math.round(d / DAY); if (ix > 6) return;
      out[ix].comments++;
      if (j.status === 'sent' || j.status === 'dry_run') out[ix].n++;
    });
    return out;
  }
  function best(days) {
    var b = null; days.forEach(function (d) { if (d.n > 0 && (!b || d.n > b.n)) b = d; }); return b;
  }
  /** Groups first-message jobs by reel. */
  function byReel(first, link, opened) {
    var m = {}, order = [];
    first.forEach(function (j) {
      var k = j.reel_id || '';
      if (!m[k]) { m[k] = { id: k, rows: [], last: 0 }; order.push(k); }
      m[k].rows.push(j);
      var ts = Date.parse(j.comment_at) || 0; if (ts > m[k].last) m[k].last = ts;
    });
    return order.map(function (k) { var r = m[k]; r.t = tally(r.rows, link, opened); return r; }).sort(function (a, b) { return b.last - a.last; });
  }
  function ago(ts, now) {
    var s = Math.max(0, Math.round((now - ts) / 1000));
    if (s < 60) return 'just now';
    if (s < 3600) return Math.floor(s / 60) + ' min ago';
    if (s < 86400) return Math.floor(s / 3600) + ' hr ago';
    if (s < 86400 * 30) return Math.floor(s / 86400) + ' d ago';
    return Math.floor(s / 86400 / 30) + ' mo ago';
  }
  function csv(v) { v = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }
  /** Plain words for a failed job. */
  function why(j) {
    var e = String(j.error || '');
    if (/2534025/.test(e)) return 'Instagram did not allow this DM.' + (j.pub_status === 'sent' ? ' We replied under their comment instead.' : '');
    if (/follow_nudge_limit/.test(e)) return 'Reminded to follow three times. The link goes out when they follow and tap again.';
    if (j.status === 'expired') return 'Too much time passed, so this DM was not sent.';
    if (j.status === 'skipped') return 'Skipped by a safety rule' + (e ? ' (' + e.slice(0, 60) + ')' : '') + '.';
    return 'Not sent' + (e ? ': ' + e.slice(0, 80) : '.');
  }
  return { openedSet: openedSet, isLinkId: isLinkId, baseId: baseId, split: split, kind: kind, tally: tally, week: week, best: best, byReel: byReel, ago: ago, csv: csv, why: why };
});
