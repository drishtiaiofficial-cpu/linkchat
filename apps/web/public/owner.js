(function(){
'use strict';
var $=function(i){return document.getElementById(i)},T='ov',busy=0;
var TITLE={ov:'Overview',pe:'People',rq:'Requests',ac:'Activity'};
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function fd(x){try{return new Date(x).toLocaleString([],{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}catch(e){return ''}}
function sb(){return window.LC_SB}
function say(t,bad){var m=$('ocMsg');if(!m)return;m.textContent=t||'';m.style.color=bad?'#b3261e':'var(--muted)'}
function nice(e){var t=((e&&e.message)||'')+' '+((e&&e.code)||'');if(/42501|policy|permission/.test(t))return 'Not allowed by the database. Run the grants SQL first.';if(/23505/.test(t))return 'That email is already on the list.';return 'Error: '+((e&&e.message)||'unknown')}
var TABS={
ov:async function(my){
  var q=await Promise.all([sb().from('accounts').select('id,handle,mode'),sb().from('campaigns').select('account_id,status'),sb().from('access_requests').select('email,status')]);
  if(my!==busy)return;
  if(q[0].error){$('ocTab').innerHTML='<p>'+esc(nice(q[0].error))+'</p>';return}
  var A=q[0].data||[],C=(q[1].data||[]).filter(function(c){return c.status==='active'}),P=(q[2].data||[]).filter(function(r){return r.status!=='blocked'&&r.status!=='approved'&&r.status!=='rejected'});
  var live=A.filter(function(a){return a.mode==='live'}).length;
  var h='<div class="oc-t"><div><b>'+A.length+'</b>accounts</div><div><b>'+live+'</b>live</div><div><b>'+C.length+'</b>automations running</div><div><b>'+P.length+'</b>pending requests</div></div>';
  A.forEach(function(a){var n=C.filter(function(c){return c.account_id===a.id}).length;h+='<div class="card oc-row"><div><b>@'+esc(a.handle)+'</b> <span class="oc-b">'+(a.mode==='live'?'Live':'Practice')+'</span><small>'+n+' automation'+(n===1?'':'s')+' running</small></div></div>'});
  if(!A.length)h+='<div class="card n-empty"><p>No accounts connected yet.</p></div>';
  h+='<div class="card oc-row"><div><b>Panic</b><small>Switch every live account back to Practice. Nothing more is sent.</small></div><button type="button" class="admDanger" data-panic>Pause all live accounts</button></div>';
  h+='<div class="card oc-row"><div><b>Older tools</b><small>Customize, speed limits and security alerts.</small></div><a class="abtn alt n-cta" href="/legacy.html">Open older tools</a></div>';
  $('ocTab').innerHTML=h;
},
pe:async function(my){
  var r=await sb().from('admins').select('email,role,status,created_at').order('created_at',{ascending:true});
  if(my!==busy)return;
  if(r.error){$('ocTab').innerHTML='<p>'+esc(nice(r.error))+'</p>';return}
  var h='<div class="card oc-add"><b>Add a person</b><input id="ocEm" type="email" inputmode="email" autocapitalize="none" placeholder="Email address"><select id="ocRole"><option value="admin">Admin</option><option value="viewer">Viewer</option></select><button type="button" data-add>Add</button></div>';
  (r.data||[]).forEach(function(a){var e=esc(a.email),on=a.status==='active';
    if(a.role==='owner'){h+='<div class="card oc-row"><div><b>'+e+'</b><small>Owner · locked</small></div></div>';return}
    h+='<div class="card oc-row" data-e="'+e+'"><div><b>'+e+'</b><small>'+(on?'Access ON':'Access OFF')+'</small></div><select data-act="role" aria-label="Role"><option value="admin"'+(a.role==='admin'?' selected':'')+'>Admin</option><option value="viewer"'+(a.role==='viewer'?' selected':'')+'>Viewer</option></select><button type="button" data-act="tog" data-on="'+(on?1:0)+'">'+(on?'Turn OFF':'Turn ON')+'</button><button type="button" class="admDanger" data-act="del">Remove</button></div>'});
  h+='<div class="card oc-row"><div><b>Emergency</b><small>Turn off everyone except the owner.</small></div><button type="button" class="admDanger" data-kill>Turn off all access</button></div>';
  $('ocTab').innerHTML=h;
},
rq:async function(my){
  var q=await Promise.all([sb().from('access_requests').select('email,status,created_at,decided_at').order('created_at',{ascending:false}),sb().from('app_settings').select('value').eq('key','access').maybeSingle()]);
  if(my!==busy)return;
  if(q[0].error){$('ocTab').innerHTML='<p>'+esc(nice(q[0].error))+'</p>';return}
  var P=[],B=[];(q[0].data||[]).forEach(function(r){if(r.status==='blocked')B.push(r);else if(r.status==='pending')P.push(r)});
  var on=!!(q[1].data&&q[1].data.value&&q[1].data.value.requests===true);
  var h='<div class="card oc-row"><label class="oc-sw"><input type="checkbox" id="ocReqOn"'+(on?' checked':'')+'> <b>Allow access requests</b></label><small>When ON, anyone can sign in and ask for access. You approve or reject.</small></div><h3 class="oc-h">Pending</h3>';
  P.forEach(function(r){var e=esc(r.email);h+='<div class="card oc-row" data-e="'+e+'"><div><b>'+e+'</b><small>Requested '+esc(fd(r.created_at))+'</small></div><select data-r aria-label="Role"><option value="viewer">Viewer</option><option value="admin">Admin</option></select><button type="button" data-a="approve">Approve</button><button type="button" class="admDanger" data-a="block">Reject</button></div>'});
  if(!P.length)h+='<p class="n-sub">No pending requests.</p>';
  h+='<h3 class="oc-h">Blocked</h3>';
  B.forEach(function(r){var e=esc(r.email);h+='<div class="card oc-row" data-e="'+e+'"><div><b>'+e+'</b><small>Blocked '+esc(fd(r.decided_at||r.created_at))+'</small></div><button type="button" data-a="unblock">Unblock</button></div>'});
  if(!B.length)h+='<p class="n-sub">Nobody is blocked.</p>';
  $('ocTab').innerHTML=h;
},
ac:async function(my){
  var r=await sb().from('audit_log').select('at,actor,action,target,detail').order('at',{ascending:false}).limit(60);
  if(my!==busy)return;
  if(r.error){$('ocTab').innerHTML='<p>'+esc(nice(r.error))+'</p>';return}
  var h='';
  (r.data||[]).forEach(function(a){h+='<div class="card oc-row"><div><b>'+esc(String(a.action||'').replace(/[._]/g,' '))+'</b>'+(a.target?' '+esc(a.target):'')+'<small>'+esc(fd(a.at))+' · '+esc(a.actor||'')+'</small></div></div>'});
  $('ocTab').innerHTML=h||'<p class="n-sub">No activity yet.</p>';
}};
async function show(){
  var el=$('ocBody'),my=++busy;
  Array.prototype.forEach.call(document.querySelectorAll('.oc-dock button'),function(b){b.setAttribute('aria-current',String(b.getAttribute('data-oc')===T))});
  if(document.body.dataset.role!=='owner'){el.innerHTML='<div class="card n-empty"><h2>Owner only</h2><p>Sign in with the owner email to open this console.</p><a class="abtn n-cta" href="/">Back to app</a></div>';return}
  el.innerHTML='<div class="n-hero"><h1>'+TITLE[T]+'</h1></div><p id="ocMsg" class="n-sub"></p><div id="ocTab">Loading...</div>';
  await TABS[T](my);
}
async function run(p,okMsg){var r=await p;if(r&&r.error){say(nice(r.error),true);return false}say(okMsg||'Done');show();return true}
document.addEventListener('click',async function(e){
  var b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-oc')){T=b.getAttribute('data-oc');show();window.scrollTo(0,0);return}
  var row=b.closest('[data-e]'),em=row&&row.getAttribute('data-e');
  if(b.hasAttribute('data-panic')){if(confirm('Switch every live account back to Practice?'))run(sb().from('accounts').update({mode:'dry_run'}).eq('mode','live'),'All accounts are in Practice mode.')}
  else if(b.hasAttribute('data-kill')){if(confirm('Turn off access for everyone except the owner?'))run(sb().from('admins').update({status:'disabled'}).neq('role','owner'),'Access turned off.')}
  else if(b.hasAttribute('data-add')){var v=$('ocEm').value.trim().toLowerCase();if(!/^\S+@\S+\.\S+$/.test(v)){say('Enter a valid email.',true);return}run(sb().from('admins').insert({email:v,role:$('ocRole').value,status:'active'}),'Added.')}
  else if(b.getAttribute('data-act')==='tog'&&em)run(sb().from('admins').update({status:b.getAttribute('data-on')==='1'?'disabled':'active'}).eq('email',em),'Updated.');
  else if(b.getAttribute('data-act')==='del'&&em){if(confirm('Remove '+em+'?'))run(sb().from('admins').delete().eq('email',em),'Removed.')}
  else if(b.hasAttribute('data-a')&&em){var a=b.getAttribute('data-a'),sel=row.querySelector('select');if(a==='block'&&!confirm('Reject '+em+' and block them?'))return;run(sb().rpc('decide_request',{p_email:em,p_action:a,p_role:sel?sel.value:'viewer'}),a==='approve'?'Approved.':a==='block'?'Rejected and blocked.':'Unblocked.')}
});
document.addEventListener('change',function(e){
  var s=e.target;
  if(s.getAttribute&&s.getAttribute('data-act')==='role'){var row=s.closest('[data-e]');run(sb().from('admins').update({role:s.value}).eq('email',row.getAttribute('data-e')),'Role updated.')}
  else if(s.id==='ocReqOn'){var on=s.checked;sb().from('app_settings').upsert({key:'access',value:{requests:on},updated_at:new Date().toISOString()}).then(function(r){if(r.error){say(nice(r.error),true);s.checked=!on}else say(on?'Requests are ON.':'Requests are OFF.')})}
});
window.addEventListener('lc-authed',function(e){if(e&&e.detail&&e.detail.role)document.body.dataset.role=e.detail.role;show()});
if(document.body.dataset.role)setTimeout(function(){if(window.LC_SB)show()},300);
})();
