import { z } from 'zod';

export const AGE_GROUPS = ['nino', 'joven', 'adulto', 'mascota'] as const;
export const BEHAVIOR_STATUSES = ['angel', 'good', 'trying', 'mischievous'] as const;
export const PAPER_THEMES = ['classic', 'snow', 'candy', 'gold'] as const;

export type AgeGroup = (typeof AGE_GROUPS)[number];
export type BehaviorStatus = (typeof BEHAVIOR_STATUSES)[number];
export type PaperTheme = (typeof PAPER_THEMES)[number];

export const AGE_GROUP_LABELS: Record<AgeGroup, { label: string; emoji: string }> = {
  nino: { label: 'Pequeño/a', emoji: '🧒' },
  joven: { label: 'Joven', emoji: '🌟' },
  adulto: { label: 'Adulto de corazón', emoji: '🧣' },
  mascota: { label: 'Mascota', emoji: '🐾' },
};

export const BEHAVIOR_LABELS: Record<
  BehaviorStatus,
  { label: string; badge: string; emoji: string }
> = {
  angel: { label: '¡Me porté increíble!', badge: 'Estrella Polar', emoji: '✨' },
  good: { label: 'Muy bien casi siempre', badge: 'Lista Buena', emoji: '🎄' },
  trying: { label: 'Haciendo mi mejor esfuerzo', badge: 'Galleta de Jengibre', emoji: '🍪' },
  mischievous: { label: 'Un poquito travieso/a', badge: 'Reno Travieso', emoji: '🦌' },
};

export const PAPER_THEME_LABELS: Record<
  PaperTheme,
  { label: string; accent: string; previewBg: string }
> = {
  classic: {
    label: 'Pergamino Clásico',
    accent: 'Borde Lacrado Rojo',
    previewBg: 'bg-amber-50 border-red-800/30 text-stone-800',
  },
  snow: {
    label: 'Nieve del Ártico',
    accent: 'Copos Celestes',
    previewBg: 'bg-sky-50 border-sky-400/40 text-slate-800',
  },
  candy: {
    label: 'Bastón de Caramelo',
    accent: 'Rayas Navideñas',
    previewBg: 'bg-rose-50 border-rose-500/40 text-stone-900',
  },
  gold: {
    label: 'Noche Dorada',
    accent: 'Polvo de Estrella',
    previewBg: 'bg-amber-100/90 border-amber-500/50 text-stone-900',
  },
};

const LINK_PATTERN = /(https?:\/\/|www\.|[a-z0-9-]+\.(com|net|org|io|xyz|info|ru|cn)\b)/i;

/**
 * Normalizes whitespace and strips HTML tags and control chars from user input.
 */
export function sanitizeText(value: string): string {
  return value
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function hasSuspiciousLinks(value: string): boolean {
  return LINK_PATTERN.test(value);
}

const cleanString = (min: number, max: number, fieldName: string) =>
  z
    .string({ required_error: `${fieldName} es obligatorio.` })
    .transform(sanitizeText)
    .refine((v) => v.length >= min, {
      message: `${fieldName} debe tener al menos ${min} caracteres.`,
    })
    .refine((v) => v.length <= max, {
      message: `${fieldName} no puede superar ${max} caracteres.`,
    })
    .refine((v) => !hasSuspiciousLinks(v), {
      message: `Por seguridad del Polo Norte, ${fieldName.toLowerCase()} no puede incluir enlaces.`,
    });

const optionalCleanString = (max: number, fieldName: string) =>
  z
    .string()
    .optional()
    .transform((v) => (v ? sanitizeText(v) : undefined))
    .transform((v) => (v && v.length > 0 ? v : undefined))
    .refine((v) => !v || v.length <= max, {
      message: `${fieldName} no puede superar ${max} caracteres.`,
    })
    .refine((v) => !v || !hasSuspiciousLinks(v), {
      message: `Por seguridad del Polo Norte, ${fieldName.toLowerCase()} no puede incluir enlaces.`,
    });

export const createLetterSchema = z.object({
  authorName: cleanString(2, 50, 'El nombre'),
  city: cleanString(2, 60, 'La ciudad'),
  country: optionalCleanString(50, 'El país'),
  ageGroup: z.enum(AGE_GROUPS).optional(),
  behaviorStatus: z.enum(BEHAVIOR_STATUSES).default('good'),
  mainWish: optionalCleanString(80, 'El deseo principal'),
  message: cleanString(10, 600, 'La carta para Santa'),
  paperTheme: z.enum(PAPER_THEMES).default('classic'),
  isPublic: z.boolean().default(true),
  website: z.string().max(120).optional(), // Honeypot field
});

export type CreateLetterInput = z.infer<typeof createLetterSchema>;

export interface Letter {
  id: string;
  trackingCode: string;
  authorName: string;
  city: string;
  country?: string;
  ageGroup?: AgeGroup;
  behaviorStatus: BehaviorStatus;
  mainWish?: string;
  message: string;
  paperTheme: PaperTheme;
  isPublic: boolean;
  spiritCount: number;
  createdAt: string;
}

export interface ListLettersResponse {
  items: Letter[];
  nextCursor: string | null;
  totalShown: number;
}
