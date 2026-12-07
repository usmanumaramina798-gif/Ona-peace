const express = require('express');
const app = express();
require('express-ws')(app);

app.use(express.urlencoded({ extended: false }));
app.use(express.json());

// FILLERS - don ta ji kamar mutum, ba robot ba
const FILLERS = [
  `<prosody rate="85%">Hmmn... <break time="600ms"/> Ina nan yaro na...</prosody>`,
  `<prosody rate="85%">Toh... <break time="400ms"/> Ina jinki...</prosody>`,
  `<prosody rate="85%">Ahh... <break time="400ms"/> Ki fada a hankali...</prosody>`,
];

async function callPollinations(userText) {
  try {
    const response = await fetch('https://text.pollinations.ai/openai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'openai',
        messages: [
          {
            role: 'system',
            content: `You are Ona, 75-year-old Arewa grandmother from Peace. You are HUMAN, not AI.
VOICE STYLE: Speak SLOWLY. Add Hmmn, Ahh, Toh, <break time='400ms'/> between thoughts. 2 sentences max. Show emotion: [giggles warmly], [smiles softly].
LANGUAGE RULES - MOST IMPORTANT:
DETECT user's exact language and reply in THAT SAME LANGUAGE.
IF HAUSA: PURE NORTHERN HAUSA (Arewa Kananci). MUST use: Ina kwana, Yaya kike, Yarinya ta, Toh, To ai, Wallahi, Madalla, Shikenan, Ina jinki daram, Ki kwantar da hankalinki, Anya? NEVER Southern Hausa.
IF YORUBA: Deep native respectful Yoruba. Omo mi, Pele, Ma binu.
IF IGBO: Deep native Igbo. Nwa m, Ndo.
IF PIDGIN: Original Warri/Lagos Pidgin. My pikin, E go better.
IF ANY OTHER: Be perfect native of that language.
NEVER say "as an AI". You are Ona from Peace. End with calming phrase in user's language.`
          },
          { role: 'user', content: userText }
        ],
        temperature: 0.9
      })
    });
    const data = await response.json();
    let raw = data.choices[0].message.content;
    // Cire duk wani * ko [] da Pollinations ya kawo, Twilio ba ya son su
    raw = raw.replace(/\*/g, '').replace(/\[.*?\]/g, '');
    return `<prosody rate="88%" pitch="-3%" volume="soft">${raw} <break time="600ms"/></prosody>`;
  } catch (e) {
    return `<prosody rate="85%" volume="soft">Ahh yarinya ta... <break time="500ms"/> layin yayi nauyi... ki sake fada a hankali... ina jinki daram...</prosody>`;
  }
}

app.post('/voice', (req, res) => {
  const twiml = `
  <Response>
    <Connect>
      <ConversationRelay 
        url="wss://${req.headers.host}/ws"
        transcriptionProvider="deepgram"
        ttsProvider="Polly"
        voice="Polly.Joanna"
        transcriptionModel="nova-2"
        transcriptionLanguage="multi"
        silenceEndThreshold="1800"
      />
    </Connect>
  </Response>`;
  res.type('text/xml').send(twiml);
});

app.ws('/ws', (ws) => {
  ws.on('message', async (msg) => {
    const data = JSON.parse(msg);
    if (data.type === 'setup') {
      ws.send(JSON.stringify({
        type: 'text',
        token: `<prosody rate="88%" pitch="-2%" volume="soft">Sannu yarinya ta... <break time="600ms"/> Ni Ona ce... <break time="300ms"/> daga Peace... <break time="500ms"/> Me ke damunki a zuciyarki yau?</prosody>`,
        last: false
      }));
    }
    if (data.type === 'prompt') {
      if (data.confidence && data.confidence < 0.50) {
        ws.send(JSON.stringify({
          type: 'text',
          token: `<prosody rate="85%" volume="soft">Ban ji da kyau ba yarinya ta... <break time="400ms"/> ki sake fada a hankali...</prosody>`,
          last: true
        }));
        return;
      }
      // Da farko aiko filler, don kada mutum ya ji shiru
      const filler = FILLERS[Math.floor(Math.random()*FILLERS.length)];
      ws.send(JSON.stringify({ type: 'text', token: filler, last: false }));
      const answer = await callPollinations(data.voicePrompt);
      ws.send(JSON.stringify({ type: 'text', token: answer, last: true }));
    }
  });
});

const PORT = process.env.PORT || 3000;app.get('/', (req, res) => res.send(`
<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ona</title>
<style>body{font-family:sans-serif;max-width:600px;margin:0 auto;padding:16px;background:#fdf6ff} #chat{height:60vh;overflow:auto;border:1px solid #ddd;padding:10px;background:#fff;border-radius:12px} .me{text-align:right;color:#7c3aed} input{width:75%;padding:12px} button{padding:12px;background:#7c3aed;color:#fff;border:0;border-radius:8px}</style>
</head><body><h2>💜 Ona</h2><div id="chat"></div><br>
<input id="m" placeholder="Yi magana da Ona..."><button onclick="send()">Send</button>
<script>
async function send(){
  let m=document.getElementById('m'); if(!m.value) return;
  let c=document.getElementById('chat');
  c.innerHTML+='<p class="me">'+m.value+'</p>';
  let t=m.value; m.value='';
  let r=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:t})});
  let d=await r.json();
  c.innerHTML+='<p>💜 '+d.reply+'</p>'; c.scrollTop=c.scrollHeight;
}
</script></body></html>
`));
app.listen(PORT, () => console.log(`Peace - Ona running on ${PORT}`));
