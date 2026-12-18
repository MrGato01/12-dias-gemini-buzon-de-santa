import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import type { LetterRepository } from './repositories/types.js';
import { createLettersRouter } from './routes/letters.js';
import { createCartaRouter, type SantaReplyGenerator } from './routes/carta.js';

export interface AppConfig {
  repository: LetterRepository;
  rateLimitMax?: number;
  generateSantaReply?: SantaReplyGenerator;
}

export function createApp({ repository, rateLimitMax, generateSantaReply }: AppConfig) {
  const app = new Hono();

  app.use(
    '*',
    secureHeaders({
      contentSecurityPolicy: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'"],
      },
    })
  );

  app.use('/api/*', cors());

  app.use(
    '/api/*',
    bodyLimit({
      maxSize: 16 * 1024,
      onError: (c) =>
        c.json({ error: 'Tu carta es demasiado pesada para el trineo (máx. 16 KB).' }, 413),
    })
  );

  app.get('/api/health', async (c) => {
    try {
      const ok = await repository.healthCheck();
      return c.json(
        {
          status: ok ? 'ok' : 'degraded',
          storage: repository.mode,
          timestamp: new Date().toISOString(),
        },
        ok ? 200 : 503
      );
    } catch {
      return c.json(
        {
          status: 'error',
          storage: repository.mode,
          timestamp: new Date().toISOString(),
        },
        503
      );
    }
  });

  app.route('/api/letters', createLettersRouter({ repository, rateLimitMax }));
  app.route('/api/carta', createCartaRouter({ generateReply: generateSantaReply, rateLimitMax }));

  app.onError((err, c) => {
    console.error('[server error]', err);
    return c.json({ error: 'Ocurrió un problema en la oficina postal del Polo Norte.' }, 500);
  });

  return app;
}
