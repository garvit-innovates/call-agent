import {
  processCustomerMessage,
  getConversationByCallId,
  generateAndSaveSummary,
} from '../services/conversationService.js';
import { transcribeAudio, synthesizeSpeech } from '../services/speechService.js';
import { emitCallEvent } from '../sockets/socketHandler.js';
import { AppError } from '../utils/errors.js';

export async function sendMessage(req, res, next) {
  try {
    const { callId, message } = req.body;

    emitCallEvent('conversation:user-message', {
      callId,
      message: { role: 'user', text: message.trim(), timestamp: new Date().toISOString() },
    });
    emitCallEvent('ai:thinking', { callId, thinking: true });
    emitCallEvent('call:status', { callId, status: 'Thinking' });

    const result = await processCustomerMessage({ callId, messageText: message });

    emitCallEvent('ai:thinking', { callId, thinking: false });
    emitCallEvent('conversation:ai-message', {
      callId,
      message: result.assistantMessage,
      metadata: result.metadata,
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    emitCallEvent('call:error', { callId: req.body?.callId, message: err.message });
    next(err);
  }
}

export async function getConversation(req, res, next) {
  try {
    const conversation = await getConversationByCallId(req.params.callId);
    res.status(200).json({
      success: true,
      data: conversation,
    });
  } catch (err) {
    next(err);
  }
}

export async function summarizeConversation(req, res, next) {
  try {
    const summary = await generateAndSaveSummary(req.params.callId);
    res.status(200).json({
      success: true,
      data: summary,
    });
  } catch (err) {
    next(err);
  }
}

export async function transcribeCustomerAudio(req, res, next) {
  try {
    if (!req.file) {
      throw new AppError('Audio file is required.', 400, 'MISSING_AUDIO_FILE');
    }

    const callId = req.body?.callId;
    if (callId) {
      emitCallEvent('ai:listening', { callId, listening: true });
    }

    const transcription = await transcribeAudio({
      buffer: req.file.buffer,
      mimetype: req.file.mimetype || 'audio/webm',
      filename: req.file.originalname || 'recording.webm',
    });

    res.status(200).json({
      success: true,
      data: transcription,
    });
  } catch (err) {
    next(err);
  }
}

export async function speakAiText(req, res, next) {
  try {
    const { text, callId } = req.body || {};
    if (!text || typeof text !== 'string' || !text.trim()) {
      throw new AppError('text is required for speech synthesis.', 400, 'INVALID_TEXT');
    }

    if (callId) {
      emitCallEvent('ai:speaking', { callId, speaking: true });
      emitCallEvent('call:status', { callId, status: 'Speaking' });
    }

    const audioBuffer = await synthesizeSpeech(text);

    res.set({
      'Content-Type': 'audio/mpeg',
      'Content-Length': audioBuffer.length,
      'Cache-Control': 'no-store',
    });
    res.status(200).send(audioBuffer);
  } catch (err) {
    next(err);
  }
}
