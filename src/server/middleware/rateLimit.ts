import type { Context, MiddlewareHandler } from 'hono';

interface RateBucket {
  count: number;
  resetAt: number;
}

export interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
  message?: string;
}

export function getClientIp(c: Context): string {
  const forwarded = c.req.header('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return c.req.header('x-real-ip') ?? 'local-client';
}

export function createRateLimiter(options: RateLimitOptions): MiddlewareHandler {
  const buckets = new Map<string, RateBucket>();
  let lastCleanup = Date.now();

  return async (c, next) => {
    const now = Date.now();

    if (now - lastCleanup > options.windowMs) {
      for (const [key, bucket] of buckets.entries()) {
        if (bucket.resetAt <= now) {
          buckets.delete(key);
        }
      }
      lastCleanup = now;
    }

    const key = getClientIp(c);
    const existing = buckets.get(key);

    if (!existing || existing.resetAt <= now) {
      buckets.set(key, {
        count: 1,
        resetAt: now + options.windowMs,
      });
      await next();
      return;
    }

    if (existing.count >= options.maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      c.header('Retry-After', String(retryAfterSec));
      return c.json(
        {
          error:
            options.message ??
            '¡Los elfos están procesando muchas cartas! Intenta nuevamente en unos minutos.',
        },
        429
      );
    }

    existing.count += 1;
    await next();
  };
}
