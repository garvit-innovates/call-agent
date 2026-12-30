import { Call } from '../models/Call.js';
import { Conversation } from '../models/Conversation.js';
import { generateConversationTurn, generateCallSummary } from './aiService.js';
import { AppError } from '../utils/errors.js';

export async function processCustomerMessage({ callId, messageText }) {
  const call = await Call.findById(callId);
  if (!call) {
    throw new AppError('Call session not found.', 404, 'CALL_NOT_FOUND');
  }

  if (call.callStatus === 'Completed' || call.callStatus === 'Failed') {
    throw new AppError('Cannot send messages to an ended call.', 400, 'CALL_ALREADY_ENDED');
  }

  const conversation = await Conversation.findOne({ callId: call._id });
  if (!conversation) {
    throw new AppError('Conversation record not found.', 404, 'CONVERSATION_NOT_FOUND');
  }

  const userMessage = {
    role: 'user',
    text: messageText.trim(),
    timestamp: new Date(),
  };

  // Generate AI turn using full prior conversation history
  const aiTurn = await generateConversationTurn({
    customerPhone: call.customerPhone,
    customerName: call.customerName,
    collectedDetails: conversation.collectedDetails || {},
    messages: conversation.messages,
    latestMessage: userMessage.text,
  });

  const assistantMessage = {
    role: 'assistant',
    text: aiTurn.responseText,
    timestamp: new Date(),
  };

  conversation.messages.push(userMessage, assistantMessage);
  conversation.language = aiTurn.detectedLanguage || conversation.language;
  conversation.leadQualification = aiTurn.leadStatus || conversation.leadQualification;

  if (aiTurn.extractedData) {
    conversation.collectedDetails = {
      name: aiTurn.extractedData.name || conversation.collectedDetails?.name || null,
      age: aiTurn.extractedData.age || conversation.collectedDetails?.age || null,
      location: aiTurn.extractedData.location || conversation.collectedDetails?.location || null,
    };
    if (conversation.collectedDetails.name) call.customerName = conversation.collectedDetails.name;
    if (conversation.collectedDetails.age) call.customerAge = conversation.collectedDetails.age;
    if (conversation.collectedDetails.location) call.customerLocation = conversation.collectedDetails.location;
  }

  await conversation.save();

  if (aiTurn.leadStatus && aiTurn.leadStatus !== 'UNKNOWN') {
    call.leadStatus = aiTurn.leadStatus;
  }
  await call.save();

  return {
    userMessage,
    assistantMessage,
    metadata: {
      detectedLanguage: aiTurn.detectedLanguage,
      customerIntent: aiTurn.customerIntent,
      leadStatus: aiTurn.leadStatus,
      suggestedNextAction: aiTurn.suggestedNextAction,
      shouldEndCall: aiTurn.shouldEndCall,
    },
  };
}

export async function getConversationByCallId(callId) {
  const conversation = await Conversation.findOne({ callId }).lean();
  if (!conversation) {
    throw new AppError('Conversation not found.', 404, 'CONVERSATION_NOT_FOUND');
  }
  return conversation;
}

export async function generateAndSaveSummary(callId) {
  const call = await Call.findById(callId);
  if (!call) {
    throw new AppError('Call not found.', 404, 'CALL_NOT_FOUND');
  }
  const conversation = await Conversation.findOne({ callId });
  if (!conversation) {
    throw new AppError('Conversation not found.', 404, 'CONVERSATION_NOT_FOUND');
  }

  const summaryData = await generateCallSummary({
    customerPhone: call.customerPhone,
    customerName: call.customerName,
    messages: conversation.messages,
  });

  conversation.aiSummary = summaryData.aiSummary;
  conversation.leadQualification = summaryData.aiSummary.finalLeadStatus || 'UNKNOWN';
  await conversation.save();

  call.leadStatus = summaryData.aiSummary.finalLeadStatus || 'UNKNOWN';
  call.summary = summaryData.shortSummary;
  await call.save();

  return {
    shortSummary: summaryData.shortSummary,
    aiSummary: summaryData.aiSummary,
  };
}
