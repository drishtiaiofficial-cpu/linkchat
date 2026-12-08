/* Bell: news and problems for the signed-in customer. Reads the notifications table (own rows only). */
(function () {
  'use strict';
  var L = window.LC_PL, $ = function (i) { return document.getElementById(i); };
  var rows = [], built = false, busy = false, lastFocus = null;
  var ICON = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 21h4"/></svg>';
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sb() { return window.LC_SB; }
  function authed() { return document.body.classList.contains('authed'); }

  function build() {
    if (built) return;
    var right = document.querySelector('.n-right');
    if (!right) return;
    built = true;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'iconbtn'; b.id = 'bellBtn'; b.hidden = true;
    b.setAttribute('aria-label', 'Notifications'); b.setAttribute('aria-haspopup', 'dialog');
    b.innerHTML = ICON + '<span class="bdot" id="bellDot" hidden></span>';
    right.insertBefore(b, $('profBtn') || null);
    var s = document.createElement('div');
    s.id = 'bellSheet'; s.className = 'lcs'; s.setAttribute('role', 'dialog'); s.setAttribute('aria-modal', 'true'); s.setAttribute('aria-label', 'Notifications');
    s.innerHTML = '<div class="lcs-scrim" data-x></div><div class="lcs-box"><div class="lcs-grab"></div><div class="lcs-head"><b>Notifications</b><button type="button" class="lcs-link" id="bellAll">Mark all read</button><button type="button" class="iconbtn" id="bellX" aria-label="Close">&#10005;</button></div><div class="lcs-body" id="bellBody"></div></div>';
    document.body.appendChild(s);
    b.addEventListener('click', open);
    s.addEventListener('click', function (e) {
      if (e.target.hasAttribute('data-x') || e.target.id === 'bellX') { close(); return; }
      if (e.target.id === 'bellAll') { markAll(); return; }
      var it = e.target.closest('[data-nid]');
      if (it) markOne(it.getAttribute('data-nid'));
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && s.classList.contains('open')) close(); });
  }
  function dot() {
    var d = $('bellDot'), b = $('bellBtn');
    if (!d || !b) return;
    var n = L.unreadCount(rows), tone = L.bellTone(rows);
    b.hidden = !authed();
    d.hidden = n === 0;
    d.textContent = n > 9 ? '9+' : String(n);
    d.className = 'bdot' + (tone === 'red' ? ' red' : '');
    b.setAttribute('aria-label', n ? 'Notifications, ' + n + ' new' : 'Notifications');
  }
  function paint() {
    var body = $('bellBody');
    if (!body) return;
    if (!rows.length) { body.innerHTML = '<div class="nt-empty">No news yet. Payments, plan dates and problems will show up here.</div>'; return; }
    var now = Date.now();
    body.innerHTML = '<div class="nt-list">' + rows.map(function (r) {
      return '<button type="button" class="nt-item ' + esc(r.level) + (r.read_at ? '' : ' unread') + '" data-nid="' + esc(r.id) + '"><span class="nt-bar"></span><span><span class="nt-t">' + esc(r.title) + '</span>' + (r.body ? '<span class="nt-b" style="display:block">' + esc(r.body) + '</span>' : '') + '<span class="nt-m" style="display:block">' + esc(L.timeAgo(r.created_at, now)) + '</span></span></button>';
    }).join('') + '</div>';
    $('bellAll').hidden = L.unreadCount(rows) === 0;
  }
  async function load() {
    if (busy || !authed() || !sb()) return;
    busy = true;
    try {
      var r = await sb().from('notifications').select('id,kind,level,title,body,created_at,read_at').order('created_at', { ascending: false }).limit(40);
      if (!r.error) rows = r.data || [];
    } catch (e) { /* keep what we have */ }
    busy = false;
    build(); dot();
    if ($('bellSheet') && $('bellSheet').classList.contains('open')) paint();
  }
  function open() {
    build();
    lastFocus = document.activeElement;
    paint();
    $('bellSheet').classList.add('open');
    document.body.style.overflow = 'hidden';
    $('bellX').focus();
    load();
  }
  function close() {
    $('bellSheet').classList.remove('open');
    document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  async function markOne(id) {
    var r = rows.filter(function (x) { return x.id === id; })[0];
    if (!r || r.read_at) return;
    r.read_at = new Date().toISOString(); dot(); paint();
    try { await sb().from('notifications').update({ read_at: r.read_at }).eq('id', id); } catch (e) { /* shown as read until next load */ }
  }
  async function markAll() {
    var t = new Date().toISOString();
    rows.forEach(function (r) { if (!r.read_at) r.read_at = t; });
    dot(); paint();
    try { await sb().from('notifications').update({ read_at: t }).is('read_at', null); } catch (e) { /* ignore */ }
  }
  function tick() { if (document.visibilityState === 'visible') load(); }
  function start() {
    build();
    new MutationObserver(function () {
      if (authed()) { load(); } else { rows = []; dot(); }
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    document.addEventListener('visibilitychange', tick);
    setInterval(tick, 60000);
    load();
  }
  window.LC_NOTIFY = { reload: load };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
