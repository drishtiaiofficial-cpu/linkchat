(function(){
'use strict';
var last=null,busy=0;
var PROV=[['','Detect automatically'],['gemini','Google Gemini'],['groq','Groq'],['xai','xAI Grok'],['openrouter','OpenRouter'],['openai','OpenAI'],['anthropic','Anthropic Claude'],['deepseek','DeepSeek'],['mistral','Mistral'],['together','Together'],['custom','Custom (OpenAI-style https address)']];
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function role(n){return n<=3?'Main':'Backup'}
function top(n,s,right){return '<div class="ak-top"><span class="ak-n">'+n+'</span><div class="ak-t"><b>Slot '+n+'</b><small>'+role(n)+(s?' &middot; '+esc(s.provider):'')+'</small></div>'+(right||'')+'</div>'}
function form(n){
  return top(n,null)+'<label class="ak-l">API key</label><div class="ak-r"><input data-akkey type="password" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Paste your API key"><button type="button" data-akpaste>Paste</button></div>'+
    '<label class="ak-l">Model <small>(optional)</small></label><input data-akmodel autocapitalize="none" spellcheck="false" placeholder="Leave empty to choose automatically">'+
    '<details class="ak-adv" data-akadv><summary>Advanced</summary><label class="ak-l">Company</label><select data-akprov>'+PROV.map(function(p){return '<option value="'+p[0]+'">'+p[1]+'</option>'}).join('')+'</select><label class="ak-l">Custom address</label><input data-akurl autocapitalize="none" spellcheck="false" placeholder="https://api.example.com/v1"></details>'+
    '<div class="ak-b"><button type="button" class="abtn" data-aksave>Save key</button><button type="button" class="abtn alt" data-akcancel>Cancel</button></div><p class="ak-s" data-aks role="status"></p>';
}
function filled(n,s){
  return top(n,s,'<label class="ak-sw"><span>'+(s.enabled?'ON':'OFF')+'</span><input type="checkbox" data-aken'+(s.enabled?' checked':'')+' aria-label="Turn slot '+n+' on or off"></label>')+
    '<div class="ak-key"><i class="ak-dot'+(s.enabled?' on':'')+'"></i><code>'+(s.last4?'&bull;&bull;&bull;&bull; '+esc(s.last4):'&bull;&bull;&bull;&bull;')+'</code><em>'+(s.enabled?'In use':'Off')+'</em></div>'+
    '<label class="ak-l">Model</label><div class="ak-r"><input data-akmodel autocapitalize="none" spellcheck="false" value="'+esc(s.model)+'" placeholder="Automatic"><button type="button" class="abtn alt" data-aksetm>Save</button></div>'+
    '<div data-akpicker></div>'+
    '<div class="ak-b3"><button type="button" class="abtn alt" data-akbrowse>Models</button><button type="button" class="abtn alt" data-aktest>Test</button><button type="button" class="abtn alt admDanger" data-akdel>Delete</button></div><p class="ak-s" data-aks role="status"></p>';
}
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
  var by={};r.slots.forEach(function(s){by[s.slot]=s});
  var on=r.slots.filter(function(x){return x.enabled}).length;
  var h=back+'<div class="n-hero"><h1>AI keys</h1><p>Optional. Add up to 5 keys from any provider. If one fails, the next one is used. Without keys, ready-made messages are used.</p></div>'+
    '<div class="card ak-sum"><div><b>'+on+' of 5 in use</b><small>Keys stay private and are never shown again. Your saved link is never written by AI.</small></div></div>';
  for(var i=1;i<=5;i++){var s=by[i];h+='<div class="card ak'+(s?'':' ak-empty')+'" data-slot="'+i+'">'+(s?filled(i,s):top(i,null)+'<button type="button" class="abtn ak-add" data-akadd>+ Add key</button>')+'</div>'}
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
  if(b.hasAttribute('data-akpaste')){if(navigator.clipboard&&navigator.clipboard.readText)navigator.clipboard.readText().then(function(t){q('[data-akkey]').value=(t||'').trim()}).catch(function(){say('Paste is blocked. Press and hold the field, then choose Paste.')});else say('Press and hold the field, then choose Paste.');return}
  if(b.hasAttribute('data-aksave')){
    say('Checking the key...');b.disabled=true;
    call({action:'save',account_id:A.id,slot:n,key:q('[data-akkey]').value,model:q('[data-akmodel]').value,provider:q('[data-akprov]').value,base_url:q('[data-akurl]').value}).then(function(r){
      if(r&&r.ok){rerun();return}
      b.disabled=false;var d=(r&&r.detail)||'Could not save.';say(d);
      if(/provider|company|custom address/i.test(d)){var adv=q('[data-akadv]');if(adv)adv.open=true;say('Please choose the company for this key under Advanced.')}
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
  else if(t.hasAttribute('data-akmods')&&t.value){c.querySelector('[data-akmodel]').value=t.value;call({action:'setmodel',account_id:A.id,slot:n,model:t.value}).then(function(r){var p=c.querySelector('[data-aks]');if(p)p.textContent=r&&r.ok?'Model saved.':(r&&r.detail)||'Could not save.'})}
}
})();
