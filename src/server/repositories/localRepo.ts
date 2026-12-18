import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Letter } from '../../shared/letterSchema.js';
import type { LetterRepository, NewLetterRecord } from './types.js';

const SEED_LETTERS: Letter[] = [
  {
    id: 'seed-1',
    trackingCode: 'NP-2026-1224',
    authorName: 'Sofía Martínez',
    city: 'Ciudad de México',
    country: 'México',
    ageGroup: 'nino',
    behaviorStatus: 'angel',
    mainWish: 'Un telescopio para ver las estrellas y el trineo',
    message:
      'Querido Santa, este año aprendí a andar en bicicleta sin rueditas y ayudé a mi abuela a regar sus plantas. ¡Te dejaremos galletas de canela junto al árbol!',
    paperTheme: 'snow',
    isPublic: true,
    spiritCount: 14,
    createdAt: new Date(Date.now() - 1000 * 60 * 42).toISOString(),
  },
  {
    id: 'seed-2',
    trackingCode: 'NP-2026-0842',
    authorName: 'Mateo & Luna',
    city: 'Madrid',
    country: 'España',
    ageGroup: 'mascota',
    behaviorStatus: 'mischievous',
    mainWish: 'Una pelota que rebote muy alto y salud para la familia',
    message:
      'Hola Santa, soy Luna (la perrita) con ayuda de Mateo. Aunque mordí una pantufla en octubre, cuidé la casa todo el año. ¡Feliz Navidad al Polo Norte!',
    paperTheme: 'candy',
    isPublic: true,
    spiritCount: 9,
    createdAt: new Date(Date.now() - 1000 * 60 * 115).toISOString(),
  },
  {
    id: 'seed-3',
    trackingCode: 'NP-2026-3109',
    authorName: 'Valeria Rojas',
    city: 'Bogotá',
    country: 'Colombia',
    ageGroup: 'adulto',
    behaviorStatus: 'good',
    mainWish: 'Paz, abrazos largos y café caliente en familia',
    message:
      'Querido Santa, nunca se deja de creer en la magia cuando ves las luces encenderse en diciembre. Gracias por recordarnos compartir alegría con quienes nos rodean.',
    paperTheme: 'gold',
    isPublic: true,
    spiritCount: 19,
    createdAt: new Date(Date.now() - 1000 * 60 * 240).toISOString(),
  },
];

export class LocalLetterRepository implements LetterRepository {
  readonly mode = 'local' as const;
  private readonly filePath: string;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(filePath?: string) {
    this.filePath = filePath ?? path.resolve(process.cwd(), 'data', 'letters.local.json');
  }

  private async ensureLoaded(): Promise<Letter[]> {
    try {
      const raw = await readFile(this.filePath, 'utf-8');
      const parsed = JSON.parse(raw) as Letter[];
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      const err = error as NodeJS.ErrnoException;
      if (err.code !== 'ENOENT') {
        throw error;
      }
      await this.persist([...SEED_LETTERS]);
      return [...SEED_LETTERS];
    }
  }

  private async persist(letters: Letter[]): Promise<void> {
    await mkdir(path.dirname(this.filePath), { recursive: true });
    await writeFile(this.filePath, JSON.stringify(letters, null, 2), 'utf-8');
  }

  private enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
    const next = this.writeQueue.then(task, task);
    this.writeQueue = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }

  async create(input: NewLetterRecord): Promise<Letter> {
    return this.enqueueWrite(async () => {
      const letters = await this.ensureLoaded();
      const letter: Letter = {
        ...input,
        id: randomUUID(),
      };
      letters.unshift(letter);
      await this.persist(letters);
      return letter;
    });
  }

  async listRecentPublic(limit: number, cursor?: string) {
    const letters = await this.ensureLoaded();
    const sorted = letters
      .filter((item) => item.isPublic)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    let startIndex = 0;
    if (cursor) {
      const idx = sorted.findIndex((item) => item.id === cursor);
      if (idx >= 0) {
        startIndex = idx + 1;
      }
    }

    const slice = sorted.slice(startIndex, startIndex + limit + 1);
    const hasMore = slice.length > limit;
    const items = hasMore ? slice.slice(0, limit) : slice;
    const nextCursor = hasMore ? items[items.length - 1]?.id ?? null : null;

    return { items, nextCursor };
  }

  async incrementCheer(id: string): Promise<number | null> {
    return this.enqueueWrite(async () => {
      const letters = await this.ensureLoaded();
      const target = letters.find((item) => item.id === id);
      if (!target || !target.isPublic) {
        return null;
      }
      target.spiritCount += 1;
      await this.persist(letters);
      return target.spiritCount;
    });
  }

  async healthCheck(): Promise<boolean> {
    await this.ensureLoaded();
    return true;
  }
}
