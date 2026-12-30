import axios from 'axios';
import { env } from '../src/config/env.js';

async function run() {
  const gRes = await axios.get('https://generativelanguage.googleapis.com/v1beta/models', {
    params: { key: env.geminiApiKey },
    validateStatus: () => true,
  });
  console.log('Gemini models status:', gRes.status);
  if (gRes.data?.models) {
    console.log(
      'Flash models:',
      gRes.data.models
        .filter((m) => m.name.includes('flash') && m.supportedGenerationMethods?.includes('generateContent'))
        .map((m) => m.name)
    );
  } else {
    console.log('Gemini error:', JSON.stringify(gRes.data));
  }

  const eRes = await axios.get('https://api.elevenlabs.io/v1/voices', {
    headers: { 'xi-api-key': env.elevenLabsApiKey },
    validateStatus: () => true,
  });
  console.log('ElevenLabs voices status:', eRes.status);
  if (eRes.data?.voices) {
    console.log(
      'Premade voices:',
      eRes.data.voices
        .filter((v) => v.category === 'premade')
        .map((v) => `${v.voice_id} (${v.name})`)
        .slice(0, 10)
    );
  }
}

run();
