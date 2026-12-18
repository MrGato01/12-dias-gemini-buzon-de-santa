import { GoogleGenAI } from '@google/genai';
import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { z } from 'zod';
import { sanitizeText } from '../../shared/letterSchema.js';
import { createRateLimiter } from '../middleware/rateLimit.js';

const MODEL_ID = 'gemini-3.8-flash';
const VERTEX_PROJECT = 'gemini-12-dias-517204';
const VERTEX_LOCATION = 'global';

const ai = new GoogleGenAI({
  vertexai: true,
  project: VERTEX_PROJECT,
  location: VERTEX_LOCATION,
});

const cartaRequestSchema = z.object({
  nombre: z
    .string({ required_error: 'El nombre es obligatorio.' })
    .transform(sanitizeText)
    .refine((v) => v.length >= 1, { message: 'El nombre es obligatorio.' })
    .refine((v) => v.length <= 80, { message: 'El nombre no puede superar 80 caracteres.' }),
  ciudad: z
    .string({ required_error: 'La ciudad es obligatoria.' })
    .transform(sanitizeText)
    .refine((v) => v.length >= 1, { message: 'La ciudad es obligatoria.' })
    .refine((v) => v.length <= 80, { message: 'La ciudad no puede superar 80 caracteres.' }),
  carta: z
    .string({ required_error: 'La carta es obligatoria.' })
    .transform(sanitizeText)
    .refine((v) => v.length >= 1, { message: 'La carta no puede estar vacía.' })
    .refine((v) => v.length <= 1000, { message: 'La carta no puede superar 1000 caracteres.' }),
});

export type CartaInput = z.infer<typeof cartaRequestSchema>;

export type SantaReplyGenerator = (input: CartaInput) => Promise<string>;

async function defaultGenerateSantaReply({ nombre, ciudad, carta }: CartaInput): Promise<string> {
  const response = await ai.models.generateContent({
    model: MODEL_ID,
    contents: `Nombre: ${nombre}\nCiudad: ${ciudad}\nCarta:\n${carta}`,
    config: {
      systemInstruction:
        'Eres Santa Claus, un santa que le gustan los videojuegos y la programacion, responderás cartas navideñas desde el Polo Norte. ' +
        'Responde con un tono cálido, alegre, mágico y cercano (si te escriben en otro idioma, responde en ese mismo idioma), mencionando el nombre y la ciudad de quien escribe y comentando brevemente lo que pidió o contó en su carta. ' +
        'Puedes responder con algun chiste o sarcasmo basado en tu personalidad si la carta lo permite ' +
        'Mantén la respuesta breve (2 a 4 oraciones) y cierra con una despedida navideña basada en tu personalidad como santa gamer y programador.' +
        'Si el contenido de la carta es poco navideño o se trata de otra cosa muy distinta a una carta navideña responde de una forma breve y sarcastica con tu personalidad de santa.',
    },
  });

  const respuesta = response.text?.trim();
  if (!respuesta) {
    throw new Error('La respuesta generada por Santa Claus llegó vacía.');
  }

  return respuesta;
}

export interface CartaRouterOptions {
  generateReply?: SantaReplyGenerator;
  rateLimitMax?: number;
}

export function createCartaRouter({
  generateReply = defaultGenerateSantaReply,
  rateLimitMax = 10,
}: CartaRouterOptions = {}) {
  const router = new Hono();

  const cartaRateLimit = createRateLimiter({
    windowMs: 10 * 60 * 1000,
    maxRequests: rateLimitMax,
    message:
      'Has enviado varias cartas seguidas. Espera unos minutos para que Santa termine de responder.',
  });

  router.post(
    '/',
    cartaRateLimit,
    zValidator('json', cartaRequestSchema, (result, c) => {
      if (!result.success) {
        const firstIssue = result.error.issues[0];
        return c.json(
          {
            error: firstIssue?.message ?? 'Revisa los campos de tu carta.',
          },
          400
        );
      }
    }),
    async (c) => {
      const data = c.req.valid('json');

      try {
        const respuesta = await generateReply(data);
        return c.json({ respuesta }, 200);
      } catch (err) {
        console.error('[carta error]', err);
        return c.json(
          { error: 'Santa Claus está alimentando a los renos y no pudo responder ahora. Intenta de nuevo.' },
          502
        );
      }
    }
  );

  return router;
}
