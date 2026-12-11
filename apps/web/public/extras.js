/* Settings, Help and the welcome steps. */
(function () {
  'use strict';
  var BOT = 'https://linkchat-bot.drishtiai-official.workers.dev';
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function theme() { try { return localStorage.getItem('lc_theme') || 'system'; } catch (e) { return 'system'; } }
  function applyTheme(v) {
    var r = document.documentElement;
    if (v === 'light' || v === 'dark') r.setAttribute('data-theme', v); else r.removeAttribute('data-theme');
    try { if (v === 'system') localStorage.removeItem('lc_theme'); else localStorage.setItem('lc_theme', v); } catch (e) {}
  }
  function seg(name, cur, opts) {
    return '<div class="cx-seg" role="radiogroup" aria-label="' + esc(name) + '">' + opts.map(function (o) { return '<button type="button" role="radio" aria-checked="' + (cur === o[0]) + '" data-theme-pick="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>';
  }
  window.LC_avatar = function (handle, url, size) {
    var l = esc(String(handle || '?').charAt(0).toUpperCase());
    return '<span class="cx-av ' + (size || '') + '" aria-hidden="true">' + l + (url && /^https:/.test(url) ? '<img src="' + esc(url) + '" alt="" referrerpolicy="no-referrer" onerror="this.remove()">' : '') + '</span>';
  };
  function row(title, sub, right) { return '<div class="cx-row"><div><b>' + title + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>' + (right || '') + '</div>'; }
  function link(href, text) { return '<a class="cx-lrow" href="' + esc(href) + '" target="_blank" rel="noopener"><span>' + text + '</span><i aria-hidden="true">&#8250;</i></a>'; }
  function legal(href, text) { return '<a class="cx-lrow" href="' + esc(href) + '" data-legal="' + esc(text) + '"><span>' + esc(text) + '</span><i aria-hidden="true">&#8250;</i></a>'; }
  function goRow(go, text) { return '<button type="button" class="cx-lrow" data-go="' + go + '"><span>' + text + '</span><i aria-hidden="true">&#8250;</i></button>'; }

  window.LC_settings = function (S, H) {
    var a = (S.accs || []).filter(function (x) { return x.id === S.id; })[0] || null, h = '', owner = H.role() === 'owner', live = a && a.mode === 'live';
    var others = (S.accs || []).filter(function (x) { return x.id !== S.id; });
    h += '<div class="card n-s cx-prof"><h3>Instagram account</h3>';
    if (a) {
      h += '<div class="cx-pf">' + window.LC_avatar(a.handle, a.avatar_url, 'lg') + '<div><b>@' + esc(a.handle) + '</b><small>Connected · using now</small></div></div>';
      others.forEach(function (x) {
        h += '<div class="cx-acc">' + window.LC_avatar(x.handle, x.avatar_url, '') + '<div><b>@' + esc(x.handle) + '</b><small>Connected</small></div><button type="button" class="abtn alt n-sm" data-pickacc="' + esc(x.id) + '">Switch</button></div>';
      });
      h += '<a class="cx-lrow" href="/connect.html"><span>Add another account</span><i aria-hidden="true">&#8250;</i></a>';
    } else {
      h += '<p class="n-sub">No account connected yet.</p><a class="cx-lrow" href="/connect.html"><span>Connect Instagram</span><i aria-hidden="true">&#8250;</i></a>';
    }
    h += '</div>';
    if (a && owner) {
      h += '<div class="card n-s" id="nLim"><h3>Sending</h3>' +
        '<label class="cx-big"><span><b>Send DMs for real</b><small>' + (live ? 'On: DMs are sent. Safety limits always apply.' : 'Off: DMs are only prepared. On: they are sent.') + '</small></span><input type="checkbox" data-mode-sw' + (live ? ' checked' : '') + ' aria-label="Send DMs for real"><i></i></label>' +
        '<details class="n-more cx-grp cx-adv"><summary><span><b>Speed and limits</b><small>Delays and daily limits</small></span><i aria-hidden="true">&#8250;</i></summary><div class="auForm">' +
        H.fld('Seconds between messages', '<input data-a="gap_seconds" inputmode="numeric" value="' + esc(a.gap_seconds || 20) + '">', 'Default 20. Never below 15. Slower is safer.', 'gap') +
        H.fld('Daily message limit', '<input data-a="daily_cap" inputmode="numeric" value="' + esc(a.daily_cap == null ? '' : a.daily_cap) + '" placeholder="Automatic (warm-up)">', 'Can only lower the automatic warm-up limit.', 'daily_cap') +
        H.fld('Seconds before the link after a tap', '<input data-a="link_gap_seconds" inputmode="numeric" value="' + esc(a.link_gap_seconds == null ? '' : a.link_gap_seconds) + '" placeholder="15">', '15 to 3600.', 'link_gap_seconds') +
        H.fld('Seconds between public replies', '<input data-a="pub_gap_seconds" inputmode="numeric" value="' + esc(a.pub_gap_seconds == null ? '' : a.pub_gap_seconds) + '" placeholder="60">', '60 or more.', 'pub_gap_seconds') +
        H.fld('Messages per person per post per day', '<input data-a="person_daily_max" inputmode="numeric" value="' + esc(a.person_daily_max == null ? '' : a.person_daily_max) + '" placeholder="3">', '1 to 3.', 'person_daily_max') +
        '</div><div class="n-act"><button type="button" class="abtn" data-lim>Save limits</button></div><p class="auMsg" data-lmsg role="status"></p></details></div>';
    }
    h += '<!--S--><div class="card n-s"><h3>Appearance</h3><div class="cx-pref"><b>Theme</b><small>System follows your device (now: ' + (matchMedia('(prefers-color-scheme: dark)').matches ? 'Dark' : 'Light') + ')</small></div>' + seg('Appearance', theme(), [['system', 'System'], ['light', 'Light'], ['dark', 'Dark']]) + '</div>';
    if (owner) h += '<div class="card n-s"><h3>Tools</h3>' + goRow('ai', 'AI keys<small>Optional. Your own keys stay private.</small>') + '</div>';
    if (owner) h += '<div class="card n-s"><h3>Owner Console</h3>' + link('/owner.html', 'Open Owner Console').replace(' target="_blank" rel="noopener"', '') + '</div>';
    h += '<!--T--><div class="card n-s"><h3>Support</h3>' + goRow('help', 'Help and contact') + legal(BOT + '/privacy', 'Privacy policy') + legal(BOT + '/terms', 'Terms of service') + legal(BOT + '/data-deletion', 'Delete my data') + '<p class="n-sub" style="margin:10px 0 0">LinkChat version ' + (window.LC_VERSION || '') + '</p></div>';
    var p1 = h.split('<!--S-->'), p2 = (p1[1] || '').split('<!--T-->');
    return '<div class="cx-set"><div class="cx-col">' + p1[0] + '</div><div class="cx-col">' + p2[0] + '</div></div>' + (p2[1] || '');
  };

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-theme-pick]'); if (!b) return;
    applyTheme(b.getAttribute('data-theme-pick'));
    Array.prototype.forEach.call(b.parentNode.children, function (x) { x.setAttribute('aria-checked', String(x === b)); });
  });
  /* Help */
  var FAQ = [
    ['How does it work?', 'Someone comments your word on a post or reel. We send them a friendly message with a button. When they tap it, they get your link. You choose the word, the link and the message.'],
    ['Why did someone not get a DM?', 'Instagram lets people limit who can message them. When Instagram blocks a DM we reply under their comment and ask them to message you the word, then the link goes out. You can see these people in People under Blocked.'],
    ['What does “Send DMs for real” do?', 'Off: everything is prepared and you can see it in People as Ready, but nothing is sent. On: real DMs go out, always under the safety limits.'],
    ['Why is there a limit on messages?', 'Instagram watches for spam. Slow, steady sending and a warm-up in the first days keep your account safe. Speeding up is your choice under Settings, but it raises the risk.'],
    ['Can I ask people to follow first?', 'Yes. In the automation, open More options and turn on “Ask them to follow first”. If they tap without following, we remind them nicely.'],
    ['Which messages can I write?', 'Short and friendly. The link message can hold one emoji and no other links. Your saved link is always the one that is sent.']
  ];
  window.LC_help = function (S, el) {
    var h = '<button type="button" class="n-back" data-go="settings">&#8249; Settings</button><div class="n-hero"><h1>Help and contact</h1></div>';
    h += '<div class="card n-s"><h3>How it works</h3>' + FAQ.map(function (q) { return '<details class="cx-q"><summary>' + esc(q[0]) + '</summary><p>' + esc(q[1]) + '</p></details>'; }).join('') + '</div>';
    h += '<div class="card n-s" id="hlpContact"><h3>Talk to us</h3><p class="n-sub">Loading...</p></div>';
    h += '<div class="card n-s"><h3>Legal</h3>' + legal(BOT + '/privacy', 'Privacy policy') + legal(BOT + '/terms', 'Terms of service') + legal(BOT + '/data-deletion', 'Delete my data') + '</div>';
    el.innerHTML = h;
    var sb = window.LC_SB, box = el.querySelector('#hlpContact');
    sb.from('app_settings').select('value').eq('key', 'contact').maybeSingle().then(function (r) {
      var v = (r && r.data && r.data.value) || {}, out = '';
      if (v.email) out += link('mailto:' + v.email, 'Email<small>' + esc(v.email) + '</small>').replace(' target="_blank" rel="noopener"', '');
      if (v.phone && v.show_phone) out += link('tel:' + String(v.phone).replace(/[^\d+]/g, ''), 'Phone<small>' + esc(v.phone) + '</small>').replace(' target="_blank" rel="noopener"', '');
      box.innerHTML = '<h3>Talk to us</h3>' + (out || '<p class="n-sub">Contact details will appear here soon.</p>');
    }, function () { box.innerHTML = '<h3>Talk to us</h3><p class="n-sub">Contact details will appear here soon.</p>'; });
  };

  /* Welcome steps for someone with no account yet */
  var OB = [
    ['Connect your Instagram', 'You need an Instagram professional account. We only read comments and send the DM you set up.', 'Connect Instagram'],
    ['Pick a reel or post', 'Choose the one where people comment. You can add more later.', 'Continue'],
    ['Set your word and link', 'We show you the DM first. Nothing is sent until you turn on Send DMs for real.', 'Connect Instagram']
  ];
  window.LC_onboard = function (S) {
    var i = Math.min(S.ob || 0, 2), o = OB[i];
    var dots = [0, 1, 2].map(function (k) { return '<i class="' + (k === i ? 'on' : '') + '"></i>'; }).join('');
    var demo = i === 2 ? '<div class="cx-demo"><div class="auB">Hey Rahul! Tap below for your link.<div class="auBt"><span>Send me the link</span></div></div></div>' : '';
    var btn = i === 1 ? '<button type="button" class="abtn n-cta" data-ob="1">' + o[2] + '</button>' : '<a class="abtn n-cta" href="/connect.html">' + o[2] + '</a>';
    return '<div class="card cx-ob"><div class="cx-dots" aria-label="Step ' + (i + 1) + ' of 3">' + dots + '</div><img src="/icon-192.png" alt="" width="64" height="64"><h2>' + esc(o[0]) + '</h2><p>' + esc(o[1]) + '</p>' + demo + btn + (i < 2 ? '<button type="button" class="n-link" data-ob="1">Skip for now</button>' : '<button type="button" class="n-link" data-ob="-2">Back</button>') + '</div>';
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-ob]'); if (!b) return;
    var S = window.LC_S; if (!S) return;
    S.ob = Math.max(0, Math.min(2, (S.ob || 0) + (+b.getAttribute('data-ob'))));
    if (window.LC_render) window.LC_render();
  });

  /* Privacy, Terms and Delete my data open inside the app, with a Back button. */
  function openLegal(url, title) {
    var o = document.getElementById('lgView'); if (o) o.remove();
    o = document.createElement('div'); o.id = 'lgView'; o.className = 'cx-lv'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', title);
    o.innerHTML = '<div class="cx-lvb"><button type="button" class="cx-lvx" data-lvx>&#8249; Back</button><b>' + esc(title) + '</b><a class="n-link" href="' + esc(url) + '" target="_blank" rel="noopener">Open in browser</a></div><iframe src="' + esc(url) + '" title="' + esc(title) + '"></iframe>';
    document.body.appendChild(o);
    try { history.pushState({ lcv: 1 }, ''); } catch (err) { /* private mode */ }
  }
  function closeLegal(fromPop) {
    var o = document.getElementById('lgView'); if (!o) return;
    o.remove();
    if (!fromPop) { try { if (history.state && history.state.lcv) history.back(); } catch (err) { /* ignore */ } }
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-legal]');
    if (a) { e.preventDefault(); openLegal(a.getAttribute('href'), a.getAttribute('data-legal')); return; }
    if (e.target.closest && e.target.closest('[data-lvx]')) closeLegal(false);
  });
  window.addEventListener('popstate', function () { closeLegal(true); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeLegal(false); });
  /* keep the bottom bar out of the way while typing (phones) */
  (function () {
    var b = document.body, F = /^(INPUT|TEXTAREA|SELECT)$/;
    document.addEventListener('focusin', function (e) { var t = e.target; if (t && F.test(t.tagName) && t.type !== 'checkbox' && t.type !== 'radio') b.classList.add('kb'); });
    document.addEventListener('focusout', function () { setTimeout(function () { var a = document.activeElement; if (!a || !F.test(a.tagName)) b.classList.remove('kb'); }, 150); });
  })();
})();
