import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/server/app.js';
import { LocalLetterRepository } from '../src/server/repositories/localRepo.js';

describe('POST /api/carta', () => {
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = await mkdtemp(path.join(os.tmpdir(), 'buzon-carta-test-'));
  });

  afterEach(async () => {
    await rm(tmpDir, { recursive: true, force: true });
  });

  it('returns { respuesta } generated for { nombre, ciudad, carta }', async () => {
    const mockGenerator = vi.fn(async ({ nombre, ciudad }) => {
      return `¡Jo, jo, jo! Hola ${nombre} en ${ciudad}, recibí tu carta en el Polo Norte.`;
    });

    const repo = new LocalLetterRepository(path.join(tmpDir, 'letters.json'));
    const app = createApp({ repository: repo, generateSantaReply: mockGenerator });

    const res = await app.request('/api/carta', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nombre: '<b>Sofía</b>',
        ciudad: 'Guadalajara',
        carta: 'Querido Santa, deseo mucha alegría para mi familia.',
      }),
    });

    expect(res.status).toBe(200);
    const body = (await res.json()) as { respuesta: string };
    expect(body.respuesta).toContain('Sofía');
    expect(body.respuesta).toContain('Guadalajara');
    expect(mockGenerator).toHaveBeenCalledWith({
      nombre: 'Sofía',
      ciudad: 'Guadalajara',
      carta: 'Querido Santa, deseo mucha alegría para mi familia.',
    });
  });

  it('returns 400 when required fields are missing or empty', async () => {
    const repo = new LocalLetterRepository(path.join(tmpDir, 'letters.json'));
    const app = createApp({
      repository: repo,
      generateSantaReply: async () => 'ok',
    });

    const res = await app.request('/api/carta', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nombre: 'Sofía',
        ciudad: '',
        carta: 'Hola Santa',
      }),
    });

    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBeTruthy();
  });

  it('returns 502 when the AI generator throws an error', async () => {
    const repo = new LocalLetterRepository(path.join(tmpDir, 'letters.json'));
    const app = createApp({
      repository: repo,
      generateSantaReply: async () => {
        throw new Error('Vertex AI unavailable');
      },
    });

    const res = await app.request('/api/carta', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nombre: 'Carlos',
        ciudad: 'Monterrey',
        carta: 'Querido Santa, feliz Navidad.',
      }),
    });

    expect(res.status).toBe(502);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBeTruthy();
  });
});
