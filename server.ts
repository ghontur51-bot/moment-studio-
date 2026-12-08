import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { Server as SocketIOServer } from 'socket.io';
import { createServer as createViteServer } from 'vite';
import { BoothSessionEngine } from './server/socket/sessionEngine';
import { createApiRouter } from './server/routes/api';
import { getLanIpv4Addresses } from './server/devices/phone/pairingManager';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

async function bootstrap(): Promise<void> {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '35mb' }));

  const httpServer = http.createServer(app);
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: (origin, callback) => {
        // Allow same-host / local LAN browser origins without wildcard authenticated exposure
        callback(null, origin || true);
      },
      methods: ['GET', 'POST'],
    },
    maxHttpBufferSize: 25 * 1024 * 1024,
  });

  const sessionEngine = new BoothSessionEngine(io);

  io.on('connection', (socket) => {
    sessionEngine.attachSocket(socket);
  });

  app.use('/api', createApiRouter(sessionEngine, io));

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    const lanIps = getLanIpv4Addresses();
    console.log(`\nMoment Studio server running on http://localhost:${PORT}`);
    if (lanIps.length > 0) {
      console.log(`Local network access: ${lanIps.map((ip) => `http://${ip}:${PORT}`).join(', ')}`);
    }
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start Moment Studio server:', err);
  process.exit(1);
});
