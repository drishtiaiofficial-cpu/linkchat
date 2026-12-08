/* Home: how things are going this week, plus a short setup checklist. */
(function () {
  'use strict';
  var busy = 0;
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var DN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function tile(n, label) { return '<div class="cx-tile"><b>' + esc(n) + '</b><span>' + esc(label) + '</span></div>'; }
  function check(done, text, act) {
    return '<li class="cx-step' + (done ? ' done' : '') + '"><span class="cx-tick" aria-hidden="true">' + (done ? '&#10003;' : '') + '</span><span>' + esc(text) + '</span>' + (done || !act ? '' : act) + '</li>';
  }
  function chart(days) {
    var L = window.LC_VL, b = L.best(days), max = 1;
    days.forEach(function (d) { if (d.n > max) max = d.n; });
    var bars = days.map(function (d) {
      var dt = new Date(d.t), hi = b && d.t === b.t, h = Math.max(d.n ? 6 : 2, Math.round(d.n / max * 100));
      return '<div class="cx-col" title="' + esc(DN[dt.getDay()] + ': ' + d.n + ' DMs') + '"><i class="cx-v">' + (hi ? d.n : '') + '</i><span class="cx-bar' + (hi ? ' hi' : '') + (d.n ? '' : ' zero') + '" style="height:' + h + '%"></span><em>' + 'SMTWTFS'.charAt(dt.getDay()) + '</em></div>';
    }).join('');
    var txt = b ? 'Best day: ' + DN[new Date(b.t).getDay()] + ', ' + b.n : 'No DMs in the last 7 days yet';
    return '<div class="card cx-chart"><div class="cx-ct"><b>DMs per day</b><small>' + esc(txt) + '</small></div><div class="cx-bars" role="img" aria-label="DMs per day over the last 7 days. ' + esc(txt) + '">' + bars + '</div></div>';
  }
  function paint(S, el, a, H) {
    var L = window.LC_VL, d = S.home, now = Date.now();
    var sp = L.split(d.rows), first = sp.first.filter(function (j) { return Date.parse(j.comment_at) >= now - 7 * 864e5; });
    var t = L.tally(first, sp.link), days = L.week(sp.first, now, -new Date().getTimezoneOffset());
    var dms = t.sent + t.ready, pend = (S.camps || []).length;
    var h = '<div class="n-hero"><h1>Home</h1><p>@' + esc(a.handle) + '</p></div>' + H.modeBanner(a);
    var steps = [!!a, pend > 0, a.mode === 'live'];
    if (!(steps[0] && steps[1] && steps[2])) {
      h += '<div class="card cx-setup"><div class="cx-ct"><b>Finish setting up</b><small>' + steps.filter(Boolean).length + ' of 3 done</small></div><ul class="cx-steps">' +
        check(steps[0], 'Connect your Instagram', '<a class="n-link" href="/connect.html">Connect</a>') +
        check(steps[1], 'Create your first automation', '<button type="button" class="n-link" data-go="posts">Open posts</button>') +
        check(steps[2], 'Turn on Send DMs for real', '<button type="button" class="n-link" data-mode>Turn on</button>') + '</ul></div>';
    }
    h += '<div class="cx-sec"><b>Last 7 days</b></div><div class="cx-tiles">' + tile(dms, a.mode === 'live' ? 'DMs sent' : 'DMs ready') + tile(d.clicks, 'Link clicks') + tile(t.total, 'Comments') + tile(t.blocked, 'Not delivered') + '</div>';
    var two = chart(days);
    var top = L.byReel(first, sp.link).filter(function (r) { return r.id; })[0];
    if (top && top.t.total) {
      var nm = (S.camps.filter(function (c) { return c.media_id === top.id; })[0] || {}).name || ((S.media || []).filter(function (m) { return m.id === top.id; })[0] || {}).caption || 'Post ' + String(top.id).slice(-6);
      nm = String(nm).slice(0, 40);
      two += '<div class="card cx-week"><b>This week</b><p>Your post “' + esc(nm) + '” got the most comments (' + top.t.total + '). ' + (top.t.sent + top.t.ready) + ' people ' + (a.mode === 'live' ? 'received' : 'are ready to receive') + ' the DM' + (top.t.blocked ? ' and ' + top.t.blocked + (top.t.blocked === 1 ? ' was' : ' were') + ' blocked by Instagram.' : '.') + '</p>' + (top.t.blocked ? '<button type="button" class="n-link" data-peek="' + esc(top.id) + '|blocked">See who was blocked</button>' : '<button type="button" class="n-link" data-peek="' + esc(top.id) + '|all">See who commented</button>') + '</div>';
    } else if (steps[1] && !first.length) {
      two += '<div class="card cx-week"><b>Waiting for comments</b><p>When someone comments your word, they show up here.</p></div>';
    }
    h += '<div class="cx-two">' + two + '</div>';
    el.innerHTML = h;
  }
  window.LC_home = function (S, el, a, H) {
    if (S.home && S.home.acc === a.id) { paint(S, el, a, H); if (Date.now() - S.home.at < 60000) return; }
    else el.innerHTML = '<div class="n-hero"><h1>Home</h1><p>Loading...</p></div>';
    var my = ++busy, sb = window.LC_SB, since = new Date(Date.now() - 8 * 864e5).toISOString();
    Promise.all([
      sb.from('dm_jobs').select('comment_id,reel_id,status,pub_status,comment_at,error').eq('account_id', a.id).gte('comment_at', since).order('comment_at', { ascending: false }).limit(3000),
      sb.from('link_clicks').select('campaign_id').eq('account_id', a.id).gte('at', since).limit(3000)
    ]).then(function (r) {
      if (my !== busy || S.view !== 'home') return;
      if (r[0].error) { el.innerHTML = '<div class="n-hero"><h1>Home</h1><p>Could not load your numbers. ' + esc(r[0].error.message || '') + '</p></div>'; return; }
      S.home = { acc: a.id, at: Date.now(), rows: r[0].data || [], clicks: (r[1].data || []).length };
      paint(S, el, a, H);
    }).catch(function () { if (my === busy) el.innerHTML = '<div class="n-hero"><h1>Home</h1><p>Could not load your numbers. Check your internet and try again.</p></div>'; });
  };
})();
