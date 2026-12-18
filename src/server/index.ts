import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { createApp } from './app.js';
import { FirestoreLetterRepository } from './repositories/firestoreRepo.js';
import { LocalLetterRepository } from './repositories/localRepo.js';
import type { LetterRepository } from './repositories/types.js';

function createRepository(): LetterRepository {
  const storageMode = process.env.STORAGE_MODE ?? (process.env.NODE_ENV === 'production' ? 'firestore' : 'local');

  if (storageMode === 'firestore') {
    return new FirestoreLetterRepository(process.env.GCP_PROJECT_ID);
  }

  return new LocalLetterRepository();
}

const repository = createRepository();
const rateLimitMax = Number(process.env.RATE_LIMIT_MAX) || 5;
const app = createApp({ repository, rateLimitMax });

const clientDistDir = path.resolve(process.cwd(), 'dist', 'client');

if (existsSync(clientDistDir)) {
  app.use(
    '/*',
    serveStatic({
      root: './dist/client',
    })
  );

  app.notFound(async (c) => {
    if (c.req.path.startsWith('/api/')) {
      return c.json({ error: 'Ruta de API no encontrada.' }, 404);
    }
    try {
      const html = await readFile(path.join(clientDistDir, 'index.html'), 'utf-8');
      return c.html(html, 200);
    } catch {
      return c.text('Not Found', 404);
    }
  });
}

const port = Number(process.env.PORT) || 8080;

serve(
  {
    fetch: app.fetch,
    port,
    hostname: '0.0.0.0',
  },
  (info) => {
    console.log(`🎅 Buzón de Santa listo en http://0.0.0.0:${info.port} (storage: ${repository.mode})`);
  }
);
