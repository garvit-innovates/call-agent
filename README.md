# AI Calling Agent – Local Trial Application

An AI-powered outbound calling assistant built with React, Vite, Tailwind CSS, Node.js, Express, Socket.IO, MongoDB, Google Gemini, and ElevenLabs.

## Architecture Overview

- **Frontend** (`frontend/`): Single-page React + Vite + Tailwind CSS application with Socket.IO client.
- **Backend** (`backend/`): Modular Express + Socket.IO + Mongoose API server (Phase 2+).
- **AI & Voice** (Phase 3+): Google Gemini for contextual conversation & lead qualification; ElevenLabs for Speech-to-Text and Text-to-Speech.
- **Telephony** (Phase 4): `MockTelephonyProvider` for Browser Voice / Mock Call mode, and `ExotelTelephonyProvider` adapter prepared for future real outbound calling.

## Local Execution

### Frontend
```bash
cd frontend
npm install
npm run dev
```
Runs at `http://localhost:5173`.

### Backend (Phase 2+)
```bash
cd backend
npm install
npm run dev
```
Runs at `http://localhost:5000`.
