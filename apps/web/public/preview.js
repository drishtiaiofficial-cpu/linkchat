(function(){
'use strict';
var st=1;
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function av(n){var u=window.LC_curAv;return '<i class="ig-av">'+esc(String(n||'?').charAt(0).toUpperCase())+(u&&/^https:/.test(u)?'<img src="'+esc(u)+'" alt="" referrerpolicy="no-referrer" onerror="this.remove()">':'')+'</i>'}
function bub(t,link){var h=esc(t).replace(/\n/g,'<br>');if(link)h=h.split(esc(link)).join('<span class="ig-ln">'+esc(link)+'</span>');return '<div class="ig-b">'+h+'</div>'}
function btns(a){return '<div class="ig-bt">'+a.map(function(x){return '<span>'+esc(x)+'</span>'}).join('')+'</div>'}
var NM=['alex','riya','sam','neha','kabir','maya','zoya','arjun'],SD=Math.floor(Math.random()*NM.length);
function cav(i){return '<i class="ig-av" style="background:hsl('+((i*47+20)%360)+',55%,46%)">'+esc(NM[i].charAt(0).toUpperCase())+'</i>'}
function top(h){return '<div class="ig-top">'+av(h)+'<b>'+esc(h)+'</b></div>'}
window.LC_igStage=function(n){st=n};
window.LC_igPrev=function(c){
  var kinds=c.gate?['c','g','l']:['c','l'],names=c.gate?['Comment','Button DM','Link DM']:['Comment','Link DM'];
  if(st>kinds.length)st=kinds.length;
  var k=kinds[st-1],body,help;
  if(k==='c'){
    body='<div class="ig-top"><b>Comments</b></div><div class="ig-cm">'+cav(SD)+'<div><b>'+NM[SD]+'</b> '+esc(c.kw)+'<small>2m &nbsp; Reply</small></div></div>'+
      (c.pub?'<div class="ig-cm ig-rp">'+av(c.h)+'<div><b>'+esc(c.h)+'</b> '+esc(c.pub)+'<small>just now</small></div></div>':'');
    help='Someone comments your word on your post.'+(c.pub?' You also reply publicly.':'');
  }else if(k==='g'){
    body=top(c.h)+bub(c.first)+btns(c.follow?[c.pbtn||'Visit Profile',c.btn]:[c.btn])+(c.follow?'<div class="ig-tap">If they tap without following</div>'+bub(c.nudge)+btns([c.pbtn||'Visit Profile',c.fbtn||"I'm following ✅"]):'');
    help='They get this DM right away. The link is sent only after they tap the button.';
  }else{
    body=top(c.h)+(c.gate?'<div class="ig-tap">After they tap</div>':'')+(c.lbtn?bub(String(c.linkMsg).split(c.link).join('').replace(/\s{2,}/g,' ').trim()||'Here you go!','')+btns([c.lbtn]):bub(c.linkMsg,c.link));
    help=c.gate?'The link arrives in the same chat.':'They get the link directly in DM.';
  }
  return '<div class="ig-tabs">'+names.map(function(t,i){return '<button type="button" data-pv="'+(i+1)+'" aria-pressed="'+(st===i+1)+'">'+(i+1)+'. '+t+'</button>'}).join('')+'</div><div class="ig-ph">'+body+'</div><p class="ig-help">'+esc(help)+'</p>';
};
})();
