# Production Deployment Guide – AI Calling Agent

This project is ready for **single-service production deployment** (Express serves the built React app + REST APIs + Socket.IO + Exotel Voicebot WebSocket `/ws/exotel-voicebot` on one permanent `https://` / `wss://` domain).

## 1. Prerequisites
1. **MongoDB Atlas** (free M0 cluster) or hosted MongoDB connection string for `MONGODB_URI`.
2. **Hosting Platform** with WebSocket support (e.g., **Render**, **Railway**, **Fly.io**, or a VPS with Nginx/Caddy).
3. **Exotel KYC** approved (for calling any Indian number, not only your verified trial number).

## 2. Deploy on Render / Railway (Single Service)
- **Root Directory:** `ai-calling-agent`
- **Build Command:**
  ```bash
  npm --prefix frontend install --include=dev && npm --prefix frontend run build && npm --prefix backend install
  ```
- **Start Command:**
  ```bash
  node backend/server.js
  ```
- **Environment Variables:**
  - `NODE_ENV=production`
  - `PORT=5000` (or platform-assigned `PORT`)
  - `MONGODB_URI=<your_mongodb_atlas_uri>`
  - `FRONTEND_URL=https://<your-deployed-domain>`
  - `GEMINI_API_KEY=<your_key>`
  - `ELEVENLABS_API_KEY=<your_key>`
  - `ELEVENLABS_VOICE_ID=EXAVITQu4vr4xnSDxMaL`
  - `EXOTEL_API_KEY=<your_key>`
  - `EXOTEL_API_TOKEN=<your_token>`
  - `EXOTEL_SID=abc6b25`
  - `EXOTEL_SUBDOMAIN=api.exotel.com`
  - `EXOTEL_CALLER_ID=08040270706`
  - `EXOTEL_FLOW_ID=1433916`

## 3. Connect Exotel Flow (`1433916`) Permanently
Once deployed to `https://<your-deployed-domain>`:
1. Open **Exotel → Flow Builder (`1433916`) → Voicebot**.
2. Set the permanent **URL** to:
   ```text
   wss://<your-deployed-domain>/ws/exotel-voicebot
   ```
3. Save the flow (**Call Start → Voicebot → Hangup**).

No temporary tunnels (`serveo` / `loca.lt` / `cloudflared`) are needed once deployed.
