(function(){
'use strict';
var $=function(i){return document.getElementById(i)};
var BOT='https://linkchat-bot.drishtiai-official.workers.dev';
var URLISH=/https?:|www\.|\w\.(com|in|me|io|link|app|co)\b/i;
var S={view:'home',accs:[],id:null,camps:[],media:null,mediaErr:'',stats:{},ed:null,mySeq:0,filter:'all',pp:null,ob:0};
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function emo(t){return (String(t).match(/\p{Extended_Pictographic}/gu)||[]).length}
function words(t){return String(t).trim().split(/\s+/).filter(Boolean).length}
function lines(v,max){return String(v||'').split('\n').map(function(x){return x.trim()}).filter(Boolean).slice(0,max)}
function arr(v){return Array.isArray(v)?v:[]}
function role(){return document.body.dataset.role||''}
function https(u){try{return new URL(u).protocol==='https:'&&!/\s/.test(u)}catch(e){return false}}
function okCustom(t){return t.length<=400&&words(t)<=45&&emo(t)<=3&&!URLISH.test(t)}
function defGate(follow,h,name){return 'Hey '+name+', thanks for stopping by! 😊 Tap below and I\'ll send the link right away.'}
function defNudge(h){return 'Oops! Looks like you haven\'t followed @'+h+' yet 👀 Please visit the profile, hit Follow, then tap the button.'}
function numOrNull(v,lo,hi,name){v=String(v).trim();if(v==='')return null;var n=Number(v);if(!isFinite(n)||n%1!==0||n<lo||n>hi)throw new Error(name+': '+lo+' to '+hi+' (or leave empty)');return n}
function acc(){return S.accs.find(function(a){return a.id===S.id})||null}
function live(c){return c.status!=='archived'}
function toast(t,bad){var e=$('nToast');e.textContent=t;e.className='n-toast show'+(bad?' bad':'');clearTimeout(toast.t);toast.t=setTimeout(function(){e.className='n-toast'},3200)}
function nice(e){var t=((e&&e.message)||'')+' '+((e&&e.code)||'');if(/42703/.test(t))return 'Run the latest SQL first (missing column).';return (e&&e.message)||'Something went wrong'}

/* ---------- data ---------- */
async function loadAccounts(){
  var sb=window.LC_SB;
  var r=await sb.from('accounts').select('id,handle,status,mode,live_since,workspace_id,ig_user_id,gap_seconds,daily_cap,link_gap_seconds,pub_gap_seconds,person_daily_max,avatar_url').order('handle');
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
  sb.from('dm_jobs').select('comment_id,campaign_id,status,pub_status,comment_at').eq('account_id',a.id).limit(5000).then(function(r){
    if(my!==S.mySeq)return;var m={},t0=new Date();t0.setHours(0,0,0,0);t0=t0.getTime();(r.data||[]).forEach(function(x){if(!x.campaign_id)return;var q=m[x.campaign_id]||(m[x.campaign_id]={today:0,dm:0,pub:0,total:0});if(String(x.comment_id).indexOf(':link')<0){q.total++;if(x.comment_at&&Date.parse(x.comment_at)>=t0)q.today++}if(x.status==='sent'||x.status==='dry_run')q.dm++;if(x.pub_status==='sent')q.pub++});S.stats=m;render();sb.from('link_clicks').select('campaign_id').eq('account_id',a.id).limit(5000).then(function(r2){if(my!==S.mySeq||!r2.data)return;r2.data.forEach(function(x){var q=m[x.campaign_id]||(m[x.campaign_id]={today:0,dm:0,pub:0,total:0});q.clicks=(q.clicks||0)+1});render()})});
  var m=a.ig_user_id?await fetchMedia(a.id):{ok:false,detail:'not connected'};
  if(my!==S.mySeq)return;
  if(m&&m.ok)S.media=m.items;else{S.media=[];S.mediaErr=(m&&(m.detail||m.error))||'error'}
  render();
}

/* ---------- views ---------- */
function stateOf(c){return c?(c.status==='active'?'run':'pause'):'none'}
function badge(c){var s=stateOf(c);return s==='run'?'<span class="n-b run">Running</span>':s==='pause'?'<span class="n-b pause">Paused</span>':''}
function campFor(mid){return S.camps.find(function(c){return (c.media_id||null)===mid})||null}
function dms(c){var q=c&&S.stats[c.id];if(!q)return c?'<small>No comments yet</small>':'';return '<small>'+q.total+' comments · '+q.dm+' DMs'+(q.clicks?' · '+q.clicks+' clicks':'')+'</small>'}

function filt(c){var f=S.filter;return f==='all'||(f==='run'&&c&&c.status==='active')||(f==='pause'&&c&&c.status!=='active')||(f==='none'&&!c)}
function postsHtml(){
  var a=acc(),h='';
  if(!a)return emptyConnect();
  if(role()!=='owner')return '<div class="card n-empty"><h2>Owner only</h2><p>Only the owner can set up automations.</p></div>';
  h+='<div class="n-hero"><h1>Posts</h1><p>Pick a post or reel, add your word and link. That is all.</p></div>';
  h+=modeBanner(a);
  h+='<div class="cx-chips" role="tablist" aria-label="Filter posts">'+[['all','All'],['run','Running'],['pause','Paused'],['none','Not set up']].map(function(x){return '<button type="button" class="cx-chip" role="tab" data-filter="'+x[0]+'" aria-selected="'+(S.filter===x[0])+'">'+x[1]+'</button>'}).join('')+'</div>';
  var all=campFor(null);
  if(filt(all))h+='<button type="button" class="card n-all" data-open=""><div><b>Every post and reel</b><small>One automation for all your content</small></div>'+(all?badge(all):'<span class="n-b none">Set up</span>')+'</button>';
  if(S.media===null)h+='<p class="n-sub">Loading your posts...</p>';
  else{
    if(S.mediaErr)h+='<div class="n-note">Could not load your posts ('+esc(S.mediaErr)+'). Your automations are below.</div>';
    var list=S.media.filter(function(m){return filt(campFor(m.id))});
    if(!list.length&&S.media.length)h+='<p class="n-sub">Nothing here with this filter.</p>';
    h+='<div class="n-grid">'+list.map(function(m){var c=campFor(m.id);
      return '<button type="button" class="n-post" data-open="'+esc(m.id)+'">'+(m.thumb?'<img src="'+esc(m.thumb)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':'<span class="n-ph">'+esc(m.kind)+'</span>')+badge(c)+'<span class="n-pm"><b>'+esc(m.kind)+'</b> <small>'+esc(String(m.at).slice(0,10))+'</small></span><span class="n-cap">'+esc(m.caption||'No caption')+'</span>'+(c?dms(c):'<small class="cx-mut">No automation yet</small>')+'</button>'}).join('')+'</div>';
  }
  var ids={};(S.media||[]).forEach(function(m){ids[m.id]=1});
  var other=S.camps.filter(function(c){return c.media_id&&!ids[c.media_id]&&filt(c)});
  if(other.length){h+='<h3 class="n-h">Other automations</h3>'+other.map(function(c){return '<button type="button" class="card n-all" data-open="'+esc(c.media_id)+'"><div><b>'+esc(arr(c.keywords).join(', ')||'Any comment')+'</b><small>Older post '+esc(String(c.media_id).slice(-6))+'</small></div>'+badge(c)+'</button>'}).join('')}
  return h;
}
function emptyConnect(){return window.LC_onboard?window.LC_onboard(S):'<div class="card n-empty"><h2>Connect your Instagram</h2><a class="abtn n-cta" href="/connect.html">Connect Instagram</a></div>'}
function modeBanner(a){
  if(!a||a.mode==='live')return '';
  return '<div class="cx-ban" role="status"><div><b>Send DMs for real is OFF</b><small>DMs are only prepared right now, not sent.</small></div><button type="button" class="abtn n-sm" data-mode>Turn on</button></div>';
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
  S.from=S.view==='edit'?S.from:S.view;S.ed={camp:c,mid:mid||null,media:m};S.view='edit';render();loadDraft();refresh();window.scrollTo(0,0);
}
function plan(){return window.LC_plan?window.LC_plan():{follow:true,track:true,reply:true,maxLink:null,maxReply:null}}
function lock(t){return '<button type="button" class="cx-lock" data-upgrade><span><b>'+t+'</b><small>Available on a paid plan</small></span><i aria-hidden="true">&#128274;</i></button>'}
function grp(t,sub,body){return '<details class="n-more cx-grp"><summary><span><b>'+t+'</b><small>'+sub+'</small></span><i aria-hidden="true">&#8250;</i></summary><div class="auForm">'+body+'</div></details>'}
function editHtml(){
  var E=S.ed,c=E.camp||{keywords:[],link_url:'',flow:'gate',require_follow:false,variants:['Here you go! {link}','Hey {name}, here is your link {link}','All yours 😊 {link}'],reply_comment:false,reply_variants:[],status:'draft'};
  var kw=arr(c.keywords).filter(function(k){return k!=='zz-edit-me'}).join(', '),gate=c.flow==='gate',st=c.status,anyOn=!!E.camp&&!kw;
  var top='<button type="button" class="n-back" data-back>&#8249; Back</button>';
  var who=E.mid?(E.media?'<div class="n-who">'+(E.media.thumb?'<img src="'+esc(E.media.thumb)+'" alt="" referrerpolicy="no-referrer">':'')+'<div><b>'+esc(E.media.kind)+'</b><small>'+esc(E.media.caption||'No caption')+'</small></div></div>':'<div class="n-who"><div><b>Older post</b><small>'+esc(String(E.mid).slice(-6))+'</small></div></div>'):'<div class="n-who"><div><b>Every post and reel</b><small>Works on all your content</small></div></div>';
  var h=top+'<div class="n-hero"><h1>'+(E.camp?'Edit automation':'New automation')+(E.camp?' '+badge(E.camp):'')+'</h1></div>'+who+'<article class="card n-ed" id="nEd"><div class="auForm">'+
  '<div class="auF auAny"><span>Who gets the link?</span>'+sw('any_comment','Any comment',anyOn)+'<small>ON: everyone who comments gets the link. OFF: only people who write one of your words.</small></div>'+
  '<div class="auKw"'+(anyOn?' hidden':'')+'>'+fld('Your words','<input data-f="keywords" value="'+esc(kw)+'" placeholder="link, info, price" autocapitalize="none" autocomplete="off">','Up to 20 words, separated by commas.','keywords')+'</div>'+
  fld('Send this link','<input data-f="link_url" value="'+esc(c.link_url||'')+'" inputmode="url" placeholder="https://" autocapitalize="none" autocomplete="off">','The link is always exactly this one.','link_url')+
  '</div><div class="n-pv"><div class="auPt">What they receive</div><div data-prev></div></div>'+
  grp('Message','How the chat starts and the button',
  fld('How the chat starts','<select data-f="flow"><option value="gate"'+(gate?' selected':'')+'>Ask first, then send the link (recommended)</option><option value="direct"'+(gate?'':' selected')+'>Send the link straight away</option></select>','Ask first: a friendly message with a button. The link follows when they tap.','flow')+
  '<div class="auGate"'+(gate?'':' hidden')+'>'+
  fld('First message','<textarea data-f="gate_text" rows="3" maxlength="400" placeholder="Leave empty for the default message">'+esc(c.gate_text||'')+'</textarea>','Use {name} for their name. No links. Up to 45 words, 3 emoji.','gate_text')+
  fld('Button name','<input data-f="gate_button" maxlength="20" value="'+esc(c.gate_button||'')+'" placeholder="Send me the link">','Up to 20 characters.','gate_button')+'</div>')+
  grp('Link','The message that carries your link',
  fld('How the link is sent','<select data-f="link_mode"><option value="button"'+(c.link_mode==='plain'?'':' selected')+'>As a button (recommended)</option><option value="plain"'+(c.link_mode==='plain'?' selected':'')+'>Inside the message</option></select>','Button: a tidy button opens your link. Inside the message: the link is written in the chat.','link_mode')+
  '<div class="auLb"'+(c.link_mode==='plain'?' hidden':'')+'>'+fld('Link button name','<input data-f="link_button" maxlength="20" value="'+esc(c.link_button||'')+'" placeholder="Open link">','Up to 20 characters. No links.','link_button')+'</div>'+
  fld('Link message (one per line)','<textarea data-f="variants" rows="3">'+esc(arr(c.variants).join('\n'))+'</textarea>','Use {name} and {link}. Max 25 words, 1 emoji, no other links. One is picked at random.','variants')+'<button type="button" class="abtn alt" data-fill>Fill with ready-made messages</button><select data-ailang aria-label="AI language"><option value="en">English</option><option value="hinglish">Hinglish</option></select><button type="button" class="abtn alt" data-ai>Write with AI</button><p class="n-sub" data-aimsg role="status"></p>')+
  grp('Smart options','Follow first, click count, public reply',
  (plan().track?sw('track_clicks','Count link clicks (uses a short link)',!!c.track_clicks):lock('Count link clicks'))+
  '<div class="auGate"'+(gate?'':' hidden')+'>'+(plan().follow?sw('require_follow','Ask them to follow first',!!c.require_follow):lock('Ask them to follow first'))+
  '<div class="auFol"'+(c.require_follow?'':' hidden')+'>'+fld('Follow reminder','<textarea data-f="nudge_text" rows="3" maxlength="400" placeholder="Leave empty for the default reminder">'+esc(c.nudge_text||'')+'</textarea>','Sent when they tap without following. Use {handle} for your @handle.','nudge_text')+fld('Profile button text','<input data-f="profile_button" maxlength="20" value="'+esc(c.profile_button||'')+'" placeholder="Leave empty for the default">','Up to 20 characters. No links.','profile_button')+fld('Follow check button text','<input data-f="follow_ok_button" maxlength="20" value="'+esc(c.follow_ok_button||'')+'" placeholder="Leave empty for the default">','Shown under the reminder. Up to 20 characters.','follow_ok_button')+'</div></div>'+
  (plan().reply?sw('reply_comment','Also reply publicly under the comment',!!c.reply_comment)+
  '<div class="auPub"'+(c.reply_comment?'':' hidden')+'>'+fld('Public replies (one per line)','<textarea data-f="reply_variants" rows="3" placeholder="Check your DMs! 📩">'+esc(arr(c.reply_variants).join('\n'))+'</textarea>','Max 80 characters, 1 emoji, no links or @mentions. Empty = built-in replies.','reply_variants')+'</div>':lock('Public reply under the comment')))+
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
  Array.prototype.forEach.call(root.querySelectorAll('.auGate'),function(e){e.hidden=!gate});var lbx=root.querySelector('.auLb');if(lbx)lbx.hidden=v.link_mode==='plain';root.querySelector('.auFol').hidden=!follow;var pubx=root.querySelector('.auPub');if(pubx)pubx.hidden=!v.reply_comment;var kwx=root.querySelector('.auKw');if(kwx)kwx.hidden=!!v.any_comment;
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
  window.LC_curAv=(acc()||{}).avatar_url||'';
  root.querySelector('[data-prev]').innerHTML=window.LC_igPrev?window.LC_igPrev({h:h,gate:gate,follow:follow,btn:btn,kw:v.any_comment?'Nice one! 😍':((String(v.keywords).split(',')[0]||'').trim()||'link'),first:firstTxt,nudge:nudgeTxt,link:link||'https://your.link',pbtn:String(v.profile_button||'').trim().slice(0,20),fbtn:String(v.follow_ok_button||'').trim().slice(0,20),linkMsg:good[0]||'(add a valid link message)',lbtn:v.link_mode==='plain'?'':(String(v.link_button||'').trim().slice(0,20)||'Open link'),pub:v.reply_comment?pubTxt:''}):out;
}
function msg(t,bad){var m=document.querySelector('#nEd [data-msg]');if(m){m.textContent=t||'';m.style.color=bad?'var(--red)':'var(--green)'}}
function collect(status){
  var v=read(),kw=[];
  if(!v.any_comment)String(v.keywords).split(/[,\n]/).forEach(function(x){x=x.trim().toLowerCase().slice(0,40);if(x&&kw.indexOf(x)<0)kw.push(x)});
  if(kw.length>20)throw new Error('Max 20 words');
  if(!v.any_comment&&!kw.length)throw new Error('Add at least one word, or turn on Any comment');
  var link=String(v.link_url).trim();if(!https(link))throw new Error('The link must start with https://');
  var PL=plan();var vs=lines(v.variants,20);if(!vs.length)throw new Error('Add at least one link message');
  if(PL.maxLink&&vs.length>PL.maxLink)throw new Error('Your plan allows up to '+PL.maxLink+' link messages');
  return {media_id:S.ed.mid,keywords:kw,link_url:link,flow:v.flow==='gate'?'gate':'direct',link_mode:v.link_mode==='plain'?'plain':'button',link_button:String(v.link_button||'').trim().slice(0,20)||null,gate_text:String(v.gate_text||'').trim()||null,gate_button:String(v.gate_button||'').trim().slice(0,20)||null,
    require_follow:PL.follow&&!!v.require_follow,track_clicks:PL.track&&!!v.track_clicks,nudge_text:String(v.nudge_text||'').trim()||null,profile_button:String(v.profile_button||'').trim().slice(0,20)||null,follow_ok_button:String(v.follow_ok_button||'').trim().slice(0,20)||null,variants:vs,template:vs[0].indexOf('{link}')>-1?vs[0]:'Here you go {link}',reply_comment:PL.reply&&!!v.reply_comment,reply_variants:lines(v.reply_variants,20),status:status,
    name:((S.ed.media&&S.ed.media.caption?String(S.ed.media.caption).trim().slice(0,40):'')||(S.ed.mid?'Post '+String(S.ed.mid).slice(-6):'Every post and reel'))};
}
async function save(){
  var sb=window.LC_SB,a=acc(),E=S.ed,p;
  try{p=collect('active')}catch(e){msg(e.message,true);return}
  msg('Saving...');var r;
  if(E.camp)r=await sb.from('campaigns').update(p).eq('id',E.camp.id).select('*');
  else{p.account_id=a.id;p.workspace_id=a.workspace_id;r=await sb.from('campaigns').insert(p).select('*')}
  if(r.error){msg(nice(r.error),true);return}
  if(!r.data||!r.data.length){msg('Not saved (no permission).',true);return}
  var row=r.data[0];S.camps=S.camps.filter(function(c){return c.id!==row.id}).concat([row]);
  clearDraft();toast(a.mode==='live'?'Automation is running':'Saved. Send DMs for real is OFF, so DMs are only prepared.');
  S.view='posts';render();
}
async function toggle(){
  var sb=window.LC_SB,c=S.ed.camp,to=c.status==='active'?'paused':'active';
  var r=await sb.from('campaigns').update({status:to}).eq('id',c.id).select('*');
  if(r.error||!r.data||!r.data.length){msg(r.error?nice(r.error):'Not changed.',true);return}
  S.camps=S.camps.map(function(x){return x.id===c.id?r.data[0]:x});
  clearDraft();toast(to==='active'?'Resumed':'Paused. Nothing will be sent for this automation.');S.view='posts';render();
}
async function remove(){
  if(!confirm('Remove this automation? It stops immediately.'))return;
  var sb=window.LC_SB,c=S.ed.camp,r=await sb.from('campaigns').update({status:'archived'}).eq('id',c.id).select('id');
  if(r.error||!r.data||!r.data.length){msg(r.error?nice(r.error):'Not removed.',true);return}
  S.camps=S.camps.filter(function(x){return x.id!==c.id});clearDraft();toast('Removed');S.view='posts';render();
}

/* settings */
function setHtml(){return window.LC_settings?window.LC_settings(S,{esc:esc,role:role,fld:fld}):''}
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
  if(!lv&&!confirm('Turn on Send DMs for real? Real messages will go to real people, under the safety limits (warm-up, gaps, daily limit). Continue?'))return;
  var p=lv?{mode:'dry_run'}:{mode:'live',live_since:a.live_since||new Date().toISOString()};
  var r=await sb.from('accounts').update(p).eq('id',a.id).select('id');
  if(r.error||!r.data||!r.data.length){toast(r.error?nice(r.error):'Not changed.',true);return}
  Object.assign(a,p);toast(lv?'Send DMs for real is OFF. DMs are only prepared.':'Send DMs for real is ON');render();
}

/* shell */
var TABS={home:'home',posts:'posts',edit:'posts',people:'people',leads:'people',settings:'settings',ai:'settings',help:'settings'};
function render(){
  var v=S.view,a=acc();
  if(v==='leads')v='people';
  var vh=$('vHelp');
  $('vSet').hidden=v!=='settings';$('view').hidden=(v==='settings'||v==='people'||v==='ai'||v==='help');
  if($('vLeads'))$('vLeads').hidden=v!=='people';if($('vAi'))$('vAi').hidden=v!=='ai';if(vh)vh.hidden=v!=='help';
  Array.prototype.forEach.call(document.querySelectorAll('.n-dock button'),function(b){b.setAttribute('aria-current',String(b.getAttribute('data-go')===TABS[v]))});
  $('nAcc').textContent=a?'@'+a.handle:'Connect';
  if(v==='people'){if(window.LC_people)window.LC_people(S,$('vLeads'),a);return}
  if(v==='ai'){if(window.LC_ai)window.LC_ai(S,$('vAi'),aiCall,a);return}
  if(v==='help'){if(window.LC_help&&vh)window.LC_help(S,vh);return}
  if(v==='settings'){var sh=setHtml().split('<!--split-->');$('vSetDyn').innerHTML=sh[0];var d2=$('vSetDyn2');if(d2)d2.innerHTML=sh[1]||'';return}
  if(v==='edit'&&S.ed){$('view').innerHTML=editHtml();refresh();return}
  if(v==='posts'){$('view').innerHTML=postsHtml();return}
  if(!a||role()!=='owner'){$('view').innerHTML=a?'<div class="card n-empty"><h2>Owner only</h2><p>Only the owner can set up automations.</p></div>':emptyConnect();return}
  if(window.LC_home)window.LC_home(S,$('view'),a,{go:go,esc:esc,modeBanner:modeBanner,campFor:campFor});
}
function go(v,x){S.view=v;if(x)S.pp=x;render();window.scrollTo(0,0)}
window.LC_go=go;window.LC_S=S;window.LC_render=function(){render()};
function chooseAcc(id){S.id=id;try{localStorage.setItem('lc_active',id)}catch(e){}S.view='home';S.home=null;loadData()}
function accDialog(){
  var d=document.createElement('dialog');d.className='auDlg';
  d.innerHTML='<div class="auDh"><b>Instagram accounts</b><button type="button" class="n-link" data-x>Close</button></div>'+S.accs.map(function(x){return '<button type="button" class="n-acc" data-id="'+esc(x.id)+'" aria-pressed="'+(x.id===S.id)+'">'+(window.LC_avatar?window.LC_avatar(x.handle,x.avatar_url,''):'')+'<span>@'+esc(x.handle)+'</span><small>'+(x.mode==='live'?'Live':'Practice')+'</small></button>'}).join('')+'<a class="abtn alt n-cta" href="/connect.html">+ Connect another account</a>';
  document.body.appendChild(d);if(d.showModal)d.showModal();else d.setAttribute('open','');
  function shut(){if(d.close)d.close();d.remove()}
  d.addEventListener('click',function(e){if(e.target===d||e.target.closest('[data-x]')){shut();return}var b=e.target.closest('.n-acc');if(b){shut();chooseAcc(b.getAttribute('data-id'))}});
}
document.addEventListener('click',function(e){
  var b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-go')){var g=b.getAttribute('data-go');go(g==='leads'?'people':g)}
  else if(b.hasAttribute('data-filter')){S.filter=b.getAttribute('data-filter');render()}
  else if(b.hasAttribute('data-peek')){var pk=b.getAttribute('data-peek').split('|');go('people',{reel:pk[0]||'',f:pk[1]||'all'})}
  else if(b.hasAttribute('data-open'))openEditor(b.getAttribute('data-open')||null);
  else if(b.hasAttribute('data-back')){S.view=S.from||'posts';render()}
  else if(b.hasAttribute('data-save'))save();
  else if(b.hasAttribute('data-toggle'))toggle();
  else if(b.hasAttribute('data-remove'))remove();
  else if(b.hasAttribute('data-lim'))saveLimits();
  else if(b.hasAttribute('data-mode'))toggleMode();
  else if(b.hasAttribute('data-pickacc'))chooseAcc(b.getAttribute('data-pickacc'));
  else if(b.hasAttribute('data-ai')){var ed2=$('nEd'),am=ed2.querySelector('[data-aimsg]'),m2=S.ed.media,lg=ed2.querySelector('[data-ailang]');am.textContent='Writing...';b.disabled=true;aiCall({action:'variants',account_id:S.id,hint:(m2&&m2.caption)||'',lang:lg?lg.value:'en'}).then(function(r){b.disabled=false;if(!r||!r.ok){am.textContent=(r&&r.detail)||'AI is not available.';return}var tv2=ed2.querySelector('[data-f="variants"]'),tr2=ed2.querySelector('[data-f="reply_variants"]');if(tv2)tv2.value=r.dm.join('\n');if(tr2&&r.reply.length)tr2.value=r.reply.join('\n');am.textContent='Done. Read them, edit if you like, then Start.';refresh();saveDraft()})}
  else if(b.hasAttribute('data-fill')){var ed=$('nEd'),fl=window.LC_fill(),tv=ed.querySelector('[data-f="variants"]'),tr=ed.querySelector('[data-f="reply_variants"]');if(tv&&(!tv.value.trim()||confirm('Replace your link messages with ready-made ones?')))tv.value=fl.variants;if(tr&&!tr.closest('[hidden]')&&(!tr.value.trim()||confirm('Replace your public replies too?')))tr.value=fl.reply_variants;refresh();saveDraft()}
  else if(b.hasAttribute('data-upgrade')){if(window.LC_plansOpen)window.LC_plansOpen()}
  else if(b.hasAttribute('data-pv')){window.LC_igStage(+b.getAttribute('data-pv'));refresh()}
  else if(b.id==='nAcc')accDialog();
});
document.addEventListener('change',function(e){if(e.target&&e.target.hasAttribute&&e.target.hasAttribute('data-mode-sw')){Promise.resolve(toggleMode()).then(render)}});
document.addEventListener('input',function(e){if(e.target.closest&&e.target.closest('#nEd')){refresh();saveDraft()}});
document.addEventListener('change',function(e){if(e.target.closest&&e.target.closest('#nEd')){refresh();saveDraft()}});
window.addEventListener('lc-authed',async function(e){if(e&&e.detail&&e.detail.role)document.body.dataset.role=e.detail.role;S.view='home';S.home=null;await loadAccounts();await loadData()});
})();
