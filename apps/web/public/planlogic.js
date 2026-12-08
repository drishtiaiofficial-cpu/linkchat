/* Small pure helpers for plans, payments and notifications. No page code here, so they can be tested. */
(function (root, make) {
  var m = make();
  if (typeof module === 'object' && module.exports) module.exports = m; else root.LC_PL = m;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var DAY = 864e5;
  function enc(v) { return encodeURIComponent(String(v == null ? '' : v)).replace(/%40/g, '@'); }
  function cleanUtr(s) { return String(s == null ? '' : s).replace(/\D/g, '').slice(0, 12); }
  function validUtr(s) { return /^[0-9]{12}$/.test(String(s == null ? '' : s).replace(/\s+/g, '')); }
  function validUpiId(s) { return /^[\w.\-]{2,}@[\w.\-]{2,}$/.test(String(s || '')); }
  /** upi://pay link that every UPI app understands. */
  function upiLink(o) {
    var amt = Number(o.amount);
    if (!validUpiId(o.id) || !isFinite(amt) || amt <= 0) return '';
    var q = ['pa=' + enc(o.id), 'pn=' + enc(o.name || ''), 'am=' + amt.toFixed(2), 'cu=INR'];
    if (o.note) q.push('tn=' + enc(o.note));
    return 'upi://pay?' + q.join('&');
  }
  function daysLeft(iso, now) {
    var t = Date.parse(iso);
    if (!isFinite(t)) return null;
    return Math.ceil((t - (now == null ? Date.now() : now)) / DAY);
  }
  function fmtDate(iso) {
    var t = Date.parse(iso);
    if (!isFinite(t)) return '';
    return new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  /** Text and tone for the small plan label: tone is ok, warn or '' (free). */
  function chip(ws, plans, now) {
    if (!ws) return { text: '', tone: '' };
    var key = ws.plan || 'free', p = null, i;
    for (i = 0; i < (plans || []).length; i++) if (plans[i].key === key) p = plans[i];
    var name = (p && p.name) || key.charAt(0).toUpperCase() + key.slice(1);
    if (key === 'free') return { text: name, tone: '' };
    var d = ws.plan_expires_at ? daysLeft(ws.plan_expires_at, now) : null;
    if (d !== null && d <= 3) return { text: name + ' · ' + (d <= 0 ? 'ends today' : d + (d === 1 ? ' day left' : ' days left')), tone: 'warn' };
    return { text: name, tone: 'ok' };
  }
  function limitLines(p) {
    var a = Math.max(1, parseInt(p.max_accounts, 10) || 1), d = Math.max(1, parseInt(p.daily_cap_per_account, 10) || 1);
    return [a + (a === 1 ? ' Instagram account' : ' Instagram accounts'), 'Up to ' + d + ' DMs a day for each account'];
  }
  function timeAgo(iso, now) {
    var t = Date.parse(iso);
    if (!isFinite(t)) return '';
    var s = Math.max(0, ((now == null ? Date.now() : now) - t) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return Math.floor(s / 60) + ' min ago';
    if (s < 86400) return Math.floor(s / 3600) + ' h ago';
    if (s < 7 * 86400) return Math.floor(s / 86400) + ' d ago';
    return fmtDate(iso);
  }
  /** One line per entry. Used for plan perks and the help lines. */
  function cleanLines(text, maxLines, maxLen) {
    return String(text == null ? '' : text).split('\n').map(function (x) { return x.trim(); })
      .filter(Boolean).slice(0, maxLines).map(function (x) { return x.slice(0, maxLen); });
  }
  function unreadCount(rows) { var n = 0; (rows || []).forEach(function (r) { if (!r.read_at) n++; }); return n; }
  /** Colour of the bell dot: red when something unread needs attention. */
  function bellTone(rows) {
    var tone = '';
    (rows || []).forEach(function (r) {
      if (r.read_at) return;
      if (r.level === 'bad' || r.level === 'warn') tone = 'red'; else if (!tone) tone = 'plain';
    });
    return tone;
  }
  function payError(e) {
    var m = String((e && e.message) || ''), all = m + ' ' + String((e && e.code) || '');
    if (/permission|42501|row-level/i.test(all)) return 'Not allowed. Please sign in again.';
    if (/could not find the function|does not exist|PGRST202/i.test(all)) return 'Payments are not switched on yet. Please contact us.';
    return m || 'Something went wrong. Please try again.';
  }
  return { cleanUtr: cleanUtr, validUtr: validUtr, validUpiId: validUpiId, upiLink: upiLink, daysLeft: daysLeft, fmtDate: fmtDate, chip: chip, limitLines: limitLines, timeAgo: timeAgo, cleanLines: cleanLines, unreadCount: unreadCount, bellTone: bellTone, payError: payError };
});
