import { WebSocketServer } from 'ws';
import { Call } from '../models/Call.js';
import { Conversation } from '../models/Conversation.js';
import { processCustomerMessage } from '../services/conversationService.js';
import { endCallSession } from '../services/callService.js';
import { pcm8kToWav, synthesizeSpeechPcm8k, transcribeAudio } from '../services/speechService.js';
import { emitCallEvent } from './socketHandler.js';

const DEFAULT_GREETING = 'Hello! Thank you for answering. May I kindly know your good name, please?';
let cachedGreetingPcm8k = null;
let cachedRepromptPcm8k = null;

async function getCachedPcm8k(text, cacheType) {
  if (cacheType === 'greeting' && cachedGreetingPcm8k) return cachedGreetingPcm8k;
  if (cacheType === 'reprompt' && cachedRepromptPcm8k) return cachedRepromptPcm8k;
  const pcm = await synthesizeSpeechPcm8k(text);
  if (cacheType === 'greeting') cachedGreetingPcm8k = pcm;
  if (cacheType === 'reprompt') cachedRepromptPcm8k = pcm;
  return pcm;
}

function computeRms(pcmBuffer) {
  let sum = 0;
  const samples = Math.floor(pcmBuffer.length / 2);
  if (samples === 0) return 0;
  for (let i = 0; i < samples; i += 1) {
    const val = pcmBuffer.readInt16LE(i * 2);
    sum += val * val;
  }
  return Math.sqrt(sum / samples);
}

function sendAudioFrames(ws, streamSid, pcm8k) {
  const CHUNK_SIZE = 1600; // 100ms at 8kHz 16-bit mono (multiple of 320 bytes)
  const remainder = pcm8k.length % 320;
  const padded =
    remainder === 0
      ? pcm8k
      : Buffer.concat([pcm8k, Buffer.alloc(320 - remainder)]);

  for (let offset = 0; offset < padded.length; offset += CHUNK_SIZE) {
    if (ws.readyState !== 1) break;
    const chunk = padded.subarray(offset, offset + CHUNK_SIZE);
    ws.send(
      JSON.stringify({
        event: 'media',
        stream_sid: streamSid,
        media: { payload: chunk.toString('base64') },
      })
    );
  }
  console.log(`[Exotel WS] Sent ${padded.length} bytes of 8kHz PCM audio`);
}

export function registerExotelVoicebotWs(httpServer) {
  const wss = new WebSocketServer({ server: httpServer, path: '/ws/exotel-voicebot' });

  wss.on('connection', (ws) => {
    console.log('[Exotel WS] Voicebot WebSocket connected');

    let streamSid = null;
    let callId = null;
    let isProcessing = false;
    let isEnding = false;
    let isBotSpeaking = false;
    let botSpeakingTimer = null;
    let idleTimer = null;
    let missedPrompts = 0;
    let speechChunks = [];
    let preSpeechBuffer = [];
    let consecutiveSpeechFrames = 0;
    let hasSpeechStarted = false;
    let silenceFrames = 0;
    let bargeInFrames = 0;

    const SPEECH_RMS_THRESHOLD = 210; // Catches quiet mobile mics while avoiding line noise
    const SPEECH_START_FRAMES = 4; // Require 80ms of speech before triggering
    const BARGE_IN_RMS_THRESHOLD = 2000; // High threshold so phone speaker echo never cuts off AI mid-sentence
    const BARGE_IN_FRAMES_REQUIRED = 10; // 200ms sustained loud speech to interrupt
    const SILENCE_FRAMES_TO_FLUSH = 32; // ~640ms natural pause so full sentences are captured
    const MIN_UTTERANCE_BYTES = 4800; // 0.3s minimum
    const IDLE_TIMEOUT_MS = 9000;
    const FILLER_REGEX = /^(\[.*\]|\(.*\)|mm-hmm|hmm|uh|um|uh-huh|mhm|ah|laughs|laughter)\.?$/i;

    function clearIdleTimer() {
      if (idleTimer) {
        clearTimeout(idleTimer);
        idleTimer = null;
      }
    }

    function scheduleIdlePrompt() {
      clearIdleTimer();
      idleTimer = setTimeout(async () => {
        if (ws.readyState !== 1 || isProcessing || isBotSpeaking || hasSpeechStarted) return;
        missedPrompts += 1;
        if (missedPrompts > 2) {
          console.log('[Exotel WS] Caller silent after 2 prompts, ending call.');
          ws.close(1000, 'Caller unresponsive');
          return;
        }
        try {
          const promptText = "Sorry, I didn't hear you—could you please repeat that?";
          const pcm = await getCachedPcm8k(promptText, 'reprompt');
          sendAudioFrames(ws, streamSid, pcm);
          markBotSpeaking(pcm.length);
        } catch (err) {
          console.error('[Exotel WS] Idle prompt error:', err.message);
        }
      }, IDLE_TIMEOUT_MS);
    }

    function markBotSpeaking(pcmBytes) {
      isBotSpeaking = true;
      clearIdleTimer();
      clearTimeout(botSpeakingTimer);
      const durationMs = Math.ceil((pcmBytes / 16000) * 1000) + 250;
      botSpeakingTimer = setTimeout(() => {
        isBotSpeaking = false;
        scheduleIdlePrompt();
      }, durationMs);
    }

    async function flushUtterance() {
      if (isProcessing || speechChunks.length === 0 || !callId) return;
      isProcessing = true;
      clearIdleTimer();

      const combinedPcm = Buffer.concat(speechChunks);
      speechChunks = [];
      preSpeechBuffer = [];
      hasSpeechStarted = false;
      silenceFrames = 0;

      if (combinedPcm.length < MIN_UTTERANCE_BYTES) {
        isProcessing = false;
        scheduleIdlePrompt();
        return;
      }

      try {
        const wavBuffer = pcm8kToWav(combinedPcm);
        const stt = await transcribeAudio({
          buffer: wavBuffer,
          mimetype: 'audio/wav',
          filename: 'exotel-utterance.wav',
        });

        const text = stt.text?.trim();
        if (!text) {
          // Never go mute if STT couldn't hear clearly — ask caller to repeat
          const repromptText = "Sorry, I didn't catch that clearly—could you say it once more?";
          const pcm = await getCachedPcm8k(repromptText, 'reprompt');
          sendAudioFrames(ws, streamSid, pcm);
          markBotSpeaking(pcm.length);
          isProcessing = false;
          return;
        }
        if (FILLER_REGEX.test(text)) {
          console.log('[Exotel WS] Ignored filler:', text);
          isProcessing = false;
          scheduleIdlePrompt();
          return;
        }

        missedPrompts = 0;
        console.log('[Exotel WS] Customer:', text);
        emitCallEvent('conversation:user-message', {
          callId,
          message: { role: 'user', text, timestamp: new Date().toISOString() },
        });

        const turn = await processCustomerMessage({ callId, messageText: text });
        console.log('[Exotel WS] AI:', turn.assistantMessage.text);
        emitCallEvent('conversation:ai-message', {
          callId,
          message: turn.assistantMessage,
          metadata: turn.metadata,
        });

        const replyPcm = await synthesizeSpeechPcm8k(turn.assistantMessage.text);
        sendAudioFrames(ws, streamSid, replyPcm);

        if (turn.metadata?.shouldEndCall) {
          isEnding = true;
          clearIdleTimer();
          clearTimeout(botSpeakingTimer);
          const playbackMs = Math.ceil((replyPcm.length / 16000) * 1000) + 900;
          setTimeout(async () => {
            try {
              await endCallSession({ callId });
              emitCallEvent('call:ended', { callId, callStatus: 'Completed' });
            } catch (e) {
              console.error('[Exotel WS] End session error:', e.message);
            }
            if (ws.readyState === 1) {
              ws.close(1000, 'Conversation completed');
            }
          }, playbackMs);
        } else {
          markBotSpeaking(replyPcm.length);
        }
      } catch (err) {
        console.error('[Exotel WS] Pipeline error:', err.message);
        scheduleIdlePrompt();
      } finally {
        isProcessing = false;
      }
    }

    ws.on('message', async (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw.toString('utf8'));
      } catch {
        return;
      }

      if (msg.event !== 'media') {
        console.log('[Exotel WS] Event:', msg.event, JSON.stringify(msg));
      }

      if (msg.event === 'start') {
        streamSid = msg.stream_sid || msg.start?.stream_sid || 'stream';
        const exotelCallSid = msg.start?.call_sid;
        const fromNumber = msg.start?.from || '+919992123807';

        try {
          let call = exotelCallSid
            ? await Call.findOne({ externalCallSid: exotelCallSid })
            : null;

          let greetingText = DEFAULT_GREETING;
          if (!call) {
            call = await Call.create({
              customerPhone: fromNumber,
              callMode: 'exotel',
              callStatus: 'Active',
              startTime: new Date(),
              externalCallSid: exotelCallSid || `exotel-ws-${Date.now()}`,
            });
            await Conversation.create({
              callId: call._id,
              customerPhone: fromNumber,
              messages: [{ role: 'assistant', text: greetingText, timestamp: new Date() }],
              language: 'English',
            });
          } else {
            const conv = await Conversation.findOne({ callId: call._id });
            greetingText = conv?.messages?.[0]?.text || greetingText;
          }

          callId = String(call._id);
          const greetingPcm = await getCachedPcm8k(greetingText, 'greeting');
          sendAudioFrames(ws, streamSid, greetingPcm);
          markBotSpeaking(greetingPcm.length);
        } catch (err) {
          console.error('[Exotel WS] Start error:', err.message);
        }
      } else if (msg.event === 'media' && msg.media?.payload) {
        if (isProcessing || isEnding) return;
        const pcm = Buffer.from(msg.media.payload, 'base64');
        const rms = computeRms(pcm);

        if (isBotSpeaking) {
          if (rms >= BARGE_IN_RMS_THRESHOLD) {
            bargeInFrames += 1;
            if (bargeInFrames >= BARGE_IN_FRAMES_REQUIRED) {
              isBotSpeaking = false;
              clearTimeout(botSpeakingTimer);
              bargeInFrames = 0;
              if (ws.readyState === 1 && streamSid) {
                ws.send(JSON.stringify({ event: 'clear', stream_sid: streamSid }));
              }
              hasSpeechStarted = true;
              silenceFrames = 0;
              speechChunks.push(...preSpeechBuffer, pcm);
              preSpeechBuffer = [];
            }
          } else {
            bargeInFrames = 0;
          }
          return;
        }

        if (rms >= SPEECH_RMS_THRESHOLD) {
          consecutiveSpeechFrames += 1;
          if (!hasSpeechStarted && consecutiveSpeechFrames >= SPEECH_START_FRAMES) {
            hasSpeechStarted = true;
            clearIdleTimer();
            speechChunks.push(...preSpeechBuffer);
            preSpeechBuffer = [];
          }
          if (hasSpeechStarted) {
            silenceFrames = 0;
            speechChunks.push(pcm);
          } else {
            preSpeechBuffer.push(pcm);
          }
        } else if (hasSpeechStarted) {
          consecutiveSpeechFrames = 0;
          speechChunks.push(pcm);
          silenceFrames += 1;
          if (silenceFrames >= SILENCE_FRAMES_TO_FLUSH) {
            flushUtterance();
          }
        } else {
          consecutiveSpeechFrames = 0;
          preSpeechBuffer.push(pcm);
          if (preSpeechBuffer.length > 5) preSpeechBuffer.shift();
        }
      } else if (msg.event === 'stop') {
        console.log('[Exotel WS] Stream stopped');
        clearIdleTimer();
        clearTimeout(botSpeakingTimer);
        if (callId) {
          try {
            await endCallSession({ callId });
            emitCallEvent('call:ended', { callId, callStatus: 'Completed' });
          } catch {
            // already ended
          }
        }
      }
    });

    ws.on('close', async () => {
      console.log('[Exotel WS] WebSocket closed');
      clearIdleTimer();
      clearTimeout(botSpeakingTimer);
      if (callId) {
        try {
          await endCallSession({ callId });
          emitCallEvent('call:ended', { callId, callStatus: 'Completed' });
        } catch {
          // ignore
        }
      }
    });
  });

  console.log('[Exotel WS] Voicebot WebSocket ready at /ws/exotel-voicebot');
  getCachedPcm8k(DEFAULT_GREETING, 'greeting')
    .then((buf) => console.log(`[Exotel WS] Pre-cached greeting PCM (${buf.length} bytes)`))
    .catch((err) => console.warn('[Exotel WS] Greeting pre-cache skipped:', err.message));
  getCachedPcm8k("Sorry, I didn't hear you—could you please repeat that?", 'reprompt')
    .catch(() => {});
}
