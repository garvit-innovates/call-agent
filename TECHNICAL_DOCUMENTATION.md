# Technical Documentation – AI Calling Agent

## 1. Project Structure
```text
ai-calling-agent/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Header.jsx
│   │   │   ├── ContactNumberCard.jsx
│   │   │   ├── ActiveConversation.jsx
│   │   │   ├── RecentConversations.jsx
│   │   │   └── ConversationModal.jsx
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   ├── database.js
│   │   │   └── env.js
│   │   ├── controllers/
│   │   │   ├── callController.js
│   │   │   ├── conversationController.js
│   │   │   └── healthController.js
│   │   ├── middleware/
│   │   │   ├── errorHandler.js
│   │   │   └── validation.js
│   │   ├── models/
│   │   │   ├── Call.js
│   │   │   └── Conversation.js
│   │   ├── routes/
│   │   │   ├── callRoutes.js
│   │   │   ├── conversationRoutes.js
│   │   │   └── healthRoutes.js
│   │   ├── services/
│   │   │   ├── aiService.js
│   │   │   ├── callService.js
│   │   │   ├── conversationService.js
│   │   │   ├── speechService.js
│   │   │   └── telephonyService.js
│   │   ├── sockets/
│   │   │   └── socketHandler.js
│   │   └── utils/
│   │       └── errors.js
│   ├── server.js
│   ├── .env.example
│   └── package.json
├── README.md
├── PROJECT_STATUS.md
├── TECHNICAL_DOCUMENTATION.md
└── .gitignore
```

## 2. REST API Reference

### Health
- `GET /api/health` — Returns backend, MongoDB, Gemini, ElevenLabs, and Exotel readiness.

### Calls
- `POST /api/calls/start` — Body: `{ phoneNumber: "+91XXXXXXXXXX", mode: "mock" | "exotel", confirmRealCall?: boolean }`. Creates `Call` and `Conversation` records, generates opening greeting, and returns optional base64 greeting audio.
- `POST /api/calls/end` — Body: `{ callId, duration }`. Ends call, generates structured Gemini summary, updates MongoDB.
- `GET /api/calls` — Lists recent calls with summaries and transcripts.
- `GET /api/calls/:id` — Returns single call and full transcript.

### Conversations & Voice Pipeline
- `POST /api/conversations/transcribe` — Multipart `audio` file + `callId`. Uses ElevenLabs STT (`scribe_v1`).
- `POST /api/conversations/message` — Body: `{ callId, message }`. Sends full history + message to Gemini (`gemini-2.0-flash`) and saves turn.
- `POST /api/conversations/speak` — Body: `{ text, callId }`. Uses ElevenLabs TTS (`eleven_multilingual_v2`) and streams `audio/mpeg`.
- `GET /api/conversations/:callId` — Returns conversation record.
- `POST /api/conversations/:callId/summary` — Generates and saves AI summary.

## 3. Socket.IO Events
- `call:started`, `call:status`, `conversation:user-message`, `conversation:ai-message`, `ai:listening`, `ai:thinking`, `ai:speaking`, `call:ended`, `call:error`.

## 4. Voice Pipeline Architecture
```text
Browser Mic (MediaRecorder)
  -> POST /api/conversations/transcribe (ElevenLabs STT)
  -> POST /api/conversations/message (Gemini AI + MongoDB)
  -> POST /api/conversations/speak (ElevenLabs TTS)
  -> Browser Audio Playback
```
Note: Uses sequential request/response audio processing for reliability; interruption is supported by ending the call or stopping playback.

## 5. Exotel Integration Readiness
`ExotelTelephonyProvider` in `backend/src/services/telephonyService.js` enforces explicit confirmation (`confirmRealCall: true`) and checks `EXOTEL_API_KEY`, `EXOTEL_API_TOKEN`, `EXOTEL_SID`, `EXOTEL_CALLER_ID`, and `EXOTEL_SUBDOMAIN`. Real outbound calling remains gated until bidirectional Voicebot/AgentStream WebSocket audio is verified on your Exotel account.
