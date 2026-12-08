const express = require('express');
const app = express();
const PORT = process.env.PORT || 10000;

app.get('/', (req, res) => {
  res.send(`
<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ona - Peace</title>
<style>
body{background:#1a0b2e;color:white;font-family:sans-serif;text-align:center;padding:20px}
.card{background:#2d1b4e;border-radius:20px;padding:30px;max-width:500px;margin:auto}
button{background:#a855f7;color:white;border:none;padding:15px 30px;border-radius:30px;font-size:18px;cursor:pointer;margin:10px}
#chat{background:white;color:black;border-radius:15px;padding:15px;min-height:150px;text-align:left;margin-top:20px}
</style>
</head>
<body>
<div class="card">
<h1>💜 Ona</h1>
<p>Your Peace Companion - Abuja, Nigeria</p>
<p><b>For: Students, Mothers, Everyone feeling stressed</b></p>
<button onclick="talk()">🎤 Talk to Ona</button>
<button onclick="speak('I am here. You are safe. Take a deep breath with me.')">💜 I feel stressed</button>
<div id="chat"><b>Ona:</b> Hello, I am Ona. I am here for you. Press Talk and tell me how you feel.</div>
<p style="font-size:12px">Powered by Twilio + Render | Built for Peace</p>
</div>
<script>
function speak(text){
  document.getElementById('chat').innerHTML += '<br><br><b>Ona:</b> ' + text;
  let u = new SpeechSynthesisUtterance(text);
  u.rate = 0.9; speechSynthesis.speak(u);
}
function talk(){
  let rec = new (window.SpeechRecognition || window.webkitSpeechRecognition)();
  rec.lang = 'en-NG';
  rec.onresult = (e) => {
    let t = e.results[0][0].transcript.toLowerCase();
    document.getElementById('chat').innerHTML += '<br><br><b>You:</b> ' + t;
    if(t.includes('stress') || t.includes('sad') || t.includes('tired')) speak('I hear you. It is okay to feel that way. Close your eyes. Breathe in... breathe out. You are doing your best, and that is enough.');
    else if(t.includes('hello') || t.includes('hi')) speak('Hello my dear! How are you feeling today? I am so happy to hear your voice.');
    else if(t.includes('exam') || t.includes('school')) speak('Exams can be scary, but you are smart and prepared. Take it one question at a time. I believe in you.');
    else speak('Thank you for sharing that with me. I am listening. Tell me more, how does your heart feel right now?');
  };
  rec.start();
}
</script>
</body>
</html>
  `);
});

app.listen(PORT, () => console.log('Ona Website running on ' + PORT));
