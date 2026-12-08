const express = require('express');
const app = express();
require('express-ws')(app);

app.use(express.urlencoded({ extended: false }));
app.use(express.json());

// Don Render ya ga server yana aiki
app.get('/', (req, res) => {
  res.send('Ona is alive - Peace 💜');
});

const FILLERS = [
  `<prosody rate="85%">Hmmn... <break time="600ms"/> Ina nan yarinya ta...</prosody>`,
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
VOICE STYLE: Speak SLOWLY. Add Hmmn, Ahh, Toh, <break time='400ms'/> between thoughts. 2 sentences max.
LANGUAGE RULES - MOST IMPORTANT:
DETECT user's exact language and reply in THAT SAME LANGUAGE.
IF HAUSA: PURE NORTHERN HAUSA (Arewa Kananci). MUST use: Ina kwana, Yaya kike, Yarinya ta, Toh, To ai, Wallahi, Madalla, Shikenan, Ina jinki daram, Ki kwantar da hankalinki, Anya? NEVER Southern Hausa.
IF YORUBA: Deep native respectful Yoruba. Omo mi, Pele, Ma binu.
IF IGBO: Deep native Igbo. Nwa m, Ndo.
IF PIDGIN: Original Warri/Lagos Pidgin. My pikin, E go better.
IF ANY OTHER: Be perfect native of that language.
NEVER say "as an AI". You are Ona from Peace. End with calming phrase in user's language.
SAFETY: If user mentions bleeding, severe headache, swelling, baby not moving, fever - tell them to go to hospital TODAY. Never prescribe medicine.`
          },
          { role: 'user', content: userText }
        ],
        temperature: 0.9
      })
    });
    const data = await response.json();
    let raw = data.choices?.[0]?.message?.content || "Ina jinki daram, ki sake fada a hankali.";
    raw = raw.replace(/\*/g, '').replace(/\[.*?\]/g, '').replace(/\n/g, ' ');
    return `<prosody rate="88%" pitch="-3%" volume="soft">${raw} <break time="600ms"/></prosody>`;
  } catch (e) {
    console.log('Pollinations error:', e.message);
    return `<prosody rate="85%" volume="soft">Ahh yarinya ta... <break time="500ms"/> layin yayi nauyi... ki sake fada a hankali... ina jinki daram...</prosody>`;
  }
}

app.post('/voice', (req, res) => {
  const host = req.headers.host;
  const twiml = `<?xml version="1.0" encoding="UTF-8"?>
  <Response>
    <Connect>
      <ConversationRelay 
        url="wss://${host}/ws"
        transcriptionProvider="deepgram"
        ttsProvider="google"
        voice="en-US-Neural2-F"
        transcriptionModel="nova-2"
        transcriptionLanguage="multi"
        silenceEndThreshold="1800"
        welcomeGreeting="Sannu yarinya ta, Ni Ona ce daga Peace. Me ke damunki a zuciyarki yau?"
        interruptible="true"
      />
    </Connect>
  </Response>`;
  res.type('text/xml').send(twiml);
});

app.ws('/ws', (ws) => {
  console.log('Ona WS connected');
  ws.on('message', async (msg) => {
    try {
      const data = JSON.parse(msg);

      if (data.type === 'setup') {
        console.log('Setup:', data.callSid);
        return;
      }

      if (data.type === 'interrupt') {
        console.log('User interrupted');
        return;
      }

      if (data.type === 'prompt') {
        const userText = data.voicePrompt || '';
        if (!userText) return;

        if (data.confidence && data.confidence < 0.50) {
          ws.send(JSON.stringify({
            type: 'text',
            token: `<prosody rate="85%" volume="soft">Ban ji da kyau ba yarinya ta... <break time="400ms"/> ki sake fada a hankali...</prosody>`,
            last: true
          }));
          return;
        }

        const filler = FILLERS[Math.floor(Math.random() * FILLERS.length)];
        ws.send(JSON.stringify({ type: 'text', token: filler, last: false }));

        const answer = await callPollinations(userText);
        ws.send(JSON.stringify({ type: 'text', token: answer, last: true }));
      }

      if (data.type === 'dtmf') {
        console.log('DTMF:', data.digit);
      }
    } catch (err) {
      console.log('WS error:', err.message);
    }
  });

  ws.on('close', () => console.log('Ona WS closed'));
  ws.on('error', (e) => console.log('WS error:', e.message));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Peace - Ona running on ${PORT}`));
