/* Plans for customers: plan label, Settings card, plan list, UPI payment with UTR. */
(function () {
  'use strict';
  var L = window.LC_PL, $ = function (i) { return document.getElementById(i); };
  var QR_URL = 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js';
  var S = { ws: null, plans: [], pays: [], upi: null, faq: [], ok: false, view: 'list', pick: null, msg: '', bad: false, busy: false, loadedAt: 0 };
  var built = false, lastFocus = null, loading = false;
  function sb() { return window.LC_SB; }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function authed() { return document.body.classList.contains('authed'); }
  function planByKey(k) { return S.plans.filter(function (p) { return p.key === k; })[0] || null; }
  function pending() { return S.pays.filter(function (p) { return p.status === 'pending'; })[0] || null; }

  async function load() {
    if (loading || !authed() || !sb()) return;
    loading = true;
    try {
      var ses = await sb().auth.getSession();
      var email = String((ses.data && ses.data.session && ses.data.session.user && ses.data.session.user.email) || '').toLowerCase();
      if (!email) { loading = false; return; }
      var w = await sb().from('workspaces').select('id,name,owner_email,plan,plan_expires_at,limits').ilike('owner_email', email.replace(/[\\%_]/g, '\\$&')).order('created_at', { ascending: true }).limit(1);
      var ws = !w.error && w.data && w.data[0];
      if (!ws) { S.ok = false; loading = false; paint(); return; }
      var q = await Promise.all([
        sb().from('plans').select('key,name,price_inr_month,max_accounts,daily_cap_per_account,tagline,perks,sort,max_link_msgs,max_reply_msgs,allow_follow,allow_track,allow_reply').eq('active', true).order('sort', { ascending: true }),
        sb().from('payments').select('id,plan,amount_inr,utr,status,created_at').eq('workspace_id', ws.id).order('created_at', { ascending: false }).limit(5),
        sb().from('app_settings').select('key,value').in('key', ['upi', 'plan_faq'])
      ]);
      if (q[0].error) { S.ok = false; loading = false; paint(); return; }
      S.ws = ws; S.plans = q[0].data || []; S.pays = q[1].error ? [] : (q[1].data || []);
      var st = {}; (q[2].data || []).forEach(function (r) { st[r.key] = r.value; });
      S.upi = st.upi && L.validUpiId(st.upi.id) ? st.upi : null;
      S.faq = (st.plan_faq && Array.isArray(st.plan_faq.lines)) ? st.plan_faq.lines.map(String).slice(0, 8) : [];
      S.ok = true; S.loadedAt = Date.now();
    } catch (e) { S.ok = false; }
    loading = false;
    paint();
  }

  /* What the current plan allows. Owner: everything. A workspace's own limits win over its plan; empty = unlimited. */
  window.LC_plan = function () {
    var open = { follow: true, track: true, reply: true, maxLink: null, maxReply: null };
    if (document.body.dataset.role === 'owner' || !S.ok) return open;
    var p = planByKey(S.ws.plan || 'free') || {}, o = S.ws.limits || {};
    function pick(k, d) { return o[k] !== undefined && o[k] !== null ? o[k] : (p[k] !== undefined && p[k] !== null ? p[k] : d); }
    return { reply: pick('allow_reply', true) !== false, follow: pick('allow_follow', true) !== false, track: pick('allow_track', true) !== false, maxLink: pick('max_link_msgs', null), maxReply: pick('max_reply_msgs', null) };
  };
  window.LC_plansOpen = function () { openSheet('list'); };

  /* ---- label next to the brand, and the Settings card ---- */
  function paint() {
    var brand = document.querySelector('.n-brand'), chip = $('planChip');
    if (brand && !chip) {
      chip = document.createElement('button'); chip.type = 'button'; chip.id = 'planChip'; chip.className = 'pl-chip'; chip.hidden = true;
      chip.addEventListener('click', function () { openSheet('list'); });
      brand.appendChild(chip);
    }
    var isOwner = document.body.dataset.role === 'owner';
    var c = S.ok && !isOwner ? L.chip(S.ws, S.plans) : { text: '', tone: '' };
    if (chip) { chip.hidden = !c.text; chip.textContent = c.text; chip.className = 'pl-chip' + (c.tone ? ' ' + c.tone : ''); chip.setAttribute('aria-label', 'Your plan: ' + c.text + '. Tap to see plans'); }
    var host = $('vSetDyn'), card = $('planCard');
    if (host && !card) {
      card = document.createElement('div'); card.id = 'planCard'; card.className = 'card n-s';
      host.parentNode.insertBefore(card, host.nextSibling);
      card.addEventListener('click', function (e) { if (e.target.closest('[data-plans]')) openSheet('list'); });
    }
    if (card) {
      if (!S.ok || isOwner) { card.hidden = true; } else {
        card.hidden = false;
        var p = planByKey(S.ws.plan || 'free'), key = S.ws.plan || 'free', pn = pending(), d = S.ws.plan_expires_at ? L.daysLeft(S.ws.plan_expires_at) : null;
        var sub = key === 'free' ? 'Free for as long as you like.' : (S.ws.plan_expires_at ? 'Renews manually on ' + L.fmtDate(S.ws.plan_expires_at) + '.' : 'Active.');
        var warn = key !== 'free' && d !== null && d <= 3;
        card.innerHTML = '<div class="pl-set"><h3>Current plan</h3><div class="pl-name">' + esc((p && p.name) || key) + '</div><div class="pl-sub' + (warn ? ' warn' : '') + '">' + esc(sub) + (warn ? ' Renew soon.' : '') + '</div>' + (pn ? '<div class="pl-pend">Payment of &#8377;' + esc(pn.amount_inr) + ' is waiting for approval.</div>' : '') + '<button type="button" class="pl-btn" data-plans>' + (key === 'free' ? 'Upgrade' : 'Manage plan') + '</button></div>';
      }
    }
    if (isOpen()) draw();
  }

  /* ---- sheet ---- */
  function build() {
    if (built) return; built = true;
    var s = document.createElement('div');
    s.id = 'planSheet'; s.className = 'lcs'; s.setAttribute('role', 'dialog'); s.setAttribute('aria-modal', 'true'); s.setAttribute('aria-label', 'Plans');
    s.innerHTML = '<div class="lcs-scrim" data-x></div><div class="lcs-box"><div class="lcs-grab"></div><div class="lcs-head"><b id="plTitle">Plans</b><button type="button" class="iconbtn" id="plX" aria-label="Close">&#10005;</button></div><div class="lcs-body" id="plBody"></div></div>';
    document.body.appendChild(s);
    s.addEventListener('click', onClick);
    s.addEventListener('input', onInput);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && isOpen()) closeSheet(); });
  }
  function isOpen() { var s = $('planSheet'); return !!(s && s.classList.contains('open')); }
  function openSheet(view, key) {
    build(); lastFocus = document.activeElement;
    S.view = view; S.pick = key || null; S.msg = ''; S.bad = false;
    $('planSheet').classList.add('open'); document.body.style.overflow = 'hidden';
    draw(); $('plX').focus();
    if (Date.now() - S.loadedAt > 20000) load();
  }
  function closeSheet() {
    $('planSheet').classList.remove('open'); document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function say(t, bad) { S.msg = t || ''; S.bad = !!bad; var m = $('plMsg'); if (m) { m.textContent = S.msg; m.className = 'pl-msg' + (S.bad ? ' bad' : ''); } }

  function draw() {
    var body = $('plBody'), title = $('plTitle');
    if (!body) return;
    if (!S.ok) { title.textContent = 'Plans'; body.innerHTML = '<div class="pl-err">Plans are not ready yet. Please try again in a little while, or use Contact us in Settings.</div>'; return; }
    if (S.view === 'pay') return drawPay(body, title);
    if (S.view === 'done') return drawDone(body, title);
    title.textContent = 'Plans';
    var key = S.ws.plan || 'free', cur = planByKey(key), pn = pending();
    var h = '<div class="pl-now">You are on <b>' + esc((cur && cur.name) || key) + '</b>' + (key !== 'free' && S.ws.plan_expires_at ? ' &middot; until ' + esc(L.fmtDate(S.ws.plan_expires_at)) : '') + '.</div>';
    if (pn) h += '<div class="pl-pend" style="margin-bottom:12px;background:var(--soft);border-radius:14px;padding:10px 12px;font-size:14px">Your payment of &#8377;' + esc(pn.amount_inr) + ' is waiting for approval. Plans below can wait until then.</div>';
    h += '<div class="pl-grid">' + S.plans.map(function (p) {
      var isNow = p.key === key, paid = Number(p.price_inr_month) > 0, lines = (p.perks || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + L.limitLines(p).map(function (x) { return '<li class="lim">' + esc(x) + '</li>'; }).join('');
      var btn = '';
      if (paid) btn = '<button type="button" class="pl-btn' + (isNow ? ' alt' : '') + '" data-pick="' + esc(p.key) + '"' + (pn ? ' disabled' : '') + '>' + (isNow ? 'Renew for 30 days' : 'Choose ' + esc(p.name)) + '</button>';
      return '<div class="pl-card' + (isNow ? ' is-now' : '') + '"><div class="pl-top"><b>' + esc(p.name) + '</b><span class="pl-price">' + (paid ? '&#8377;' + esc(p.price_inr_month) + '<small>/month</small>' : 'Free') + '</span></div>' + (isNow ? '<span class="pl-badge">Your plan</span>' : '') + (p.tagline ? '<p class="pl-tag">' + esc(p.tagline) + '</p>' : '') + '<ul class="pl-ul">' + lines + '</ul>' + btn + '</div>';
    }).join('') + '</div>';
    if (S.faq.length) h += '<div class="pl-faq"><b>Good to know</b><ul>' + S.faq.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
    body.innerHTML = h;
  }

  function drawPay(body, title) {
    var p = planByKey(S.pick);
    if (!p) { S.view = 'list'; return draw(); }
    title.textContent = 'Pay for ' + p.name;
    var amt = Number(p.price_inr_month), note = 'LinkChat ' + p.name;
    var link = S.upi ? L.upiLink({ id: S.upi.id, name: S.upi.name || '', amount: amt, note: note }) : '';
    var h = '<button type="button" class="pl-back" data-back>&#8249; All plans</button><div class="pl-amt">&#8377;' + esc(amt) + '<small>for 30 days of ' + esc(p.name) + '</small></div>';
    if (!S.upi || !link) {
      h += '<div class="pl-err">Payments are not set up yet. Please use Contact us in Settings and we will help you.</div>';
    } else {
      h += '<div class="pl-qr" id="plQr"></div><div class="pl-qrcap" id="plQrCap">Scan with any UPI app</div>';
      h += '<a class="pl-btn" href="' + esc(link) + '">Pay with UPI app</a>';
      h += '<div class="pl-id"><span><small>UPI ID' + (S.upi.name ? ' &middot; ' + esc(S.upi.name) : '') + '</small>' + esc(S.upi.id) + '</span><button type="button" data-copy>Copy</button></div>';
      h += '<div class="pl-step">After paying, enter the UTR</div><input class="pl-in" id="plUtr" inputmode="numeric" autocomplete="off" maxlength="14" placeholder="12 digit UTR" aria-label="12 digit UTR" aria-describedby="plHelp"><div class="pl-help" id="plHelp">Find it in your UPI app under the payment details (it may be called UTR, UPI Ref or Transaction ID). Pay exactly &#8377;' + esc(amt) + '.</div>';
      h += '<div class="pl-msg" id="plMsg" role="status"></div><button type="button" class="pl-btn" id="plSend" disabled>Send for approval</button>';
    }
    body.innerHTML = h;
    if (S.upi && link) renderQr(link);
  }
  function drawDone(body, title) {
    title.textContent = 'Thank you';
    body.innerHTML = '<div class="pl-done"><h3>We got your payment details</h3><p>We will check your UTR and turn your plan on. You will see a message in the bell when it is done.</p><button type="button" class="pl-btn" data-close>Done</button></div>';
  }

  var qrState = 0; /* 0 not tried, 1 loading, 2 ready, 3 failed */
  function loadQr(cb) {
    if (window.qrcode) { qrState = 2; return cb(true); }
    if (qrState === 3) return cb(false);
    var s = document.createElement('script'); s.src = QR_URL; s.async = true;
    s.onload = function () { qrState = window.qrcode ? 2 : 3; cb(!!window.qrcode); };
    s.onerror = function () { qrState = 3; cb(false); };
    document.head.appendChild(s);
  }
  function renderQr(link) {
    loadQr(function (ok) {
      var box = $('plQr'), cap = $('plQrCap');
      if (!box) return;
      if (!ok) { box.remove(); if (cap) cap.textContent = 'QR code could not load. Use the button below or copy the UPI ID.'; return; }
      try { var q = window.qrcode(0, 'M'); q.addData(link); q.make(); box.innerHTML = q.createSvgTag(5, 2); }
      catch (e) { box.remove(); if (cap) cap.textContent = 'QR code could not load. Use the button below or copy the UPI ID.'; }
    });
  }

  function onInput(e) {
    if (e.target.id !== 'plUtr') return;
    var v = L.cleanUtr(e.target.value); e.target.value = v;
    $('plSend').disabled = !L.validUtr(v) || S.busy; say('');
  }
  async function send() {
    var u = $('plUtr'), btn = $('plSend');
    if (!u || !L.validUtr(u.value) || S.busy) return;
    S.busy = true; btn.disabled = true; say('Sending...');
    var r;
    try { r = await sb().rpc('submit_payment', { p_plan: S.pick, p_utr: u.value }); } catch (e) { r = { error: { message: 'No internet. Please try again.' } }; }
    S.busy = false;
    if (r && r.error) { say(L.payError(r.error), true); btn.disabled = !L.validUtr(u.value); return; }
    S.view = 'done'; draw(); S.loadedAt = 0; load();
    if (window.LC_NOTIFY) window.LC_NOTIFY.reload();
  }
  function onClick(e) {
    var t = e.target;
    if (t.hasAttribute('data-x') || t.id === 'plX' || t.hasAttribute('data-close')) { closeSheet(); return; }
    var pk = t.closest('[data-pick]');
    if (pk && !pk.disabled) { S.view = 'pay'; S.pick = pk.getAttribute('data-pick'); S.msg = ''; draw(); $('plBody').scrollTop = 0; return; }
    if (t.hasAttribute('data-back')) { S.view = 'list'; draw(); return; }
    if (t.hasAttribute('data-copy') && S.upi) {
      if (navigator.clipboard) navigator.clipboard.writeText(S.upi.id).then(function () { t.textContent = 'Copied'; setTimeout(function () { t.textContent = 'Copy'; }, 1500); }).catch(function () { t.textContent = 'Press and hold the ID'; });
      else t.textContent = 'Press and hold the ID';
      return;
    }
    if (t.id === 'plSend') send();
  }

  function start() {
    paint();
    new MutationObserver(function () { if (authed()) load(); else { S.ok = false; S.ws = null; paint(); } }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && Date.now() - S.loadedAt > 60000) load(); });
    load();
  }
  window.LC_PLANS = { open: function () { openSheet('list'); }, reload: load, _state: S };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
