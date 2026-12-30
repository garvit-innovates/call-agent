import { Call } from '../models/Call.js';
import { Conversation } from '../models/Conversation.js';
import { getTelephonyProvider } from './telephonyService.js';
import { generateOpeningGreeting, generateCallSummary } from './aiService.js';
import { AppError } from '../utils/errors.js';

export async function startCallSession({ phoneNumber, mode = 'mock', customerName = null, confirmRealCall = false }) {
  // Duplicate active call prevention
  const existingActive = await Call.findOne({
    callStatus: { $in: ['Connecting', 'Active'] },
  });

  if (existingActive) {
    throw new AppError(
      `An active call session is already in progress (${existingActive.customerPhone}). Please end it before starting a new call.`,
      409,
      'DUPLICATE_ACTIVE_CALL'
    );
  }

  const provider = getTelephonyProvider(mode);
  const telephonyResult = await provider.initiateCall({ phoneNumber, confirmRealCall });

  const call = await Call.create({
    customerPhone: phoneNumber,
    customerName,
    callMode: mode,
    callStatus: telephonyResult.status === 'Active' ? 'Active' : 'Connecting',
    startTime: new Date(),
    externalCallSid: telephonyResult.externalCallSid,
  });

  const greetingTurn = await generateOpeningGreeting({
    customerPhone: phoneNumber,
    customerName,
  });

  const initialMessage = {
    role: 'assistant',
    text: greetingTurn.responseText,
    timestamp: new Date(),
  };

  const conversation = await Conversation.create({
    callId: call._id,
    customerPhone: phoneNumber,
    messages: [initialMessage],
    language: greetingTurn.detectedLanguage || 'English',
  });

  return {
    call,
    conversation,
    greeting: initialMessage,
  };
}

export async function endCallSession({ callId, duration }) {
  const call = await Call.findById(callId);
  if (!call) {
    throw new AppError('Call session not found.', 404, 'CALL_NOT_FOUND');
  }

  if (call.callStatus === 'Completed' || call.callStatus === 'Failed') {
    const existingConv = await Conversation.findOne({ callId: call._id });
    return { call, conversation: existingConv };
  }

  const endTime = new Date();
  const computedDuration =
    typeof duration === 'number'
      ? duration
      : Math.max(0, Math.round((endTime.getTime() - call.startTime.getTime()) / 1000));

  const provider = getTelephonyProvider(call.callMode);
  await provider.terminateCall({ externalCallSid: call.externalCallSid });

  const conversation = await Conversation.findOne({ callId: call._id });
  const messages = conversation?.messages || [];

  let summaryData = {
    shortSummary: 'Call ended.',
    aiSummary: {
      customerInterest: 'Summary unavailable.',
      mainRequirements: [],
      questionsAsked: [],
      objectionsRaised: [],
      importantInformation: '',
      finalLeadStatus: 'UNKNOWN',
      suggestedNextAction: 'Review transcript manually.',
    },
  };

  let summaryWarning = null;
  try {
    summaryData = await generateCallSummary({
      customerPhone: call.customerPhone,
      customerName: call.customerName,
      collectedDetails: conversation?.collectedDetails || {},
      messages,
    });
  } catch (err) {
    summaryWarning = err.message;
    summaryData.shortSummary = `Call completed (${messages.length} messages). AI summary unavailable: ${err.message}`;
  }

  call.endTime = endTime;
  call.duration = computedDuration;
  call.callStatus = 'Completed';
  call.leadStatus = summaryData.aiSummary.finalLeadStatus || 'UNKNOWN';
  call.summary = summaryData.shortSummary;
  await call.save();

  if (conversation) {
    conversation.aiSummary = summaryData.aiSummary;
    conversation.leadQualification = summaryData.aiSummary.finalLeadStatus || 'UNKNOWN';
    await conversation.save();
  }

  return {
    call,
    conversation,
    summaryWarning,
  };
}

export async function clearActiveCalls() {
  const result = await Call.updateMany(
    { callStatus: { $in: ['Connecting', 'Active'] } },
    { $set: { callStatus: 'Completed', endTime: new Date() } }
  );
  return { clearedCount: result.modifiedCount || 0 };
}

export async function getRecentCalls(limit = 30) {
  const calls = await Call.find().sort({ createdAt: -1 }).limit(limit).lean();
  const callIds = calls.map((c) => c._id);
  const conversations = await Conversation.find({ callId: { $in: callIds } }).lean();
  const convMap = new Map(conversations.map((c) => [String(c.callId), c]));

  return calls.map((call) => {
    const conv = convMap.get(String(call._id));
    return {
      ...call,
      id: call._id,
      shortSummary: call.summary,
      collectedDetails: conv?.collectedDetails || {
        name: call.customerName || null,
        age: call.customerAge || null,
        location: call.customerLocation || null,
      },
      aiSummary: conv?.aiSummary || {},
      messages: conv?.messages || [],
      language: conv?.language || 'English',
    };
  });
}

export async function getCallById(callId) {
  const call = await Call.findById(callId).lean();
  if (!call) {
    throw new AppError('Call not found.', 404, 'CALL_NOT_FOUND');
  }
  const conversation = await Conversation.findOne({ callId: call._id }).lean();
  return {
    ...call,
    id: call._id,
    shortSummary: call.summary,
    collectedDetails: conversation?.collectedDetails || {
      name: call.customerName || null,
      age: call.customerAge || null,
      location: call.customerLocation || null,
    },
    aiSummary: conversation?.aiSummary || {},
    messages: conversation?.messages || [],
    language: conversation?.language || 'English',
  };
}
