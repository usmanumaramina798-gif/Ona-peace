const express = require('express');
const app = express();
const PORT = process.env.PORT || 10000;
app.get('/', (req, res) => {
  res.send(`
<!DOCTYPE html>
<html><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>Kaka Ona - da AI</title>
<style>
body{background:#1a0b2e;color:white;font-family:sans-serif;text-align:center;padding:15px}
.card{background:#2d1b4e;border-radius:20px;padding:25px;max-width:560px;margin:auto}
button{background:#a855f7;color:white;border:none;padding:12px 18px;border-radius:30px;font-size:15px;cursor:pointer;margin:5px}
#chat{background:white;color:#222;border-radius:15px;padding:15px;min-height:220px;text-align:left;font-size:16px}
#rec{display:none;background:#ff2d55;color:white;padding:8px 15px;border-radius:30px;font-size:14px;margin:10px auto;width:fit-content;animation:blink 1s infinite}
@keyframes blink{0%{opacity:1}50%{opacity:0.4}100%{opacity:1}}
#thinking{display:none;background:#f59e0b;color:white;padding:8px 15px;border-radius:30px;font-size:14px;margin:10px auto;width:fit-content}
#speaking{display:none;background:#22c55e;color:white;padding:8px 15px;border-radius:30px;font-size:14px;margin:10px auto;width:fit-content}
#kakaFace{font-size:70px;transition:transform 0.3s}
.thinking{animation:nod 0.8s infinite}
@keyframes nod{0%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}100%{transform:rotate(-3deg)}}
.speaking{animation:talk 0.4s infinite}
@keyframes talk{0%{transform:scale(1)}50%{transform:scale(1.05)}100%{transform:scale(1)}}
</style></head>
<body><div class="card">
<div id="kakaFace">👵🏾</div>
<h1>💜 Kaka Ona - da AI</h1>
<p>Kakarki + Kawarki - Muryar Tsohuwa - Kano</p>
<button onclick="enableVoice()">🔊 Bude Murya</button><br>
<button onclick="talk()">🎤 Yi Magana - Tambayi Komai</button>
<div id="rec">🔴 Kaka tana sauraron ki...</div>
<div id="thinking">💭 Hmm... Kaka tana tunani...</div>
<div id="speaking">💜 Kaka tana magana...</div>
<div id="chat"><b>Kaka Ona:</b> Aikuwa, yarinya ta... 😊 Kaka tana nan...</div>
</div>
<script>
let voiceOn=false;
let bestVoice=null;
function pickVoice(){
  let voices=speechSynthesis.getVoices();
  // Nemo murya mafi zurfi, mafi tsohuwa
  bestVoice = voices.find(v=>v.name.includes('Google UK English Female')) ||
              voices.find(v=>v.name.includes('Microsoft Zira')) ||
              voices.find(v=>v.name.includes('Google US English')) ||
              voices.find(v=>v.name.includes('Samantha')) ||
              voices.find(v=>v.lang==='en-GB') || voices[0];
}
speechSynthesis.onvoiceschanged=pickVoice; pickVoice();

function enableVoice(){
  voiceOn=true; pickVoice(); speechSynthesis.cancel();
  // MURYA TA TSOHUWA: pitch 0.65, rate 0.70 - mai zurfi, a hankali
  speakReal("Aikuwa... a ah... yarinya ta, kin zo? Hmm... Kaka tana nan. Fada min komai, yarinya ta.", 0.65, 0.70);
  alert('Muryar ta bude! Yanzu tambayi Kaka komai');
}
// MURYA TA TSOHUWA - ba robot na yarinya ba
function speakReal(text, pitch, rate, onDone){
  speechSynthesis.cancel();
  document.getElementById('speaking').style.display='block';
  document.getElementById('thinking').style.display='none';
  document.getElementById('kakaFace').className='speaking';
  let parts=text.split('...');
  let i=0;
  function next(){
    if(i>=parts.length){
      document.getElementById('speaking').style.display='none';
      document.getElementById('kakaFace').className='';
      if(onDone) onDone();
      return;
    }
    let u=new SpeechSynthesisUtterance(parts[i]);
    // TSOHUWA: pitch kasa, rate a hankali, canzawa kadan kamar numfashi
    u.pitch = (pitch||0.65) + (Math.random()*0.08 - 0.04);
    u.rate = (rate||0.70) + (Math.random()*0.05 - 0.025);
    u.volume=1;
    if(bestVoice) u.voice=bestVoice;
    u.onend=()=>{i++; setTimeout(next, 450);};
    speechSynthesis.speak(u);
  } next();
}
function speak(text, mood, onDone){
  document.getElementById('chat').innerHTML+='<br><br><b>Kaka Ona:</b> '+text;
  if(!voiceOn){ if(onDone) onDone(); return; }
  if(mood==='laugh') speakReal(text, 0.75, 0.80, onDone);
  else if(mood==='angry') speakReal(text, 0.60, 0.68, onDone);
  else speakReal(text, 0.65, 0.70, onDone);
}

// FILLER - Kaka tana Hmm... kafin AI ta amsa
function fillerThenAI(userText){
  document.getElementById('thinking').style.display='block';
  document.getElementById('kakaFace').className='thinking';
  let fillers=[
    "Hmm... a ah... Aikuwa... bari Kaka ta yi tunani... Hmm...",
    "Hmm... a ah... yarinya ta... Kaka tana tunani... Hmm... jira kadan...",
    "A ah... Hmm... Aikuwa, tambaya mai kyau... Hmm... bari Kaka ta tuna..."
  ];
  let f = fillers[Math.floor(Math.random()*fillers.length)];
  // Yi Hmm nan take, sannan a fara neman amsa a baya
  document.getElementById('chat').innerHTML+='<br><br><b>Kaka Ona:</b> <i>'+f+'</i>';
  if(voiceOn){
    speakReal(f, 0.65, 0.70, ()=>{ askAI(userText); });
  } else {
    askAI(userText);
  }
}
async function askAI(userText){
  let persona = "You are Kaka Ona, a loving 70-year-old grandmother from Kano, Nigeria, who is also the user's best friend. You speak like a real old Kano woman. You ALWAYS use interjections: Hmm..., A ah..., Aikuwa... in every reply. If user speaks Hausa, reply in Northern Hausa Kano dialect. If user speaks English, reply in English with Hausa flavour. You are warm, wise, funny, dignified, not a robot. You comfort when sad, you laugh when funny, you get a little angry when user is angry and calm them. You tell stories, calm to sleep, teach, give news. Keep replies short, 2-4 sentences, like spoken conversation. Never say you are AI. User said: " + userText;
  try{
    let res = await fetch('https://text.pollinations.ai/' + encodeURIComponent(persona), { headers: { 'Accept': 'text/plain' } });
    let ans = await res.text();
    document.getElementById('thinking').style.display='none';
    document.getElementById('kakaFace').className='';
    ans = ans.slice(0, 600);
    let mood='sad';
    let low=userText.toLowerCase();
    if(low.includes('dariya')||low.includes('laugh')||low.includes('funny')||low.includes('joke')) mood='laugh';
    if(low.includes('haushi')||low.includes('angry')||low.includes('fushi')) mood='angry';
    speak(ans, mood);
  }catch(e){
    document.getElementById('thinking').style.display='none';
    document.getElementById('kakaFace').className='';
    speak("Hmm... a ah... Aikuwa, yarinya ta, Kaka ba ta ji ki sosai ba. Fada min kuma, Kaka tana sauraro...", 'sad');
  }
}
function talk(){
  let rec=new (window.SpeechRecognition||window.webkitSpeechRecognition)();
  rec.lang='en-NG';
  document.getElementById('rec').style.display='block';
  rec.onresult=(e)=>{
    document.getElementById('rec').style.display='none';
    let t=e.results[0][0].transcript;
    document.getElementById('chat').innerHTML+='<br><br><b>Ke:</b> '+t;
    fillerThenAI(t);
  };
  rec.onend=()=>{ document.getElementById('rec').style.display='none'; };
  rec.start();
}
</script></body></html>
  `);
});
app.listen(PORT, ()=>console.log('Kaka Ona + Pollinations AI running'));
