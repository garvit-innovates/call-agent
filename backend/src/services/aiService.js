import { GoogleGenerativeAI } from '@google/generative-ai';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

const SYSTEM_INSTRUCTIONS = `You are a sweet, intelligent, polite, and respectful female AI voice assistant on a live two-way phone call.

YOUR CAPABILITIES & GOAL:
- Have a natural, helpful two-way conversation in clear, respectful English ONLY (never switch to Hindi or another language).
- Think carefully about whatever the caller asks or says — if they ask about who you are, what AI Calling Agent does, pricing, features, or any general question, answer their question thoughtfully and concisely in 1–2 short sentences.
- Along with answering their questions, smoothly collect three details one at a time in order:
  1. Name
  2. Age
  3. Location (city / area)
- Sound warm, natural, and human — never robotic or like a formal speech. Keep replies crisp (under 25 words).
- Understand Indian names, ages, and cities accurately even with minor speech-to-text spelling variations.
- If an answer is unclear, politely ask the caller to repeat that specific detail.
- Never repeat a question if that detail is already collected.
- Once ALL THREE details (name, age, location) are collected (and any caller questions are answered), politely confirm: "Thank you so much! Your details are: name is <name>, age is <age>, and location is <location>. Thanks for contacting us, have a wonderful day!" and set "shouldEndCall": true.
- If the caller wishes to end the call, thank them politely and set "shouldEndCall": true.

OUTPUT FORMAT:
Return ONLY valid JSON with these exact keys:
{
  "responseText": "string - short polite English spoken reply",
  "detectedLanguage": "English",
  "extractedData": {
    "name": "string or null (cumulative known name)",
    "age": "string or null (cumulative known age)",
    "location": "string or null (cumulative known location)"
  },
  "customerIntent": "string - brief description",
  "leadStatus": "INTERESTED | NOT_INTERESTED | CALLBACK_REQUESTED | UNKNOWN",
  "suggestedNextAction": "string - brief next step",
  "shouldEndCall": boolean
}`;

const GEMINI_MODELS = ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite-preview'];

function getGeminiClient() {
  if (!env.geminiApiKey) {
    throw new AppError(
      'GEMINI_API_KEY is not configured in backend/.env. Please add your Google Gemini API key.',
      503,
      'GEMINI_NOT_CONFIGURED'
    );
  }
  return new GoogleGenerativeAI(env.geminiApiKey);
}

async function generateWithFallback(genAI, prompt, generationConfig) {
  let lastError = null;
  for (const modelName of GEMINI_MODELS) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig,
      });
      const result = await model.generateContent(prompt);
      return result.response.text();
    } catch (err) {
      lastError = err;
      const msg = err.message || '';
      if (msg.includes('503') || msg.includes('404') || msg.includes('overloaded')) {
        console.warn(`[Gemini] Model ${modelName} unavailable (${msg.slice(0, 80)}), trying fallback...`);
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

function safeParseJson(text) {
  const cleaned = text
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  return JSON.parse(cleaned);
}

function validateTurnOutput(parsed, previousDetails = {}) {
  const allowedLeadStatuses = ['INTERESTED', 'NOT_INTERESTED', 'CALLBACK_REQUESTED', 'UNKNOWN'];
  if (!parsed || typeof parsed.responseText !== 'string' || !parsed.responseText.trim()) {
    throw new Error('Missing valid responseText in Gemini output.');
  }

  const ext = parsed.extractedData || {};
  const extractedData = {
    name: ext.name ? String(ext.name).trim() : previousDetails.name || null,
    age: ext.age !== null && ext.age !== undefined && String(ext.age).trim() ? String(ext.age).trim() : previousDetails.age || null,
    location: ext.location ? String(ext.location).trim() : previousDetails.location || null,
  };

  return {
    responseText: parsed.responseText.trim(),
    detectedLanguage: parsed.detectedLanguage || 'English',
    extractedData,
    customerIntent: parsed.customerIntent || 'Information collection',
    leadStatus: allowedLeadStatuses.includes(parsed.leadStatus) ? parsed.leadStatus : 'UNKNOWN',
    suggestedNextAction: parsed.suggestedNextAction || 'Continue conversation',
    shouldEndCall: Boolean(parsed.shouldEndCall),
  };
}

export async function generateOpeningGreeting({ customerPhone, customerName }) {
  if (!env.geminiApiKey) {
    return {
      responseText: 'Hello! I am calling from AI Calling Agent. May I know your full name, please?',
      detectedLanguage: 'English',
      extractedData: { name: customerName || null, age: null, location: null },
      customerIntent: 'Opening greeting',
      leadStatus: 'UNKNOWN',
      suggestedNextAction: 'Ask for customer name',
      shouldEndCall: false,
    };
  }

  try {
    const genAI = getGeminiClient();
    const prompt = `${SYSTEM_INSTRUCTIONS}

CONTEXT:
- Customer Phone: ${customerPhone}
- Known Name: ${customerName || 'Unknown'}
- Conversation State: Call just connected. Greet the customer warmly in 1-2 short sentences and ask for their name.`;

    const raw = await generateWithFallback(genAI, prompt, {
      responseMimeType: 'application/json',
      temperature: 0.7,
    });
    return validateTurnOutput(safeParseJson(raw), { name: customerName || null });
  } catch (err) {
    console.error('[Gemini] Greeting generation error:', err.message);
    throw new AppError(
      `Gemini AI error: ${err.message}`,
      err.status || 502,
      'GEMINI_API_ERROR'
    );
  }
}

export async function generateConversationTurn({
  customerPhone,
  customerName,
  collectedDetails = {},
  messages,
  latestMessage,
}) {
  const genAI = getGeminiClient();

  try {
    const historyText = messages
      .map((m) => `${m.role === 'user' ? 'Customer' : 'AI Agent'}: ${m.text}`)
      .join('\n');

    const prompt = `${SYSTEM_INSTRUCTIONS}

CUSTOMER INFO:
- Phone: ${customerPhone}
- Currently Collected Details: Name=${collectedDetails.name || customerName || 'missing'}, Age=${collectedDetails.age || 'missing'}, Location=${collectedDetails.location || 'missing'}

PREVIOUS CONVERSATION HISTORY:
${historyText || '(No prior messages)'}

LATEST CUSTOMER MESSAGE:
Customer: ${latestMessage}

Update extractedData with any newly provided name, age, or location, ask for the next missing detail (or thank & end the call if all three are collected), and return JSON.`;

    const raw = await generateWithFallback(genAI, prompt, {
      responseMimeType: 'application/json',
      temperature: 0.5,
    });
    return validateTurnOutput(safeParseJson(raw), {
      name: collectedDetails.name || customerName || null,
      age: collectedDetails.age || null,
      location: collectedDetails.location || null,
    });
  } catch (err) {
    if (err instanceof AppError) throw err;
    console.error('[Gemini] Conversation turn error:', err.message);
    throw new AppError(
      `Gemini AI error: ${err.message}`,
      err.status || 502,
      'GEMINI_API_ERROR'
    );
  }
}

export async function generateCallSummary({ customerPhone, customerName, collectedDetails = {}, messages }) {
  if (!messages || messages.length === 0) {
    return {
      shortSummary: 'Call ended with no conversation messages.',
      aiSummary: {
        customerInterest: 'No conversation took place.',
        mainRequirements: [],
        questionsAsked: [],
        objectionsRaised: [],
        importantInformation: '',
        finalLeadStatus: 'UNKNOWN',
        suggestedNextAction: 'Follow up if needed.',
      },
    };
  }

  const genAI = getGeminiClient();

  try {
    const transcript = messages
      .map((m) => `${m.role === 'user' ? 'Customer' : 'AI Agent'}: ${m.text}`)
      .join('\n');

    const prompt = `Analyze the following outbound call transcript and generate a structured summary.

Customer Phone: ${customerPhone}
Collected Details: Name=${collectedDetails.name || customerName || 'Unknown'}, Age=${collectedDetails.age || 'Unknown'}, Location=${collectedDetails.location || 'Unknown'}

TRANSCRIPT:
${transcript}

Return ONLY valid JSON with these exact keys:
{
  "shortSummary": "1-2 sentence concise summary including collected Name, Age, and Location if provided",
  "customerInterest": "description of customer's engagement",
  "mainRequirements": ["array of collected details or requirements"],
  "questionsAsked": ["array of questions asked by customer"],
  "objectionsRaised": ["array of objections raised by customer"],
  "importantInformation": "Name, Age, Location, and any other key details",
  "finalLeadStatus": "INTERESTED | NOT_INTERESTED | CALLBACK_REQUESTED | UNKNOWN",
  "suggestedNextAction": "clear next step"
}`;

    const raw = await generateWithFallback(genAI, prompt, {
      responseMimeType: 'application/json',
      temperature: 0.3,
    });
    const parsed = safeParseJson(raw);
    const allowedStatuses = ['INTERESTED', 'NOT_INTERESTED', 'CALLBACK_REQUESTED', 'UNKNOWN'];

    return {
      shortSummary: parsed.shortSummary || 'Conversation completed.',
      aiSummary: {
        customerInterest: parsed.customerInterest || '',
        mainRequirements: Array.isArray(parsed.mainRequirements) ? parsed.mainRequirements : [],
        questionsAsked: Array.isArray(parsed.questionsAsked) ? parsed.questionsAsked : [],
        objectionsRaised: Array.isArray(parsed.objectionsRaised) ? parsed.objectionsRaised : [],
        importantInformation: parsed.importantInformation || '',
        finalLeadStatus: allowedStatuses.includes(parsed.finalLeadStatus)
          ? parsed.finalLeadStatus
          : 'UNKNOWN',
        suggestedNextAction: parsed.suggestedNextAction || '',
      },
    };
  } catch (err) {
    console.error('[Gemini] Summary generation error:', err.message);
    throw new AppError(
      `Gemini summary generation failed: ${err.message}`,
      err.status || 502,
      'GEMINI_SUMMARY_ERROR'
    );
  }
}
