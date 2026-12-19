import fs from 'fs';
import path from 'path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { createRateLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import healthRoutes from './routes/health.routes.js';
import profileRoutes from './routes/profile.routes.js';
import contactRoutes from './routes/contact.routes.js';

const MEDIA_FILES = new Map([
  ['/Image 1.jpg', 'Image 1.jpg'],
  ['/Image 2.jpg', 'Image 2.jpg'],
  ['/Image 3.jpg', 'Image 3.jpg'],
  ['/Plane window.mp4', 'Plane window.mp4'],
  ['/plane window day.mp4', 'plane window day.mp4'],
]);

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const configuredOrigins = String(env.corsOrigin || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const exactOrigins = new Set([
    ...configuredOrigins,
    'https://vefold-profile-card.vercel.app',
    'http://127.0.0.1:5173',
    'http://localhost:5173',
    `http://localhost:${env.port}`,
    process.env.RENDER_EXTERNAL_URL,
  ].filter(Boolean));

  app.use(
    cors({
      origin(origin, callback) {
        if (
          !origin ||
          env.nodeEnv === 'development' ||
          exactOrigins.has(origin) ||
          /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)
        ) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      methods: ['GET', 'HEAD', 'POST', 'OPTIONS'],
      exposedHeaders: ['Content-Range', 'Content-Length', 'Accept-Ranges'],
    })
  );

  app.use(express.json({ limit: '16kb' }));
  app.use('/api', createRateLimiter({ windowMs: 60_000, maxRequests: 120 }));

  // API Routes
  app.use('/api/health', healthRoutes);
  app.use('/api/profile', profileRoutes);
  app.use('/api/contact', contactRoutes);

  // Serve provided high-res background media assets (handles both encoded %20 and raw spaces, plus HTTP Range)
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }

    let decodedPath;
    try {
      decodedPath = decodeURIComponent(req.path);
    } catch {
      next();
      return;
    }

    const filename = MEDIA_FILES.get(decodedPath);
    if (!filename) {
      next();
      return;
    }

    const fullPath = path.join(env.projectRoot, filename);
    res.sendFile(fullPath, { maxAge: '1h' }, (err) => {
      if (err && !res.headersSent) next(err);
    });
  });

  // Serve built React frontend in production
  if (fs.existsSync(env.frontendDistDir)) {
    app.use(express.static(env.frontendDistDir, { index: false, maxAge: '1h' }));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || /\.[a-z0-9]+$/i.test(req.path)) {
        next();
        return;
      }
      res.sendFile(path.join(env.frontendDistDir, 'index.html'));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
