(function(){
'use strict';
var $=function(i){return document.getElementById(i)},T='ov',busy=0,ACC=[],WSX={};
var TITLE={ov:'Today',pe:'People',ac:'Accounts',mo:'Payments',st:'Settings'};
var INTRO={ov:'What is happening right now.',pe:'Everyone who uses LinkChat, who may join, and who is banned.',ac:'Every Instagram account and its sending switch.',mo:'Money that came in, your plans and prices.',st:'Contact, platforms, security, history and more.'};
function sec(t,d){return '<h2 class="oc-h2">'+t+'</h2>'+(d?'<p class="n-sub oc-d">'+d+'</p>':'')}
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function fd(x){try{return new Date(x).toLocaleString([],{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}catch(e){return ''}}
function sb(){return window.LC_SB}
var toastT=0;
function say(t,bad){var el=$('ocToast');if(!el){el=document.createElement('div');el.id='ocToast';el.setAttribute('role','status');document.body.appendChild(el)}el.textContent=t||'';el.className=(t?'on':'')+(bad?' bad':'');clearTimeout(toastT);toastT=setTimeout(function(){el.className=''},bad?5000:2600)}
function nice(e){var t=((e&&e.message)||'')+' '+((e&&e.code)||'');if(/42501|policy|permission/.test(t))return 'Not allowed by the database. Run the grants SQL first.';if(/23505/.test(t))return 'That email is already on the list.';return 'Error: '+((e&&e.message)||'unknown')}
var TABS={
ov:async function(my){
  var q=await Promise.all([sb().from('accounts').select('id,mode'),sb().from('campaigns').select('status'),sb().from('access_requests').select('status'),sb().from('dm_jobs').select('status,comment_at').order('comment_at',{ascending:false}).limit(3000),sb().from('security_events').select('id',{count:'exact',head:true}).eq('status','open')]);
  if(my!==busy)return;
  if(q[0].error){$('ocTab').innerHTML='<p>'+esc(nice(q[0].error))+'</p>';return}
  var A=q[0].data||[],C=(q[1].data||[]).filter(function(c){return c.status==='active'}),P=(q[2].data||[]).filter(function(r){return r.status==='pending'}),J=q[3].data||[],ns=q[4]&&!q[4].error?(q[4].count||0):0,d1=Date.now()-86400000,tq=0,tf=0;
  J.forEach(function(j){if(j.status==='queued')tq++;if(j.status==='failed'&&Date.parse(j.comment_at)>=d1)tf++});
  var live=A.filter(function(a){return a.mode==='live'}).length,h='';
  if(ns)h+='<div class="n-note"><b>'+ns+' security alert'+(ns>1?'s need':' needs')+' your answer.</b> <button type="button" class="n-link" data-oc="st">Open Settings</button></div>';
  if(P.length)h+='<div class="n-note"><b>'+P.length+' '+(P.length>1?'people want':'person wants')+' to join.</b> <button type="button" class="n-link" data-oc="pe">Review</button></div>';
  h+='<div class="oc-t"><div><b>'+A.length+'</b>accounts</div><div><b>'+live+'</b>sending for real</div><div><b>'+C.length+'</b>automations running</div><div><b>'+P.length+'</b>want to join</div><div><b>'+tq+'</b>queued</div><div><b>'+tf+'</b>failed in 24h</div></div>';
  h+=sec('Emergency stop','Stops real sending on every account at once. Turn it back on from Accounts.')+'<div class="card oc-row oc-panic"><button type="button" class="admDanger" data-panic>Stop all real sending</button></div>';
  $('ocTab').innerHTML=h;
},
pe:async function(my){
  var q=await Promise.all([sb().from('admins').select('email,role,status,created_at,reason').order('created_at',{ascending:true}),sb().from('access_requests').select('email,status,created_at,decided_at,reason').order('created_at',{ascending:false}),sb().from('app_settings').select('value').eq('key','access').maybeSingle(),sb().from('workspaces').select('id,name,owner_email,plan,plan_expires_at').order('created_at',{ascending:true}),sb().from('plans').select('key,name').order('sort',{ascending:true})]);
  if(my!==busy)return;
  for(var i=0;i<2;i++)if(q[i].error){$('ocTab').innerHTML='<p>'+esc(nice(q[i].error))+'</p>';return}
  var AD=q[0].data||[],RQ=q[1].data||[],WS=q[3].data||[],PL=q[4].data||[],av=(q[2].data&&q[2].data.value)||{},mode=av.mode==='all'?'all':(av.requests===true?'request':'closed');
  WSX={};var wsE={};WS.forEach(function(w){WSX[w.id]=w;wsE[String(w.owner_email||'').toLowerCase()]=w});
  var seen={},G={wait:[],team:[],cust:[],off:[]},wk=Date.now()-7*86400000,nw=0;
  AD.forEach(function(a){var e=String(a.email).toLowerCase();seen[e]=1;var it={e:a.email,role:a.role,on:a.status==='active',reason:a.reason,at:a.created_at};if(Date.parse(a.created_at)>=wk&&a.role!=='owner')nw++;if(a.role==='owner'||a.role==='admin')G.team.push(it);else if(it.on)G.cust.push(it);else G.off.push(it)});
  RQ.forEach(function(r){var e=String(r.email).toLowerCase();if(r.status==='pending'&&!seen[e])G.wait.push({e:r.email,at:r.created_at});else if(r.status==='blocked'&&!(AD.some(function(a){return String(a.email).toLowerCase()===e&&a.status!=='active'})))G.off.push({e:r.email,blocked:1,reason:r.reason,at:r.decided_at||r.created_at})});
  var total=G.team.length+G.cust.length;
  var opts=PL.map(function(p){return '<option value="'+esc(p.key)+'">'+esc(p.name)+'</option>'}).join('');
  function planOf(e){var w=wsE[String(e).toLowerCase()];return w?w:null}
  function person(it,kind){
    var e=esc(it.e),w=planOf(it.e),lab,cls='',sub='';
    if(kind==='wait'){lab='Waiting';cls=' gold';sub='Asked on '+fd(it.at)}
    else if(it.role==='owner'){lab='Owner'}
    else if(kind==='off'){lab=it.blocked?'Banned':'Access off';cls=' red';sub=it.reason?'Reason: '+it.reason:'No reason written'}
    else{lab=it.role==='admin'?'Helper':'Customer';sub=(w?(w.plan||'free')+(w.plan_expires_at?' · until '+fd(w.plan_expires_at):''):'')}
    var d='<details class="card oc-det" data-e="'+e+'"><summary><span class="oc-who"><b>'+e+'</b>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</span><span class="oc-b'+cls+'">'+lab+'</span></summary><div class="oc-in">';
    if(it.role==='owner'){d+='<p class="n-sub">This is you. The owner cannot be changed or banned.</p>'}
    else if(kind==='wait'){d+='<label class="oc-l">Let in as</label><select data-r aria-label="Role"><option value="viewer">Customer</option><option value="admin">Helper</option></select><button type="button" data-a="approve">Let this person in</button><button type="button" class="admDanger" data-a="block">Say no (ban)</button>'}
    else if(kind==='off'){d+=(it.reason?'<div class="oc-note">Reason shown to them: '+esc(it.reason)+'</div>':'')+(it.blocked?'<button type="button" data-a="unblock">Let back in</button>':'<button type="button" data-act="tog" data-on="0">Turn access on</button><button type="button" class="admDanger" data-act="del">Remove</button>')}
    else{d+='<label class="oc-l">Role</label><select data-act="role" aria-label="Role"><option value="admin"'+(it.role==='admin'?' selected':'')+'>Helper</option><option value="viewer"'+(it.role!=='admin'?' selected':'')+'>Customer</option></select>';
      if(w)d+='<div data-wid="'+esc(w.id)+'" style="display:grid;gap:10px"><label class="oc-l">Plan</label><select data-wp aria-label="Plan">'+opts.replace('value="'+esc(w.plan||'')+'"','value="'+esc(w.plan||'')+'" selected')+'</select><button type="button" data-grant>Give 30 days free</button></div>';
      d+='<button type="button" class="admDanger" data-act="tog" data-on="1">Ban or turn access off</button><button type="button" class="admDanger" data-act="del">Remove</button>'}
    return d+'</div></details>'}
  function list(a,k){return a.map(function(x){return person(x,k)}).join('')}
  var h='<div class="oc-t oc-t4"><div><b>'+total+'</b>people</div><div><b>'+nw+'</b>new this week</div><div><b>'+G.wait.length+'</b>waiting</div><div><b>'+G.off.length+'</b>banned or off</div></div>';
  h+=sec('Who can join?','Pick one. You can change it any time.')+'<div class="card oc-add"><div class="oc-seg" role="group" aria-label="Who can join"><button type="button" data-join="closed" class="'+(mode==='closed'?'on':'')+'">Closed</button><button type="button" data-join="request" class="'+(mode==='request'?'on':'')+'">By request</button><button type="button" data-join="all" class="'+(mode==='all'?'on':'')+'">Everyone</button></div><small>'+(mode==='closed'?'Only people you add yourself.':mode==='request'?'Anyone can sign in and ask. You approve each one.':'Anyone who signs in gets a free account straight away. You can ban anyone later.')+'</small></div>';
  h+='<div class="oc-cols"><section>';
  if(G.wait.length)h+=sec('Waiting for you ('+G.wait.length+')')+list(G.wait,'wait');
  h+=sec('Team ('+G.team.length+')','You and the helpers you trust.')+'<div class="card oc-add"><b>Add a person</b><input id="ocEm" type="email" inputmode="email" autocapitalize="none" placeholder="Email address"><select id="ocRole" aria-label="Role"><option value="admin">Helper</option><option value="viewer">Customer</option></select><button type="button" data-add>Add</button></div>'+list(G.team,'team')+'</section><section>'+sec('Customers ('+G.cust.length+')','Tap a person to manage them.')+(G.cust.length?list(G.cust,'cust'):'<p class="n-sub">No customers yet.</p>')+sec('Banned or off ('+G.off.length+')','They see the reason you write and how to reach support.')+(G.off.length?list(G.off,'off'):'<p class="n-sub">Nobody.</p>')+'</section></div>';
  $('ocTab').innerHTML=h;
},
ac:async function(my){
  var q=await Promise.all([sb().from('accounts').select('id,handle,mode,gap_seconds,live_since,workspace_id'),sb().from('campaigns').select('account_id,status'),sb().from('dm_jobs').select('account_id,status,comment_at,sent_at').order('comment_at',{ascending:false}).limit(3000),sb().from('workspaces').select('id,owner_email'),sb().from('admins').select('email').eq('role','owner')]);
  if(my!==busy)return;
  if(q[0].error){$('ocTab').innerHTML='<p>'+esc(nice(q[0].error))+'</p>';return}
  var A=ACC=q[0].data||[],C=(q[1].data||[]).filter(function(c){return c.status==='active'}),J=q[2].data||[],WE={},me=((q[4].data||[])[0]||{}).email||'';
  (q[3].data||[]).forEach(function(w){WE[w.id]=w.owner_email||''});
  var t0=new Date();t0.setHours(0,0,0,0);t0=t0.getTime();var d1=Date.now()-86400000;
  function st(id){var o={queued:0,today:0,failed:0};J.forEach(function(j){if(j.account_id!==id)return;if(j.status==='queued')o.queued++;if((j.status==='sent'||j.status==='dry_run')&&Date.parse(j.sent_at||j.comment_at)>=t0)o.today++;if(j.status==='failed'&&Date.parse(j.comment_at)>=d1)o.failed++});return o}
  var by={},order=[];
  A.forEach(function(a){var e=(WE[a.workspace_id]||'unknown').toLowerCase();if(!by[e]){by[e]=[];order.push(e)}by[e].push(a)});
  order.sort(function(x,y){return (y===String(me).toLowerCase())-(x===String(me).toLowerCase())||x.localeCompare(y)});
  function card(a){var n=C.filter(function(c){return c.account_id===a.id}).length,o=st(a.id),g=a.gap_seconds||20,isL=a.mode==='live';
    var Gs=[20,30,45,60,120,300];if(Gs.indexOf(g)<0){Gs.push(g);Gs.sort(function(x,y){return x-y})}
    var opts=Gs.map(function(x){return '<option value="'+x+'"'+(x===g?' selected':'')+'>'+(x<60?x+' sec':(x%60===0?(x/60)+' min':x+' sec'))+'</option>'}).join('');
    return '<div class="card oc-row oc-acc" data-id="'+esc(a.id)+'"><div><b>@'+esc(a.handle)+'</b> <span class="oc-b'+(isL?' on':'')+'">'+(isL?'Sending for real':'Test only')+'</span><small>'+n+' running · '+o.queued+' queued · '+o.today+' sent today · '+o.failed+' failed (24h)</small></div><label class="oc-sw"><input type="checkbox" data-live'+(isL?' checked':'')+'> <span>Send DMs for real</span></label><details class="oc-adv"><summary class="n-sub">Advanced</summary><div style="display:grid;gap:8px;padding-top:8px"><label class="oc-l">Wait between two DMs</label><select data-gap aria-label="Wait between two DMs">'+opts+'</select><small>This is the pause between one DM and the next in this account\u2019s queue. It protects the account. The lowest allowed is 15 seconds.</small></div></details></div>'}
  var h='';
  order.forEach(function(e){var mine=e===String(me).toLowerCase();h+=sec(mine?'Your accounts':esc(e),mine?'Connected with your own login.':'Connected by this customer.')+'<div class="oc-grid">'+by[e].map(card).join('')+'</div>'});
  if(!A.length)h='<div class="card n-empty"><p>No accounts connected yet.</p></div>';
  $('ocTab').innerHTML=h;
},
mo:async function(my){
  var q=await Promise.all([sb().from('plans').select('key,name,price_inr_month,max_accounts,daily_cap_per_account,active,sort,tagline,perks,public_visible').order('sort',{ascending:true}),sb().from('payments').select('id,workspace_id,plan,amount_inr,utr,status,created_at').order('created_at',{ascending:false}).limit(60),sb().from('workspaces').select('id,name,owner_email,plan,plan_expires_at').order('created_at',{ascending:true}),sb().from('app_settings').select('value').eq('key','upi').maybeSingle(),sb().from('app_settings').select('value').eq('key','plan_faq').maybeSingle()]);
  if(my!==busy)return;
  for(var i=0;i<3;i++)if(q[i].error){$('ocTab').innerHTML='<p>'+esc(nice(q[i].error))+'</p>';return}
  var PL=q[0].data||[],PY=q[1].data||[],WS=q[2].data||[],U=(q[3].data&&q[3].data.value)||{},FQ=(q[4].data&&q[4].data.value&&q[4].data.value.lines)||[],wname={};
  WSX={};WS.forEach(function(w){WSX[w.id]=w;wname[w.id]=w.owner_email||w.name||''});
  var pend=PY.filter(function(p){return p.status==='pending'}),h=sec('Waiting for your approval','Match the UTR and amount in your bank or UPI app before you approve.');
  pend.forEach(function(p){h+='<div class="card oc-row" data-pid="'+esc(p.id)+'"><div><b>'+esc(wname[p.workspace_id]||'Unknown')+'</b><small>'+esc(p.plan)+' · ₹'+esc(p.amount_inr)+' · UTR '+esc(p.utr)+' · '+esc(fd(p.created_at))+'</small></div><button type="button" data-pay="approve">Approve payment</button><button type="button" class="admDanger" data-pay="reject">Say no</button></div>'});
  if(!pend.length)h+='<p class="n-sub">Nothing waiting.</p>';
  h+=sec('Plans','Tap a plan to change it. Changes reach customers at once.')+'<div class="oc-grid">';
  PL.forEach(function(p){h+='<details class="card oc-det" data-key="'+esc(p.key)+'"><summary><span class="oc-who"><b>'+esc(p.name)+'</b><small>₹'+esc(p.price_inr_month)+' per month · '+esc(p.max_accounts)+' account'+(Number(p.max_accounts)===1?'':'s')+' · '+esc(p.daily_cap_per_account)+' DMs a day</small></span><span class="oc-b'+(p.active?' on':'')+'">'+(p.active?'On':'Off')+'</span></summary><div class="oc-in"><label class="oc-l">Name</label><input data-pn value="'+esc(p.name)+'"><label class="oc-l">Short line under the name</label><input data-pt maxlength="80" placeholder="For people just starting" value="'+esc(p.tagline||'')+'"><label class="oc-l">Price per month (₹)</label><input data-pp inputmode="numeric" value="'+esc(p.price_inr_month)+'"><label class="oc-l">Instagram accounts allowed</label><input data-pa inputmode="numeric" value="'+esc(p.max_accounts)+'"><label class="oc-l">Daily DM limit per account</label><input data-pd inputmode="numeric" value="'+esc(p.daily_cap_per_account)+'"><label class="oc-l">What the customer gets (one line each, up to 8)</label><textarea data-pk rows="5" maxlength="700" placeholder="AI helps write your messages">'+esc((p.perks||[]).join('\n'))+'</textarea><label class="oc-sw"><input type="checkbox" data-pv'+(p.active?' checked':'')+'> <span>Plan is available</span></label><label class="oc-sw"><input type="checkbox" data-ppub'+(p.public_visible?' checked':'')+'> <span>Show before sign-in</span></label><button type="button" data-plan-save>Save plan</button></div></details>'});
  h+='</div>'+sec('Payment setup')+'<details class="card oc-det"><summary><span class="oc-who"><b>UPI and QR</b><small>'+(U.id?esc(U.id):'Not set yet')+'</small></span></summary><div class="oc-in"><input id="ocUpi" autocapitalize="none" placeholder="name@bank" value="'+esc(U.id||'')+'"><input id="ocUpiN" placeholder="Name shown to the payer" value="'+esc(U.name||'')+'"><button type="button" data-upi-save>Save UPI</button><button type="button" data-qr-sample>Show sample QR (₹1)</button><div id="ocQr" style="display:none;background:#fff;border-radius:14px;padding:10px;width:min(220px,70vw);line-height:0"></div><small id="ocQrNote"></small></div></details><details class="card oc-det"><summary><span class="oc-who"><b>Help lines under the plans</b><small>Up to 6 lines customers see</small></span></summary><div class="oc-in"><textarea id="ocFaq" rows="6" maxlength="1300">'+esc(FQ.join('\n'))+'</textarea><button type="button" data-faq-save>Save help lines</button></div></details><details class="card oc-det"><summary><span class="oc-who"><b>Plan dates</b><small>Ended plans move to Free by themselves every hour</small></span></summary><div class="oc-in"><button type="button" data-tick>Check plan dates now</button></div></details>';
  $('ocTab').innerHTML=h;
},
st:async function(my){
  var q=await Promise.all([sb().from('accounts').select('id,handle,mode'),sb().from('app_settings').select('value').eq('key','contact').maybeSingle(),sb().from('app_settings').select('value').eq('key','features').maybeSingle(),sb().from('security_events').select('id,at,kind,email,detail,status').order('at',{ascending:false}).limit(30),sb().from('audit_log').select('at,actor,action,target').order('at',{ascending:false}).limit(40)]);
  if(my!==busy)return;
  ACC=q[0].data||[];
  var CT=(q[1].data&&q[1].data.value)||{},FT=(q[2].data&&q[2].data.value)||{},BU='https://linkchat-bot.drishtiai-official.workers.dev';
  var SE=q[3].error?null:(q[3].data||[]),KIND={request_flood:'Too many access requests',test:'Test alert'},AU=q[4].error?[]:(q[4].data||[]),open=SE?SE.filter(function(a){return a.status==='open'}).length:0;
  var l=sec('Contact for support','Banned people and Meta see this. Banned people are told to contact it.')+'<div class="card oc-add"><input id="ocCe" type="email" inputmode="email" autocapitalize="none" placeholder="Support email" value="'+esc(CT.email||'')+'"><input id="ocCp" inputmode="tel" placeholder="Support number (optional)" value="'+esc(CT.phone||'')+'"><label class="oc-sw"><input type="checkbox" id="ocCs"'+(CT.show_phone?' checked':'')+'> <span>Show the number publicly</span></label><button type="button" data-contact-save>Save contact</button></div>';
  l+=sec('Platforms')+'<div class="card oc-add"><label class="oc-sw"><input type="checkbox" id="ocFb"'+(FT.facebook?' checked':'')+'> <span>Facebook (show in Connect)</span></label><small>While it is off, customers do not see it.</small></div>';
  l+=sec('About')+'<div class="card oc-row"><div><b>LinkChat version '+esc(window.LC_VERSION||'')+'</b><small>Customers see the same number in their Settings.</small></div></div>';
  var r=sec('Security alerts',open?open+' need your answer':'All quiet');
  if(SE===null)r+='<p class="n-sub">Security alerts are not set up in the database yet.</p>';
  else{SE.slice(0,8).forEach(function(a){var op=a.status==='open';r+='<div class="card oc-row'+(op?'':' secDone')+'" data-sid="'+esc(a.id)+'"><div><b>'+esc(KIND[a.kind]||a.kind)+(a.email?' · '+esc(a.email):'')+'</b><small>'+esc(a.detail||'')+' · '+esc(fd(a.at))+(op?'':' · '+(a.status==='blocked'?'Blocked':'Allowed'))+'</small></div>'+(op?'<button type="button" data-sec="allow">'+(a.email?'Allow':'Got it')+'</button>'+(a.email?'<button type="button" class="admDanger" data-sec="block">Block</button>':''):'')+'</div>'})}
  r+=sec('Recent changes','Who changed what, newest first.')+'<details class="card oc-det"><summary><span class="oc-who"><b>Activity</b><small>Last '+AU.length+' changes</small></span></summary><div class="oc-in">'+(AU.length?AU.map(function(a){return '<div class="oc-who"><b>'+esc(String(a.action||'').replace(/[._]/g,' '))+(a.target?' · '+esc(a.target):'')+'</b><small>'+esc(fd(a.at))+' · '+esc(a.actor||'')+'</small></div>'}).join(''):'<p class="n-sub">No activity yet.</p>')+'</div></details>';
  r+=sec('Emergency')+'<div class="card oc-row"><div><b>Turn off everyone else</b><small>Switches off access for every person except you.</small></div><button type="button" class="admDanger" data-kill>Turn off all access</button></div>';
  r+=sec('Advanced')+'<details class="card oc-det"><summary><span class="oc-who"><b>For Meta and for fixing problems</b><small>Public pages and the failed-comments check</small></span></summary><div class="oc-in"><small>Pages Meta checks: '+BU+'/privacy , '+BU+'/terms , '+BU+'/data-deletion</small><button type="button" data-diag>Ask Meta why a reply failed</button><pre id="ocDiag" class="oc-pre"></pre><button type="button" data-diagcopy>Copy result</button></div></details>';
  $('ocTab').innerHTML='<div class="oc-cols"><section>'+l+'</section><section>'+r+'</section></div>';
}};
var HASH={today:'ov',people:'pe',accounts:'ac',payments:'mo',settings:'st'},NAME={};Object.keys(HASH).forEach(function(k){NAME[HASH[k]]=k});
function go(k){if(!TITLE[k])return;if(k===T&&location.hash==='#'+NAME[k]){show();return}T=k;if(location.hash!=='#'+NAME[k])location.hash=NAME[k];else show();var m=document.querySelector('main');if(m)m.scrollTop=0}
window.addEventListener('hashchange',function(){var k=HASH[location.hash.slice(1)];if(k&&k!==T){T=k;show();var m=document.querySelector('main');if(m)m.scrollTop=0}else if(k===T)show()});
if(HASH[location.hash.slice(1)])T=HASH[location.hash.slice(1)];
async function show(){
  var el=$('ocBody'),my=++busy;
  Array.prototype.forEach.call(document.querySelectorAll('.oc-dock button'),function(b){b.setAttribute('aria-current',String(b.getAttribute('data-oc')===T))});
  if(document.body.dataset.role!=='owner'){el.innerHTML='<div class="card n-empty"><h2>Owner only</h2><p>Sign in with the owner email to open this console.</p><a class="abtn n-cta" href="/">Back to app</a></div>';return}
  el.innerHTML='<div class="n-hero"><h1>'+TITLE[T]+'</h1><p>'+INTRO[T]+'</p></div><div id="ocTab">Loading...</div>';
  await TABS[T](my);
}
async function run(p,okMsg){var r=await p;if(r&&r.error){say(nice(r.error),true);return false}say(okMsg||'Done');show();return true}
document.addEventListener('click',async function(e){
  var b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-oc')){go(b.getAttribute('data-oc'));return}
  if(b.hasAttribute('data-join')){var jm=b.getAttribute('data-join');if(jm==='all'&&!confirm('Let anyone who signs in get a free account straight away? You can still ban people later.'))return;run(sb().from('app_settings').upsert({key:'access',value:{requests:jm!=='closed',mode:jm},updated_at:new Date().toISOString()}),jm==='closed'?'Closed. Only people you add.':jm==='request'?'Now people can ask to join.':'Now anyone can join.');return}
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
  else if(b.getAttribute('data-act')==='tog'&&em){var off=b.getAttribute('data-on')==='1',why=null;if(off){why=prompt('Why are you turning access off? The person will see this. You can leave it empty.','');if(why===null)return}(async function(){var u=await sb().from('admins').update({status:off?'disabled':'active'}).eq('email',em);if(u.error){say(nice(u.error),true);return}var rr=await sb().rpc('set_reason',{p_email:em,p_reason:off?(why||null):null});if(rr.error){say(nice(rr.error),true);return}say(off?'Access turned off.':'Access turned on.');show()})()}
  else if(b.getAttribute('data-act')==='del'&&em){if(confirm('Remove '+em+'?'))run(sb().from('admins').delete().eq('email',em),'Removed.')}
  else if(b.hasAttribute('data-a')&&em){var a=b.getAttribute('data-a'),sel=row.querySelector('select'),bw=null;if(a==='block'){bw=prompt('Why are you saying no? The person will see this. You can leave it empty.','');if(bw===null)return}(async function(){var d=await sb().rpc('decide_request',{p_email:em,p_action:a,p_role:sel?sel.value:'viewer'});if(d.error){say(nice(d.error),true);return}var rr=await sb().rpc('set_reason',{p_email:em,p_reason:a==='block'?(bw||null):null});if(rr.error){say(nice(rr.error),true);return}say(a==='approve'?'Let in.':a==='block'?'Banned.':'Let back in.');show()})()}
});
document.addEventListener('change',function(e){
  var s=e.target;
  if(s.hasAttribute&&s.hasAttribute('data-live')){var lc=s.closest('[data-id]'),la=ACC.filter(function(x){return lc&&x.id===lc.getAttribute('data-id')})[0],lo=s.checked;if(!la)return;if(lo&&!confirm('Send DMs for real from @'+la.handle+'? Only do this if the account has no Instagram restriction. It starts slowly (warm-up).')){s.checked=false;return}run(sb().from('accounts').update(lo?{mode:'live',live_since:la.live_since||new Date().toISOString()}:{mode:'dry_run'}).eq('id',la.id),lo?'Now sending for real.':'Now test only. Nothing is sent.');return}
  if(s.hasAttribute&&s.hasAttribute('data-gap')){var gc=s.closest('[data-id]');if(gc)run(sb().rpc('set_gap',{p_account:gc.getAttribute('data-id'),p_seconds:+s.value}),'Gap updated.');return}
  if(s.getAttribute&&s.getAttribute('data-act')==='role'){var row=s.closest('[data-e]');run(sb().from('admins').update({role:s.value}).eq('email',row.getAttribute('data-e')),'Role updated.')}
  else if(s.id==='ocFb'){var fo=s.checked;sb().from('app_settings').upsert({key:'features',value:{facebook:fo},updated_at:new Date().toISOString()}).then(function(r){if(r.error){say(nice(r.error),true);s.checked=!fo}else say(fo?'Facebook is now visible to customers.':'Facebook is hidden from customers.')})}
});
window.addEventListener('lc-authed',function(e){if(e&&e.detail&&e.detail.role)document.body.dataset.role=e.detail.role;show()});
if(document.body.dataset.role)setTimeout(function(){if(window.LC_SB)show()},300);
})();
