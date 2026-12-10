(function(){
'use strict';
var $=function(i){return document.getElementById(i)},T='ov',busy=0,ACC=[],WSX={};
var TITLE={ov:'Today',pe:'People',mo:'Payments',ac:'Activity',st:'Settings'};
var INTRO={ov:'What is happening right now, and the switches that matter most.',pe:'Who can use LinkChat, who is waiting to join, and your customers.',mo:'Money that came in, your plans and their prices.',ac:'Every change that was made, and who made it.',st:'Platforms, contact details, safety and security.'};
function sec(t,d){return '<h2 class="oc-h2">'+t+'</h2>'+(d?'<p class="n-sub oc-d">'+d+'</p>':'')}
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function fd(x){try{return new Date(x).toLocaleString([],{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}catch(e){return ''}}
function sb(){return window.LC_SB}
function say(t,bad){var m=$('ocMsg');if(!m)return;m.textContent=t||'';m.style.color=bad?'#b3261e':'var(--muted)'}
function nice(e){var t=((e&&e.message)||'')+' '+((e&&e.code)||'');if(/42501|policy|permission/.test(t))return 'Not allowed by the database. Run the grants SQL first.';if(/23505/.test(t))return 'That email is already on the list.';return 'Error: '+((e&&e.message)||'unknown')}
var TABS={
ov:async function(my){
  var q=await Promise.all([sb().from('accounts').select('id,handle,mode,gap_seconds,live_since'),sb().from('campaigns').select('account_id,status'),sb().from('access_requests').select('email,status'),sb().from('dm_jobs').select('account_id,status,comment_at,sent_at').order('comment_at',{ascending:false}).limit(3000),sb().from('security_events').select('id',{count:'exact',head:true}).eq('status','open')]);
  if(my!==busy)return;
  if(q[0].error){$('ocTab').innerHTML='<p>'+esc(nice(q[0].error))+'</p>';return}
  var A=ACC=q[0].data||[],C=(q[1].data||[]).filter(function(c){return c.status==='active'}),P=(q[2].data||[]).filter(function(r){return r.status==='pending'}),J=q[3].data||[],ns=q[4]&&!q[4].error?(q[4].count||0):0;
  var t0=new Date();t0.setHours(0,0,0,0);t0=t0.getTime();var d1=Date.now()-86400000;
  function st(id){var o={queued:0,today:0,failed:0};J.forEach(function(j){if(j.account_id!==id)return;if(j.status==='queued')o.queued++;if((j.status==='sent'||j.status==='dry_run')&&Date.parse(j.sent_at||j.comment_at)>=t0)o.today++;if(j.status==='failed'&&Date.parse(j.comment_at)>=d1)o.failed++});return o}
  var live=A.filter(function(a){return a.mode==='live'}).length,tq=0,tf=0;
  A.forEach(function(a){var o=st(a.id);tq+=o.queued;tf+=o.failed});
  var h='';
  if(ns)h+='<div class="n-note"><b>'+ns+' security alert'+(ns>1?'s need':' needs')+' your answer.</b> <button type="button" class="n-link" data-oc="st">Open Settings</button></div>';
  if(P.length)h+='<div class="n-note"><b>'+P.length+' '+(P.length>1?'people are':'person is')+' waiting to join.</b> <button type="button" class="n-link" data-oc="pe">Answer them</button></div>';
  h+='<div class="oc-t"><div><b>'+A.length+'</b>accounts</div><div><b>'+live+'</b>sending for real</div><div><b>'+C.length+'</b>automations running</div><div><b>'+P.length+'</b>waiting to join</div><div><b>'+tq+'</b>queued</div><div><b>'+tf+'</b>failed in 24h</div></div>';
  h+=sec('Your accounts','Turn on real sending one account at a time. Only do it when the account has no Instagram restriction.');
  h+='<div class="oc-grid">';
  A.forEach(function(a){var n=C.filter(function(c){return c.account_id===a.id}).length,o=st(a.id),g=a.gap_seconds||20,isL=a.mode==='live';
    var G=[20,30,45,60,120,300];if(G.indexOf(g)<0){G.push(g);G.sort(function(x,y){return x-y})}
    var opts=G.map(function(x){return '<option value="'+x+'"'+(x===g?' selected':'')+'>'+(x<60?x+' sec':(x%60===0?(x/60)+' min':x+' sec'))+'</option>'}).join('');
    h+='<div class="card oc-row oc-acc" data-id="'+esc(a.id)+'"><div><b>@'+esc(a.handle)+'</b> <span class="oc-b'+(isL?' on':'')+'">'+(isL?'Sending for real':'Test only')+'</span><small>'+n+' running · '+o.queued+' queued · '+o.today+' sent today · '+o.failed+' failed (24h)</small></div><label class="oc-sw"><input type="checkbox" data-live'+(isL?' checked':'')+'> <span>Send DMs for real</span></label><label class="oc-l">Wait between messages</label><select data-gap aria-label="Wait between messages">'+opts+'</select></div>'});
  if(!A.length)h+='<div class="card n-empty"><p>No accounts connected yet.</p></div>';
  h+='</div>';
  h+='<div class="card oc-row oc-panic"><div><b>Panic</b><small>Stops real sending on every account at once. Nothing more is sent until you turn it on again.</small></div><button type="button" class="admDanger" data-panic>Stop all real sending</button></div>';
  $('ocTab').innerHTML=h;
},
pe:async function(my){
  var q=await Promise.all([sb().from('admins').select('email,role,status,created_at').order('created_at',{ascending:true}),sb().from('access_requests').select('email,status,created_at,decided_at').order('created_at',{ascending:false}),sb().from('app_settings').select('value').eq('key','access').maybeSingle(),sb().from('workspaces').select('id,name,owner_email,plan,plan_expires_at').order('created_at',{ascending:true}),sb().from('plans').select('key,name').order('sort',{ascending:true})]);
  if(my!==busy)return;
  for(var i=0;i<2;i++)if(q[i].error){$('ocTab').innerHTML='<p>'+esc(nice(q[i].error))+'</p>';return}
  var AD=q[0].data||[],P=[],B=[],WS=q[3].data||[],PL=q[4].data||[];
  (q[1].data||[]).forEach(function(r){if(r.status==='blocked')B.push(r);else if(r.status==='pending')P.push(r)});
  var on=!!(q[2].data&&q[2].data.value&&q[2].data.value.requests===true);
  WSX={};WS.forEach(function(w){WSX[w.id]=w});
  var t='<section>'+sec('Team','Add people you trust. A helper works on the accounts you give. A viewer can only look.')+'<div class="card oc-add"><b>Add a person</b><input id="ocEm" type="email" inputmode="email" autocapitalize="none" placeholder="Email address"><select id="ocRole" aria-label="Role"><option value="admin">Helper</option><option value="viewer">Viewer</option></select><button type="button" data-add>Add</button></div>';
  AD.forEach(function(a){var e=esc(a.email),ok=a.status==='active';
    if(a.role==='owner'){t+='<div class="card oc-row"><div><b>'+e+'</b><small>Owner · cannot be changed</small></div></div>';return}
    t+='<div class="card oc-row" data-e="'+e+'"><div><b>'+e+'</b><small>'+(ok?'Access is on':'Access is off')+'</small></div><select data-act="role" aria-label="Role"><option value="admin"'+(a.role==='admin'?' selected':'')+'>Helper</option><option value="viewer"'+(a.role==='viewer'?' selected':'')+'>Viewer</option></select><button type="button" data-act="tog" data-on="'+(ok?1:0)+'">'+(ok?'Turn access off':'Turn access on')+'</button><button type="button" class="admDanger" data-act="del">Remove</button></div>'});
  t+='</section>';
  var r='<section>'+sec('Join requests','Choose who may ask to join, then say yes or no.')+'<div class="card oc-row"><div><b>Who can join?</b><small>Closed: only people you add yourself. By request: anyone can sign in and ask, and you decide.</small></div><select id="ocMode" aria-label="Who can join"><option value="closed"'+(on?'':' selected')+'>Closed</option><option value="request"'+(on?' selected':'')+'>By request</option></select></div><h3 class="oc-h">Waiting for your answer</h3>';
  P.forEach(function(x){var e=esc(x.email);r+='<div class="card oc-row" data-e="'+e+'"><div><b>'+e+'</b><small>Asked on '+esc(fd(x.created_at))+'</small></div><select data-r aria-label="Role"><option value="viewer">Customer</option><option value="admin">Helper</option></select><button type="button" data-a="approve">Let this person in</button><button type="button" class="admDanger" data-a="block">Say no</button></div>'});
  if(!P.length)r+='<p class="n-sub">Nobody is waiting.</p>';
  r+='<h3 class="oc-h">Said no</h3>';
  B.forEach(function(x){var e=esc(x.email);r+='<div class="card oc-row" data-e="'+e+'"><div><b>'+e+'</b><small>Blocked on '+esc(fd(x.decided_at||x.created_at))+'</small></div><button type="button" data-a="unblock">Let back in</button></div>'});
  if(!B.length)r+='<p class="n-sub">Nobody here.</p>';
  r+='</section>';
  var opts=PL.map(function(p){return '<option value="'+esc(p.key)+'">'+esc(p.name)+'</option>'}).join('');
  var c=sec('Customers','Everyone who has their own workspace. You can give a plan free for 30 days.')+'<div class="oc-grid">';
  WS.forEach(function(w){c+='<div class="card oc-row" data-wid="'+esc(w.id)+'"><div><b>'+esc(w.owner_email||w.name||'')+'</b><small>Plan: '+esc(w.plan||'free')+(w.plan_expires_at?' · until '+esc(fd(w.plan_expires_at)):'')+'</small></div><select data-wp aria-label="Plan">'+opts.replace('value="'+esc(w.plan||'')+'"','value="'+esc(w.plan||'')+'" selected')+'</select><button type="button" data-grant>Give 30 days free</button></div>'});
  if(!WS.length)c+='<p class="n-sub">No customers yet.</p>';
  c+='</div>';
  $('ocTab').innerHTML='<div class="oc-cols">'+t+r+'</div>'+c;
},
mo:async function(my){
  var q=await Promise.all([sb().from('plans').select('key,name,price_inr_month,max_accounts,daily_cap_per_account,active,sort,tagline,perks,public_visible').order('sort',{ascending:true}),sb().from('payments').select('id,workspace_id,plan,amount_inr,utr,status,created_at').order('created_at',{ascending:false}).limit(60),sb().from('workspaces').select('id,name,owner_email,plan,plan_expires_at').order('created_at',{ascending:true}),sb().from('app_settings').select('value').eq('key','upi').maybeSingle(),sb().from('app_settings').select('value').eq('key','plan_faq').maybeSingle()]);
  if(my!==busy)return;
  for(var i=0;i<3;i++)if(q[i].error){$('ocTab').innerHTML='<p>'+esc(nice(q[i].error))+'</p>';return}
  var PL=q[0].data||[],PY=q[1].data||[],WS=q[2].data||[],U=(q[3].data&&q[3].data.value)||{},FQ=(q[4].data&&q[4].data.value&&q[4].data.value.lines)||[],wname={};
  WSX={};WS.forEach(function(w){WSX[w.id]=w;wname[w.id]=w.owner_email||w.name||''});
  var l='<section>'+sec('Payments waiting','Check your bank or UPI app for the same UTR and amount before you approve.');
  var pend=PY.filter(function(p){return p.status==='pending'});
  pend.forEach(function(p){l+='<div class="card oc-row" data-pid="'+esc(p.id)+'"><div><b>'+esc(wname[p.workspace_id]||'Unknown')+'</b><small>'+esc(p.plan)+' · ₹'+esc(p.amount_inr)+' · UTR '+esc(p.utr)+' · '+esc(fd(p.created_at))+'</small></div><button type="button" data-pay="approve">Approve payment</button><button type="button" class="admDanger" data-pay="reject">Say no</button></div>'});
  if(!pend.length)l+='<p class="n-sub">No payments waiting.</p>';
  l+='</section>';
  var r='<section>'+sec('How people pay','People pay to this UPI ID. The QR code is made from it.')+'<div class="card oc-add"><input id="ocUpi" autocapitalize="none" placeholder="name@bank" value="'+esc(U.id||'')+'"><input id="ocUpiN" placeholder="Name shown to the payer" value="'+esc(U.name||'')+'"><button type="button" data-upi-save>Save UPI</button><button type="button" data-qr-sample>Show sample QR (₹1)</button><div id="ocQr" style="display:none;background:#fff;border-radius:14px;padding:10px;width:min(220px,70vw);line-height:0"></div><small id="ocQrNote"></small></div><div class="card oc-add"><b>Help lines under the plans</b><small>One line each, up to 6. Customers see these on the plans screen.</small><textarea id="ocFaq" rows="6" maxlength="1300">'+esc(FQ.join('\n'))+'</textarea><button type="button" data-faq-save>Save help lines</button></div><div class="card oc-add"><b>Plan dates</b><small>Plans that ended are switched to Free and real sending is paused. This runs every hour by itself.</small><button type="button" data-tick>Check plan dates now</button></div></section>';
  var g=sec('Plans','Change the name, price and limits of each plan. Changes show to customers at once.')+'<div class="oc-grid">';
  PL.forEach(function(p){g+='<div class="card oc-add" data-key="'+esc(p.key)+'"><b>'+esc(p.key)+'</b><label class="oc-l">Name</label><input data-pn value="'+esc(p.name)+'"><label class="oc-l">Short line under the name</label><input data-pt maxlength="80" placeholder="For people just starting" value="'+esc(p.tagline||'')+'"><label class="oc-l">Price per month (₹)</label><input data-pp inputmode="numeric" value="'+esc(p.price_inr_month)+'"><label class="oc-l">Instagram accounts allowed</label><input data-pa inputmode="numeric" value="'+esc(p.max_accounts)+'"><label class="oc-l">Daily DM limit per account</label><input data-pd inputmode="numeric" value="'+esc(p.daily_cap_per_account)+'"><label class="oc-l">What the customer gets (one line each, up to 8)</label><textarea data-pk rows="5" maxlength="700" placeholder="AI helps write your messages\nFollow-first reminder\nDownload your people list">'+esc((p.perks||[]).join('\n'))+'</textarea><label class="oc-sw"><input type="checkbox" data-pv'+(p.active?' checked':'')+'> <span>Plan is available</span></label><label class="oc-sw"><input type="checkbox" data-ppub'+(p.public_visible?' checked':'')+'> <span>Show to everyone (before sign-in), later</span></label><button type="button" data-plan-save>Save plan</button></div>'});
  g+='</div>';
  $('ocTab').innerHTML='<div class="oc-cols">'+l+r+'</div>'+g;
},
ac:async function(my){
  var r=await sb().from('audit_log').select('at,actor,action,target,detail').order('at',{ascending:false}).limit(60);
  if(my!==busy)return;
  if(r.error){$('ocTab').innerHTML='<p>'+esc(nice(r.error))+'</p>';return}
  var h='';
  (r.data||[]).forEach(function(a){h+='<div class="card oc-row"><div><b>'+esc(String(a.action||'').replace(/[._]/g,' '))+'</b>'+(a.target?' '+esc(a.target):'')+'<small>'+esc(fd(a.at))+' · '+esc(a.actor||'')+'</small></div></div>'});
  $('ocTab').innerHTML=h?'<div class="oc-grid">'+h+'</div>':'<p class="n-sub">No activity yet.</p>';
},
st:async function(my){
  var q=await Promise.all([sb().from('accounts').select('id,handle,mode,gap_seconds,live_since'),sb().from('app_settings').select('value').eq('key','contact').maybeSingle(),sb().from('app_settings').select('value').eq('key','features').maybeSingle(),sb().from('security_events').select('id,at,kind,email,detail,status').order('at',{ascending:false}).limit(30)]);
  if(my!==busy)return;
  ACC=q[0].data||[];
  var CT=(q[1].data&&q[1].data.value)||{},FT=(q[2].data&&q[2].data.value)||{},BU='https://linkchat-bot.drishtiai-official.workers.dev';
  var SE=q[3].error?null:(q[3].data||[]),KIND={request_flood:'Too many access requests',test:'Test alert'};
  var l='<section>'+sec('Security alerts','Things the system noticed. Say Allow if it looks fine, or Block to shut that person out.');
  if(SE===null)l+='<p class="n-sub">Security alerts are not set up in the database yet.</p>';
  else{SE.forEach(function(a){var open=a.status==='open';l+='<div class="card oc-row'+(open?'':' secDone')+'" data-sid="'+esc(a.id)+'"><div><b>'+esc(KIND[a.kind]||a.kind)+(a.email?' · '+esc(a.email):'')+'</b><small>'+esc(a.detail||'')+' · '+esc(fd(a.at))+(open?'':' · '+(a.status==='blocked'?'Blocked':'Allowed'))+'</small></div>'+(open?'<button type="button" data-sec="allow">'+(a.email?'Allow':'Got it')+'</button>'+(a.email?'<button type="button" class="admDanger" data-sec="block">Block</button>':''):'')+'</div>'});
    if(!SE.length)l+='<p class="n-sub">All quiet. No alerts.</p>'}
  l+=sec('Emergency')+'<div class="card oc-row"><div><b>Turn off everyone else</b><small>Switches off access for every person except you.</small></div><button type="button" class="admDanger" data-kill>Turn off all access</button></div></section>';
  var r='<section>'+sec('Platforms','Turn a platform on when it is ready. While it is off, customers do not see it.')+'<div class="card oc-add"><label class="oc-sw"><input type="checkbox" id="ocFb"'+(FT.facebook?' checked':'')+'> <span>Facebook (show in Connect)</span></label></div>'+sec('Public contact','Shown on the Privacy, Terms and Data deletion pages that Meta checks.')+'<div class="card oc-add"><input id="ocCe" type="email" inputmode="email" autocapitalize="none" placeholder="Contact email" value="'+esc(CT.email||'')+'"><input id="ocCp" inputmode="tel" placeholder="Customer care number (optional)" value="'+esc(CT.phone||'')+'"><label class="oc-sw"><input type="checkbox" id="ocCs"'+(CT.show_phone?' checked':'')+'> <span>Show the number publicly</span></label><button type="button" data-contact-save>Save contact</button><small>Pages for Meta: '+BU+'/privacy , '+BU+'/terms , '+BU+'/data-deletion</small></div>'+sec('Check failed comments','Asks Meta directly why it refused a private reply. Copy the result and send it to your helper. It never shows any key.')+'<div class="card oc-add"><button type="button" data-diag>Ask Meta now</button><pre id="ocDiag" class="oc-pre"></pre><button type="button" data-diagcopy>Copy result</button></div></section>';
  $('ocTab').innerHTML='<div class="oc-cols">'+l+r+'</div>';
}};
var HASH={today:'ov',people:'pe',payments:'mo',activity:'ac',settings:'st'},NAME={};Object.keys(HASH).forEach(function(k){NAME[HASH[k]]=k});
function go(k){if(!TITLE[k])return;if(k===T&&location.hash==='#'+NAME[k]){show();return}T=k;if(location.hash!=='#'+NAME[k])location.hash=NAME[k];else show();var m=document.querySelector('main');if(m)m.scrollTop=0}
window.addEventListener('hashchange',function(){var k=HASH[location.hash.slice(1)];if(k&&k!==T){T=k;show();var m=document.querySelector('main');if(m)m.scrollTop=0}else if(k===T)show()});
if(HASH[location.hash.slice(1)])T=HASH[location.hash.slice(1)];
async function show(){
  var el=$('ocBody'),my=++busy;
  Array.prototype.forEach.call(document.querySelectorAll('.oc-dock button'),function(b){b.setAttribute('aria-current',String(b.getAttribute('data-oc')===T))});
  if(document.body.dataset.role!=='owner'){el.innerHTML='<div class="card n-empty"><h2>Owner only</h2><p>Sign in with the owner email to open this console.</p><a class="abtn n-cta" href="/">Back to app</a></div>';return}
  el.innerHTML='<div class="n-hero"><h1>'+TITLE[T]+'</h1><p>'+INTRO[T]+'</p></div><p id="ocMsg" class="n-sub" role="status"></p><div id="ocTab">Loading...</div>';
  await TABS[T](my);
}
async function run(p,okMsg){var r=await p;if(r&&r.error){say(nice(r.error),true);return false}say(okMsg||'Done');show();return true}
document.addEventListener('click',async function(e){
  var b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-oc')){go(b.getAttribute('data-oc'));return}
  var row=b.closest('[data-e]'),em=row&&row.getAttribute('data-e');
  var pr=b.closest('[data-pid]');
  if(pr&&b.hasAttribute('data-pay')){var ap=b.getAttribute('data-pay')==='approve';if(!confirm(ap?'Approve this payment? Check your bank first.':'Reject this payment?'))return;var why=null;if(!ap){why=prompt('Why? The customer will see this. You can leave it empty.','');if(why===null)return}run(sb().rpc(ap?'approve_payment':'reject_payment',ap?{p_id:pr.getAttribute('data-pid')}:{p_id:pr.getAttribute('data-pid'),p_reason:why}),ap?'Approved. The customer was told.':'Rejected. The customer was told.');return}
  if(b.hasAttribute('data-diag')){var a0=ACC.filter(function(x){return x.mode==='live'})[0]||ACC[0],dout=$('ocDiag');if(!a0||!dout)return;dout.textContent='Asking Meta...';sb().auth.getSession().then(function(s){var tk=s&&s.data&&s.data.session&&s.data.session.access_token;if(!tk){dout.textContent='Please sign in again.';return}return fetch('https://linkchat-bot.drishtiai-official.workers.dev/diag',{method:'POST',headers:{authorization:'Bearer '+tk,'content-type':'application/json'},body:JSON.stringify({account_id:a0.id})}).then(function(r){return r.text().then(function(t){try{return JSON.parse(t)}catch(e){return {ok:false,detail:'Worker answered '+r.status+': '+t.slice(0,200)}}})}).then(function(j){dout.textContent=JSON.stringify(j,null,2)})}).catch(function(){dout.textContent='Network error. Try again.'});return}
  if(b.hasAttribute('data-diagcopy')){var dt=($('ocDiag')||{}).textContent||'';if(navigator.clipboard&&dt)navigator.clipboard.writeText(dt).then(function(){say('Copied.')}).catch(function(){say('Press and hold the text to copy it.',true)});else say('Press and hold the text to copy it.',true);return}
  if(b.hasAttribute('data-contact-save')){var ce=$('ocCe').value.trim(),cp=$('ocCp').value.trim();if(!/^\S+@\S+\.\S+$/.test(ce)){say('Enter a valid contact email.',true);return}if(cp&&!/^[+\d][\d\s-]{5,19}$/.test(cp)){say('Enter a valid phone number, for example +91 98765 43210.',true);return}run(sb().from('app_settings').upsert({key:'contact',value:{email:ce,phone:cp,show_phone:$('ocCs').checked},updated_at:new Date().toISOString()}),'Contact saved.');return}
  if(b.hasAttribute('data-upi-save')){var uid=$('ocUpi').value.trim(),unm=$('ocUpiN').value.trim();if(!/^[\w.\-]{2,}@[\w.\-]{2,}$/.test(uid)){say('Enter a valid UPI ID like name@bank.',true);return}run(sb().from('app_settings').upsert({key:'upi',value:{id:uid,name:unm},updated_at:new Date().toISOString()}),'UPI saved.');return}
  var pk=b.closest('[data-key]');
  if(pk&&b.hasAttribute('data-plan-save')){var g=function(s){return pk.querySelector(s)};run(sb().from('plans').update({name:g('[data-pn]').value.trim(),price_inr_month:Math.max(0,parseInt(g('[data-pp]').value,10)||0),max_accounts:Math.max(1,parseInt(g('[data-pa]').value,10)||1),daily_cap_per_account:Math.max(1,parseInt(g('[data-pd]').value,10)||1),active:g('[data-pv]').checked,tagline:g('[data-pt]').value.trim().slice(0,80),perks:window.LC_PL.cleanLines(g('[data-pk]').value,8,60),public_visible:g('[data-ppub]').checked}).eq('key',pk.getAttribute('data-key')),'Plan saved.');return}
  if(b.hasAttribute('data-faq-save')){run(sb().from('app_settings').upsert({key:'plan_faq',value:{lines:window.LC_PL.cleanLines($('ocFaq').value,6,200)},updated_at:new Date().toISOString()}),'Help lines saved.');return}
  if(b.hasAttribute('data-tick')){sb().rpc('lc_plan_tick_now').then(function(r){if(r.error){say(nice(r.error),true);return}var d=r.data||{};say('Checked. Ended: '+(d.ended||0)+', reminded: '+(d.warned||0)+'.');show()});return}
  if(b.hasAttribute('data-qr-sample')){var up=($('ocUpi').value||'').trim(),lk=window.LC_PL.upiLink({id:up,name:($('ocUpiN').value||'').trim(),amount:1,note:'LinkChat test'}),qn=$('ocQrNote'),qb=$('ocQr');if(!lk){say('Enter a valid UPI ID first.',true);return}var draw=function(){try{var qq=window.qrcode(0,'M');qq.addData(lk);qq.make();qb.innerHTML=qq.createSvgTag(5,2);qb.style.display='block';qn.textContent='Scan this with your own UPI app to check the name and ID. It asks for ₹1; you do not have to pay.'}catch(x){qn.textContent='Could not draw the QR code.'}};if(window.qrcode)draw();else{var sc=document.createElement('script');sc.src='https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js';sc.onload=draw;sc.onerror=function(){qn.textContent='The QR library did not load. Customers will see the Pay with UPI app button instead.'};document.head.appendChild(sc)}return}
  var wk=b.closest('[data-wid]');
  if(wk&&b.hasAttribute('data-grant')){var w=WSX[wk.getAttribute('data-wid')]||{},base=Math.max(Date.now(),Date.parse(w.plan_expires_at)||0);run(sb().rpc('grant_plan',{p_ws:wk.getAttribute('data-wid'),p_plan:wk.querySelector('[data-wp]').value,p_days:30}),'Plan given for 30 days. The customer was told.');void base;return}
  var sc=b.closest('[data-sid]');
  if(sc&&b.hasAttribute('data-sec')){var sa=b.getAttribute('data-sec');if(sa==='block'&&!confirm('Block this email?'))return;run(sb().rpc('decide_event',{p_id:Number(sc.getAttribute('data-sid')),p_action:sa}),sa==='block'?'Blocked.':'Done.');return}
  if(b.hasAttribute('data-panic')){if(confirm('Stop real sending on every account?'))run(sb().from('accounts').update({mode:'dry_run'}).eq('mode','live'),'Real sending is off on every account.')}
  else if(b.hasAttribute('data-kill')){if(confirm('Turn off access for everyone except the owner?'))run(sb().from('admins').update({status:'disabled'}).neq('role','owner'),'Access turned off.')}
  else if(b.hasAttribute('data-add')){var v=$('ocEm').value.trim().toLowerCase();if(!/^\S+@\S+\.\S+$/.test(v)){say('Enter a valid email.',true);return}run(sb().from('admins').insert({email:v,role:$('ocRole').value,status:'active'}),'Added.')}
  else if(b.getAttribute('data-act')==='tog'&&em)run(sb().from('admins').update({status:b.getAttribute('data-on')==='1'?'disabled':'active'}).eq('email',em),'Updated.');
  else if(b.getAttribute('data-act')==='del'&&em){if(confirm('Remove '+em+'?'))run(sb().from('admins').delete().eq('email',em),'Removed.')}
  else if(b.hasAttribute('data-a')&&em){var a=b.getAttribute('data-a'),sel=row.querySelector('select');if(a==='block'&&!confirm('Say no to '+em+'? They will not be able to ask again.'))return;run(sb().rpc('decide_request',{p_email:em,p_action:a,p_role:sel?sel.value:'viewer'}),a==='approve'?'Approved.':a==='block'?'Rejected and blocked.':'Unblocked.')}
});
document.addEventListener('change',function(e){
  var s=e.target;
  if(s.hasAttribute&&s.hasAttribute('data-live')){var lc=s.closest('[data-id]'),la=ACC.filter(function(x){return lc&&x.id===lc.getAttribute('data-id')})[0],lo=s.checked;if(!la)return;if(lo&&!confirm('Send DMs for real from @'+la.handle+'? Only do this if the account has no Instagram restriction. It starts slowly (warm-up).')){s.checked=false;return}run(sb().from('accounts').update(lo?{mode:'live',live_since:la.live_since||new Date().toISOString()}:{mode:'dry_run'}).eq('id',la.id),lo?'Now sending for real.':'Now test only. Nothing is sent.');return}
  if(s.hasAttribute&&s.hasAttribute('data-gap')){var gc=s.closest('[data-id]');if(gc)run(sb().rpc('set_gap',{p_account:gc.getAttribute('data-id'),p_seconds:+s.value}),'Gap updated.');return}
  if(s.getAttribute&&s.getAttribute('data-act')==='role'){var row=s.closest('[data-e]');run(sb().from('admins').update({role:s.value}).eq('email',row.getAttribute('data-e')),'Role updated.')}
  else if(s.id==='ocFb'){var fo=s.checked;sb().from('app_settings').upsert({key:'features',value:{facebook:fo},updated_at:new Date().toISOString()}).then(function(r){if(r.error){say(nice(r.error),true);s.checked=!fo}else say(fo?'Facebook is now visible to customers.':'Facebook is hidden from customers.')})}
  else if(s.id==='ocMode'){var on=s.value==='request';sb().from('app_settings').upsert({key:'access',value:{requests:on,mode:on?'request':'closed'},updated_at:new Date().toISOString()}).then(function(r){if(r.error){say(nice(r.error),true);s.value=on?'closed':'request'}else say(on?'Now people can ask to join.':'Now it is closed.')})}
});
window.addEventListener('lc-authed',function(e){if(e&&e.detail&&e.detail.role)document.body.dataset.role=e.detail.role;show()});
if(document.body.dataset.role)setTimeout(function(){if(window.LC_SB)show()},300);
})();
