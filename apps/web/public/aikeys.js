(function(){
'use strict';
var last=null,busy=0;
var PROV=[['','Detect automatically'],['gemini','Google Gemini'],['groq','Groq'],['xai','xAI Grok'],['openrouter','OpenRouter'],['openai','OpenAI'],['anthropic','Anthropic Claude'],['deepseek','DeepSeek'],['mistral','Mistral'],['together','Together'],['custom','Custom (OpenAI-style https address)']];
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function pname(v){var p=PROV.filter(function(x){return x[0]===v})[0];return p&&p[0]?p[1]:(v||'Key')}
function top(n,s,right){return '<div class="ak-top"><span class="ak-n">'+n+'</span><div class="ak-t"><b>'+(s?esc(pname(s.provider)):'New key')+'</b><small>Slot '+n+'</small></div>'+(right||'')+'</div>'}
function form(n){
  return top(n,null)+'<div class="ak-r"><input data-akkey type="password" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Paste your API key"><button type="button" data-akpaste>Paste</button></div>'+
    '<div class="ak-co" data-akco hidden><p>We could not tell which company this key is from. Please choose it.</p><select data-akprov>'+PROV.map(function(p){return '<option value="'+p[0]+'">'+(p[0]?p[1]:'Choose company')+'</option>'}).join('')+'</select><input data-akurl hidden autocapitalize="none" spellcheck="false" placeholder="https://api.example.com/v1"></div>'+
    '<div class="ak-b"><button type="button" class="abtn" data-aksave>Save key</button><button type="button" class="abtn alt" data-akcancel>Cancel</button></div><p class="ak-s" data-aks role="status"></p>';
}
function filled(n,s){
  return top(n,s,'<label class="ak-sw"><span>'+(s.enabled?'ON':'OFF')+'</span><input type="checkbox" data-aken'+(s.enabled?' checked':'')+' aria-label="Turn slot '+n+' on or off"></label>')+
    '<div class="ak-key"><i class="ak-dot'+(s.enabled?' on':'')+'"></i><code>'+(s.last4?'&bull;&bull;&bull;&bull; '+esc(s.last4):'&bull;&bull;&bull;&bull;')+'</code><em>'+(s.enabled?'In use':'Off')+'</em></div>'+
    '<div class="ak-more" data-akmorebox hidden><label class="ak-l">Model <small>(leave empty for automatic)</small></label><div class="ak-r"><input data-akmodel autocapitalize="none" spellcheck="false" value="'+esc(s.model)+'" placeholder="Automatic"><button type="button" class="abtn alt" data-aksetm>Save</button></div><div data-akpicker></div><button type="button" class="abtn alt" data-akbrowse>Choose from list</button></div>'+
    '<div class="ak-b3"><button type="button" class="abtn alt" data-akmore>More</button><button type="button" class="abtn alt" data-aktest>Test</button><button type="button" class="abtn alt admDanger" data-akdel>Delete</button></div><p class="ak-s" data-aks role="status"></p>';
}
function val(c,sel){var e=c.querySelector(sel);return e?e.value:''}
window.LC_ai=async function(S,el,call,a){
  last=[S,el,call,a];
  if(!el._b){el._b=1;
    el.addEventListener('click',onClick);el.addEventListener('change',onChange);
  }
  if(!a){el.innerHTML='<div class="card n-empty"><h2>No account yet</h2><p>Connect Instagram first.</p></div>';return}
  var my=++busy;
  el.innerHTML='<div class="n-hero"><h1>AI keys</h1><p>Loading...</p></div>';
  var r=await call({action:'status',account_id:a.id});
  if(my!==busy)return;
  var back='<button type="button" class="n-back" data-go="settings">&#8249; Settings</button>';
  if(!r||!r.ok){el.innerHTML=back+'<div class="n-hero"><h1>AI keys</h1><p>'+esc((r&&r.detail)||'Could not load.')+'</p></div>';return}
  var by={},free=0;r.slots.forEach(function(s){by[s.slot]=s});
  for(var k=1;k<=5&&!free;k++)if(!by[k])free=k;
  var on=r.slots.filter(function(x){return x.enabled}).length;
  var h=back+'<div class="n-hero"><h1>AI keys</h1><p>Optional. Add your own key and LinkChat can write message ideas for you. Without a key, ready-made messages are used.</p></div>'+
    '<div class="card ak-sum"><div><b>'+(r.slots.length?on+' of '+r.slots.length+' in use':'No keys yet')+'</b><small>If one key fails, the next one is used. Keys stay private and are never shown again. Your saved link is never written by AI.</small></div></div>';
  for(var i=1;i<=5;i++){if(by[i])h+='<div class="card ak" data-slot="'+i+'">'+filled(i,by[i])+'</div>'}
  if(free)h+='<div class="card ak ak-empty" data-slot="'+free+'"><button type="button" class="abtn ak-add" data-akadd>+ Add a key</button></div>';
  el.innerHTML=h;
};
function rerun(){window.LC_ai.apply(null,last)}
function onClick(e){
  var b=e.target.closest('button');if(!b)return;
  var c=b.closest('[data-slot]');if(!c)return;
  var n=+c.getAttribute('data-slot'),call=last[2],A=last[3];
  function say(t){var p=c.querySelector('[data-aks]');if(p)p.textContent=t}
  function q(s){return c.querySelector(s)}
  if(b.hasAttribute('data-akadd')){c.classList.remove('ak-empty');c.innerHTML=form(n);var k=q('[data-akkey]');if(k)k.focus();return}
  if(b.hasAttribute('data-akcancel')){rerun();return}
  if(b.hasAttribute('data-akmore')){var mb=q('[data-akmorebox]');if(mb)mb.hidden=!mb.hidden;return}
  if(b.hasAttribute('data-akpaste')){if(navigator.clipboard&&navigator.clipboard.readText)navigator.clipboard.readText().then(function(t){q('[data-akkey]').value=(t||'').trim()}).catch(function(){say('Paste is blocked. Press and hold the field, then choose Paste.')});else say('Press and hold the field, then choose Paste.');return}
  if(b.hasAttribute('data-aksave')){
    say('Checking the key...');b.disabled=true;
    call({action:'save',account_id:A.id,slot:n,key:val(c,'[data-akkey]'),model:'',provider:val(c,'[data-akprov]'),base_url:val(c,'[data-akurl]')}).then(function(r){
      if(r&&r.ok){rerun();return}
      b.disabled=false;var d=(r&&r.detail)||'Could not save.';say(d);
      if(/provider|company|custom address/i.test(d)){var co=q('[data-akco]');if(co)co.hidden=false;say('Please choose the company, then tap Save key again.')}
    });return}
  if(b.hasAttribute('data-aktest')){say('Testing...');call({action:'test',account_id:A.id,slot:n}).then(function(r){say(r&&r.ok?'Working.':(r&&r.detail)||'Not working.')});return}
  if(b.hasAttribute('data-aksetm')){call({action:'setmodel',account_id:A.id,slot:n,model:q('[data-akmodel]').value}).then(function(r){say(r&&r.ok?'Model saved.':(r&&r.detail)||'Could not save.')});return}
  if(b.hasAttribute('data-akbrowse')){say('Loading models...');call({action:'models',account_id:A.id,slot:n}).then(function(r){
    if(!r||!r.ok){say((r&&r.detail)||'Could not load models.');return}
    say(r.models.length?'':'This provider did not list any models. Type a model name.');
    q('[data-akpicker]').innerHTML=r.models.length?'<select data-akmods aria-label="Models"><option value="">Choose a model</option>'+r.models.map(function(m){return '<option value="'+esc(m)+'">'+esc(m)+'</option>'}).join('')+'</select>':''});return}
  if(b.hasAttribute('data-akdel')){if(confirm('Delete the key in slot '+n+'?'))call({action:'clear',account_id:A.id,slot:n}).then(rerun);return}
}
function onChange(e){
  var t=e.target,c=t.closest('[data-slot]');if(!c)return;
  var n=+c.getAttribute('data-slot'),call=last[2],A=last[3];
  if(t.hasAttribute('data-aken'))call({action:'toggle',account_id:A.id,slot:n,enabled:t.checked}).then(rerun);
  else if(t.hasAttribute('data-akprov')){var u=c.querySelector('[data-akurl]');if(u)u.hidden=t.value!=='custom'}
  else if(t.hasAttribute('data-akmods')&&t.value){c.querySelector('[data-akmodel]').value=t.value;call({action:'setmodel',account_id:A.id,slot:n,model:t.value}).then(function(r){var p=c.querySelector('[data-aks]');if(p)p.textContent=r&&r.ok?'Model saved.':(r&&r.detail)||'Could not save.'})}
}
})();
