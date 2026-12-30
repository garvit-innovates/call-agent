import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const env = {
  port: Number(process.env.PORT) || 5000,
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ai_calling_agent',
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || '',
  elevenLabsApiKey: process.env.ELEVENLABS_API_KEY?.trim() || '',
  elevenLabsVoiceId: process.env.ELEVENLABS_VOICE_ID?.trim() || 'FGY2WhTYpPnrIDTdsKH5', // Default premade Laura (sweet female) voice
  exotelApiKey: process.env.EXOTEL_API_KEY?.trim() || '',
  exotelApiToken: process.env.EXOTEL_API_TOKEN?.trim() || '',
  exotelSid: process.env.EXOTEL_SID?.trim() || '',
  exotelSubdomain: process.env.EXOTEL_SUBDOMAIN?.trim() || 'api.exotel.com',
  exotelCallerId: process.env.EXOTEL_CALLER_ID?.trim() || '',
  exotelFlowId: process.env.EXOTEL_FLOW_ID?.trim() || '',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
};

export function getServiceReadiness() {
  return {
    gemini: Boolean(env.geminiApiKey),
    elevenLabs: Boolean(env.elevenLabsApiKey),
    exotel: Boolean(env.exotelApiKey && env.exotelApiToken && env.exotelSid),
  };
}
