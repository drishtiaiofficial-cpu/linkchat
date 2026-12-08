/* People: reels first, then everyone who commented on one reel and what they got. */
(function () {
  'use strict';
  var busy = 0, last = null;
  var FIL = [['all', 'All'], ['sent', 'Sent'], ['ready', 'Ready'], ['blocked', 'Blocked'], ['wait', 'Waiting']];
  var KT = { sent: 'Sent', ready: 'Ready', blocked: 'Blocked', wait: 'Waiting' };
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function reelName(S, id) {
    var c = (S.camps || []).filter(function (x) { return x.media_id === id; })[0], m = (S.media || []).filter(function (x) { return x.id === id; })[0];
    return String((c && c.name) || (m && m.caption) || (id ? 'Post ' + String(id).slice(-6) : 'Other posts')).slice(0, 48);
  }
  function stat(n, l) { return '<div class="cx-tile"><b>' + n + '</b><span>' + l + '</span></div>'; }
  function status(S, id) { var c = (S.camps || []).filter(function (x) { return x.media_id === id; })[0]; return c ? (c.status === 'active' ? '<span class="n-b run">Running</span>' : '<span class="n-b pause">Paused</span>') : ''; }
  window.LC_people = async function (S, el, a) {
    last = [S, el, a];
    var L = window.LC_VL;
    if (!el._b) {
      el._b = 1;
      el.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        var S2 = last[0];
        if (b.hasAttribute('data-reel')) { S2.pp = { reel: b.getAttribute('data-reel'), f: 'all' }; window.LC_people.apply(null, last); window.scrollTo(0, 0); }
        else if (b.hasAttribute('data-pback')) { S2.pp = null; window.LC_people.apply(null, last); }
        else if (b.hasAttribute('data-pf')) { S2.pp.f = b.getAttribute('data-pf'); window.LC_people.apply(null, last); }
        else if (b.hasAttribute('data-csv') && el._csv) {
          var u = URL.createObjectURL(new Blob([el._csv], { type: 'text/csv' })), l = document.createElement('a');
          l.href = u; l.download = 'people.csv'; document.body.appendChild(l); l.click(); l.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 2000);
        }
      });
    }
    if (!a) { el.innerHTML = '<div class="card n-empty"><h2>No account yet</h2><p>Connect Instagram first.</p><a class="abtn n-cta" href="/connect.html">Connect Instagram</a></div>'; return; }
    var my = ++busy, sb = window.LC_SB;
    if (!S.people || S.people.acc !== a.id || Date.now() - S.people.at > 30000) {
      el.innerHTML = '<div class="n-hero"><h1>People</h1><p>Loading...</p></div>';
      var r = await sb.from('dm_jobs').select('comment_id,username,reel_id,status,pub_status,comment_at,error').eq('account_id', a.id).order('comment_at', { ascending: false }).limit(2000);
      if (my !== busy) return;
      if (r.error) { el.innerHTML = '<div class="n-hero"><h1>People</h1><p>Could not load people. ' + esc(r.error.message || '') + '</p></div>'; return; }
      S.people = { acc: a.id, at: Date.now(), rows: r.data || [] };
    }
    var sp = L.split(S.people.rows), now = Date.now(), live = a.mode === 'live', h;
    var csvAll = function (rows, T) {
      var out = [['username', 'comment', 'post', 'time', 'status'].map(L.csv).join(',')];
      rows.forEach(function (j) { out.push([j.username || '', T[j.comment_id] || '', reelName(S, j.reel_id), j.comment_at || '', KT[L.kind(j, sp.link)] || ''].map(L.csv).join(',')); });
      return out.join('\n');
    };
    if (!S.pp) {
      var groups = L.byReel(sp.first, sp.link);
      h = '<div class="n-hero"><h1>People</h1><p>Pick a reel to see who commented and what they got.</p></div>';
      if (!groups.length) h += '<div class="card n-empty"><p>No comments yet. People show up here as soon as someone comments your word.</p></div>';
      groups.forEach(function (g) {
        var t = g.t, m = (S.media || []).filter(function (x) { return x.id === g.id; })[0];
        h += '<button type="button" class="card cx-reel" data-reel="' + esc(g.id) + '">' + (m && m.thumb ? '<img src="' + esc(m.thumb) + '" alt="" referrerpolicy="no-referrer" loading="lazy">' : '<span class="cx-th"></span>') +
          '<span class="cx-rb"><b>' + esc(reelName(S, g.id)) + '</b> ' + status(S, g.id) + '<small>' + t.total + ' comments · ' + (t.sent) + ' sent · ' + t.ready + ' ready · ' + t.blocked + ' blocked</small></span><span class="cx-chev" aria-hidden="true">&#8250;</span></button>';
      });
      if (groups.length) h += '<div class="card cx-dl"><div><b>Download everyone as a file</b><small>CSV for Excel or Google Sheets</small></div><button type="button" class="abtn alt n-sm" data-csv>Download</button></div>';
      el._csv = csvAll(sp.first, {});
      el.innerHTML = h; return;
    }
    var rid = S.pp.reel || '', f = S.pp.f || 'all';
    var rows = sp.first.filter(function (j) { return (j.reel_id || '') === rid; }), t = L.tally(rows, sp.link);
    var clicks = null;
    var camp = (S.camps || []).filter(function (x) { return x.media_id === rid; })[0];
    if (camp) { var q = (S.stats || {})[camp.id]; clicks = q && q.clicks != null ? q.clicks : 0; }
    var list = rows.filter(function (j) { return f === 'all' || L.kind(j, sp.link) === f; });
    var T = {}, ids = list.slice(0, 200).map(function (j) { return j.comment_id; });
    if (ids.length) { var c = await sb.from('comments').select('comment_id,text').in('comment_id', ids); if (my !== busy) return; (c.data || []).forEach(function (x) { T[x.comment_id] = x.text; }); }
    h = '<button type="button" class="n-back" data-pback>&#8249; People</button><div class="n-hero"><h1>' + esc(reelName(S, rid)) + '</h1></div>' +
      '<div class="cx-tiles three">' + stat(t.sent, 'Sent') + stat(t.ready, 'Ready') + stat(t.blocked, 'Blocked') + '</div>' +
      '<div class="card cx-fun"><b>From comment to link</b>' + [['Comments', t.total], ['DM ' + (live ? 'sent' : 'ready'), t.sent + t.ready], ['Tapped the button', t.got]].concat(clicks === null ? [] : [['Opened link', clicks]]).map(function (x) { return '<div class="cx-fr"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>'; }).join('') + '</div>' +
      '<div class="cx-chips" role="tablist" aria-label="Filter people">' + FIL.map(function (x) { return '<button type="button" class="cx-chip" role="tab" data-pf="' + x[0] + '" aria-selected="' + (f === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>';
    if (!list.length) h += '<div class="card n-empty"><p>Nobody here with this filter.</p></div>';
    list.slice(0, 200).forEach(function (j) {
      var k = L.kind(j, sp.link), u = String(j.username || 'unknown'), txt = T[j.comment_id] || '', note;
      if (k === 'blocked') note = L.why(j);
      else if (k === 'ready') note = 'Prepared only. Send DMs for real is off.';
      else if (k === 'wait') note = 'Waiting to be sent.';
      else note = sp.link[String(j.comment_id)] ? (sp.link[String(j.comment_id)] === 'sent' ? 'Tapped the button. Link sent.' : 'Tapped the button. Link prepared.') : 'DM sent. Waiting for them to tap.';
      h += '<div class="card cx-p"><span class="cx-av" aria-hidden="true">' + esc(u.charAt(0).toUpperCase()) + '</span><div class="cx-pb"><b>' + esc(u) + '</b><small>' + (txt ? '“' + esc(txt.slice(0, 60)) + '” · ' : '') + L.ago(Date.parse(j.comment_at) || now, now) + '</small><span class="cx-note">' + esc(note) + '</span></div><span class="cx-k ' + k + '">' + KT[k] + '</span></div>';
    });
    if (list.length > 200) h += '<p class="n-sub">Showing the latest 200. Download the file for everyone.</p>';
    h += '<details class="card cx-why"><summary>Why are some blocked?</summary><p>Instagram lets people limit who can message them. Those people can still get the link by messaging you the word from your public reply.</p></details>' +
      '<button type="button" class="abtn alt" data-csv>Download this list (CSV)</button>';
    el._csv = csvAll(rows, T);
    el.innerHTML = h;
  };
})();
