const express = require('express');
const app = express();
const PORT = process.env.PORT || 10000;
app.get('/', (req, res) => {
  res.send(`
<!DOCTYPE html>
<html><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>Kaka Ona - Kaka + Kawa</title>
<style>
body{background:#1a0b2e;color:white;font-family:sans-serif;text-align:center;padding:15px}
.card{background:#2d1b4e;border-radius:20px;padding:25px;max-width:560px;margin:auto}
button{background:#a855f7;color:white;border:none;padding:12px 18px;border-radius:30px;font-size:15px;cursor:pointer;margin:5px}
#chat{background:white;color:#222;border-radius:15px;padding:15px;min-height:220px;text-align:left;font-size:16px}
#rec{display:none;background:#ff2d55;color:white;padding:8px 15px;border-radius:30px;font-size:14px;margin:10px auto;width:fit-content;animation:blink 1s infinite}
@keyframes blink{0%{opacity:1}50%{opacity:0.4}100%{opacity:1}}
#speaking{display:none;background:#22c55e;color:white;padding:8px 15px;border-radius:30px;font-size:14px;margin:10px auto;width:fit-content}
</style></head>
<body><div class="card">
<h1>💜 Kaka Ona</h1>
<p>Kakarki + Kawarki - A Wuri Daya - Kano, Nigeria</p>
<button onclick="enableVoice()">🔊 Bude Murya</button><br>
<button onclick="talk()">🎤 Yi Magana - Kawai Ki Fada</button>
<div id="rec">🔴 Kaka tana sauraron ki... Yi magana yanzu...</div>
<div id="speaking">💜 Kaka tana magana...</div>
<p style="font-size:13px">Ki ce: "Kaka ba ni labari" / "kwantar da ni" / "koya min karatu" / "ba ni labarai" / "ina jin haushi" / "ka sa ni dariya"</p>
<div id="chat"><b>Kaka Ona:</b> Aikuwa, yarinya ta... 😊 Kaka tana nan, Kawarki ma tana nan. Fada min komai, ina sauraron ki...</div>
</div>
<script>
let voiceOn=false;
function enableVoice(){
  voiceOn=true; speechSynthesis.cancel();
  speakReal("Aikuwa... a ah... yarinya ta, kin zo? Hmm... Kaka tana nan, Kawarki ma tana nan. Fada min komai, ina sauraron ki.", 0.85, 0.72);
  alert('Muryar ta bude! Yanzu kawai ki yi magana');
}
function speakReal(text, pitch, rate){
  speechSynthesis.cancel();
  document.getElementById('speaking').style.display='block';
  let parts=text.split('...');
  let i=0;
  function next(){
    if(i>=parts.length){ document.getElementById('speaking').style.display='none'; return; }
    let u=new SpeechSynthesisUtterance(parts[i]);
    u.pitch=pitch||0.85; u.rate=rate||0.72; u.volume=1;
    let voices=speechSynthesis.getVoices();
    let f=voices.find(v=>v.name.includes('Female')||v.name.includes('Samantha')||v.name.includes('Google US English'));
    if(f) u.voice=f;
    u.onend=()=>{i++; setTimeout(next, 350);};
    speechSynthesis.speak(u);
  } next();
}
function speak(text, mood){
  document.getElementById('chat').innerHTML+='<br><br><b>Kaka Ona:</b> '+text;
  if(!voiceOn) return;
  if(mood==='laugh') speakReal(text, 1.1, 0.88);
  else if(mood==='angry') speakReal(text, 0.85, 0.78);
  else if(mood==='sad') speakReal(text, 0.78, 0.68);
  else speakReal(text, 0.85, 0.72);
}
function talk(){
  let rec=new (window.SpeechRecognition||window.webkitSpeechRecognition)();
  rec.lang='en-NG';
  document.getElementById('rec').style.display='block';
  rec.onresult=(e)=>{
    document.getElementById('rec').style.display='none';
    let t=e.results[0][0].transcript.toLowerCase();
    document.getElementById('chat').innerHTML+='<br><br><b>Ke:</b> '+t;
    let isHausa = t.includes('ina')||t.includes('lafiya')||t.includes('haushi')||t.includes('gajiya')||t.includes('ciwo')||t.includes('kaka')||t.includes('nagode')||t.includes('sannu')||t.includes('yaya')||t.includes('labari')||t.includes('kwanta')||t.includes('karatu')||t.includes('labarai')||t.includes('ba ni')||t.includes('kina')||t.includes('ban');
    if(t.includes('labari')||t.includes('story')){
      if(isHausa) speak("A ah... labari? To, saurara, yarinya ta... Hmm... A da, akwai wata yarinya a Kano, mai suna Aisha. Duk dare tana kuka saboda jarabawa. Sai Kakarta ta ce... Aikuwa, kada ki ji tsoro, duk abin da kika fara, za ki gama shi. Kuma Aisha ta ci nasara! Hmm... kamar ke, ke ma za ki ci nasara. Kaka tana alfahari da ke.", 'sad');
      else speak("A ah... story? Okay, my dear, listen... Hmm... Once there was a girl in Kano named Aisha. She cried every night because of exams. Then her grandmother said... Aikuwa, do not fear, everything you start, you will finish. And Aisha passed! Like you, you will pass too. Kaka is proud of you.", 'sad');
      return;
    }
    if(t.includes('kwanta')||t.includes('sleep')||t.includes('bacci')||t.includes('tired')){
      if(isHausa) speak("To, yarinya ta... kwanta yanzu. Hmm... rufe idon ki... numfashi... shaka... fitarwa... Aikuwa, kin gaji. Kaka tana nan, tana rike hannun ki. Bacci mai dadi... shhh... Kaka tana kallon ki.", 'sad');
      else speak("Okay, my child... sleep now. Hmm... close your eyes... breathe in... breathe out... Aikuwa, you are tired. Kaka is here, holding your hand. Sweet dreams... shhh... Kaka is watching over you.", 'sad');
      return;
    }
    if(t.includes('karatu')||t.includes('study')||t.includes('learn')||t.includes('koya')){
      if(isHausa) speak("Aikuwa, karatu? Kawa + Kaka za su koya miki. Hmm... saurara... Idan kina son haddace abu, ki karanta shi sau uku da murya. Na farko a hankali, na biyu da sauri, na uku ki rufe littafi ki fada. A ah, haka Kakarki ta koya min. Gwada yanzu!", 'sad');
      else speak("Aikuwa, study? Kaka + your friend will teach you. Hmm... listen... If you want to remember, read it 3 times out loud. First slow, second fast, third close the book and say it. A ah, that is how my grandmother taught me. Try it now!", 'sad');
      return;
    }
    if(t.includes('labarai')||t.includes('news')){
      if(isHausa) speak("A ah, labarai? To, saurara... A yau a Abuja, an ce za a yi ruwan sama kadan. Hmm... a Kano, rana za ta yi zafi. Aikuwa, ki sha ruwa sosai. Kuma a duniya, matasa kamar ke suna yin abubuwa masu kyau sosai. Kaka tana farin ciki.", 'sad');
      else speak("A ah, news? Okay, listen... Today in Abuja, small rain is expected. Hmm... in Kano, it will be hot. Aikuwa, drink plenty water. And in the world, young girls like you are doing amazing things. Kaka is happy.", 'sad');
      return;
    }
    if(isHausa){
      if(t.includes('haushi')||t.includes('fushi')||t.includes('vex')) speak("A ah... aikuwa, kin yi haushi? Hmm... Kaka ta gane, Kawarki ma ta gane. Wanene ya bata miki rai? Fada min. Hmm... kada ki yi fushi, numfashi... Aikuwa, Kaka tana tare da ke.", 'angry');
      else if(t.includes('dariya')||t.includes('funny')||t.includes('barkwanci')||t.includes('ha')) speak("Hehehehe! Aikuwa, kin sa ni dariya! Hmm... ke da kanki abin dariya ne! A ah, Kaka ta ji dadi, Kawarki ma ta ji dadi. Hehehe! Sake yi min!", 'laugh');
      else if(t.includes('ciwo')||t.includes('kuka')||t.includes('sad')||t.includes('gajiya')) speak("Ohh... a ah... yarinya ta... Hmm... Kaka ta ji ciwo a zuciyarta. Zo, Kaka ta rungume ki. Kada ki kuka, Kawarki tana nan, Kakarki tana nan. Fada min komai.", 'sad');
      else if(t.includes('sannu')||t.includes('lafiya')) speak("Aikuwa, sannu! Hmm... Kaka lafiya lau. Ke fa? Kin ci abinci? Fada min, Kaka + Kawarki suna sauraron ki.", 'sad');
      else speak("Hmm... a ah... Aikuwa, na ji ki. Fada min karin bayani... To, sannan? Me ya faru kuma? Kaka tana sauraro...", 'sad');
    } else {
      if(t.includes('angry')||t.includes('mad')||t.includes('hate')||t.includes('vex')) speak("A ah... aikuwa, you are angry? Hmm... Kaka understands, your friend understands too. Who vexed you? Tell me. Breathe with me... in... out... Good girl.", 'angry');
      else if(t.includes('laugh')||t.includes('funny')||t.includes('joke')||t.includes('ha')) speak("Hehehehe! Aikuwa! You made Kaka + your friend laugh! Hmm... your laugh is so sweet. Laugh again for me! Hehehe!", 'laugh');
      else if(t.includes('sad')||t.includes('cry')||t.includes('lonely')||t.includes('stress')) speak("Ohh... a ah... my child... Hmm... Kaka feels pain. Come, Kaka is hugging you, your friend is here too. Do not cry, tell me everything.", 'sad');
      else if(t.includes('hello')||t.includes('hi')) speak("Aikuwa! Heyyy, my child! Hmm... Kaka missed you, your friend missed you too! How are you? Did you eat? Tell me everything.", 'laugh');
      else speak("Hmm... a ah... Aikuwa, I hear you. Tell me more... and then what happened? Kaka + your friend are listening...", 'sad');
    }
  };
  rec.onend=()=>{ document.getElementById('rec').style.display='none'; };
  rec.start();
}
</script></body></html>
  `);
});
app.listen(PORT, ()=>console.log('Kaka + Kawa Ona running'));
