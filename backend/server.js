import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import { Server as SocketIOServer } from 'socket.io';
import { env } from './src/config/env.js';
import { connectDatabase } from './src/config/database.js';
import healthRoutes from './src/routes/healthRoutes.js';
import callRoutes from './src/routes/callRoutes.js';
import conversationRoutes from './src/routes/conversationRoutes.js';
import { registerSocketHandler } from './src/sockets/socketHandler.js';
import { registerExotelVoicebotWs } from './src/sockets/exotelVoicebot.js';
import { errorHandler } from './src/middleware/errorHandler.js';
import { Call } from './src/models/Call.js';

const app = express();
const server = http.createServer(app);

const io = new SocketIOServer(server, {
  cors: {
    origin: env.frontendUrl,
    methods: ['GET', 'POST'],
  },
});

registerSocketHandler(io);
registerExotelVoicebotWs(server);

app.use(cors({ origin: env.frontendUrl }));
app.use(express.json({ limit: '2mb' }));

app.use('/api/health', healthRoutes);
app.use('/api/calls', callRoutes);
app.use('/api/conversations', conversationRoutes);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDist = path.resolve(__dirname, '../frontend/dist');
if (process.env.NODE_ENV === 'production' && fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/ws')) return next();
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: { code: 'NOT_FOUND', message: 'API route not found.' },
  });
});

app.use(errorHandler);

async function bootstrap() {
  const dbOk = await connectDatabase();
  if (dbOk) {
    const cleaned = await Call.updateMany(
      { callStatus: { $in: ['Connecting', 'Active'] } },
      { $set: { callStatus: 'Completed', endTime: new Date() } }
    );
    if (cleaned.modifiedCount > 0) {
      console.log(`[DB] Cleaned up ${cleaned.modifiedCount} stale active call(s) on startup`);
    }
  }
  server.listen(env.port, () => {
    console.log(`[Server] AI Calling Agent backend running on http://127.0.0.1:${env.port}`);
  });
}

bootstrap();
