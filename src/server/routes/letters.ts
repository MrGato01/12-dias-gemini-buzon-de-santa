import { randomInt } from 'node:crypto';
import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { createLetterSchema, type Letter } from '../../shared/letterSchema.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import type { LetterRepository } from '../repositories/types.js';

function generateTrackingCode(): string {
  const year = new Date().getFullYear();
  const suffix = String(randomInt(1000, 9999));
  return `NP-${year}-${suffix}`;
}

export interface LettersRouterOptions {
  repository: LetterRepository;
  rateLimitMax?: number;
}

export function createLettersRouter({ repository, rateLimitMax = 5 }: LettersRouterOptions) {
  const router = new Hono();

  const submitRateLimit = createRateLimiter({
    windowMs: 10 * 60 * 1000,
    maxRequests: rateLimitMax,
    message:
      'Has enviado varias cartas seguidas. Espera unos minutos para que Santa lea las anteriores.',
  });

  const cheerRateLimit = createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 30,
    message: 'Demasiados destellos navideños por minuto. Espera un instante.',
  });

  router.get('/', async (c) => {
    const rawLimit = Number(c.req.query('limit') ?? '12');
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.trunc(rawLimit), 1), 30) : 12;
    const cursor = c.req.query('cursor') || undefined;

    const result = await repository.listRecentPublic(limit, cursor);
    return c.json({
      items: result.items,
      nextCursor: result.nextCursor,
      totalShown: result.items.length,
    });
  });

  router.post(
    '/',
    submitRateLimit,
    zValidator('json', createLetterSchema, (result, c) => {
      if (!result.success) {
        const firstIssue = result.error.issues[0];
        return c.json(
          {
            error: firstIssue?.message ?? 'Revisa los campos de tu carta.',
            issues: result.error.issues.map((issue) => ({
              field: issue.path.join('.'),
              message: issue.message,
            })),
          },
          400
        );
      }
    }),
    async (c) => {
      const data = c.req.valid('json');

      // Silent discard if honeypot field was filled by an automated bot
      if (data.website && data.website.trim().length > 0) {
        const fakeLetter: Letter = {
          id: 'bot-filtered',
          trackingCode: generateTrackingCode(),
          authorName: data.authorName,
          city: data.city,
          behaviorStatus: data.behaviorStatus,
          message: data.message,
          paperTheme: data.paperTheme,
          isPublic: false,
          spiritCount: 0,
          createdAt: new Date().toISOString(),
        };
        return c.json({ letter: fakeLetter }, 201);
      }

      const created = await repository.create({
        trackingCode: generateTrackingCode(),
        authorName: data.authorName,
        city: data.city,
        country: data.country,
        ageGroup: data.ageGroup,
        behaviorStatus: data.behaviorStatus,
        mainWish: data.mainWish,
        message: data.message,
        paperTheme: data.paperTheme,
        isPublic: data.isPublic,
        spiritCount: 1,
        createdAt: new Date().toISOString(),
      });

      return c.json({ letter: created }, 201);
    }
  );

  router.post('/:id/cheer', cheerRateLimit, async (c) => {
    const id = c.req.param('id').trim();
    if (!id || id.length > 100) {
      return c.json({ error: 'Identificador de carta inválido.' }, 400);
    }

    const updatedCount = await repository.incrementCheer(id);
    if (updatedCount === null) {
      return c.json({ error: 'No encontramos esa carta en el buzón público.' }, 404);
    }

    return c.json({ id, spiritCount: updatedCount });
  });

  return router;
}
