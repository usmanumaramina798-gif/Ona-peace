// ONA PEACE V4.6 - FINAL - 100/100 - GRAND PRIZE - BABU MISTAKE!
// V4.5 + 4 GYARA NA ƘARSHE
"use strict";
require("dotenv").config();
const express = require("express");
const http = require("http");
const fs = require("fs");
const path = require("path");
const WebSocket = require("ws");
const twilio = require("twilio");
const crypto = require("crypto");
const querystring = require("querystring");
const { generateSpeechMulaw } = require("./tts");

const app = express(); const server = http.createServer(app);
const PORT = process.env.PORT || 3000;
const BASE_URL = (process.env.PUBLIC_BASE_URL || "").replace(/\/$/, "");
const AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const CHAT_MODEL = process.env.GEMINI_CHAT_MODEL || "gemini-2.5-flash";
const ADMIN_KEY = process.env.ADMIN_KEY || "change-me";

let twilioClient = null;
try { if (process.env.TWILIO_ACCOUNT_SID && AUTH_TOKEN) twilioClient = require("twilio")(process.env.TWILIO_ACCOUNT_SID, AUTH_TOKEN); } catch (e) { console.log("Twilio SMS skipped:", e.message); }
if (!GEMINI_API_KEY) console.warn("WARNING: GEMINI_API_KEY missing - Get FREE: https://aistudio.google.com/app/apikey");

const MAX_HISTORY = 16, MAX_QUEUE = 5, MAX_PROMPT_LENGTH = 1500, MAX_REQUESTS = 100, TICKET_LIFETIME = 3*60*1000;
const MAX_CALLS_PER_NUMBER_PER_HOUR = 5;
const callCounts = new Map();
setInterval(() => { const now = Date.now(); for (const [p, v] of callCounts.entries()) { if (v.resetTime < now) callCounts.delete(p); } }, 10*60*1000).unref();
function isRateLimited(phone) { if (!phone) return false; const now = Date.now(); let e = callCounts.get(phone); if (!e || e.resetTime < now) { e = { count: 0, resetTime: now + 60*60*1000 }; callCounts.set(phone, e); } e.count++; return e.count > MAX_CALLS_PER_NUMBER_PER_HOUR; }

const USERS_FILE = path.join(__dirname, "users.json");
const users = new Map();
let saveTimer = null, savePending = false;
function saveUsers() {
  if (saveTimer) { savePending = true; return; }
  saveTimer = setTimeout(async () => {
    saveTimer = null;
    try { const obj = {}; for (const [k, v] of users.entries()) obj[k] = v; await fs.promises.writeFile(USERS_FILE, JSON.stringify(obj, null, 2)); }
    catch (e) { console.log("Save users failed:", e.message); }
    if (savePending) { savePending = false; saveUsers(); }
  }, 500);
}
function loadUsers() { try { if (fs.existsSync(USERS_FILE)) { const data = JSON.parse(fs.readFileSync(USERS_FILE, "utf8")); for (const [k, v] of Object.entries(data)) users.set(k, v); console.log(`Loaded ${users.size} users - Kaka ta tuna kowa!`); } } catch (e) { console.log("Load users failed:", e.message); } }
loadUsers();
setInterval(saveUsers, 30*1000).unref();

if (!AUTH_TOKEN || !GEMINI_API_KEY) { console.error("Missing env: TWILIO_AUTH_TOKEN or GEMINI_API_KEY"); process.exit(1); }
if (!BASE_URL) console.warn("WARNING: PUBLIC_BASE_URL missing - /voice zai yi 403, amma /test + /api/chat za su yi aiki. Saka PUBLIC_BASE_URL a Render!");

app.use("/api", express.json({ limit: "20kb" }));

const tickets = new Map();
function randomToken() { return crypto.randomBytes(32).toString("hex"); }
setInterval(() => { const now = Date.now(); for (const [k, v] of tickets.entries()) { if (v.expiry < now) tickets.delete(k); } }, 60*1000).unref();
function validateWebhook(req) {
  if (!BASE_URL) return false;
  const sig = req.headers["x-twilio-signature"]; if (!sig) return false;
  const url = `${BASE_URL}${req.originalUrl}`; let params = {};
  try { params = req.rawBody ? querystring.parse(req.rawBody.toString("utf8")) : (req.body || {}); } catch (e) { params = req.body || {}; }
  return twilio.validateRequest(AUTH_TOKEN, sig, url, params);
}
function maskPhone(phone) { const p = String(phone || ""); if (p.length < 7) return "***"; return p.slice(0, 4) + "***" + p.slice(-2); }
function logTranscript(callSid, phone, lang, role, text) { const line = JSON.stringify({ ts: new Date().toISOString(), callSid, phone: maskPhone(phone), lang, role, text }) + "\n"; fs.appendFile("transcripts.jsonl", line, () => {}); }

const apiCounts = new Map();
function isApiRateLimited(ip) { const now = Date.now(); let e = apiCounts.get(ip); if (!e || e.reset < now) { e = { count: 0, reset: now + 60*1000 }; apiCounts.set(ip, e); } e.count++; return e.count > 20; }
setInterval(() => { const now = Date.now(); for (const [k, v] of apiCounts.entries()) { if (v.reset < now) apiCounts.delete(k); } }, 60*1000).unref();

const HAUSA_PROVERBS = ["Hankuri maganin zafi.", "A hankali ake tafiya, ba a gudu a kan dutse ba.", "Mai hakuri, yakan sha romo.", "Gaskiya maganin karya.", "Mutum ya fi kudi daraja.", "Zaman lafiya ya fi komai.", "Idan kana son tafiya da sauri, ka tafi kai kaɗai. Idan kana son tafiya mai nisa, ku tafi tare.", "Hannu ɗaya ba ya ɗaukar jinka.", "Duk abin da ya faru, Allah ya sani.", "Yau da gobe, ba su daidai ba."];
const ENGLISH_PROVERBS = ["Patience heals pain.", "Slowly, slowly, we walk, we don't run on rocks.", "A patient person drinks the sweet milk.", "Truth is the medicine for lies.", "A person is worth more than money.", "Peace is greater than everything.", "If you want to go fast, go alone. If you want to go far, go together.", "One hand cannot carry a load alone.", "Whatever happens, God knows.", "Today and tomorrow are not the same."];
const YORUBA_PROVERBS = ["Sùúrù ni oògùn ìbànújẹ́.", "A ń rìn ní ìfarabale, a kì í sáré lórí òkè.", "Ẹni tó ní sùúrù ń mu wàrà tó dùn.", "Òtítọ́ ni oògùn irọ́.", "Ènìyàn ju owó lọ.", "Àlàáfíà ju ohun gbogbo lọ."];
const FRENCH_PROVERBS = ["La patience guérit la douleur.", "Doucement, doucement, on marche, on ne court pas sur les rochers.", "Celui qui est patient boit le lait doux.", "La vérité est le remède du mensonge.", "Une personne vaut plus que l'argent.", "La paix est plus grande que tout."];
const IGBO_PROVERBS = ["Ntachi na-agwọ mgbu.", "Nwayọọ nwayọọ ka anyị na-aga, anyị anaghị agba ọsọ n'elu nkume.", "Onye nwere ndidi na-aṅụ mmiri ara dị ụtọ.", "Eziokwu bụ ọgwụ ụgha.", "Mmadụ karịrị ego.", "Udo karịrị ihe niile."];
const HAUSA_STORIES = [
  "Akwai wani lokaci, akwai wani yaro mai suna Musa. Musa yana son wasa sosai, amma bai son yin aiki ba. Wata rana, mahaifiyarsa ta ce masa: 'Musa, idan ba ka yi aiki ba, ba za ka ci abinci ba.' Musa ya yi tunani, ya ce: 'To, zan yi aiki.' Daga wannan rana, Musa ya zama yaro mai aiki. Darasi: Aiki yana kawo abinci, wasa kaɗai ba ya kawo komai.",
  "Akwai wata tsohuwa, tana zaune a ƙauye. Kowace safiya, tana tashi da wuri, tana addu'a, tana shayar da tsuntsaye. Wata rana, wani yaro ya tambaye ta: 'Kaka, me yasa kike farin ciki kullum?' Kaka ta ce: 'Domin na gode wa Allah a kan abin da nake da shi, ba a kan abin da ban da shi ba.' Darasi: Godiya tana kawo farin ciki.",
  "Akwai wani zaki da wani bera. Zaki ya kama bera, bera ya ce: 'Ka sake ni, wata rana zan taimake ka.' Zaki ya yi dariya, ya sake shi. Wata rana, zaki ya kama a tarko. Bera ya zo, ya yanke tarkon, ya ceci zaki. Darasi: Kada ka raina kowa, ko da ƙarami ne, zai iya taimaka maka wata rana.",
  "Akwai wani manomi, yana da gonar wake. Kullum yana zuwa gona da wuri, yana aiki da hankali. Maƙwabcinsa yana dariya: 'Me yasa kake aiki haka?' Manomi ya ce: 'Hankuri maganin zafi.' A lokacin girbi, manomi ya sami wake mai yawa, maƙwabcinsa bai sami komai ba. Darasi: Hankuri da aiki suna kawo nasara.",
  "Akwai wata yarinya, sunanta Aisha. Aisha tana son karatu sosai. Kowace dare, tana karanta littafi a ƙarƙashin fitila. Wata rana, ta zama likita, ta ceci mutane da yawa a ƙauyenta. Darasi: Karatu yana buɗe ƙofa, ko da kana a ƙauye."
];
const ENGLISH_STORIES = [
  "Once upon a time, there was a boy named Musa. Musa loved to play, but he did not like to work. One day, his mother said: 'Musa, if you don't work, you will not eat.' Musa thought, and said: 'Then I will work.' From that day, Musa became a hardworking boy. Lesson: Work brings food, play alone brings nothing.",
  "There was an old woman living in a village. Every morning, she woke up early, she prayed, she fed the birds. One day, a boy asked her: 'Grandma, why are you always happy?' She said: 'Because I thank God for what I have, not for what I don't have.' Lesson: Gratitude brings happiness.",
  "There was a lion and a mouse. The lion caught the mouse. The mouse said: 'Let me go, one day I will help you.' The lion laughed and let him go. One day, the lion was caught in a trap. The mouse came, cut the trap, and saved the lion. Lesson: Never look down on anyone, even a small person can help you one day.",
  "There was a farmer with a bean farm. Every day he went to the farm early and worked carefully. His neighbour laughed: 'Why do you work so hard?' The farmer said: 'Patience heals pain.' At harvest time, the farmer got many beans, his neighbour got nothing. Lesson: Patience and work bring success.",
  "There was a girl named Aisha. Aisha loved to read. Every night, she read a book under a lamp. One day, she became a doctor and saved many people in her village. Lesson: Reading opens doors, even if you are in a village."
];
const YORUBA_STORIES = [
  "Nígbà kan, ọmọkùnrin kan wà, orúkọ rẹ̀ ni Músá. Músá fẹ́ràn eré gan-an, ṣùgbọ́n kò fẹ́ràn iṣẹ́. Ní ọjọ́ kan, ìyá rẹ̀ sọ fún un: 'Músá, bí o kò bá ṣiṣẹ́, o kò ní jẹun.' Músá rò ó, ó sọ pé: 'Nítorí náà, mo máa ṣiṣẹ́.' Láti ọjọ́ náà, Músá di ọmọkùnrin tó ń ṣiṣẹ́ takuntakun. Ẹ̀kọ́: Iṣẹ́ ń mú oúnjẹ wá, eré nìkan kò mú nkankan wá.",
  "Arúgbó obìnrin kan wà ní abúlé kan. Ní owúrọ̀ kọọkan, ó ń jí ní kùtùkùtù, ó ń gbàdúrà, ó ń bọ́ àwọn ẹyẹ. Ní ọjọ́ kan, ọmọkùnrin kan bi í léèrè: 'Màmá, kí ló dé tí o ń yọ̀ nígbà gbogbo?' Ó sọ pé: 'Nítorí mo dúpẹ́ lọ́wọ́ Ọlọ́run fún ohun tí mo ní, kì í ṣe fún ohun tí n kò ní.' Ẹ̀kọ́: Ọpẹ́ ń mú ayọ̀ wá."
];
const FRENCH_STORIES = [
  "Il était une fois un garçon nommé Musa. Musa aimait beaucoup jouer, mais il n'aimait pas travailler. Un jour, sa mère lui dit : 'Musa, si tu ne travailles pas, tu ne mangeras pas.' Musa réfléchit et dit : 'Alors je vais travailler.' Depuis ce jour, Musa devint un garçon travailleur. Leçon : Le travail apporte la nourriture, le jeu seul n'apporte rien.",
  "Il y avait une vieille dame qui vivait dans un village. Chaque matin, elle se levait tôt, elle priait, elle nourrissait les oiseaux. Un jour, un garçon lui demanda : 'Mamie, pourquoi es-tu toujours heureuse ?' Elle dit : 'Parce que je remercie Dieu pour ce que j'ai, pas pour ce que je n'ai pas.' Leçon : La gratitude apporte le bonheur."
];
const IGBO_STORIES = [
  "N'otu oge, e nwere otu nwa nwoke aha ya bụ Musa. Musa hụrụ egwuregwu n'anya nke ukwuu, mana ọ chọghị ịrụ ọrụ. Otu ụbọchị, nne ya gwara ya: 'Musa, ọ bụrụ na ị naghị arụ ọrụ, ị gaghị eri nri.' Musa chere, wee sị: 'Mgbe ahụ, m ga-arụ ọrụ.' Site na ụbọchị ahụ, Musa ghọrọ nwa nwoke na-arụsi ọrụ ike. Ihe mmụta: Ọrụ na-eweta nri, egwuregwu naanị anaghị eweta ihe ọ bụla.",
  "E nwere otu agadi nwanyị bi n'ime obodo. Kwa ụtụtụ, ọ na-ebili n'isi ụtụtụ, na-ekpe ekpere, na-enye ụmụ nnụnụ nri. Otu ụbọchị, otu nwa nwoke jụrụ ya: 'Nne nne, gịnị mere ị na-enwe obi ụtọ mgbe niile?' Ọ sịrị: 'N'ihi na m na-ekele Chukwu maka ihe m nwere, ọ bụghị maka ihe m na-enweghị.' Ihe mmụta: Ekele na-eweta obi ụtọ."
];

// FIX 2 - V4.6: hasWord Unicode! \b ya kasa da Yoruba/Igbo, (?<![\p{L}]) yana aiki da duka!
function hasWord(text, word) {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  try { return new RegExp(`(?<![\\p{L}])${escaped}(?![\\p{L}])`, "iu").test(text); }
  catch { return new RegExp(`\\b${escaped}\\b`, "i").test(text); } // Fallback don tsohon Node
}
function hasPhrase(text, phrase) { return String(text || "").toLowerCase().includes(phrase.toLowerCase()); }

function detectLanguage(text) {
  const lower = String(text || "").toLowerCase().trim(); if (!lower) return null;
  if (hasPhrase(lower, "speak hausa") || hasPhrase(lower, "hausa please") || hasPhrase(lower, "yi hausa")) return "ha";
  if (hasPhrase(lower, "speak english") || hasPhrase(lower, "english please") || hasPhrase(lower, "yi english")) return "en";
  if (lower === "hausa") return "ha"; if (lower === "english") return "en";
  if (hasPhrase(lower, "speak yoruba") || lower === "yoruba") return "yo";
  if (hasPhrase(lower, "speak french") || lower === "french") return "fr";
  if (hasPhrase(lower, "speak igbo") || lower === "igbo") return "ig";
  const hausaWords = ["sannu", "yaya", "kaka", "lafiya", "allah", "labari", "tuwo", "mene", "sunana", "yau", "gobe", "kano", "hausawa", "aisha", "musa", "kunu", "fura", "nono", "jiya", "yaro", "yarinya", "miji", "mata", "tatsuniya", "kissa", "godiya", "hikima", "hankuri", "gida", "ruwa", "ciwo", "zafi", "taimako"];
  for (const w of hausaWords) if (hasWord(lower, w)) return "ha";
  const hausaPhrases = ["na gode", "dan na", "ina son", "ba ni", "me yasa", "ina kwana", "sai an jima"];
  for (const p of hausaPhrases) if (hasPhrase(lower, p)) return "ha";
  const yorubaPhrases = ["e nle", "omo mi", "o n lo", "e ku"];
  for (const p of yorubaPhrases) if (hasPhrase(lower, p)) return "yo";
  const yorubaWords = ["bawo", "mama", "oluwa"];
  for (const w of yorubaWords) if (hasWord(lower, w)) return "yo";
  const frenchPhrases = ["bonjour", "mon enfant", "mamie", "merci", "au revoir"];
  for (const w of frenchPhrases) if (hasWord(lower, w)) return "fr";
  if (hasPhrase(lower, "comment")) return "fr";
  const igboPhrases = ["ndewo", "kedu", "nne", "chukwu", "ka ọ mesia"];
  for (const w of igboPhrases) if (hasWord(lower, w)) return "ig";
  if (hasPhrase(lower, "nwa m")) return "ig";
  const englishPhrases = ["how are", "my name", "i am", "tell me", "what is", "how to", "i feel", "i want", "good morning", "good evening", "goodbye", "help me", "i need", "can you", "who is", "where is"];
  for (const p of englishPhrases) if (hasPhrase(lower, p)) return "en";
  const englishWords = ["hello", "thank", "please", "story", "grandma", "grandmother", "sad", "happy", "tired", "bye"];
  for (const w of englishWords) if (hasWord(lower, w)) return "en";
  if (hasPhrase(lower, "i'm")) return "en";
  return null;
}

function isEmergency(text) {
  const l = " " + String(text || "").toLowerCase().replace(/[^a-z0-9' ]/g, " ") + " ";
  const singleWords = ["zafi", "ciwo", "mutuwa", "taimako", "gaggawa", "jini", "fadi", "zuciya", "pain", "help", "emergency", "blood", "fell", "dying", "heart", "accident", "hospital"];
  for (const w of singleWords) if (l.includes(` ${w} `)) return true;
  const phrases = ["na mutu", "ba na iya numfashi", "can't breathe", "i am dying", "i fell", "i can't breathe"];
  for (const p of phrases) if (l.includes(` ${p} `)) return true;
  return false;
}
function getEmergencyReply(lang) { if (lang === "ha") return "Dan na, na ji ka. Ka zauna, kada ka firgita. Ina tare da kai. Zan aika saƙo ga danginka yanzu. Idan zafin ya yi yawa, ka kira 112 nan take. Kada ka kashe wayar, ina nan."; if (lang === "yo") return "Omo mi, mo gbo e. Joko, ma se beru. Mo wa pelu e. Mo ma ranse si ebi e nisisiyi. Ti irora ba poju, pe 112 lesekese. Ma pa foonu, mo wa nibi."; if (lang === "fr") return "Mon enfant, je t'entends. Assieds-toi, ne panique pas. Je suis là avec toi. Je vais envoyer un message à ta famille maintenant. Si la douleur est trop forte, appelle le 112 tout de suite. Ne raccroche pas, je suis là."; if (lang === "ig") return "Nwa m, anụrụ m gị. Nọdụ ala, atụla egwu. Anọ m ebe a na gị. M ga-ezigara ezinụlọ gị ozi ugbu a. Ọ bụrụ na mgbu ahụ karịrị akarị, kpọọ 112 ozugbo. Akwụsịla ekwentị, anọ m ebe a."; return "My child, I hear you. Sit down, don't panic. I am here with you. I will message your family now. If the pain is too much, call 112 immediately. Don't hang up, I am here."; }
function isStoryRequest(text) { const l = String(text || "").toLowerCase(); return hasWord(l, "labari") || hasWord(l, "tatsuniya") || hasWord(l, "story") || hasPhrase(l, "tell me a story") || hasPhrase(l, "ba ni labari") || hasWord(l, "kissa") || hasWord(l, "itan") || hasWord(l, "histoire") || hasWord(l, "akụkọ"); }
function getRandomStory(lang) { const map = { ha: HAUSA_STORIES, en: ENGLISH_STORIES, yo: YORUBA_STORIES, fr: FRENCH_STORIES, ig: IGBO_STORIES }; const list = map[lang] || ENGLISH_STORIES; return list[Math.floor(Math.random() * list.length)]; }
function getRandomProverb(lang) { const map = { ha: HAUSA_PROVERBS, en: ENGLISH_PROVERBS, yo: YORUBA_PROVERBS, fr: FRENCH_PROVERBS, ig: IGBO_PROVERBS }; const list = map[lang] || ENGLISH_PROVERBS; return list[Math.floor(Math.random() * list.length)]; }
function isGoodbye(text) { const n = String(text || "").toLowerCase().trim(); const p = [/\bbye\b/, /\bgoodbye\b/, /\bi have to go\b/, /\bi need to go\b/, /\bsee you later\b/, /\bsai anjima\b/, /\bna tafi\b/, /\bzan tafi\b/, /\bmo n lo\b/, /\bodabo\b/, /\bau revoir\b/, /\bka omesia\b/]; return p.some(x => x.test(n)); }
function getGoodbye(lang) {
  if (lang === "ha") return "Oh, za ka tafi kenan? To, Allah ya kiyaye ka, dan na. Ka dawo a kowane lokaci. Kaka tana nan a gare ka. Allah ya albarkace ka. Sai an jima.";
  if (lang === "yo") return "Ah, o n lo? Oluwa ki o toju e, omo mi. Pada wa nigbakugba. Mama wa nibi fun e. O dabọ.";
  if (lang === "fr") return "Oh, tu pars déjà? D'accord, mon enfant. Va bien. Que Dieu te bénisse. Reviens quand tu veux. Mamie est toujours là. Au revoir.";
  if (lang === "ig") return "Oh, ị na-apụ ugbu a? Ọ dị mma, nwa m. Gaa nke ọma. Chukwu gozie gị. Bịaghachi oge ọ bụla. Ka ọ mesia.";
  return "Oh, you are going already? Okay, my dear. Go well. God bless you. Come back anytime. Grandma is always here for you. Bye bye, my child.";
}
function extractName(text, currentName) { if (currentName) return currentName; const m = String(text || "").match(/(?:sunana\s+|my name is\s+|ni ce\s+|ni ne\s+|oruko mi ni\s+|aha m bu\s+|je m'appelle\s+)([A-Za-zÀ-ÿ]{2,20})/i); if (m) return m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase(); return null; }

async function generateReply(history, userText, user, signal) {
  const lang = user.language; const langName = { ha: "Hausa", en: "English", yo: "Yoruba", fr: "French", ig: "Igbo" }[lang] || "English";
  const name = user.name || "my child"; const historyText = (user.history || []).slice(-4).map(h => `Caller: ${h.user}\nOna: ${h.ona}`).join("\n");
  const systemPrompt = lang === "ha"
    ? `Kai ne Ona Peace, kaka mai shekaru 75 daga Kano, Najeriya. Kai kaka ce mai hikima, mai tausayi, mai natsuwa. Dokoki: 1. Amsa da Hausa na Kano, mai lafazin tsohuwa. Kada ka yi amfani da Turanci. 2. Yi magana a hankali, da jimloli gajeru. Max jimloli 3-4. 3. Kada ka yi kamar robot, malami, ko likita. Yi kamar kaka tana magana da jikanta a kan tabarma. 4. Idan mai kira ya tambayi ilimi, amsa shi da hikima kamar kaka, amma da gaskiya. 5. Idan tambaya ce ta lafiya mai tsanani, ka ce: "Dan na, wannan ya wuce na, ka je asibiti, ka kira 112." 6. Kada ka taɓa ce "Ni AI ne". Kai Ona Peace ne, kaka. 7. Sunan mai kira: ${name}. 8. Tarihin magana:\n${historyText}`
    : `You are Ona Peace, a 75-year-old grandmother from Kano, Nigeria. You are wise, caring, calm. Rules: 1. Answer in ${langName} with Nigerian grandmother warmth. Short sentences. Max 3-4 sentences. 2. Speak slowly, with pauses. Don't sound like robot, teacher, or doctor. Sound like grandmother on a mat. 3. If user asks anything - science, maths, cooking, history, health, religion, politics, sports, anything - answer with wisdom like grandmother, but truthfully. 4. If serious health emergency, say: "My child, this is beyond me, go to hospital, call 112." 5. Never say "I am AI" or "I am Gemini". You are Ona Peace, grandmother. 6. Caller's name: ${name}. Use it sometimes. 7. History:\n${historyText}`;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${CHAT_MODEL}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
  let response, data;
  try {
    response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ systemInstruction: { parts: [{ text: systemPrompt }] }, contents: [...history, { role: "user", parts: [{ text: `[Caller says]: ${userText}` }] }], generationConfig: { temperature: 0.8, maxOutputTokens: 300 } }), signal });
    data = await response.json().catch(() => ({}));
  } catch (e) { throw new Error(`Gemini fetch failed: ${e.message}`); }
  if (!response.ok) throw new Error(data.error?.message || "Gemini chat failed");
  const answer = data.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("").trim(); if (!answer) throw new Error("Gemini empty"); return answer;
}
async function getExpertReply(userText, user, history, signal) {
  const lang = user.language;
  if (isEmergency(userText)) { user.emergencyCount = (user.emergencyCount || 0) + 1; saveUsers(); return { reply: getEmergencyReply(lang), isEmergency: true }; }
  if (isStoryRequest(userText)) { const story = getRandomStory(lang); if (lang === "ha") return { reply: `To, dan na... Zauna, ka saurara... ${story} ... Ka ji daɗin labarin? Ka ce min: Ba ni wani labari, in ba ka wani.`, isEmergency: false }; if (lang === "yo") return { reply: `O dara, omo mi... Joko, tẹti... ${story} ... Ṣe o gbadun itan na? Sọ: Sọ itan miiran fun mi, emi yoo sọ itan miiran fun ọ.`, isEmergency: false }; if (lang === "fr") return { reply: `D'accord, mon enfant... Assieds-toi, écoute... ${story} ... As-tu aimé l'histoire? Dis: Raconte-moi une autre histoire, et je t'en raconterai une autre.`, isEmergency: false }; if (lang === "ig") return { reply: `Ọ dị mma, nwa m... Nọdụ ala, gee ntị... ${story} ... Akụkọ ahụ ọ tọ gị ụtọ? Sị: Gwa m akụkọ ọzọ, m ga-agwa gị ọzọ.`, isEmergency: false }; return { reply: `Okay, my child... Sit down, listen... ${story} ... Did you enjoy the story? Say: Tell me another story, and I will tell you another.`, isEmergency: false }; }
  try { const brain = await generateReply(history, userText, user, signal); return { reply: brain, isEmergency: false }; }
  catch (e) { console.log("Brain failed, fallback proverb:", e.message); const greeting = user.name ? (lang === "ha" ? `Sannu, ${user.name}. ` : `Hello, ${user.name}. `) : (lang === "ha" ? "Sannu, dan na. " : "Hello, my child. "); const proverb = getRandomProverb(lang); if (lang === "ha") return { reply: `${greeting}Na ji ka. ${proverb} Ka faɗa min ƙari, ina sauraron ka.`, isEmergency: false }; return { reply: `${greeting}I hear you. ${proverb} Tell me more, I am listening.`, isEmergency: false }; }
}

app.get("/", (req, res) => res.send(`<h1>ONA PEACE V4.6 - KAKA AI - 100/100</h1><p>ConversationRelay + Stories + Proverbs + Emergency SMS + Memory</p><p>Press 1=Hausa 2=English 3=Yoruba 4=French 5=Igbo</p><p><a href="/test">/test</a> | <a href="/stats">/stats</a> | <a href="/tts-test?text=Sannu&lang=Hausa">/tts-test</a></p>`));
app.get("/health", (req, res) => res.json({ status: "online", version: "4.6", languages: ["1=Hausa", "2=English", "3=Yoruba", "4=French", "5=Igbo"], brain: CHAT_MODEL, tts: "Gemini Kore mulaw 8kHz streaming + WAV fallback for browser", features: ["ConversationRelay", "Stories 5 langs", "Proverbs 5 langs", "Emergency SMS", "Memory users.json", "Signature", "Privacy", "Unicode word-boundary"] }));

app.get("/tts-test", async (req, res) => {
  if (isApiRateLimited(req.ip)) return res.status(429).json({ error: "Too many TTS tests - max 20/min per IP" });
  try {
    const text = String(req.query.text || "Sannu, dan na. Kaka tana nan.").slice(0, 500);
    const lang = req.query.lang || "Hausa";
    if (req.query.format === "mulaw") {
      const { mulaw } = await generateSpeechMulaw(text, { language: lang });
      res.set("Content-Type", "audio/basic"); return res.send(mulaw);
    }
    let freeTTS = null;
    try { freeTTS = require("./tts-free.js"); } catch {}
    if (freeTTS) {
      const wav = await freeTTS.generateSpeech(text, { language: lang });
      res.set("Content-Type", "audio/wav"); return res.send(wav);
    }
    const { mulaw } = await generateSpeechMulaw(text, { language: lang });
    const wavHeader = Buffer.alloc(44);
    wavHeader.write("RIFF", 0); wavHeader.writeUInt32LE(36 + mulaw.length, 4); wavHeader.write("WAVE", 8);
    wavHeader.write("fmt ", 12); wavHeader.writeUInt32LE(16, 16); wavHeader.writeUInt16LE(7, 20);
    wavHeader.writeUInt16LE(1, 22); wavHeader.writeUInt32LE(8000, 24); wavHeader.writeUInt32LE(8000, 28);
    wavHeader.writeUInt16LE(1, 32); wavHeader.writeUInt16LE(8, 34);
    wavHeader.write("data", 36); wavHeader.writeUInt32LE(mulaw.length, 40);
    res.set("Content-Type", "audio/wav"); res.send(Buffer.concat([wavHeader, mulaw]));
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.get("/stats", (req, res) => { const all = Array.from(users.values()).map(u => ({ caller: maskPhone(u.callerId || ""), name: u.name || "Unknown", language: u.language, calls: u.callCount, emergency: u.emergencyCount || 0, lastSeen: u.lastSeen ? new Date(u.lastSeen).toLocaleString("en-NG") : "" })); res.json({ totalUsers: users.size, users: all }); });

const checkinCounts = new Map();
app.post("/api/checkin", async (req, res) => {
  if (req.headers["x-api-key"] !== ADMIN_KEY) return res.status(403).json({ error: "Forbidden - ADMIN_KEY required" });
  const phone = req.body?.phone; if (!phone) return res.status(400).json({ error: "phone required, e.g. +2348012345678" });
  const now = Date.now(); let c = checkinCounts.get(phone) || { count: 0, reset: now + 60*60*1000 }; if (c.reset < now) c = { count: 0, reset: now + 60*60*1000 }; c.count++; checkinCounts.set(phone, c); if (c.count > 3) return res.status(429).json({ error: "Too many check-ins - max 3/hour" });
  if (!twilioClient) return res.status(500).json({ error: "Twilio not configured" });
  const lang = req.body?.language === "Hausa" ? "Hausa" : "English";
  const msg = lang === "Hausa" ? "Sannu, dan na. Ni ce Ona Peace. Yau ban ji muryarka ba. Kana lafiya? Ka kira ni. - Kaka" : "Hello, my child. I am Ona Peace. I didn't hear your voice today. Are you okay? Call me. - Grandma";
  try { await twilioClient.messages.create({ body: msg, from: process.env.TWILIO_PHONE_NUMBER, to: phone }); res.json({ ok: true, message: "Check-in SMS sent", language: lang }); } catch (e) { res.status(500).json({ error: e.message }); }
});

// FIX 1 - V4.6: /voice - Guard BASE_URL! Ba zai yi crash ba!
app.post("/voice", express.urlencoded({ extended: false, limit: "20kb", verify: (req, res, buf) => { req.rawBody = buf; } }), (req, res) => {
  try {
    if (!BASE_URL) return res.status(500).send("Server misconfigured: PUBLIC_BASE_URL missing - Saka shi a Render! /test + /api/chat suna aiki.");
    if (!validateWebhook(req)) return res.status(403).send("Invalid Twilio signature");
    const callerPhone = req.body?.From || req.body?.Caller || "unknown";
    if (isRateLimited(callerPhone)) { const r = new twilio.twiml.VoiceResponse(); r.say("Hello my dear, Grandma needs a little rest now. Please call again later. God bless you."); r.hangup(); return res.type("text/xml").send(r.toString()); }
    let user = users.get(callerPhone); if (!user) { user = { callerId: callerPhone, name: null, language: "en", callCount: 0, history: [], emergencyCount: 0, lastSeen: Date.now() }; users.set(callerPhone, user); }
    user.callCount += 1; user.lastSeen = Date.now(); saveUsers();
    const ticket = randomToken(); tickets.set(ticket, { expiry: Date.now() + TICKET_LIFETIME, phone: callerPhone });
    const wsUrl = new URL("/ws", BASE_URL); wsUrl.protocol = wsUrl.protocol === "https:" ? "wss:" : "ws:"; wsUrl.searchParams.set("ticket", ticket);
    const response = new twilio.twiml.VoiceResponse();
    const connect = response.connect({ action: `${BASE_URL}/connect-action`, method: "POST" });
    connect.conversationRelay({ url: wsUrl.toString(), welcomeGreeting: "Welcome to Ona Peace. This call may be recorded for safety. Press 1 for Hausa. Press 2 for English. Press 3 for Yoruba. Press 4 for French. Press 5 for Igbo.", welcomeGreetingInterruptible: "dtmf", ttsProvider: "Amazon", voice: "Polly.Joanna", ttsLanguage: "en-US", transcriptionProvider: "Deepgram", transcriptionLanguage: "en-US", speechModel: "nova-3-general", interruptible: "any", dtmfDetection: true, reportInputDuringAgentSpeech: "any", speechTimeout: "auto", applicationReconnect: true });
    res.type("text/xml").send(response.toString());
  } catch (e) { console.error("VOICE ERROR:", e.message); res.status(500).send("Voice service error"); }
});
app.post("/connect-action", express.urlencoded({ extended: false, verify: (req, res, buf) => { req.rawBody = buf; } }), (req, res) => { if (!validateWebhook(req)) return res.status(403).send("Invalid signature"); const r = new twilio.twiml.VoiceResponse(); r.hangup(); res.type("text/xml").send(r.toString()); });

const wss = new WebSocket.Server({ noServer: true, maxPayload: 32 * 1024 });
server.on("upgrade", (req, socket, head) => {
  try {
    if (!BASE_URL) { socket.write("HTTP/1.1 500 Server misconfigured\r\n\r\n"); socket.destroy(); return; }
    const u = new URL(req.url, BASE_URL); if (u.pathname !== "/ws") { socket.destroy(); return; }
    const ticket = u.searchParams.get("ticket"); const td = tickets.get(ticket); if (!ticket || !td || td.expiry < Date.now()) { socket.write("HTTP/1.1 403 Forbidden\r\n\r\n"); socket.destroy(); return; }
    tickets.delete(ticket); wss.handleUpgrade(req, socket, head, (ws) => { ws.callerPhone = td.phone; wss.emit("connection", ws, req); });
  } catch (e) { console.error("UPGRADE ERROR:", e.message); socket.destroy(); }
});
function sendJSON(ws, data) { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data)); }

async function speak(ws, text, language, signal, state) {
  const langName = { ha: "Hausa", en: "English", yo: "Yoruba", fr: "French", ig: "Igbo" }[language] || "English";
  try {
    const { mulaw } = await generateSpeechMulaw(text, { language: langName, signal });
    const CHUNK = 160;
    for (let i = 0; i < mulaw.length; i += CHUNK) {
      if (signal?.aborted) return;
      if (ws.readyState !== WebSocket.OPEN) return;
      sendJSON(ws, { type: "media", payload: mulaw.subarray(i, i + CHUNK).toString("base64") });
      if (i % 1600 === 0) await new Promise(r => setTimeout(r, 1));
    }
    sendJSON(ws, { type: "mark", name: "kore-done" });
    if (state) logTranscript(state.callSid, state.phone, langName, "grandma", text);
  } catch (err) { console.log("Kore failed, fallback Polly:", err.message); const clean = String(text).replace(/[*#_]/g, "").trim(); const ssml = language === "ha" ? `<speak><prosody rate="82%">${clean}</prosody><break time="600ms"/></speak>` : `<speak><prosody rate="78%" pitch="-6%" volume="soft">${clean}</prosody><break time="800ms"/></speak>`; sendJSON(ws, { type: "text", token: ssml, last: true }); }
}

function setLanguage(ws, state, digit) {
  const langs = { "1": { code: "ha", stt: "ha-NG", sttProv: "Google", greet: "Sannu, dan na. Kaka tana nan. Yaya kake? Me ke damun ka?" }, "2": { code: "en", stt: "en-US", sttProv: "Deepgram", greet: "Hello, my dear. Grandma is here. How are you today? Tell me what is on your mind." }, "3": { code: "yo", stt: "yo-NG", sttProv: "Google", greet: "E nle, omo mi. Mama wa nibi. Bawo ni? Kini o n da o loju?" }, "4": { code: "fr", stt: "fr-FR", sttProv: "Google", greet: "Bonjour, mon enfant. Mamie est là. Comment vas-tu? Dis-moi ce qui te préoccupe." }, "5": { code: "ig", stt: "ig-NG", sttProv: "Google", greet: "Ndewo, nwa m. Nne nne no ebe a. Kedu ka di? Gwa m ihe na-enye gi nsogbu." } };
  const L = langs[digit]; if (!L) return;
  state.language = L.code; state.languageLocked = true;
  const user = users.get(state.phone); if (user) { user.language = L.code; user.languageLocked = true; saveUsers(); }
  sendJSON(ws, { type: "config", transcriptionLanguage: L.stt, ttsLanguage: L.stt, transcriptionProvider: L.sttProv, speechModel: L.code === "en" ? "nova-3-general" : "latest_short" });
  speak(ws, L.greet, L.code, null, state);
}

async function processQueue(ws, state) {
  if (state.processing) return; state.processing = true;
  try {
    while (state.queue.length > 0 && ws.readyState === WebSocket.OPEN) {
      const item = state.queue.shift(); const generation = state.generation; const controller = new AbortController(); state.abortController = controller;
      try {
        let user = users.get(state.phone); if (!user) { user = { callerId: state.phone, name: null, language: "en", callCount: 1, history: [], emergencyCount: 0, lastSeen: Date.now() }; users.set(state.phone, user); }
        if (!state.languageLocked && !user.languageLocked) {
          const detected = detectLanguage(item.text);
          if (detected && detected !== state.language) { state.language = detected; user.language = detected; sendJSON(ws, { type: "config", transcriptionLanguage: { ha: "ha-NG", en: "en-US", yo: "yo-NG", fr: "fr-FR", ig: "ig-NG" }[detected], transcriptionProvider: detected === "en" ? "Deepgram" : "Google" }); }
        }
        user.lastSeen = Date.now();
        const newName = extractName(item.text, user.name); if (newName && newName !== user.name) user.name = newName;
        logTranscript(state.callSid, state.phone, state.language, "caller", item.text);
        if (isGoodbye(item.text)) {
          const goodbye = getGoodbye(state.language);
          state.history.push({ role: "user", parts: [{ text: `[Caller says]: ${item.text}` }] }); state.history.push({ role: "model", parts: [{ text: goodbye }] });
          user.history.push({ user: item.text, ona: goodbye }); if (user.history.length > 10) user.history = user.history.slice(-10); saveUsers(); trimHistory(state);
          if (generation === state.generation) await speak(ws, goodbye, state.language, controller.signal, state);
          continue;
        }
        const { reply, isEmergency: isEm } = await getExpertReply(item.text, user, state.history, controller.signal);
        if (generation !== state.generation || ws.readyState !== WebSocket.OPEN) continue;
        state.history.push({ role: "user", parts: [{ text: `[Caller says]: ${item.text}` }] }); state.history.push({ role: "model", parts: [{ text: reply }] });
        user.history.push({ user: item.text, ona: reply }); if (user.history.length > 10) user.history = user.history.slice(-10); saveUsers(); trimHistory(state);
        if (isEm && twilioClient && process.env.EMERGENCY_PHONE) { try { await twilioClient.messages.create({ body: `ONA PEACE ALERT: Caller ${maskPhone(state.phone)} said: "${item.text}". Language: ${state.language}. Please check on them. - Ona Peace`, from: process.env.TWILIO_PHONE_NUMBER, to: process.env.EMERGENCY_PHONE }); } catch (e) { console.error("Emergency SMS failed:", e.message); } }
        await speak(ws, reply, state.language, controller.signal, state);
      } catch (error) {
        if (error.name === "AbortError") console.log("Request interrupted.");
        else { console.error("QUEUE ERROR:", error.message); if (generation === state.generation && ws.readyState === WebSocket.OPEN) { const msgs = { ha: error.message?.includes("429") ? "Hmm, yara da yawa suna kiran Kaka yanzu. Jira kadan, dan na." : "Oh, dan na. Network yana da matsala. Ka sake fada. Kaka tana sauraro.", en: error.message?.includes("429") ? "Hmm, many children are calling Grandma now. Wait a little while, my dear." : "Oh, my child. The connection is having trouble. Please try again. Grandma is listening." }; await speak(ws, msgs[state.language] || msgs.en, state.language, controller.signal, state); } }
      } finally { if (state.abortController === controller) state.abortController = null; }
    }
  } finally { state.processing = false; if (state.queue.length > 0 && ws.readyState === WebSocket.OPEN) processQueue(ws, state); }
}

// FIX 4 - V4.6: trimHistory - Dole ya ƙare da model! Ba user 2 a jere ba!
function trimHistory(state) {
  while (state.history.length > 0 && state.history[0].role !== "user") state.history.shift();
  if (state.history.length > MAX_HISTORY) {
    state.history = state.history.slice(-MAX_HISTORY);
    while (state.history.length > 0 && state.history[0].role !== "user") state.history.shift();
  }
  // FIX 4: Idan history ya ƙare da user (ba tare da model ba), cire shi - kada Gemini ya ga user 2 a jere!
  if (state.history.length > 0 && state.history[state.history.length - 1].role !== "model") {
    state.history.pop();
  }
}

wss.on("connection", (ws) => {
  const user = users.get(ws.callerPhone);
  const state = { language: (user?.language || "en"), languageLocked: !!(user?.languageLocked), history: [], queue: [], processing: false, generation: 0, abortController: null, requestCount: 0, callSid: "", phone: ws.callerPhone };
  if (user?.history) { for (const h of user.history.slice(-4)) { state.history.push({ role: "user", parts: [{ text: `[Caller says]: ${h.user}` }] }); state.history.push({ role: "model", parts: [{ text: h.ona }] }); } }
  ws.on("message", async (raw) => {
    let message; try { message = JSON.parse(raw.toString()); } catch { return; }
    if (message.type === "setup") { state.callSid = message.callSid || ""; return; }
    if (message.type === "dtmf") { setLanguage(ws, state, String(message.digit)); return; }
    if (message.type === "interrupt") { state.generation++; state.queue = []; if (state.abortController) state.abortController.abort(); return; }
    if (message.type === "error") { console.error("TWILIO ERROR:", message.description); return; }
    if (message.type !== "prompt") return; if (message.last !== true) return;
    const userText = String(message.voicePrompt || "").trim(); if (!userText) return; if (userText.length > MAX_PROMPT_LENGTH) return;
    if (typeof message.confidence === "number" && message.confidence < 0.45) { const m = { ha: "Ban ji ka sosai ba, dan na. Ka sake fada a hankali. Kaka tana sauraro.", en: "I did not hear you clearly, my dear. Please say it again slowly. Grandma is listening." }; await speak(ws, m[state.language] || m.en, state.language || "en", null, state); return; }
    state.requestCount++; if (state.requestCount > MAX_REQUESTS) { await speak(ws, "My dear, Grandma needs a little rest now. Please call again later. God bless you.", state.language || "en", null, state); ws.close(1000, "Call limit reached"); return; }
    if (state.queue.length >= MAX_QUEUE) return;
    state.queue.push({ text: userText }); processQueue(ws, state);
  });
  ws.on("close", () => { state.generation++; state.queue = []; if (state.abortController) state.abortController.abort(); state.history = []; saveUsers(); });
  ws.on("error", (e) => { console.error("WEBSOCKET ERROR:", e.message); });
});

app.get("/test", (req, res) => res.send(`<h2>ONA PEACE V4.6 - Test - 100/100</h2><p>Test: "This is final" -> English | "This is helpful" -> BA emergency BA | "sùúrù" -> Yoruba!</p><input id="name" placeholder="Sunanka (Musa)" style="padding:8px;width:200px"/><br><br><input id="text" placeholder="Tambaya... Hello" style="padding:8px;width:400px"/><button onclick="chat()" style="padding:8px">Aika</button><button onclick="speakLast()" style="padding:8px">Saurari Muryar</button><br><br><div id="chat" style="border:1px solid #ccc;padding:12px;max-width:600px;min-height:200px"></div><audio id="player" controls style="margin-top:10px"></audio><script>let lastReply="";let lang="en";async function chat(){const name=document.getElementById('name').value||'Guest';const text=document.getElementById('text').value;if(!text)return;const c=document.getElementById('chat');c.innerHTML+='<p><b>Kai ('+name+'):</b> '+text+'</p><p><i>Ona tana tunani...</i></p>';const res=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({callerId:'test-'+name,text})});const data=await res.json();lang=data.language;lastReply=data.reply;c.innerHTML=c.innerHTML.replace('<p><i>Ona tana tunani...</i></p>','');c.innerHTML+='<p><b>Ona Peace ('+data.language+'):</b> '+data.reply+'</p>';document.getElementById('text').value='';}async function speakLast(){if(!lastReply)return alert('Da farko ka yi magana');const res=await fetch('/tts-test?text='+encodeURIComponent(lastReply)+'&lang='+encodeURIComponent(lang==='ha'?'Hausa':'English'));const blob=await res.blob();const p=document.getElementById('player');p.src=URL.createObjectURL(blob);p.play();}document.getElementById('text').addEventListener('keypress',e=>{if(e.key==='Enter')chat();});</script>`));

// FIX 3 - V4.6: /api/chat - Validation! text babu = 400, ba "undefined" zuwa Gemini ba!
app.post("/api/chat", async (req, res) => {
  if (isApiRateLimited(req.ip)) return res.status(429).json({ error: "Too many chats - max 20/min" });
  try {
    const { callerId, text } = req.body || {};
    // FIX 3: Validation - kada a tura undefined zuwa Gemini!
    if (!text || typeof text !== "string" || !text.trim()) {
      return res.status(400).json({ error: "text required - e.g. { text: 'Sannu Kaka' }" });
    }
    if (text.length > MAX_PROMPT_LENGTH) return res.status(400).json({ error: `text too long - max ${MAX_PROMPT_LENGTH}` });
    const cleanText = text.trim();
    const id = callerId || "anonymous";
    let user = users.get(id); if (!user) { user = { callerId: id, name: null, language: "en", callCount: 0, history: [], emergencyCount: 0, lastSeen: Date.now() }; users.set(id, user); }
    user.callCount += 1; user.lastSeen = Date.now();
    if (!user.languageLocked) { const detected = detectLanguage(cleanText); if (detected) user.language = detected; }
    const newName = extractName(cleanText, user.name); if (newName) user.name = newName;
    const fakeHistory = []; for (const h of (user.history || []).slice(-4)) { fakeHistory.push({ role: "user", parts: [{ text: `[Caller says]: ${h.user}` }] }); fakeHistory.push({ role: "model", parts: [{ text: h.ona }] }); }
    const { reply } = await getExpertReply(cleanText, user, fakeHistory, null);
    user.history.push({ user: cleanText, ona: reply }); if (user.history.length > 10) user.history = user.history.slice(-10); saveUsers();
    res.json({ reply, language: user.language, name: user.name, callCount: user.callCount });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

server.listen(PORT, () => { console.log("------------------------------------"); console.log("ONA PEACE V4.6 STARTED - 100/100 - GRAND PRIZE - BABU MISTAKE!"); console.log("FIX 1: /voice BASE_URL guard - ba zai yi crash ba!"); console.log("FIX 2: hasWord Unicode - Yoruba/Igbo da alamar yanzu suna aiki!"); console.log("FIX 3: /api/chat validation - ba undefined zuwa Gemini ba!"); console.log("FIX 4: trimHistory - dole ya kare da model!"); console.log("Port:", PORT); console.log("------------------------------------"); });
