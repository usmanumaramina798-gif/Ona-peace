// tts.js - ONA PEACE V4.6 - Gemini Kore TTS -> mulaw 8kHz for Twilio
// Input: text + language -> Output: { mulaw: Buffer }
"use strict";
require("dotenv").config();

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const TTS_MODEL = process.env.GEMINI_TTS_MODEL || "gemini-2.5-flash-preview-tts";

// ---- G.711 mu-law encode: PCM 16-bit -> mulaw 8-bit ----
// Wannan shi ne abin da Twilio ke so - 8000 samples / second, 8-bit
function linearToMulaw(sample) {
  let sign = 0;
  if (sample < 0) { sign = 0x80; sample = -sample; }
  if (sample > 32767) sample = 32767;
  sample += 33;
  let exponent = 7;
  for (let expMask = 0x4000; expMask > 0 && (sample & expMask) === 0; expMask >>= 1) exponent--;
  const mantissa = (sample >> (exponent + 3)) & 0x0F;
  const mulaw = ~(sign | (exponent << 4) | mantissa);
  return mulaw & 0xFF;
}

// ---- Resample: 24000 Hz (Gemini) -> 8000 Hz (Twilio) ----
// Gemini yana ba mu 24000, Twilio yana so 8000 - mu dauki 1 daga cikin 3
function pcm24kToMulaw8k(pcm24k) {
  // pcm24k = Buffer, 16-bit LE, mono, 24000Hz
  const out = Buffer.alloc(Math.floor(pcm24k.length / 2 / 3));
  let outIdx = 0;
  // Dauki kowane sample na 3 - 24000 / 3 = 8000
  for (let i = 0; i + 1 < pcm24k.length; i += 2 * 3) {
    const sample = pcm24k.readInt16LE(i);
    out[outIdx++] = linearToMulaw(sample);
  }
  return out.slice(0, outIdx);
}

// ---- Voice map: Kaka tana magana da murya mai dumi ----
function getVoiceName(language) {
  const l = String(language || "English").toLowerCase();
  // Kore = murya mace mai dumi - ta fi dacewa da Kaka!
  // Idan kina son canza murya a gaba: Puck, Charon, Fenrir, Kore
  if (l.includes("hausa")) return "Kore";
  if (l.includes("yoruba")) return "Kore";
  if (l.includes("igbo")) return "Kore";
  if (l.includes("french")) return "Kore";
  return "Kore"; // English ma - Kore
}

async function generateSpeechMulaw(text, opts = {}) {
  const cleanText = String(text || "").trim().slice(0, 1000);
  if (!cleanText) throw new Error("TTS: text empty");
  if (!GEMINI_API_KEY) throw new Error("TTS: GEMINI_API_KEY missing");

  const language = opts.language || "English";
  const voiceName = getVoiceName(language);
  const signal = opts.signal || null;

  // Prompt don Kaka - murya a hankali, mai dumi, ba robot ba
  const prompt = `Speak slowly, warmly, like a 75-year-old Nigerian grandmother. Soft, calm, caring. Short pauses between sentences. Language: ${language}. Text: ${cleanText}`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${TTS_MODEL}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName } }
        }
      }
    })
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error?.message || `Gemini TTS failed: ${res.status}`);

  const audioPart = data.candidates?.[0]?.content?.parts?.find(p => p.inlineData?.data);
  if (!audioPart) throw new Error("Gemini TTS: no audio returned");

  const pcm24k = Buffer.from(audioPart.inlineData.data, "base64");
  const mulaw = pcm24kToMulaw8k(pcm24k);

  if (!mulaw.length) throw new Error("Gemini TTS: empty audio");
  return { mulaw };
}

module.exports = { generateSpeechMulaw };
