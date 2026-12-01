(function(){
'use strict';
var $=function(i){return document.getElementById(i)};
var root=$('auRoot');if(!root)return;
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
var URLISH=/https?:|www\.|\w\.(com|in|me|io|link|app|co)\b/i;
function emo(t){return (String(t).match(/\p{Extended_Pictographic}/gu)||[]).length}
function words(t){return String(t).trim().split(/\s+/).filter(Boolean).length}
function lines(v,max){return String(v||'').split('\n').map(function(x){return x.trim()}).filter(Boolean).slice(0,max)}
function arr(v){return Array.isArray(v)?v:[]}
function role(){return document.body.dataset.role||''}
function https(u){try{return new URL(u).protocol==='https:'&&!/\s/.test(u)}catch(e){return false}}
function numOrNull(v,lo,hi,name){
  v=String(v).trim();if(v==='')return null;
  var n=Number(v);if(!isFinite(n)||n%1!==0||n<lo||n>hi)throw new Error(name+': '+lo+' to '+hi+' (or leave empty)');
  return n;
}
var A=null,ACC=null,CAMPS=[],ALL=[],seq=0;
var BOT='https://linkchat-bot.drishtiai-official.workers.dev';

function okCustom(t){return t.length<=400&&words(t)<=45&&emo(t)<=3&&!URLISH.test(t)}
function defGate(follow,h,name){
  return follow?'Hey '+name+', so glad you\'re here! 😊 Follow @'+h+' first, then tap below and I\'ll send the link right away.':'Hey '+name+', thanks for stopping by! 😊 Tap below and I\'ll send the link right away.';
}
function defNudge(h){return 'Oops! Looks like you haven\'t followed @'+h+' yet 👀 Please visit the profile, hit Follow, then tap the button.'}

function fld(label,ctl,hint,key){
  return '<label class="auF"><span>'+label+'</span>'+ctl+'<small>'+hint+'</small><em class="auW" data-w="'+key+'"></em></label>';
}
function sw(f,label,on){return '<label class="auSw"><input type="checkbox" data-f="'+f+'"'+(on?' checked':'')+'><i></i><span>'+label+'</span></label>'}

function scopeHtml(c){
  var one=!!c.media_id;
  return '<div class="auF"><span>Works on</span><select data-f="scope"><option value="all"'+(one?'':' selected')+'>All posts and reels</option><option value="one"'+(one?' selected':'')+'>One post or reel</option></select>'+
  '<div class="auOne"'+(one?'':' hidden')+'><input type="hidden" data-f="media_id" value="'+esc(c.media_id||'')+'"><button type="button" class="abtn alt" data-pick>Choose post or reel</button><small data-mlabel>'+(one?'Chosen: '+esc(c.media_id):'')+'</small></div>'+
  '<small>Pick one post or reel, or let it work on all of them.</small><em class="auW" data-w="media"></em></div>';
}
function switchHtml(){
  return '<div class="auSwitch">'+ALL.map(function(a){return '<button type="button" class="chip" data-acc="'+esc(a.id)+'" aria-pressed="'+(a.id===A.id)+'">@'+esc(a.handle)+'</button>'}).join('')+'<a class="chip" href="/connect.html" style="text-decoration:none">+ Add account</a></div>';
}
function campHtml(c){
  var kw=arr(c.keywords).join(', '),gate=c.flow==='gate';
  return '<article class="card au" data-id="'+esc(c.id)+'">'+
  '<div class="auHead"><h3>'+(kw?esc(kw):'Any comment')+'</h3>'+sw('active','Active',c.status==='active')+'</div>'+
  '<div class="auCols"><div class="auForm">'+
  scopeHtml(c)+
  fld('Trigger words','<input data-f="keywords" value="'+esc(kw)+'" placeholder="link, info, price" autocapitalize="none" autocomplete="off">','Comma separated. Empty = every comment gets a DM.','keywords')+
  fld('Link to send','<input data-f="link_url" value="'+esc(c.link_url||'')+'" inputmode="url" autocapitalize="none" autocomplete="off">','Must start with https://. The link is always this saved one.','link_url')+
  fld('How it works','<select data-f="flow"><option value="gate"'+(gate?' selected':'')+'>Button first (recommended)</option><option value="direct"'+(gate?'':' selected')+'>Send the link directly</option></select>','Button first: a friendly message with a button, the link follows the tap.','flow')+
  '<div class="auGate"'+(gate?'':' hidden')+'>'+
  fld('First message','<textarea data-f="gate_text" rows="3" maxlength="400" placeholder="Leave empty for the default message">'+esc(c.gate_text||'')+'</textarea>','Use {name} for the person\'s name. No links here. Up to 45 words, 3 emoji.','gate_text')+
  fld('Button text','<input data-f="gate_button" maxlength="20" value="'+esc(c.gate_button||'')+'" placeholder="Send me the link">','Up to 20 characters.','gate_button')+
  sw('require_follow','Ask them to follow first',!!c.require_follow)+
  '<div class="auFol"'+(c.require_follow?'':' hidden')+'>'+fld('Follow reminder','<textarea data-f="nudge_text" rows="3" maxlength="400" placeholder="Leave empty for the default reminder">'+esc(c.nudge_text||'')+'</textarea>','Sent when they tap without following. Use {handle} for your @handle. Buttons: Visit Profile + the button above.','nudge_text')+'</div>'+
  '</div>'+
  fld('Link message (one per line)','<textarea data-f="variants" rows="3" placeholder="Here you go {link}">'+esc(arr(c.variants).join('\n'))+'</textarea>','Sent with the link. Use {name} and {link}. Max 25 words, 1 emoji, no other links. The bot picks one at random.','variants')+
  sw('reply_comment','Also reply publicly under the comment',!!c.reply_comment)+
  '<div class="auPub"'+(c.reply_comment?'':' hidden')+'>'+fld('Public replies (one per line)','<textarea data-f="reply_variants" rows="3" placeholder="Check your DMs! 📩">'+esc(arr(c.reply_variants).join('\n'))+'</textarea>','Max 80 characters, 1 emoji, no links or @mentions. Empty = built-in replies.','reply_variants')+'</div>'+
  '</div><aside class="auPrev"><div class="auPh"><div class="auPt">Preview</div><div data-prev></div></div></aside></div>'+
  '<div class="auFoot"><button type="button" class="abtn" data-save>Save changes</button><span class="auMsg" data-msg></span></div></article>';
}

function read(art){
  var o={};
  Array.prototype.forEach.call(art.querySelectorAll('[data-f]'),function(e){o[e.getAttribute('data-f')]=e.type==='checkbox'?e.checked:e.value});
  return o;
}
function bub(text,btns){
  return '<div class="auB">'+esc(text).replace(/\n/g,'<br>')+(btns.length?'<div class="auBt">'+btns.map(function(b){return '<span>'+esc(b)+'</span>'}).join('')+'</div>':'')+'</div>';
}
function setW(art,k,t){var e=art.querySelector('[data-w="'+k+'"]');if(e)e.textContent=t||''}
function refresh(art){
  var v=read(art),h=(ACC&&ACC.handle)||'you',gate=v.flow==='gate',follow=!!v.require_follow;
  art.querySelector('.auGate').hidden=!gate;
  art.querySelector('.auFol').hidden=!follow;
  art.querySelector('.auPub').hidden=!v.reply_comment;
  art.querySelector('.auOne').hidden=v.scope!=='one';
  setW(art,'media',v.scope==='one'&&!v.media_id?'Choose which post or reel.':'');
  var out='',btn=(v.gate_button||'').trim().slice(0,20)||(follow?'I\'m following ✅':'Send me the link');
  var g=(v.gate_text||'').trim(),n=(v.nudge_text||'').trim();
  setW(art,'gate_text',g&&!okCustom(g)?'Too long, has a link or too many emoji. The default message will be used.':'');
  setW(art,'nudge_text',n&&!okCustom(n)?'Too long, has a link or too many emoji. The default reminder will be used.':'');
  var vs=lines(v.variants,5),link=(v.link_url||'').trim(),good=[];
  vs.forEach(function(x){
    var t=x.split('{name}').join('Alex'),rest=t.split('{link}').join(' ');
    if(words(t)<=25&&emo(t)<=1&&!URLISH.test(rest)&&t.length<=400)good.push(t.indexOf('{link}')>-1?t.split('{link}').join(link||'https://your.link'):t+'\n'+(link||'https://your.link'));
  });
  setW(art,'variants',vs.length&&good.length<vs.length?(good.length?'Some lines break the rules and will be skipped.':'No line passes the rules; the saved template will be used.'):'');
  var rv=lines(v.reply_variants,5);
  setW(art,'reply_variants',rv.some(function(x){return x.length>80||emo(x)>1||URLISH.test(x)||x.indexOf('@')>-1})?'Some lines break the rules and will be skipped.':'');
  setW(art,'link_url',link&&!https(link)?'Needs a full https:// link.':'');
  if(gate){
    var gt=g&&okCustom(g)?g.split('{name}').join('Alex'):defGate(follow,h,'Alex');
    out+=bub(gt,follow?['Visit Profile',btn]:[btn]);
    if(follow){var nt=n&&okCustom(n)?n.split('{handle}').join('@'+h):defNudge(h);out+='<div class="auTap">taps without following</div>'+bub(nt,['Visit Profile',btn])}
    out+='<div class="auTap">taps the button</div>';
  }
  out+=bub(good[0]||'(no valid link message yet)',[]);
  if(v.reply_comment){var pr=rv.filter(function(x){return x.length<=80&&emo(x)<=1&&!URLISH.test(x)&&x.indexOf('@')<0})[0];out+='<div class="auPubB">Public reply: '+esc(pr||'built-in reply')+'</div>'}
  art.querySelector('[data-prev]').innerHTML=out;
}

function accHtml(){
  var a=ACC,live=a.mode==='live';
  return '<section class="card au" id="auAcc"><div class="auHead"><h3>@'+esc(a.handle)+' <small class="auPill'+(live?' live':'')+'">'+(live?'Live':'Dry-run')+'</small></h3></div>'+
  '<p class="auNote">'+(live?'Real DMs are being sent.':'Dry-run: messages are prepared but nothing is sent.')+'</p>'+
  '<div class="auForm">'+
  fld('Daily DM limit','<input data-a="daily_cap" inputmode="numeric" value="'+esc(a.daily_cap==null?'':a.daily_cap)+'" placeholder="Auto (warm-up)">','Can only lower the automatic warm-up limit, never raise it.','daily_cap')+
  fld('Seconds before the link after a tap','<input data-a="link_gap_seconds" inputmode="numeric" value="'+esc(a.link_gap_seconds==null?'':a.link_gap_seconds)+'" placeholder="15">','15 to 3600. Never below 15.','link_gap_seconds')+
  fld('Seconds between public replies','<input data-a="pub_gap_seconds" inputmode="numeric" value="'+esc(a.pub_gap_seconds==null?'':a.pub_gap_seconds)+'" placeholder="60">','60 or more.','pub_gap_seconds')+
  fld('DMs per person per post per day','<input data-a="person_daily_max" inputmode="numeric" value="'+esc(a.person_daily_max==null?'':a.person_daily_max)+'" placeholder="3">','1 to 3.','person_daily_max')+
  '</div><div class="auFoot"><button type="button" class="abtn" data-asave>Save limits</button><button type="button" class="abtn alt" data-mode>'+(live?'Back to Dry-run':'Go Live')+'</button><span class="auMsg" data-amsg></span></div>'+
  '<p class="auNote">Time between messages is set in Home &rarr; Sending speed.</p></section>';
}

function render(){
  var r=role(),h='';
  if(!A){root.innerHTML='<div class="card empty"><h2>No account yet</h2><p>Add an Instagram account in Settings first.</p></div>';return}
  if(r!=='owner'){root.innerHTML='<div class="card empty"><h2>Owner only</h2><p>Only the owner can edit automations.</p></div>';return}
  if(!ACC){root.innerHTML='<div class="card empty"><p>Loading...</p></div>';return}
  h+='<div class="hero"><h1>Automations</h1></div>'+switchHtml()+accHtml();
  CAMPS.forEach(function(c){h+=campHtml(c)});
  if(!CAMPS.length)h+='<div class="card empty"><h2>No automation yet</h2><p>Add one to start replying to comments with a link.</p></div>';
  h+='<button type="button" class="abtn alt" data-new style="margin-top:12px">+ New automation</button>';
  root.innerHTML=h;
  Array.prototype.forEach.call(root.querySelectorAll('article.au'),refresh);
}

async function load(){
  var sb=window.LC_SB,my=++seq;if(!sb||!A){render();return}
  var a=await sb.from('accounts').select('id,handle,mode,live_since,workspace_id,daily_cap,link_gap_seconds,pub_gap_seconds,person_daily_max').eq('id',A.id).maybeSingle();
  var c=await sb.from('campaigns').select('*').eq('account_id',A.id);
  var al=await sb.from('accounts').select('id,handle').order('handle');
  if(my!==seq)return;
  ACC=a.data||null;ALL=al.data||[];CAMPS=(c.data||[]).sort(function(x,y){return String(arr(x.keywords).join()).localeCompare(String(arr(y.keywords).join()))});
  render();
}

async function fetchMedia(){
  var s=await window.LC_SB.auth.getSession(),tok=s&&s.data&&s.data.session&&s.data.session.access_token;
  if(!tok)return {ok:false,detail:'Please sign in again.'};
  try{var r=await fetch(BOT+'/media',{method:'POST',headers:{authorization:'Bearer '+tok,'content-type':'application/json'},body:JSON.stringify({account_id:A.id})});return await r.json()}catch(e){return {ok:false,detail:'Network error'}}
}
function pick(art){
  var dlg=document.createElement('dialog'),items={};
  dlg.className='auDlg';
  dlg.innerHTML='<div class="auDh"><b>Choose a post or reel</b><button type="button" class="chip" data-x>Close</button></div><div class="auGrid" data-grid><p class="auNote">Loading...</p></div>';
  document.body.appendChild(dlg);
  if(dlg.showModal)dlg.showModal();else dlg.setAttribute('open','');
  function shut(){if(dlg.close)dlg.close();dlg.remove()}
  dlg.addEventListener('click',function(e){
    if(e.target===dlg||e.target.closest('[data-x]')){shut();return}
    var b=e.target.closest('[data-mid]');if(!b)return;
    var it=items[b.getAttribute('data-mid')];if(!it)return;
    art.querySelector('[data-f="media_id"]').value=it.id;
    art.querySelector('[data-mlabel]').textContent='Chosen: '+it.kind+(it.caption?' - '+it.caption.slice(0,50):'');
    refresh(art);shut();
  });
  fetchMedia().then(function(r){
    var g=dlg.querySelector('[data-grid]');if(!g)return;
    if(!r||!r.ok){g.innerHTML='<p class="auNote">Could not load your posts ('+esc((r&&(r.detail||r.error))||'error')+'). You can still use "All posts and reels".</p>';return}
    if(!r.items.length){g.innerHTML='<p class="auNote">No posts found on this account yet.</p>';return}
    g.innerHTML=r.items.map(function(it){items[it.id]=it;
      return '<button type="button" class="auM" data-mid="'+esc(it.id)+'">'+(it.thumb?'<img src="'+esc(it.thumb)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':'<span class="auNoImg"></span>')+'<b>'+esc(it.kind)+' <small>'+esc(String(it.at).slice(0,10))+'</small></b><small>'+esc(it.caption||'No caption')+'</small></button>'}).join('');
  });
}
function nice(e){
  var t=((e&&e.message)||'')+' '+((e&&e.code)||'');
  if(/42703/.test(t))return 'Run the new SQL first (missing column).';
  if(/23514|check/i.test(t))return 'The database refused this value: '+((e&&e.message)||'');
  return (e&&e.message)||'Error';
}
function say(el,t,bad){if(!el)return;el.textContent=t||'';el.style.color=bad?'var(--red)':'var(--green)'}

async function saveCamp(art){
  var sb=window.LC_SB,id=art.getAttribute('data-id'),m=art.querySelector('[data-msg]'),v=read(art),p;
  try{
    var kw=[];String(v.keywords).split(/[,\n]/).forEach(function(x){x=x.trim().toLowerCase().slice(0,40);if(x&&kw.indexOf(x)<0)kw.push(x)});
    if(kw.length>20)throw new Error('Trigger words: max 20');
    var link=String(v.link_url).trim();if(!https(link))throw new Error('Link must start with https://');
    if(v.scope==='one'&&!v.media_id)throw new Error('Choose a post or reel first');
    var vs=lines(v.variants,5);if(!vs.length)throw new Error('Add at least one link message');
    p={media_id:v.scope==='one'?String(v.media_id||'')||null:null,keywords:kw,link_url:link,flow:v.flow==='gate'?'gate':'direct',gate_text:String(v.gate_text||'').trim()||null,gate_button:String(v.gate_button||'').trim().slice(0,20)||null,
       require_follow:!!v.require_follow,nudge_text:String(v.nudge_text||'').trim()||null,variants:vs,reply_comment:!!v.reply_comment,reply_variants:lines(v.reply_variants,5),status:v.active?'active':'paused'};
    if(!kw.length&&p.status==='active'&&!confirm('No trigger words: EVERY comment on this account\'s posts will get a DM. Continue?'))return;
  }catch(e){say(m,e.message,true);return}
  say(m,'Saving...');
  var r=await sb.from('campaigns').update(p).eq('id',id).select('*');
  if(r.error){say(m,nice(r.error),true);return}
  if(!r.data||!r.data.length){say(m,'Not saved (no permission).',true);return}
  CAMPS=CAMPS.map(function(c){return c.id===id?r.data[0]:c});
  say(m,'Saved ✓ Active from the next minute.');
  art.querySelector('.auHead h3').textContent=kw.length?kw.join(', '):'Any comment';
}
async function saveAcc(){
  var sb=window.LC_SB,m=root.querySelector('[data-amsg]'),p,box=$('auAcc');
  function g(k){return box.querySelector('[data-a="'+k+'"]').value}
  try{p={daily_cap:numOrNull(g('daily_cap'),1,5000,'Daily limit'),link_gap_seconds:numOrNull(g('link_gap_seconds'),15,3600,'Link delay'),pub_gap_seconds:numOrNull(g('pub_gap_seconds'),60,86400,'Public reply gap'),person_daily_max:numOrNull(g('person_daily_max'),1,3,'Per person')}}
  catch(e){say(m,e.message,true);return}
  say(m,'Saving...');
  var r=await sb.from('accounts').update(p).eq('id',A.id).select('id');
  if(r.error){say(m,nice(r.error),true);return}
  if(!r.data||!r.data.length){say(m,'Not saved (no permission).',true);return}
  Object.assign(ACC,p);say(m,'Saved ✓');
}
async function toggleMode(){
  var sb=window.LC_SB,m=root.querySelector('[data-amsg]'),live=ACC.mode==='live',p;
  if(!live&&!confirm('Go Live? Real DMs will be sent to real people under the saved safety limits (warm-up, gaps, daily limit). Continue?'))return;
  p=live?{mode:'dry_run'}:{mode:'live',live_since:ACC.live_since||new Date().toISOString()};
  var r=await sb.from('accounts').update(p).eq('id',A.id).select('id');
  if(r.error||!r.data||!r.data.length){say(m,r.error?nice(r.error):'Not changed (no permission).',true);return}
  Object.assign(ACC,p);render();
}
async function addCamp(){
  var sb=window.LC_SB,link=prompt('Link to send (starts with https://)');
  if(!link)return;link=link.trim();
  if(!https(link)){alert('Link must start with https://');return}
  var r=await sb.from('campaigns').insert({account_id:A.id,workspace_id:ACC.workspace_id,keywords:['zz-edit-me'],link_url:link,template:'Here you go {link}',variants:['Here you go {link}'],flow:'gate',require_follow:false,status:'active'}).select('*');
  if(r.error||!r.data||!r.data.length){alert(r.error?nice(r.error):'Could not add.');return}
  CAMPS.push(r.data[0]);render();
}

root.addEventListener('input',function(e){var a=e.target.closest('article.au');if(a&&a.hasAttribute('data-id'))refresh(a)});
root.addEventListener('change',function(e){var a=e.target.closest('article.au');if(a&&a.hasAttribute('data-id'))refresh(a)});
root.addEventListener('click',function(e){
  var b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-save'))saveCamp(b.closest('article.au'));
  else if(b.hasAttribute('data-asave'))saveAcc();
  else if(b.hasAttribute('data-mode'))toggleMode();
  else if(b.hasAttribute('data-new'))addCamp();
  else if(b.hasAttribute('data-pick'))pick(b.closest('article.au'));
  else if(b.hasAttribute('data-acc')){var t=document.querySelector('#accChips .chip[data-id="'+b.getAttribute('data-acc')+'"]');if(t)t.click()}
});
window.addEventListener('lc-account',function(e){A=e.detail||null;ACC=null;CAMPS=[];render();load()});
window.addEventListener('lc-authed',function(){if(A)load()});
})();
