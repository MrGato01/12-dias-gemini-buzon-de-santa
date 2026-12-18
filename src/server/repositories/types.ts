import type { AgeGroup, BehaviorStatus, Letter, PaperTheme } from '../../shared/letterSchema.js';

export interface NewLetterRecord {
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

export interface LetterRepository {
  readonly mode: 'local' | 'firestore';
  create(input: NewLetterRecord): Promise<Letter>;
  listRecentPublic(limit: number, cursor?: string): Promise<{
    items: Letter[];
    nextCursor: string | null;
  }>;
  incrementCheer(id: string): Promise<number | null>;
  healthCheck(): Promise<boolean>;
}
