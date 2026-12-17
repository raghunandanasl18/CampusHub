import express from 'express';
import { createServer } from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { Server as SocketIOServer } from 'socket.io';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import authRoutes from './modules/auth/auth.routes.js';
import timetableRoutes from './modules/timetable/timetable.routes.js';
import todayRoutes from './modules/today/today.routes.js';
import chatRoutes from './modules/chat/chat.routes.js';
import suggestionsRoutes from './modules/suggestions/suggestions.routes.js';
import complaintsRoutes from './modules/complaints/complaints.routes.js';
import { errorHandler } from './middleware/errorHandler.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const allowedOrigins = [env.CLIENT_URL, process.env.RENDER_EXTERNAL_URL].filter(
  (origin): origin is string => Boolean(origin)
);

const app = express();
app.set('trust proxy', 1);
const httpServer = createServer(app);

export const io = new SocketIOServer(httpServer, {
  cors: {
    origin: allowedOrigins,
    credentials: true,
  },
});

io.on('connection', (socket) => {
  socket.on('join:section', (sectionId: string) => {
    if (sectionId) socket.join(`section:${sectionId}`);
  });
  socket.on('join:channel', (channelId: string) => {
    if (channelId) socket.join(`channel:${channelId}`);
  });
  socket.on('leave:channel', (channelId: string) => {
    if (channelId) socket.leave(`channel:${channelId}`);
  });
  socket.on('chat:typing', (payload: { channelId: string; userName: string }) => {
    socket.to(`channel:${payload.channelId}`).emit('chat:typing', payload);
  });
});

// Middleware
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json());
app.use(cookieParser());

// Rate limiting on auth
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100, // generous for local dev/testing, protects against brute force
  message: { error: 'Too many attempts, try again later' },
});
app.use('/api/auth', authLimiter);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/timetable', timetableRoutes);
app.use('/api/today', todayRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/suggestions', suggestionsRoutes);
app.use('/api/complaints', complaintsRoutes);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Serve built client SPA in production (single-origin deployment)
if (env.NODE_ENV === 'production') {
  const clientDistDir = path.resolve(__dirname, '../../client/dist');
  app.use(express.static(clientDistDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) {
      next();
      return;
    }
    res.sendFile(path.join(clientDistDir, 'index.html'));
  });
}

// Error handler
app.use(errorHandler);

if (process.env.NODE_ENV !== 'test') {
  httpServer.listen(env.PORT, () => {
    console.log(`🚀 CampusHub server running on http://localhost:${env.PORT}`);
  });
}

export { app, httpServer };
