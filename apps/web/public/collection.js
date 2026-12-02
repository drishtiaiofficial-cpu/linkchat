(function(){
'use strict';
var L=['Hey {name}, here\'s the link you asked for 👉 {link}','Thanks for commenting, {name}! Here you go: {link} 😊','Hi {name}! As promised, the link is right here {link}','{name}, here\'s everything you need 🙌 {link}','Appreciate you, {name}! Grab it here: {link}','Hey {name}, got your comment! Here\'s the link: {link} ✨','Here you go {name} 👇 {link}','Hi {name}, thanks for your interest! Here it is: {link}','Sent just for you, {name}: {link} 💛','Hey {name}! You can find it here: {link} 🙂','Thanks {name}! Tap this to open it: {link}','Hello {name}, here\'s the link as requested {link} 🎉'];
var P=['Check your DMs! 📩','Just sent you a DM 😊','Sent! Please check your inbox 📥','Done! Have a look at your DMs 🙌','Link is in your DMs 💌','Check your messages, I just sent it ✅','DM sent! Take a look 👀','You\'ve got a message from me 📩'];
function pick(a,n){var b=a.slice(),o=[];while(o.length<n&&b.length)o.push(b.splice(Math.floor(Math.random()*b.length),1)[0]);return o}
window.LC_fill=function(){return {variants:pick(L,5).join('\n'),reply_variants:pick(P,5).join('\n')}};
})();
