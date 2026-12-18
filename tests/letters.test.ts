import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/server/app.js';
import { LocalLetterRepository } from '../src/server/repositories/localRepo.js';
import type { Letter, ListLettersResponse } from '../src/shared/letterSchema.js';

describe('Buzón de Santa API', () => {
  let tmpDir: string;
  let app: ReturnType<typeof createApp>;

  beforeEach(async () => {
    tmpDir = await mkdtemp(path.join(os.tmpdir(), 'buzon-santa-test-'));
    const repo = new LocalLetterRepository(path.join(tmpDir, 'letters.json'));
    app = createApp({ repository: repo, rateLimitMax: 4 });
  });

  afterEach(async () => {
    await rm(tmpDir, { recursive: true, force: true });
  });

  it('GET /api/health returns ok with local storage mode', async () => {
    const res = await app.request('/api/health');
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; storage: string };
    expect(body.status).toBe('ok');
    expect(body.storage).toBe('local');
  });

  it('GET /api/letters returns initial seeded public letters', async () => {
    const res = await app.request('/api/letters?limit=10');
    expect(res.status).toBe(200);
    const body = (await res.json()) as ListLettersResponse;
    expect(body.items.length).toBeGreaterThanOrEqual(3);
    expect(body.items.every((item) => item.isPublic)).toBe(true);
  });

  it('POST /api/letters creates a sanitized public letter and lists it first', async () => {
    const res = await app.request('/api/letters', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        authorName: '<b>Carlos</b>',
        city: 'Monterrey',
        country: 'México',
        ageGroup: 'adulto',
        behaviorStatus: 'angel',
        mainWish: 'Paz y alegría',
        message: 'Querido Santa, <script>alert(1)</script>deseo mucha felicidad para todos.',
        paperTheme: 'gold',
        isPublic: true,
      }),
    });

    expect(res.status).toBe(201);
    const created = (await res.json()) as { letter: Letter };
    expect(created.letter.authorName).toBe('Carlos');
    expect(created.letter.message).not.toContain('<script>');
    expect(created.letter.trackingCode).toMatch(/^NP-\d{4}-\d{4}$/);

    const listRes = await app.request('/api/letters?limit=5');
    const listBody = (await listRes.json()) as ListLettersResponse;
    expect(listBody.items[0]?.id).toBe(created.letter.id);
  });

  it('POST /api/letters hides private letters from the public wall', async () => {
    const res = await app.request('/api/letters', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        authorName: 'Lucía',
        city: 'Sevilla',
        behaviorStatus: 'good',
        message: 'Esta es una carta secreta solo para Santa Claus.',
        paperTheme: 'classic',
        isPublic: false,
      }),
    });

    expect(res.status).toBe(201);
    const created = (await res.json()) as { letter: Letter };
    expect(created.letter.isPublic).toBe(false);

    const listRes = await app.request('/api/letters?limit=20');
    const listBody = (await listRes.json()) as ListLettersResponse;
    expect(listBody.items.some((item) => item.id === created.letter.id)).toBe(false);
  });

  it('POST /api/letters rejects spam links and invalid inputs', async () => {
    const res = await app.request('/api/letters', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        authorName: 'Spammer',
        city: 'Internet',
        behaviorStatus: 'good',
        message: 'Visita https://spam-site.com para ganar premios navideños.',
        paperTheme: 'classic',
        isPublic: true,
      }),
    });

    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: string };
    expect(body.error).toContain('enlaces');
  });

  it('POST /api/letters/:id/cheer increments spiritCount', async () => {
    const res = await app.request('/api/letters/seed-1/cheer', { method: 'POST' });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { id: string; spiritCount: number };
    expect(body.id).toBe('seed-1');
    expect(body.spiritCount).toBe(15);

    const missing = await app.request('/api/letters/non-existent/cheer', { method: 'POST' });
    expect(missing.status).toBe(404);
  });

  it('enforces rate limiting on repeated POST /api/letters requests', async () => {
    const payload = {
      authorName: 'Elena',
      city: 'Lima',
      behaviorStatus: 'good',
      message: 'Querido Santa, envío esta carta para desearte Feliz Navidad.',
      paperTheme: 'snow',
      isPublic: true,
    };

    for (let i = 0; i < 4; i++) {
      const okRes = await app.request('/api/letters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.5' },
        body: JSON.stringify(payload),
      });
      expect(okRes.status).toBe(201);
    }

    const blockedRes = await app.request('/api/letters', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.5' },
      body: JSON.stringify(payload),
    });
    expect(blockedRes.status).toBe(429);
  });
});
