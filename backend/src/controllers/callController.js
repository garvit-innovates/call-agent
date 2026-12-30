import {
  startCallSession,
  endCallSession,
  clearActiveCalls,
  getRecentCalls,
  getCallById,
} from '../services/callService.js';
import { synthesizeSpeech } from '../services/speechService.js';
import { emitCallEvent } from '../sockets/socketHandler.js';
import { getServiceReadiness } from '../config/env.js';

export async function startCall(req, res, next) {
  try {
    const { phoneNumber, mode, customerName, confirmRealCall } = req.validatedBody;

    const result = await startCallSession({
      phoneNumber,
      mode,
      customerName,
      confirmRealCall,
    });

    emitCallEvent('call:started', {
      callId: result.call._id,
      customerPhone: result.call.customerPhone,
      callMode: result.call.callMode,
      callStatus: result.call.callStatus,
    });

    emitCallEvent('call:status', {
      callId: result.call._id,
      status: 'Speaking',
    });

    emitCallEvent('conversation:ai-message', {
      callId: result.call._id,
      message: result.greeting,
    });

    // Generate TTS audio for greeting only in browser mock mode (never play on laptop for Exotel calls)
    let greetingAudioBase64 = null;
    let ttsError = null;
    if (mode === 'mock' && getServiceReadiness().elevenLabs) {
      try {
        emitCallEvent('ai:speaking', { callId: result.call._id, speaking: true });
        const audioBuffer = await synthesizeSpeech(result.greeting.text);
        greetingAudioBase64 = audioBuffer.toString('base64');
      } catch (err) {
        ttsError = err.message;
      }
    }

    res.status(201).json({
      success: true,
      data: {
        call: result.call,
        conversation: result.conversation,
        greeting: result.greeting,
        greetingAudioBase64,
        ttsError,
      },
    });
  } catch (err) {
    emitCallEvent('call:error', { message: err.message });
    next(err);
  }
}

export async function endCall(req, res, next) {
  try {
    const { callId, duration } = req.body;
    const result = await endCallSession({ callId, duration });

    emitCallEvent('call:ended', {
      callId: result.call._id,
      callStatus: result.call.callStatus,
      duration: result.call.duration,
      leadStatus: result.call.leadStatus,
      summary: result.call.summary,
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function clearAllActiveCalls(_req, res, next) {
  try {
    const result = await clearActiveCalls();
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function listCalls(req, res, next) {
  try {
    const limit = Math.min(Number(req.query.limit) || 30, 100);
    const calls = await getRecentCalls(limit);
    res.status(200).json({
      success: true,
      data: calls,
    });
  } catch (err) {
    next(err);
  }
}

export async function getCallDetails(req, res, next) {
  try {
    const call = await getCallById(req.params.id);
    res.status(200).json({
      success: true,
      data: call,
    });
  } catch (err) {
    next(err);
  }
}
