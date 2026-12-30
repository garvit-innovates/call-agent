import axios from 'axios';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { connectDatabase } from '../src/config/database.js';
import { Call } from '../src/models/Call.js';
import { Conversation } from '../src/models/Conversation.js';
import {
  generateOpeningGreeting,
  generateConversationTurn,
  generateCallSummary,
} from '../src/services/aiService.js';
import { synthesizeSpeech, transcribeAudio } from '../src/services/speechService.js';

function maskStatus(val) {
  if (!val || !String(val).trim()) return 'MISSING';
  return `CONFIGURED (len=${String(val).trim().length})`;
}

async function run() {
  console.log('=== 1. ENVIRONMENT VARIABLES ===');
  console.log('PORT:', env.port);
  console.log('MONGODB_URI:', env.mongodbUri ? 'CONFIGURED' : 'MISSING');
  console.log('GEMINI_API_KEY:', maskStatus(env.geminiApiKey));
  console.log('ELEVENLABS_API_KEY:', maskStatus(env.elevenLabsApiKey));
  console.log('ELEVENLABS_VOICE_ID:', env.elevenLabsVoiceId ? `CONFIGURED (${env.elevenLabsVoiceId})` : 'MISSING');
  console.log('EXOTEL_API_KEY:', maskStatus(env.exotelApiKey));
  console.log('EXOTEL_API_TOKEN:', maskStatus(env.exotelApiToken));
  console.log('EXOTEL_SID:', env.exotelSid ? `CONFIGURED (${env.exotelSid})` : 'MISSING');
  console.log('EXOTEL_SUBDOMAIN:', env.exotelSubdomain || 'MISSING');
  console.log('EXOTEL_CALLER_ID:', env.exotelCallerId ? `CONFIGURED (${env.exotelCallerId})` : 'MISSING');

  console.log('\n=== 2. MONGODB CRUD TEST ===');
  const dbOk = await connectDatabase();
  console.log('MongoDB connected:', dbOk);
  if (dbOk) {
    const tempCall = await Call.create({
      customerPhone: '+910000000000',
      customerName: 'HealthCheckTemp',
      callMode: 'mock',
      callStatus: 'Active',
    });
    const tempConv = await Conversation.create({
      callId: tempCall._id,
      customerPhone: '+910000000000',
      messages: [{ role: 'user', text: 'Test message', timestamp: new Date() }],
    });
    const found = await Conversation.findOne({ callId: tempCall._id }).lean();
    await Call.updateOne({ _id: tempCall._id }, { callStatus: 'Completed' });
    await Conversation.deleteOne({ _id: tempConv._id });
    await Call.deleteOne({ _id: tempCall._id });
    console.log('MongoDB CRUD (Create/Read/Update/Delete temp): PASS, messages:', found?.messages?.length);
  }

  console.log('\n=== 3. GEMINI API TEST ===');
  if (!env.geminiApiKey) {
    console.log('GEMINI: SKIPPED (missing key)');
  } else {
    try {
      const greeting = await generateOpeningGreeting({
        customerPhone: '+919999999999',
        customerName: 'Aarav',
      });
      console.log('Gemini Opening Greeting PASS:', greeting.responseText);

      const enTurn = await generateConversationTurn({
        customerPhone: '+919999999999',
        customerName: 'Aarav',
        messages: [{ role: 'assistant', text: greeting.responseText }],
        latestMessage: 'Yes, I am interested. Can you tell me if it supports Hindi?',
      });
      console.log('Gemini English Turn PASS:', JSON.stringify(enTurn));

      const hiTurn = await generateConversationTurn({
        customerPhone: '+919999999999',
        customerName: 'Aarav',
        messages: [
          { role: 'assistant', text: greeting.responseText },
          { role: 'user', text: 'Yes, I am interested. Can you tell me if it supports Hindi?' },
          { role: 'assistant', text: enTurn.responseText },
        ],
        latestMessage: 'बहुत बढ़िया, क्या आप मुझे कल सुबह 11 बजे डेमो दे सकते हैं?',
      });
      console.log('Gemini Hindi Turn PASS:', JSON.stringify(hiTurn));

      const hinglishTurn = await generateConversationTurn({
        customerPhone: '+919999999999',
        customerName: 'Aarav',
        messages: [
          { role: 'assistant', text: greeting.responseText },
          { role: 'user', text: 'बहुत बढ़िया, क्या आप मुझे कल सुबह 11 बजे डेमो दे सकते हैं?' },
          { role: 'assistant', text: hiTurn.responseText },
        ],
        latestMessage: 'Haan bhai, 11 AM done rakho, mera naam Aarav hai aur team 15 logon ki hai.',
      });
      console.log('Gemini Hinglish + Context Turn PASS:', JSON.stringify(hinglishTurn));

      const summary = await generateCallSummary({
        customerPhone: '+919999999999',
        customerName: 'Aarav',
        messages: [
          { role: 'assistant', text: greeting.responseText },
          { role: 'user', text: 'Haan bhai, 11 AM done rakho, mera naam Aarav hai aur team 15 logon ki hai.' },
          { role: 'assistant', text: hinglishTurn.responseText },
        ],
      });
      console.log('Gemini Summary PASS:', JSON.stringify(summary));
    } catch (err) {
      console.log('GEMINI FAIL:', err.message);
    }
  }

  console.log('\n=== 4. ELEVENLABS API TEST ===');
  if (!env.elevenLabsApiKey) {
    console.log('ELEVENLABS: SKIPPED (missing key)');
  } else {
    try {
      const userRes = await axios.get('https://api.elevenlabs.io/v1/user', {
        headers: { 'xi-api-key': env.elevenLabsApiKey },
        timeout: 10000,
      });
      console.log('ElevenLabs Auth PASS. Tier:', userRes.data?.subscription?.tier, 'Char count:', userRes.data?.subscription?.character_count, '/', userRes.data?.subscription?.character_limit);

      const voiceRes = await axios.get(`https://api.elevenlabs.io/v1/voices/${env.elevenLabsVoiceId}`, {
        headers: { 'xi-api-key': env.elevenLabsApiKey },
        timeout: 10000,
        validateStatus: () => true,
      });
      console.log('ElevenLabs Voice Check:', voiceRes.status, voiceRes.data?.name || voiceRes.data?.detail?.message || 'Unknown');

      const ttsBuf = await synthesizeSpeech('Hello! This is an ElevenLabs voice test.');
      console.log('ElevenLabs TTS PASS. Audio bytes:', ttsBuf.length);

      // Test STT with the generated MP3 buffer!
      try {
        const sttRes = await transcribeAudio({
          buffer: ttsBuf,
          mimetype: 'audio/mpeg',
          filename: 'tts-test.mp3',
        });
        console.log('ElevenLabs STT PASS. Transcript:', JSON.stringify(sttRes));
      } catch (sttErr) {
        console.log('ElevenLabs STT FAIL:', sttErr.message);
      }
    } catch (err) {
      console.log('ELEVENLABS FAIL:', err.response?.status, err.message);
    }
  }

  console.log('\n=== 5. EXOTEL API TEST ===');
  if (!env.exotelApiKey || !env.exotelApiToken || !env.exotelSid) {
    console.log('EXOTEL: SKIPPED (missing credentials)');
  } else {
    const auth = Buffer.from(`${env.exotelApiKey}:${env.exotelApiToken}`).toString('base64');
    for (const subdomain of [env.exotelSubdomain, 'api.exotel.com', 'api.in.exotel.com'].filter((v, i, a) => v && a.indexOf(v) === i)) {
      try {
        const accRes = await axios.get(`https://${subdomain}/v1/Accounts/${env.exotelSid}`, {
          headers: { Authorization: `Basic ${auth}` },
          timeout: 10000,
          validateStatus: () => true,
        });
        console.log(`Exotel [${subdomain}] Account status:`, accRes.status, accRes.data?.RestException?.Message || accRes.data?.TwilioResponse?.Account?.Status || JSON.stringify(accRes.data).slice(0, 250));

        if (accRes.status === 200) {
          const phoneRes = await axios.get(`https://${subdomain}/v1/Accounts/${env.exotelSid}/IncomingPhoneNumbers`, {
            headers: { Authorization: `Basic ${auth}` },
            timeout: 10000,
            validateStatus: () => true,
          });
          console.log(`Exotel [${subdomain}] IncomingPhoneNumbers:`, phoneRes.status, JSON.stringify(phoneRes.data).slice(0, 350));
        }
      } catch (err) {
        console.log(`Exotel [${subdomain}] Error:`, err.message);
      }
    }
  }

  await mongoose.disconnect();
}

run().catch((e) => {
  console.error('Fatal healthcheck error:', e);
  process.exit(1);
});
