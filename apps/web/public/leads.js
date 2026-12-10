(function(){
'use strict';
var busy=0,F='',last=null;
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function when(x){try{return new Date(x).toLocaleString([],{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}catch(e){return ''}}
function csv(v){v=String(v==null?'':v);if(/^[=+\-@]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'}
window.LC_leads=async function(S,el,a){
  last=[S,el,a];
  if(!el._b){el._b=1;
    el.addEventListener('change',function(e){if(e.target.id==='ldF'){F=e.target.value;window.LC_leads.apply(null,last)}});
    el.addEventListener('click',function(e){var b=e.target.closest('[data-csv]');if(!b||!el._csv)return;var u=URL.createObjectURL(new Blob([el._csv],{type:'text/csv'})),l=document.createElement('a');l.href=u;l.download='leads.csv';document.body.appendChild(l);l.click();l.remove();setTimeout(function(){URL.revokeObjectURL(u)},2000)});
  }
  if(!a){el.innerHTML='<div class="card n-empty"><h2>No account yet</h2><p>Connect Instagram first.</p></div>';return}
  var my=++busy;
  el.innerHTML='<div class="n-hero"><h1>Leads</h1><p>Loading...</p></div>';
  var sb=window.LC_SB;
  var r=await sb.from('dm_jobs').select('comment_id,username,reel_id,status,pub_status,comment_at,error').eq('account_id',a.id).order('comment_at',{ascending:false}).limit(1000);
  if(my!==busy)return;
  if(r.error){el.innerHTML='<div class="n-hero"><h1>Leads</h1><p>Could not load leads. '+esc(r.error.message||'')+'</p></div>';return}
  var oc=await sb.from('link_clicks').select('comment_id').eq('account_id',a.id).not('comment_id','is',null).limit(5000);
  if(my!==busy)return;
  var opened={};(oc.data||[]).forEach(function(x){if(x.comment_id)opened[String(x.comment_id)]=1});
  var link={},first=[];
  (r.data||[]).forEach(function(j){var id=String(j.comment_id),i=id.indexOf(':link');if(i>0){if(j.status==='sent'||j.status==='dry_run')link[id.slice(0,i)]=1}else first.push(j)});
  var names={},opts='<option value="">All posts and reels</option>';
  (S.camps||[]).forEach(function(c){if(c.media_id){names[c.media_id]=c.name||'Post';opts+='<option value="'+esc(c.media_id)+'"'+(F===c.media_id?' selected':'')+'>'+esc(c.name||'Post')+'</option>'}});
  var list=F?first.filter(function(j){return j.reel_id===F}):first;
  var dm=0,got=0,rep=0,wait=0,bad=0,opn=0;
  list.forEach(function(j){if(j.status==='sent'||j.status==='dry_run')dm++;if(link[String(j.comment_id)]){got++;if(opened[String(j.comment_id)])opn++}if(j.pub_status==='sent')rep++;if(j.status==='queued')wait++;else if(j.status==='failed'||j.status==='skipped'||j.status==='expired')bad++});
  var T={},ids=list.slice(0,200).map(function(j){return j.comment_id});
  if(ids.length){var c=await sb.from('comments').select('comment_id,text').in('comment_id',ids);if(my!==busy)return;(c.data||[]).forEach(function(x){T[x.comment_id]=x.text})}
  function st(j){var id=String(j.comment_id),pr=a.mode==='live'?'':' (practice)';if(link[id])return (opened[id]?'Opened the link':'Got the link, not opened yet')+pr;if(j.status==='sent')return 'DM sent';if(j.status==='dry_run')return 'DM'+pr;if(j.status==='queued')return 'Waiting';if(/2534025/.test(j.error||''))return 'Instagram blocked this DM. The person must message you first (a public reply asks them to).';return 'Not sent'+(j.error?': '+j.error:'')}
  var lines=[['username','comment','post','time','status'].map(csv).join(',')];
  var h='<div class="n-hero"><h1>Leads</h1><p>Everyone who commented and what happened.</p></div><select id="ldF" aria-label="Filter by post">'+opts+'</select>'+
    '<div class="ld-st"><div><b>'+list.length+'</b>comments</div><div><b>'+dm+'</b>DMs</div><div><b>'+got+'</b>got link</div><div><b>'+opn+'</b>opened</div><div><b>'+(got-opn)+'</b>not opened</div><div><b>'+rep+'</b>replies</div><div><b>'+wait+'</b>waiting</div><div><b>'+bad+'</b>not sent</div></div>';
  if(!list.length)h+='<div class="card n-empty"><p>No comments yet. They appear here as soon as someone comments your word.</p></div>';
  list.forEach(function(j,i){var s=st(j),t=T[j.comment_id]||'',nm=names[j.reel_id]||'';lines.push([j.username||'',t,nm,j.comment_at||'',s].map(csv).join(','));
    if(i<200)h+='<div class="card ld"><b>@'+esc(j.username||'unknown')+'</b><small>'+esc(when(j.comment_at))+(nm?' · '+esc(nm):'')+'</small>'+(t?'<p>'+esc(t)+'</p>':'')+'<span class="ld-s">'+esc(s)+'</span></div>'});
  if(list.length)h+='<button type="button" class="abtn alt" data-csv>Download CSV</button>';
  el._csv=lines.join('\n');
  el.innerHTML=h;
};
})();
