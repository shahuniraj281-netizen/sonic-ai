import 'dotenv/config';
import http from 'http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { WebSocketServer, WebSocket } from 'ws';
import { initDatabase } from './database/connection.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/auth.js';
import chatRoutes from './routes/chat.js';
import voiceRoutes from './routes/voice.js';
import appsRoutes from './routes/apps.js';
import oauthRoutes from './routes/oauth.js';
import memoryRoutes from './routes/memory.js';
import systemRoutes from './routes/system.js';

initDatabase();

const app = express();
const server = http.createServer(app);
const PORT = Number(process.env.PORT) || 5000;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

const allowedOrigins = [
  CLIENT_URL,
  'https://shahuniraj281-netizen.github.io',
  'http://127.0.0.1:5173',
];

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      }
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use('/api', apiLimiter);

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/voice', voiceRoutes);
app.use('/api/apps', appsRoutes);
app.use('/api/oauth', oauthRoutes);
app.use('/api/memory', memoryRoutes);
app.use('/api/system', systemRoutes);

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'sonic-ai-server' });
});

app.use(errorHandler);

// WebSocket for real-time status & action indicators
const wss = new WebSocketServer({ server, path: '/ws' });
wss.on('connection', (ws: WebSocket) => {
  ws.send(
    JSON.stringify({
      type: 'connected',
      message: 'SONIC AI real-time channel active',
      timestamp: new Date().toISOString(),
    })
  );

  ws.on('message', (raw) => {
    try {
      const payload = JSON.parse(raw.toString()) as { type?: string };
      if (payload.type === 'ping') {
        ws.send(JSON.stringify({ type: 'pong', timestamp: new Date().toISOString() }));
      }
    } catch {
      // Ignore malformed messages
    }
  });
});

server.listen(PORT, () => {
  console.log(`⚡ SONIC AI Backend running on http://localhost:${PORT}`);
  console.log(`   WebSocket endpoint: ws://localhost:${PORT}/ws`);
});
