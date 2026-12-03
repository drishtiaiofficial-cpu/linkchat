(function(){
'use strict';
var $=function(i){return document.getElementById(i)};
var BOT='https://linkchat-bot.drishtiai-official.workers.dev';
var URLISH=/https?:|www\.|\w\.(com|in|me|io|link|app|co)\b/i;
var S={view:'home',accs:[],id:null,camps:[],media:null,mediaErr:'',stats:{},ed:null,mySeq:0};
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function emo(t){return (String(t).match(/\p{Extended_Pictographic}/gu)||[]).length}
function words(t){return String(t).trim().split(/\s+/).filter(Boolean).length}
function lines(v,max){return String(v||'').split('\n').map(function(x){return x.trim()}).filter(Boolean).slice(0,max)}
function arr(v){return Array.isArray(v)?v:[]}
function role(){return document.body.dataset.role||''}
function https(u){try{return new URL(u).protocol==='https:'&&!/\s/.test(u)}catch(e){return false}}
function okCustom(t){return t.length<=400&&words(t)<=45&&emo(t)<=3&&!URLISH.test(t)}
function defGate(follow,h,name){return follow?'Hey '+name+', so glad you\'re here! 😊 Follow @'+h+' first, then tap below and I\'ll send the link right away.':'Hey '+name+', thanks for stopping by! 😊 Tap below and I\'ll send the link right away.'}
function defNudge(h){return 'Oops! Looks like you haven\'t followed @'+h+' yet 👀 Please visit the profile, hit Follow, then tap the button.'}
function numOrNull(v,lo,hi,name){v=String(v).trim();if(v==='')return null;var n=Number(v);if(!isFinite(n)||n%1!==0||n<lo||n>hi)throw new Error(name+': '+lo+' to '+hi+' (or leave empty)');return n}
function acc(){return S.accs.find(function(a){return a.id===S.id})||null}
function live(c){return c.status!=='archived'}
function toast(t,bad){var e=$('nToast');e.textContent=t;e.className='n-toast show'+(bad?' bad':'');clearTimeout(toast.t);toast.t=setTimeout(function(){e.className='n-toast'},3200)}
function nice(e){var t=((e&&e.message)||'')+' '+((e&&e.code)||'');if(/42703/.test(t))return 'Run the latest SQL first (missing column).';return (e&&e.message)||'Something went wrong'}

/* ---------- data ---------- */
async function loadAccounts(){
  var sb=window.LC_SB;
  var r=await sb.from('accounts').select('id,handle,status,mode,live_since,workspace_id,ig_user_id,gap_seconds,daily_cap,link_gap_seconds,pub_gap_seconds,person_daily_max').order('handle');
  S.accs=r.data||[];
  var want=null;try{want=localStorage.getItem('lc_active')}catch(e){}
  if(!S.accs.some(function(a){return a.id===want}))want=S.accs.length?S.accs[0].id:null;
  S.id=want;
}
async function aiCall(b){
  var s=await window.LC_SB.auth.getSession(),tok=s&&s.data&&s.data.session&&s.data.session.access_token;
  if(!tok)return {ok:false,detail:'Please sign in again.'};
  try{var r=await fetch(BOT+'/ai',{method:'POST',headers:{authorization:'Bearer '+tok,'content-type':'application/json'},body:JSON.stringify(b)});return await r.json()}catch(e){return {ok:false,detail:'Network error'}}
}
function aiStatus(){
  aiCall({action:'status',account_id:S.id}).then(function(r){var el=document.querySelector('[data-aislots]');if(!el||!r||!r.ok)return;el.innerHTML=r.slots.length?r.slots.map(function(s){return '<div class="n-row"><div><b>Slot '+s.slot+'</b><small>'+esc(s.provider)+' · '+esc(s.model||'auto model')+'</small></div></div>'}).join(''):'<p class="n-sub">No keys yet. Ready-made messages are used.</p>'});
}
async function fetchMedia(id){
  var s=await window.LC_SB.auth.getSession(),tok=s&&s.data&&s.data.session&&s.data.session.access_token;
  if(!tok)return {ok:false,detail:'Please sign in again.'};
  try{var r=await fetch(BOT+'/media',{method:'POST',headers:{authorization:'Bearer '+tok,'content-type':'application/json'},body:JSON.stringify({account_id:id})});return await r.json()}catch(e){return {ok:false,detail:'Network error'}}
}
async function loadData(){
  var sb=window.LC_SB,my=++S.mySeq,a=acc();
  S.camps=[];S.media=null;S.mediaErr='';S.stats={};
  if(!a||role()!=='owner'){render();return}
  render();
  var c=await sb.from('campaigns').select('*').eq('account_id',a.id);
  if(my!==S.mySeq)return;
  S.camps=(c.data||[]).filter(live);render();
  sb.from('dm_jobs').select('campaign_id,status,pub_status,comment_at').eq('account_id',a.id).limit(5000).then(function(r){
    if(my!==S.mySeq)return;var m={},t0=new Date();t0.setHours(0,0,0,0);t0=t0.getTime();(r.data||[]).forEach(function(x){if(!x.campaign_id)return;var q=m[x.campaign_id]||(m[x.campaign_id]={today:0,dm:0,pub:0});if(x.comment_at&&Date.parse(x.comment_at)>=t0)q.today++;if(x.status==='sent'||x.status==='dry_run')q.dm++;if(x.pub_status==='sent')q.pub++});S.stats=m;render()});
  var m=a.ig_user_id?await fetchMedia(a.id):{ok:false,detail:'not connected'};
  if(my!==S.mySeq)return;
  if(m&&m.ok)S.media=m.items;else{S.media=[];S.mediaErr=(m&&(m.detail||m.error))||'error'}
  render();
}

/* ---------- views ---------- */
function stateOf(c){return c?(c.status==='active'?'run':'pause'):'none'}
function badge(c){var s=stateOf(c);return s==='run'?'<span class="n-b run">Running</span>':s==='pause'?'<span class="n-b pause">Paused</span>':''}
function campFor(mid){return S.camps.find(function(c){return (c.media_id||null)===mid})||null}
function dms(c){var q=c&&S.stats[c.id],a=acc();return q?'<small>'+q.today+' comments today · '+q.dm+' DMs'+(a&&a.mode!=='live'?' (practice)':'')+' · '+q.pub+' replies</small>':''}

function homeHtml(){
  var a=acc(),h='';
  if(!a)return '<div class="card n-empty"><img src="/icon-192.png" alt="" width="64" height="64"><h2>Connect your Instagram</h2><p>Sign in with Instagram once. Then pick any post or reel and decide what people get when they comment.</p><a class="abtn n-cta" href="/connect.html">Connect Instagram</a></div>';
  if(role()!=='owner')return '<div class="card n-empty"><h2>Owner only</h2><p>Only the owner can set up automations.</p></div>';
  h+='<div class="n-hero"><h1>Your posts</h1><p>Pick a post or reel, add your word and link. That is all.</p></div>';
  if(a.mode!=='live')h+='<div class="n-note">Practice mode: nothing is actually sent yet. <button type="button" class="n-link" data-go="settings">Turn on Live</button> when you are ready.</div>';
  var all=campFor(null);
  h+='<button type="button" class="card n-all" data-open="">'+'<div><b>Every post and reel</b><small>One automation for all your content</small></div>'+(all?badge(all)+dms(all):'<span class="n-b none">Set up</span>')+'</button>';
  if(S.media===null)h+='<p class="n-sub">Loading your posts...</p>';
  else{
    if(S.mediaErr)h+='<div class="n-note">Could not load your posts ('+esc(S.mediaErr)+'). Your automations are below.</div>';
    h+='<div class="n-grid">'+S.media.map(function(m){var c=campFor(m.id);
      return '<button type="button" class="n-post" data-open="'+esc(m.id)+'">'+(m.thumb?'<img src="'+esc(m.thumb)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':'<span class="n-ph">'+esc(m.kind)+'</span>')+badge(c)+'<span class="n-pm"><b>'+esc(m.kind)+'</b> <small>'+esc(String(m.at).slice(0,10))+'</small></span><span class="n-cap">'+esc(m.caption||'No caption')+'</span>'+dms(c)+'</button>'}).join('')+'</div>';
  }
  var ids={};(S.media||[]).forEach(function(m){ids[m.id]=1});
  var other=S.camps.filter(function(c){return c.media_id&&!ids[c.media_id]});
  if(other.length){h+='<h3 class="n-h">Other automations</h3>'+other.map(function(c){return '<button type="button" class="card n-all" data-open="'+esc(c.media_id)+'"><div><b>'+esc(arr(c.keywords).join(', ')||'Any comment')+'</b><small>Older post '+esc(String(c.media_id).slice(-6))+'</small></div>'+badge(c)+dms(c)+'</button>'}).join('')}
  return h;
}

/* editor */
function fld(label,ctl,hint,key){return '<label class="auF"><span>'+label+'</span>'+ctl+(hint?'<small>'+hint+'</small>':'')+'<em class="auW" data-w="'+key+'"></em></label>'}
function sw(f,label,on){return '<label class="auSw"><input type="checkbox" data-f="'+f+'"'+(on?' checked':'')+'><i></i><span>'+label+'</span></label>'}
function dkey(){return 'lc_draft:'+S.id+':'+((S.ed&&S.ed.mid)||'all')}
function saveDraft(){try{localStorage.setItem(dkey(),JSON.stringify(read()))}catch(e){}}
function clearDraft(){try{localStorage.removeItem(dkey())}catch(e){}}
function loadDraft(){try{var d=JSON.parse(localStorage.getItem(dkey())||'null');if(!d)return;Array.prototype.forEach.call($('nEd').querySelectorAll('[data-f]'),function(e){var k=e.getAttribute('data-f');if(!(k in d))return;if(e.type==='checkbox')e.checked=!!d[k];else e.value=d[k]})}catch(e){}}
function openEditor(mid){
  var c=campFor(mid||null),m=mid?(S.media||[]).find(function(x){return x.id===mid})||null:null;
  S.ed={camp:c,mid:mid||null,media:m};S.view='edit';render();loadDraft();refresh();window.scrollTo(0,0);
}
function editHtml(){
  var E=S.ed,c=E.camp||{keywords:[],link_url:'',flow:'gate',require_follow:false,variants:['Here you go! {link}','Hey {name}, here is your link {link}','All yours 😊 {link}'],reply_comment:false,reply_variants:[],status:'draft'};
  var kw=arr(c.keywords).filter(function(k){return k!=='zz-edit-me'}).join(', '),gate=c.flow==='gate',st=c.status;
  var top='<button type="button" class="n-back" data-back>&#8249; Back</button>';
  var who=E.mid?(E.media?'<div class="n-who">'+(E.media.thumb?'<img src="'+esc(E.media.thumb)+'" alt="" referrerpolicy="no-referrer">':'')+'<div><b>'+esc(E.media.kind)+'</b><small>'+esc(E.media.caption||'No caption')+'</small></div></div>':'<div class="n-who"><div><b>Older post</b><small>'+esc(String(E.mid).slice(-6))+'</small></div></div>'):'<div class="n-who"><div><b>Every post and reel</b><small>Works on all your content</small></div></div>';
  var h=top+'<div class="n-hero"><h1>'+(E.camp?'Edit automation':'New automation')+(E.camp?' '+badge(E.camp):'')+'</h1></div>'+who+'<article class="card n-ed" id="nEd"><div class="auForm">'+
  fld('When someone comments','<input data-f="keywords" value="'+esc(kw)+'" placeholder="link, info, price" autocapitalize="none" autocomplete="off">','Your word(s), separated by commas. Leave empty to reply to every comment.','keywords')+
  fld('Send this link','<input data-f="link_url" value="'+esc(c.link_url||'')+'" inputmode="url" placeholder="https://" autocapitalize="none" autocomplete="off">','The link is always exactly this one.','link_url')+
  '</div><div class="n-pv"><div class="auPt">What they receive</div><div data-prev></div></div>'+
  '<details class="n-more"><summary>More options</summary><div class="auForm">'+
  fld('How it works','<select data-f="flow"><option value="gate"'+(gate?' selected':'')+'>Button first (recommended)</option><option value="direct"'+(gate?'':' selected')+'>Send the link directly</option></select>','Button first: a friendly message with a button, the link follows the tap.','flow')+
  '<div class="auGate"'+(gate?'':' hidden')+'>'+
  fld('First message','<textarea data-f="gate_text" rows="3" maxlength="400" placeholder="Leave empty for the default message">'+esc(c.gate_text||'')+'</textarea>','Use {name} for their name. No links. Up to 45 words, 3 emoji.','gate_text')+
  fld('Button text','<input data-f="gate_button" maxlength="20" value="'+esc(c.gate_button||'')+'" placeholder="Send me the link">','Up to 20 characters.','gate_button')+
  sw('require_follow','Ask them to follow first',!!c.require_follow)+
  '<div class="auFol"'+(c.require_follow?'':' hidden')+'>'+fld('Follow reminder','<textarea data-f="nudge_text" rows="3" maxlength="400" placeholder="Leave empty for the default reminder">'+esc(c.nudge_text||'')+'</textarea>','Sent when they tap without following. Use {handle} for your @handle.','nudge_text')+fld('Profile button text','<input data-f="profile_button" maxlength="20" value="'+esc(c.profile_button||'')+'" placeholder="Leave empty for the default">','Up to 20 characters. No links.','profile_button')+fld('Follow check button text','<input data-f="follow_ok_button" maxlength="20" value="'+esc(c.follow_ok_button||'')+'" placeholder="Leave empty for the default">','Shown under the reminder. Up to 20 characters.','follow_ok_button')+'</div></div>'+
  fld('Link message (one per line)','<textarea data-f="variants" rows="3">'+esc(arr(c.variants).join('\n'))+'</textarea>','Use {name} and {link}. Max 25 words, 1 emoji, no other links. One is picked at random.','variants')+'<button type="button" class="abtn alt" data-fill>Fill with ready-made messages</button><select data-ailang aria-label="AI language"><option value="en">English</option><option value="hinglish">Hinglish</option></select><button type="button" class="abtn alt" data-ai>Write with AI</button><p class="n-sub" data-aimsg role="status"></p>'+
  sw('reply_comment','Also reply publicly under the comment',!!c.reply_comment)+
  '<div class="auPub"'+(c.reply_comment?'':' hidden')+'>'+fld('Public replies (one per line)','<textarea data-f="reply_variants" rows="3" placeholder="Check your DMs! 📩">'+esc(arr(c.reply_variants).join('\n'))+'</textarea>','Max 80 characters, 1 emoji, no links or @mentions. Empty = built-in replies.','reply_variants')+'</div>'+
  '</div></details>'+
  '<div class="n-act"><button type="button" class="abtn" data-save>'+(!E.camp?'Start automation':st==='active'?'Save changes':'Save and resume')+'</button>'+
  (E.camp?'<button type="button" class="abtn alt" data-toggle>'+(st==='active'?'Pause':'Resume')+'</button>':'')+'</div><p class="auMsg" data-msg role="status"></p>'+
  (E.camp?'<button type="button" class="n-link n-danger" data-remove>Remove this automation</button>':'')+'</article>';
  return h;
}
function read(){var o={};Array.prototype.forEach.call($('nEd').querySelectorAll('[data-f]'),function(e){o[e.getAttribute('data-f')]=e.type==='checkbox'?e.checked:e.value});return o}
function bub(text,btns){return '<div class="auB">'+esc(text).replace(/\n/g,'<br>')+(btns.length?'<div class="auBt">'+btns.map(function(b){return '<span>'+esc(b)+'</span>'}).join('')+'</div>':'')+'</div>'}
function setW(k,t){var e=$('nEd').querySelector('[data-w="'+k+'"]');if(e)e.textContent=t||''}
function refresh(){
  var root=$('nEd');if(!root)return;
  var v=read(),a=acc(),h=(a&&a.handle)||'you',gate=v.flow==='gate',follow=!!v.require_follow;
  root.querySelector('.auGate').hidden=!gate;root.querySelector('.auFol').hidden=!follow;root.querySelector('.auPub').hidden=!v.reply_comment;
  var out='',btn=(v.gate_button||'').trim().slice(0,20)||(follow?'I\'m following ✅':'Send me the link');
  var g=(v.gate_text||'').trim(),n=(v.nudge_text||'').trim();
  setW('gate_text',g&&!okCustom(g)?'Too long, has a link or too many emoji. The default will be used.':'');
  setW('nudge_text',n&&!okCustom(n)?'Too long, has a link or too many emoji. The default will be used.':'');
  var vs=lines(v.variants,5),link=(v.link_url||'').trim(),good=[];
  vs.forEach(function(x){var t=x.split('{name}').join('Alex'),rest=t.split('{link}').join(' ');
    if(words(t)<=25&&emo(t)<=1&&!URLISH.test(rest)&&t.length<=400)good.push(t.indexOf('{link}')>-1?t.split('{link}').join(link||'https://your.link'):t+'\n'+(link||'https://your.link'))});
  setW('variants',vs.length&&good.length<vs.length?(good.length?'Some lines break the rules and will be skipped.':'No line passes the rules; the saved template will be used.'):'');
  var rv=lines(v.reply_variants,5);
  setW('reply_variants',rv.some(function(x){return x.length>80||emo(x)>1||URLISH.test(x)||x.indexOf('@')>-1})?'Some lines break the rules and will be skipped.':'');
  setW('link_url',link&&!https(link)?'Needs a full https:// link.':'');
  if(gate){
    out+=bub(g&&okCustom(g)?g.split('{name}').join('Alex'):defGate(follow,h,'Alex'),follow?['Visit Profile',btn]:[btn]);
    if(follow)out+='<div class="auTap">taps without following</div>'+bub(n&&okCustom(n)?n.split('{handle}').join('@'+h):defNudge(h),['Visit Profile',btn]);
    out+='<div class="auTap">taps the button</div>';
  }
  out+=bub(good[0]||'(no valid link message yet)',[]);
  if(v.reply_comment){var pr=rv.filter(function(x){return x.length<=80&&emo(x)<=1&&!URLISH.test(x)&&x.indexOf('@')<0})[0];out+='<div class="auPubB">Public reply: '+esc(pr||'built-in reply')+'</div>'}
  var firstTxt=g&&okCustom(g)?g.split('{name}').join('Alex'):defGate(follow,h,'Alex');
  var nudgeTxt=n&&okCustom(n)?n.split('{handle}').join('@'+h):defNudge(h);
  var pubTxt=rv.filter(function(x){return x.length<=80&&emo(x)<=1&&!URLISH.test(x)&&x.indexOf('@')<0})[0]||'Check your DMs! 📩';
  root.querySelector('[data-prev]').innerHTML=window.LC_igPrev?window.LC_igPrev({h:h,gate:gate,follow:follow,btn:btn,kw:(String(v.keywords).split(',')[0]||'').trim()||'link',first:firstTxt,nudge:nudgeTxt,link:link||'https://your.link',pbtn:String(v.profile_button||'').trim().slice(0,20),fbtn:String(v.follow_ok_button||'').trim().slice(0,20),linkMsg:good[0]||'(add a valid link message)',pub:v.reply_comment?pubTxt:''}):out;
}
function msg(t,bad){var m=document.querySelector('#nEd [data-msg]');if(m){m.textContent=t||'';m.style.color=bad?'var(--red)':'var(--green)'}}
function collect(status){
  var v=read(),kw=[];
  String(v.keywords).split(/[,\n]/).forEach(function(x){x=x.trim().toLowerCase().slice(0,40);if(x&&kw.indexOf(x)<0)kw.push(x)});
  if(kw.length>20)throw new Error('Max 20 words');
  var link=String(v.link_url).trim();if(!https(link))throw new Error('The link must start with https://');
  var vs=lines(v.variants,5);if(!vs.length)throw new Error('Add at least one link message');
  return {media_id:S.ed.mid,keywords:kw,link_url:link,flow:v.flow==='gate'?'gate':'direct',gate_text:String(v.gate_text||'').trim()||null,gate_button:String(v.gate_button||'').trim().slice(0,20)||null,
    require_follow:!!v.require_follow,nudge_text:String(v.nudge_text||'').trim()||null,profile_button:String(v.profile_button||'').trim().slice(0,20)||null,follow_ok_button:String(v.follow_ok_button||'').trim().slice(0,20)||null,variants:vs,template:vs[0].indexOf('{link}')>-1?vs[0]:'Here you go {link}',reply_comment:!!v.reply_comment,reply_variants:lines(v.reply_variants,5),status:status,
    name:((S.ed.media&&S.ed.media.caption?String(S.ed.media.caption).trim().slice(0,40):'')||(S.ed.mid?'Post '+String(S.ed.mid).slice(-6):'Every post and reel'))};
}
async function save(){
  var sb=window.LC_SB,a=acc(),E=S.ed,p;
  try{p=collect('active')}catch(e){msg(e.message,true);return}
  if(!p.keywords.length&&!confirm('No word set: EVERY comment will get a DM. Continue?'))return;
  msg('Saving...');var r;
  if(E.camp)r=await sb.from('campaigns').update(p).eq('id',E.camp.id).select('*');
  else{p.account_id=a.id;p.workspace_id=a.workspace_id;r=await sb.from('campaigns').insert(p).select('*')}
  if(r.error){msg(nice(r.error),true);return}
  if(!r.data||!r.data.length){msg('Not saved (no permission).',true);return}
  var row=r.data[0];S.camps=S.camps.filter(function(c){return c.id!==row.id}).concat([row]);
  clearDraft();toast(a.mode==='live'?'Automation is running':'Saved. Practice mode is on, so nothing is sent yet.');
  S.view='home';render();
}
async function toggle(){
  var sb=window.LC_SB,c=S.ed.camp,to=c.status==='active'?'paused':'active';
  var r=await sb.from('campaigns').update({status:to}).eq('id',c.id).select('*');
  if(r.error||!r.data||!r.data.length){msg(r.error?nice(r.error):'Not changed.',true);return}
  S.camps=S.camps.map(function(x){return x.id===c.id?r.data[0]:x});
  clearDraft();toast(to==='active'?'Resumed':'Paused. Nothing will be sent for this automation.');S.view='home';render();
}
async function remove(){
  if(!confirm('Remove this automation? It stops immediately.'))return;
  var sb=window.LC_SB,c=S.ed.camp,r=await sb.from('campaigns').update({status:'archived'}).eq('id',c.id).select('id');
  if(r.error||!r.data||!r.data.length){msg(r.error?nice(r.error):'Not removed.',true);return}
  S.camps=S.camps.filter(function(x){return x.id!==c.id});clearDraft();toast('Removed');S.view='home';render();
}

/* settings */
function setHtml(){
  var a=acc(),h='';
  h+='<div class="card n-s"><h3>Instagram accounts</h3>'+(S.accs.length?S.accs.map(function(x){return '<div class="n-row"><div><b>@'+esc(x.handle)+'</b><small>'+(x.mode==='live'?'Live':'Practice mode')+'</small></div>'+(x.id===S.id?'<span class="n-b run">Selected</span>':'<button type="button" class="abtn alt n-sm" data-pickacc="'+esc(x.id)+'">Select</button>')+'</div>'}).join(''):'<p class="n-sub">No account connected yet.</p>')+'<a class="abtn alt n-cta" href="/connect.html">+ Connect an Instagram account</a></div>';
  if(a&&role()==='owner'){
    var lv=a.mode==='live';
    h+='<div class="card n-s" id="nLim"><h3>@'+esc(a.handle)+'</h3><div class="n-row"><div><b>'+(lv?'Live: real messages are sent':'Practice mode: nothing is sent')+'</b><small>'+(lv?'Safety limits and warm-up always apply.':'Turn on Live when you are ready.')+'</small></div><button type="button" class="abtn n-sm'+(lv?' alt':'')+'" data-mode>'+(lv?'Go back to practice':'Go Live')+'</button></div>'+
    '<div class="auForm" style="margin-top:14px">'+
    fld('Seconds between messages','<input data-a="gap_seconds" inputmode="numeric" value="'+esc(a.gap_seconds||20)+'">','Default 20. Never below 15. Slower is safer.','gap')+
    fld('Daily message limit','<input data-a="daily_cap" inputmode="numeric" value="'+esc(a.daily_cap==null?'':a.daily_cap)+'" placeholder="Automatic (warm-up)">','Can only lower the automatic warm-up limit.','daily_cap')+
    fld('Seconds before the link after a tap','<input data-a="link_gap_seconds" inputmode="numeric" value="'+esc(a.link_gap_seconds==null?'':a.link_gap_seconds)+'" placeholder="15">','15 to 3600.','link_gap_seconds')+
    fld('Seconds between public replies','<input data-a="pub_gap_seconds" inputmode="numeric" value="'+esc(a.pub_gap_seconds==null?'':a.pub_gap_seconds)+'" placeholder="60">','60 or more.','pub_gap_seconds')+
    fld('Messages per person per post per day','<input data-a="person_daily_max" inputmode="numeric" value="'+esc(a.person_daily_max==null?'':a.person_daily_max)+'" placeholder="3">','1 to 3.','person_daily_max')+
    '</div><div class="n-act"><button type="button" class="abtn" data-lim>Save limits</button></div><p class="auMsg" data-lmsg role="status"></p></div>';
  }
  if(role()==='owner')h+='<div class="card n-s"><h3>AI keys (optional)</h3><p class="n-sub">Add up to 5 keys from any provider. If one fails, the next is used. Keys are stored encrypted and never shown again. Without keys, ready-made messages are used.</p><div data-aislots></div><select id="aiSlot" aria-label="Slot"><option value="1">Slot 1 (main)</option><option value="2">Slot 2 (main)</option><option value="3">Slot 3 (main)</option><option value="4">Slot 4 (backup)</option><option value="5">Slot 5 (backup)</option></select><input id="aiKey" type="password" autocomplete="off" autocapitalize="none" placeholder="Paste API key"><select id="aiProv" aria-label="Provider"><option value="">Provider: detect automatically</option><option value="gemini">Google Gemini</option><option value="groq">Groq</option><option value="xai">xAI Grok</option><option value="openrouter">OpenRouter</option><option value="openai">OpenAI</option><option value="anthropic">Anthropic Claude</option><option value="deepseek">DeepSeek</option><option value="mistral">Mistral</option><option value="together">Together</option><option value="custom">Custom (OpenAI-style https address)</option></select><input id="aiModel" autocapitalize="none" placeholder="Model name (optional)"><input id="aiUrl" autocapitalize="none" placeholder="Custom address (only for Custom)"><div class="n-act"><button type="button" class="abtn" data-aisave>Save to slot</button><button type="button" class="abtn alt" data-aiclr>Clear slot</button></div><p class="auMsg" data-aimsg2 role="status"></p></div>';
  if(role()==='owner')h+='<div class="card n-s"><h3>Owner Console</h3><p class="n-sub">Team, access requests, alerts and activity log.</p><a class="abtn alt n-cta" href="/owner.html">Open Owner Console</a></div>';
  return h;
}
async function saveLimits(){
  var sb=window.LC_SB,a=acc(),box=$('nLim'),m=box.querySelector('[data-lmsg]');
  function g(k){return box.querySelector('[data-a="'+k+'"]').value}
  function say(t,bad){m.textContent=t;m.style.color=bad?'var(--red)':'var(--green)'}
  var p,gap;
  try{gap=numOrNull(g('gap_seconds'),15,7200,'Gap');if(gap===null)gap=20;
    p={daily_cap:numOrNull(g('daily_cap'),1,5000,'Daily limit'),link_gap_seconds:numOrNull(g('link_gap_seconds'),15,3600,'Link delay'),pub_gap_seconds:numOrNull(g('pub_gap_seconds'),60,86400,'Public reply gap'),person_daily_max:numOrNull(g('person_daily_max'),1,3,'Per person')}}
  catch(e){say(e.message,true);return}
  if(gap<(a.gap_seconds||20)&&role()!=='owner'){say('Only the owner can speed up.',true);return}
  if(gap<20&&gap!==(a.gap_seconds||20)&&!confirm('Faster than 20 seconds raises the risk. Continue?'))return;
  say('Saving...');
  if(gap!==(a.gap_seconds||20)){var q=await sb.rpc('set_gap',{p_account:a.id,p_seconds:gap});if(q.error){say(nice(q.error),true);return}a.gap_seconds=q.data}
  var r=await sb.from('accounts').update(p).eq('id',a.id).select('id');
  if(r.error){say(nice(r.error),true);return}
  if(!r.data||!r.data.length){say('Not saved (no permission).',true);return}
  Object.assign(a,p);say('Saved ✓');
}
async function toggleMode(){
  var sb=window.LC_SB,a=acc(),lv=a.mode==='live';
  if(!lv&&!confirm('Go Live? Real messages will be sent to real people, under the safety limits (warm-up, gaps, daily limit). Continue?'))return;
  var p=lv?{mode:'dry_run'}:{mode:'live',live_since:a.live_since||new Date().toISOString()};
  var r=await sb.from('accounts').update(p).eq('id',a.id).select('id');
  if(r.error||!r.data||!r.data.length){toast(r.error?nice(r.error):'Not changed.',true);return}
  Object.assign(a,p);toast(lv?'Back to practice mode':'You are Live');render();
}

/* shell */
function render(){
  var v=S.view,a=acc();
  $('vSet').hidden=v!=='settings';$('view').hidden=(v==='settings'||v==='leads');if($('vLeads'))$('vLeads').hidden=v!=='leads';
  Array.prototype.forEach.call(document.querySelectorAll('.n-dock button'),function(b){b.setAttribute('aria-current',String(b.getAttribute('data-go')===(v==='settings'?'settings':v==='leads'?'leads':'home')))});
  $('nAcc').textContent=a?'@'+a.handle:'Connect';
  if(v==='leads'){if(window.LC_leads)window.LC_leads(S,$('vLeads'),a);return}
  if(v==='settings'){$('vSetDyn').innerHTML=setHtml();if(role()==='owner')aiStatus();return}
  if(v==='edit'&&S.ed){$('view').innerHTML=editHtml();refresh();return}
  $('view').innerHTML=homeHtml();
}
function chooseAcc(id){S.id=id;try{localStorage.setItem('lc_active',id)}catch(e){}S.view='home';loadData()}
function accDialog(){
  var d=document.createElement('dialog');d.className='auDlg';
  d.innerHTML='<div class="auDh"><b>Instagram accounts</b><button type="button" class="n-link" data-x>Close</button></div>'+S.accs.map(function(x){return '<button type="button" class="n-acc" data-id="'+esc(x.id)+'" aria-pressed="'+(x.id===S.id)+'">@'+esc(x.handle)+'<small>'+(x.mode==='live'?'Live':'Practice')+'</small></button>'}).join('')+'<a class="abtn alt n-cta" href="/connect.html">+ Connect another account</a>';
  document.body.appendChild(d);if(d.showModal)d.showModal();else d.setAttribute('open','');
  function shut(){if(d.close)d.close();d.remove()}
  d.addEventListener('click',function(e){if(e.target===d||e.target.closest('[data-x]')){shut();return}var b=e.target.closest('.n-acc');if(b){shut();chooseAcc(b.getAttribute('data-id'))}});
}
document.addEventListener('click',function(e){
  var b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-go')){var g=b.getAttribute('data-go');S.view=g==='settings'?'settings':g==='leads'?'leads':'home';render();window.scrollTo(0,0)}
  else if(b.hasAttribute('data-open'))openEditor(b.getAttribute('data-open')||null);
  else if(b.hasAttribute('data-back')){S.view='home';render()}
  else if(b.hasAttribute('data-save'))save();
  else if(b.hasAttribute('data-toggle'))toggle();
  else if(b.hasAttribute('data-remove'))remove();
  else if(b.hasAttribute('data-lim'))saveLimits();
  else if(b.hasAttribute('data-mode'))toggleMode();
  else if(b.hasAttribute('data-pickacc'))chooseAcc(b.getAttribute('data-pickacc'));
  else if(b.hasAttribute('data-ai')){var ed2=$('nEd'),am=ed2.querySelector('[data-aimsg]'),m2=S.ed.media,lg=ed2.querySelector('[data-ailang]');am.textContent='Writing...';b.disabled=true;aiCall({action:'variants',account_id:S.id,hint:(m2&&m2.caption)||'',lang:lg?lg.value:'en'}).then(function(r){b.disabled=false;if(!r||!r.ok){am.textContent=(r&&r.detail)||'AI is not available.';return}var tv2=ed2.querySelector('[data-f="variants"]'),tr2=ed2.querySelector('[data-f="reply_variants"]');if(tv2)tv2.value=r.dm.join('\n');if(tr2&&r.reply.length)tr2.value=r.reply.join('\n');am.textContent='Done. Read them, edit if you like, then Start.';refresh();saveDraft()})}
  else if(b.hasAttribute('data-aisave')||b.hasAttribute('data-aiclr')){var clr=b.hasAttribute('data-aiclr'),mm=document.querySelector('[data-aimsg2]'),ak=$('aiKey');mm.textContent='Checking...';aiCall({action:clr?'clear':'save',account_id:S.id,slot:+$('aiSlot').value,key:clr?'':ak.value,provider:$('aiProv').value,model:$('aiModel').value,base_url:$('aiUrl').value}).then(function(r){if(r&&r.ok){mm.textContent=clr?'Slot cleared.':'Saved. Model: '+(r.model||'auto');ak.value='';aiStatus()}else mm.textContent=(r&&r.detail)||'Could not save.'})}
  else if(b.hasAttribute('data-fill')){var ed=$('nEd'),fl=window.LC_fill(),tv=ed.querySelector('[data-f="variants"]'),tr=ed.querySelector('[data-f="reply_variants"]');if(tv&&(!tv.value.trim()||confirm('Replace your link messages with ready-made ones?')))tv.value=fl.variants;if(tr&&!tr.closest('[hidden]')&&(!tr.value.trim()||confirm('Replace your public replies too?')))tr.value=fl.reply_variants;refresh();saveDraft()}
  else if(b.hasAttribute('data-pv')){window.LC_igStage(+b.getAttribute('data-pv'));refresh()}
  else if(b.id==='nAcc')accDialog();
});
document.addEventListener('input',function(e){if(e.target.closest&&e.target.closest('#nEd')){refresh();saveDraft()}});
document.addEventListener('change',function(e){if(e.target.closest&&e.target.closest('#nEd')){refresh();saveDraft()}});
window.addEventListener('lc-authed',async function(e){if(e&&e.detail&&e.detail.role)document.body.dataset.role=e.detail.role;S.view='home';await loadAccounts();await loadData()});
})();
