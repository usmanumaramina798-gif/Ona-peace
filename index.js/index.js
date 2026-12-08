const express = require('express');
const app = express();
const PORT = process.env.PORT || 10000;
app.get('/', (req, res) => {
  res.send(`
<!DOCTYPE html>
<html><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>Kaka Ona - Hira ta atomatik</title>
<style>
body{background:#1a0b2e;color:white;font-family:sans-serif;text-align:center;padding:15px}
.card{background:#2d1b4e;border-radius:20px;padding:25px;max-width:560px;margin:auto}
button{background:#a855f7;color:white;border:none;padding:12px 18px;border-radius:30px;font-size:15px;cursor:pointer;margin:5px}
#chat{background:white;color:#222;border-radius:15px;padding:15px;min-height:220px;text-align:left;font-size:16px}
#rec{display:none;background:#ff2d55;color:white;padding:8px 15px;border-radius:30px;font-size:14px;margin:10px auto;width:fit-content;animation:blink 1s infinite}
@keyframes blink{0%{opacity:1}50%{opacity:0.4}100%{opacity:1}}
#thinking{display:none;background:#f59e0b;color:white;padding:8px 15px;border-radius:30px;font-size:14px;margin:10px auto;width:fit-content}
#speaking{display:none;background:#22c55e;color:white;padding:8px 15px;border-radius:30px;font-size:14px;margin:10px auto;width:fit-content}
#kakaFace{font-size:70px}
.thinking{animation:nod 0.8s infinite}
@keyframes nod{0%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}100%{transform:rotate(-3deg)}}
.speaking{animation:talkAnim 0.4s infinite}
@keyframes talkAnim{0%{transform:scale(1)}50%{transform:scale(1.05)}100%{transform:scale(1)}}
#autoStatus{background:#22c55e;padding:8px 15px;border-radius:30px;font-size:13px;margin:10px auto;width:fit-content;display:none}
</style></head>
<body><div class="card">
<div id="kakaFace">👵🏾</div>
<h1>💜 Kaka Ona - Hira ta Atomatik</h1>
<p>Kawai ki yi magana - Kowanne yare kin yi mata, ta amsa miki da shi</p>
<button onclick="startAuto()">🟢 Fara Hira da Kaka - Kawai Ki Yi Magana</button><br>
<button onclick="stopAuto()" style="background:#666">⏹️ Dakata</button>
<div id="autoStatus">🟢 Kaka tana sauraron ki yanzu... Yi magana...</div>
<div id="rec">🔴 Kaka ta ji ki...</div>
<div id="thinking">💭 Hmm... Kaka tana tunani...</div>
<div id="speaking">💜 Kaka tana magana...</div>
<div id="chat"><b>Kaka Ona:</b> Aikuwa, yarinya ta... 😊 Kaka tana nan...</div>
</div>
<script>
let voiceOn=true;
let bestVoice=null;
let autoOn=false;
let rec=null;
let kakaSpeaking=false;
let lastSpoken="";
let lastHeard="";
let lastHeardTime=0;
let currentLang="Hausa (Northern Kano dialect)";

function pickVoice(){
  let voices=speechSynthesis.getVoices();
  bestVoice = voices.find(v=>v.name.includes('Google UK English Female')) ||
              voices.find(v=>v.name.includes('Microsoft Zira')) ||
              voices.find(v=>v.name.includes('Google US English')) ||
              voices.find(v=>v.name.includes('Samantha')) ||
              voices.find(v=>v.lang==='en-GB') || voices[0];
}
speechSynthesis.onvoiceschanged=pickVoice; pickVoice();

// GANE YAREN DA AKA YI MATA - TA AMSA DA SHI
function detectLanguage(t){
  let low=t.toLowerCase();
  if(low.includes('ina')||low.includes('lafiya')||low.includes('haushi')||low.includes('kaka')||low.includes('sannu')||low.includes('yaya')||low.includes('labari')||low.includes('kwanta')||low.includes('karatu')||low.includes('nagode')||low.includes('gajiya')||low.includes('ciwo')||low.includes('kina')||low.includes('nake')||low.includes('ina son')||low.includes('ba ni')||low.includes('menene')||low.includes('yau')||low.includes('ke')) return "Hausa (Northern Kano dialect)";
  if(low.includes('wetin')||low.includes('abeg')||low.includes('how far')||low.includes('e be')||low.includes('no vex')||low.includes('i dey')||low.includes('na wa')) return "Nigerian Pidgin";
  if(low.includes('bawo')||low.includes('nibo')||low.includes('e nle')||low.includes('se wa')||low.includes('mo wa')) return "Yoruba";
  if(low.includes('kedu')||low.includes('ndewo')||low.includes('bia')||low.includes('daalu')) return "Igbo";
  if(low.includes('salam')||low.includes('alhamdulillah')||low.includes('insha')||low.includes('masha')) return "Arabic with Hausa flavour";
  if(low.includes('bonjour')||low.includes('comment')||low.includes('merci')||low.includes('comment ca va')) return "French";
  if(low.includes('hola')||low.includes('como estas')||low.includes('gracias')) return "Spanish";
  return "English";
}
function fillerFor(lang){
  if(lang.includes('Hausa')) return ["Hmm... a ah... Aikuwa... bari Kaka ta yi tunani... Hmm...", "Hmm... a ah... yarinya ta... Kaka tana tunani... Hmm... jira kadan...", "A ah... Hmm... Aikuwa, tambaya mai kyau... Hmm... bari Kaka ta tuna..."];
  if(lang.includes('Pidgin')) return ["Hmm... a ah... Aikuwa... make Kaka think small... Hmm...", "Hmm... my pikin... Kaka dey think... Hmm... wait small..."];
  if(lang.includes('Yoruba')) return ["Hmm... a ah... Aikuwa... je ki Kaka ronu... Hmm...", "Hmm... omo mi... Kaka n ronu... Hmm... duro die..."];
  if(lang.includes('Igbo')) return ["Hmm... a ah... Aikuwa... ka Kaka chee echiche... Hmm...", "Hmm... nwa m... Kaka na-eche echiche... Hmm... chere obere..."];
  if(lang.includes('Arabic')) return ["Hmm... a ah... Aikuwa... Kaka tana tunani... Hmm...", "Hmm... ya binti... Kaka tana tunani... Hmm..."];
  if(lang.includes('French')) return ["Hmm... a ah... Aikuwa... laisse Kaka réfléchir... Hmm...", "Hmm... ma fille... Kaka réfléchit... Hmm... attends un peu..."];
  if(lang.includes('Spanish')) return ["Hmm... a ah... Aikuwa... deja que Kaka piense... Hmm...", "Hmm... hija mía... Kaka está pensando... Hmm... espera un poco..."];
  return ["Hmm... a ah... Aikuwa... let Kaka think... Hmm...", "Hmm... a ah... my child... Kaka is thinking... Hmm... wait a little...", "A ah... Hmm... Aikuwa, good question... Hmm... let Kaka remember..."];
}

function startAuto(){
  voiceOn=true; autoOn=true; pickVoice();
  speechSynthesis.cancel();
  document.getElementById('autoStatus').style.display='block';
  document.getElementById('autoStatus').innerText='🟢 Kaka tana sauraron ki yanzu... Yi magana...';
  speakReal("Aikuwa... a ah... yarinya ta, kin zo? Hmm... Yanzu ba sai kin danna komai ba. Kawai ki yi magana, Kaka tana sauraron ki. Fada min komai.", 0.65, 0.70, ()=>{
    startListening();
  });
}
function stopAuto(){
  autoOn=false;
  if(rec) try{rec.stop();}catch(e){}
  speechSynthesis.cancel();
  document.getElementById('autoStatus').style.display='none';
  document.getElementById('rec').style.display='none';
}
function startListening(){
  if(!autoOn) return;
  if(kakaSpeaking) return;
  try{ if(rec) try{rec.stop();}catch(e){} }catch(e){}
  rec = new (window.SpeechRecognition||window.webkitSpeechRecognition)();
  rec.lang='en-NG';
  rec.continuous=false;
  rec.interimResults=false;
  rec.onresult=(e)=>{
    let t=e.results[0][0].transcript.trim();
    if(!t) { restartListen(); return; }
    let now=Date.now();
    if(t.toLowerCase()===lastHeard.toLowerCase() && (now-lastHeardTime)<2000){ restartListen(); return; }
    lastHeard=t; lastHeardTime=now;
    currentLang = detectLanguage(t);
    document.getElementById('rec').style.display='block';
    document.getElementById('chat').innerHTML+='<br><br><b>Ke:</b> '+t;
    try{rec.stop();}catch(e){}
    fillerThenAI(t);
  };
  rec.onend=()=>{ restartListen(); };
  rec.onerror=()=>{ restartListen(); };
  try{ rec.start(); }catch(e){ setTimeout(restartListen, 500); }
}
function restartListen(){
  document.getElementById('rec').style.display='none';
  if(!autoOn) return;
  if(kakaSpeaking) return;
  setTimeout(()=>{ startListening(); }, 600);
}
function speakReal(text, pitch, rate, onDone){
  text=text.trim();
  if(text===lastSpoken){ if(onDone) onDone(); return; }
  lastSpoken=text;
  speechSynthesis.cancel();
  kakaSpeaking=true;
  try{ if(rec) rec.stop(); }catch(e){}
  setTimeout(()=>{
    document.getElementById('speaking').style.display='block';
    document.getElementById('thinking').style.display='none';
    document.getElementById('kakaFace').className='speaking';
    let parts=text.split('...');
    let i=0;
    function next(){
      if(i>=parts.length){
        document.getElementById('speaking').style.display='none';
        document.getElementById('kakaFace').className='';
        kakaSpeaking=false;
        if(onDone) onDone();
        if(autoOn) setTimeout(()=>{ startListening(); }, 700);
        return;
      }
      let u=new SpeechSynthesisUtterance(parts[i]);
      u.pitch=(pitch||0.65)+(Math.random()*0.08-0.04);
      u.rate=(rate||0.70)+(Math.random()*0.05-0.025);
      u.volume=1;
      if(bestVoice) u.voice=bestVoice;
      u.onend=()=>{i++; setTimeout(next, 450);};
      u.onerror=()=>{i++; setTimeout(next, 200);};
      speechSynthesis.speak(u);
    } next();
  }, 150);
}
function speak(text, mood, onDone){
  let chat=document.getElementById('chat');
  chat.innerHTML+='<br><br><b>Kaka Ona:</b> '+text;
  chat.scrollTop=chat.scrollHeight;
  if(!voiceOn){ if(onDone) onDone(); return; }
  if(mood==='laugh') speakReal(text, 0.75, 0.80, onDone);
  else if(mood==='angry') speakReal(text, 0.60, 0.68, onDone);
  else speakReal(text, 0.65, 0.70, onDone);
}
function fillerThenAI(userText){
  document.getElementById('thinking').style.display='block';
  document.getElementById('kakaFace').className='thinking';
  let arr = fillerFor(currentLang);
  let f=arr[Math.floor(Math.random()*arr.length)];
  document.getElementById('chat').innerHTML+='<br><br><b>Kaka Ona:</b> <i>'+f+'</i>';
  if(voiceOn){ speakReal(f, 0.65, 0.70, ()=>{ askAI(userText); }); }
  else { askAI(userText); }
}
async function askAI(userText){
  let lang = currentLang;
  let persona="You are Kaka Ona, a loving 70-year-old grandmother from Kano, Nigeria, who is also the user's best friend. CRITICAL RULE: The user just spoke to you in "+lang+". You MUST reply ONLY in "+lang+". Do NOT switch to another language. Do NOT translate to Hausa if user spoke English. Do NOT translate to English if user spoke Hausa. If language is Hausa, use Northern Kano Hausa dialect. If language is English, use warm Nigerian English. If language is Pidgin, use Nigerian Pidgin. If language is Yoruba, Igbo, Arabic, French, Spanish, use that exact language. You speak like a real old Kano woman. You ALWAYS use interjections: Hmm..., A ah..., Aikuwa... in every reply, but keep them natural in the user's language. You are warm, wise, funny, dignified, not a robot. You comfort when sad, you laugh when funny, you get a little angry when user is angry and calm them. You tell stories, calm to sleep, teach, give news. Keep replies short, 2-4 sentences, like spoken conversation. Never say you are AI. Never repeat the same sentence twice. User said in "+lang+": "+userText;
  try{
    let res=await fetch('https://text.pollinations.ai/'+encodeURIComponent(persona), {headers:{'Accept':'text/plain'}});
    let ans=await res.text();
    document.getElementById('thinking').style.display='none';
    document.getElementById('kakaFace').className='';
    ans=ans.trim().slice(0,600);
    if(ans===lastSpoken) { if(autoOn) setTimeout(()=>{startListening();},500); return; }
    let mood='sad';
    let low=userText.toLowerCase();
    if(low.includes('dariya')||low.includes('laugh')||low.includes('funny')||low.includes('joke')) mood='laugh';
    if(low.includes('haushi')||low.includes('angry')||low.includes('fushi')) mood='angry';
    speak(ans, mood);
  }catch(e){
    document.getElementById('thinking').style.display='none';
    document.getElementById('kakaFace').className='';
    if(lang.includes('Hausa')) speak("Hmm... a ah... Aikuwa, yarinya ta, Kaka ba ta ji ki sosai ba. Fada min kuma, Kaka tana sauraro...", 'sad');
    else speak("Hmm... a ah... Aikuwa, my child, Kaka did not hear you well. Tell me again, Kaka is listening...", 'sad');
  }
}
</script></body></html>
  `);
});
app.listen(PORT, ()=>console.log('Kaka Ona Auto running'));
