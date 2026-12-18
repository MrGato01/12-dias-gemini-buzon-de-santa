import { FieldValue, Firestore } from '@google-cloud/firestore';
import type { Letter } from '../../shared/letterSchema.js';
import type { LetterRepository, NewLetterRecord } from './types.js';

const COLLECTION_NAME = 'letters';

export class FirestoreLetterRepository implements LetterRepository {
  readonly mode = 'firestore' as const;
  private readonly db: Firestore;

  constructor(projectId?: string) {
    this.db = new Firestore(projectId ? { projectId } : undefined);
  }

  private get collection() {
    return this.db.collection(COLLECTION_NAME);
  }

  private toLetter(id: string, data: FirebaseFirestore.DocumentData): Letter {
    return {
      id,
      trackingCode: String(data.trackingCode ?? ''),
      authorName: String(data.authorName ?? ''),
      city: String(data.city ?? ''),
      country: data.country ? String(data.country) : undefined,
      ageGroup: data.ageGroup,
      behaviorStatus: data.behaviorStatus ?? 'good',
      mainWish: data.mainWish ? String(data.mainWish) : undefined,
      message: String(data.message ?? ''),
      paperTheme: data.paperTheme ?? 'classic',
      isPublic: Boolean(data.isPublic),
      spiritCount: Number(data.spiritCount ?? 0),
      createdAt: String(data.createdAt ?? new Date().toISOString()),
    };
  }

  async create(input: NewLetterRecord): Promise<Letter> {
    const docRef = this.collection.doc();
    const payload = {
      ...input,
      createdAtMs: Date.parse(input.createdAt) || Date.now(),
    };
    await docRef.set(payload);
    return {
      ...input,
      id: docRef.id,
    };
  }

  async listRecentPublic(limit: number, cursor?: string) {
    let query = this.collection
      .where('isPublic', '==', true)
      .orderBy('createdAt', 'desc')
      .limit(limit + 1);

    if (cursor) {
      const cursorSnap = await this.collection.doc(cursor).get();
      if (cursorSnap.exists) {
        query = query.startAfter(cursorSnap);
      }
    }

    const snapshot = await query.get();
    const docs = snapshot.docs;
    const hasMore = docs.length > limit;
    const pageDocs = hasMore ? docs.slice(0, limit) : docs;

    const items = pageDocs.map((doc) => this.toLetter(doc.id, doc.data()));
    const nextCursor = hasMore ? pageDocs[pageDocs.length - 1]?.id ?? null : null;

    return { items, nextCursor };
  }

  async incrementCheer(id: string): Promise<number | null> {
    const docRef = this.collection.doc(id);
    const updatedCount = await this.db.runTransaction(async (tx) => {
      const snap = await tx.get(docRef);
      if (!snap.exists) {
        return null;
      }
      const data = snap.data();
      if (!data?.isPublic) {
        return null;
      }
      const nextCount = Number(data.spiritCount ?? 0) + 1;
      tx.update(docRef, { spiritCount: FieldValue.increment(1) });
      return nextCount;
    });
    return updatedCount;
  }

  async healthCheck(): Promise<boolean> {
    await this.collection.limit(1).get();
    return true;
  }
}
