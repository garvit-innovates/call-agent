import axios from 'axios';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

function ensureElevenLabsKey() {
  if (!env.elevenLabsApiKey) {
    throw new AppError(
      'ELEVENLABS_API_KEY is not configured in backend/.env. Please add your ElevenLabs API key.',
      503,
      'ELEVENLABS_NOT_CONFIGURED'
    );
  }
}

/**
 * Transcribe audio buffer using ElevenLabs Speech-to-Text API.
 */
export async function transcribeAudio({ buffer, mimetype = 'audio/webm', filename = 'audio.webm' }) {
  ensureElevenLabsKey();

  if (!buffer || buffer.length === 0) {
    throw new AppError('Empty audio recording received.', 400, 'EMPTY_AUDIO');
  }

  try {
    const formData = new FormData();
    const blob = new Blob([buffer], { type: mimetype });
    formData.append('file', blob, filename);
    formData.append('model_id', 'scribe_v1');
    formData.append('language_code', 'en');

    const response = await axios.post(
      'https://api.elevenlabs.io/v1/speech-to-text',
      formData,
      {
        headers: {
          'xi-api-key': env.elevenLabsApiKey,
        },
        timeout: 25000,
      }
    );

    const text = response.data?.text?.trim() || '';
    return {
      text,
      languageCode: response.data?.language_code || null,
    };
  } catch (err) {
    const status = err.response?.status || 502;
    const detail =
      err.response?.data?.detail?.message ||
      err.response?.data?.detail ||
      err.message;
    console.error('[ElevenLabs STT] Error:', detail);
    throw new AppError(
      `ElevenLabs Speech-to-Text failed: ${detail}`,
      status,
      'ELEVENLABS_STT_ERROR'
    );
  }
}

/**
 * Convert text to speech audio (MP3 buffer) using ElevenLabs Text-to-Speech API.
 */
export async function synthesizeSpeech(text) {
  ensureElevenLabsKey();

  if (!text || !text.trim()) {
    throw new AppError('Text is required for speech synthesis.', 400, 'EMPTY_TEXT');
  }

  const voiceId = env.elevenLabsVoiceId || '21m00Tcm4TlvDq8ikWAM';

  try {
    const response = await axios.post(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?optimize_streaming_latency=3`,
      {
        text: text.trim(),
        model_id: 'eleven_flash_v2_5',
        voice_settings: {
          stability: 0.45,
          similarity_boost: 0.78,
          speed: 1.08,
        },
      },
      {
        headers: {
          'xi-api-key': env.elevenLabsApiKey,
          'Content-Type': 'application/json',
          Accept: 'audio/mpeg',
        },
        responseType: 'arraybuffer',
        timeout: 25000,
      }
    );

    return Buffer.from(response.data);
  } catch (err) {
    let detail = err.message;
    if (err.response?.data) {
      try {
        const parsed = JSON.parse(Buffer.from(err.response.data).toString('utf8'));
        detail = parsed?.detail?.message || parsed?.detail || detail;
      } catch {
        // Keep original message
      }
    }
    const status = err.response?.status || 502;
    console.error('[ElevenLabs TTS] Error:', detail);
    throw new AppError(
      `ElevenLabs Text-to-Speech failed: ${detail}`,
      status,
      'ELEVENLABS_TTS_ERROR'
    );
  }
}

/**
 * Downsample 16kHz 16-bit mono PCM buffer to 8kHz 16-bit mono PCM.
 */
function downsample16kTo8k(pcm16k) {
  const sampleCount = Math.floor(pcm16k.length / 4);
  const out = Buffer.allocUnsafe(sampleCount * 2);
  for (let i = 0; i < sampleCount; i += 1) {
    out.writeInt16LE(pcm16k.readInt16LE(i * 4), i * 2);
  }
  return out;
}

/**
 * Wrap raw 8kHz 16-bit mono PCM in a 44-byte WAV header for STT.
 */
export function pcm8kToWav(pcmBuffer) {
  const header = Buffer.alloc(44);
  const dataSize = pcmBuffer.length;
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // Mono
  header.writeUInt32LE(8000, 24); // 8kHz
  header.writeUInt32LE(16000, 28); // Byte rate
  header.writeUInt16LE(2, 32); // Block align
  header.writeUInt16LE(16, 34); // Bits per sample
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);
  return Buffer.concat([header, pcmBuffer]);
}

/**
 * Synthesize text to 8kHz 16-bit mono PCM for Exotel Voicebot WebSocket.
 */
export async function synthesizeSpeechPcm8k(text) {
  ensureElevenLabsKey();
  const voiceId = env.elevenLabsVoiceId || 'EXAVITQu4vr4xnSDxMaL';
  const response = await axios.post(
    `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=pcm_16000&optimize_streaming_latency=3`,
    {
      text: text.trim(),
      model_id: 'eleven_flash_v2_5',
      voice_settings: { stability: 0.45, similarity_boost: 0.78, speed: 1.08 },
    },
    {
      headers: {
        'xi-api-key': env.elevenLabsApiKey,
        'Content-Type': 'application/json',
      },
      responseType: 'arraybuffer',
      timeout: 25000,
    }
  );
  return downsample16kTo8k(Buffer.from(response.data));
}
