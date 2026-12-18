import { useState } from 'react';
import { MapPin, Sparkles, Gift, Stamp } from 'lucide-react';
import {
  AGE_GROUP_LABELS,
  BEHAVIOR_LABELS,
  type Letter,
  type PaperTheme,
} from '../../shared/letterSchema';

const CARD_THEME_STYLES: Record<
  PaperTheme,
  {
    wrapper: string;
    headerBorder: string;
    wishBox: string;
    badge: string;
  }
> = {
  classic: {
    wrapper: 'bg-amber-50/95 text-stone-800 border-amber-200 shadow-red-950/30',
    headerBorder: 'border-red-900/15',
    wishBox: 'bg-red-900/10 text-red-950 border-red-900/20',
    badge: 'bg-red-800 text-amber-100',
  },
  snow: {
    wrapper: 'bg-sky-50/95 text-slate-800 border-sky-200 shadow-sky-950/30',
    headerBorder: 'border-sky-900/15',
    wishBox: 'bg-sky-900/10 text-sky-950 border-sky-500/25',
    badge: 'bg-sky-800 text-sky-50',
  },
  candy: {
    wrapper: 'bg-rose-50/95 text-stone-900 border-rose-200 shadow-rose-950/30',
    headerBorder: 'border-rose-900/15',
    wishBox: 'bg-rose-900/10 text-rose-950 border-rose-500/25',
    badge: 'bg-rose-700 text-white',
  },
  gold: {
    wrapper: 'bg-amber-100/95 text-stone-900 border-amber-300 shadow-amber-950/30',
    headerBorder: 'border-amber-900/20',
    wishBox: 'bg-amber-900/10 text-amber-950 border-amber-700/25',
    badge: 'bg-amber-700 text-amber-50',
  },
};

function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - Date.parse(isoDate);
  if (!Number.isFinite(diffMs) || diffMs < 60_000) return 'Hace un momento';
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `Hace ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Hace ${hours} h`;
  const days = Math.floor(hours / 24);
  return `Hace ${days} d`;
}

interface LetterCardProps {
  letter: Letter;
  onCheer?: (id: string) => Promise<void>;
}

export function LetterCard({ letter, onCheer }: LetterCardProps) {
  const [cheering, setCheering] = useState(false);
  const [hasCheered, setHasCheered] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(`cheered:${letter.id}`) === '1';
  });

  const theme = CARD_THEME_STYLES[letter.paperTheme] ?? CARD_THEME_STYLES.classic;
  const behavior = BEHAVIOR_LABELS[letter.behaviorStatus] ?? BEHAVIOR_LABELS.good;
  const ageInfo = letter.ageGroup ? AGE_GROUP_LABELS[letter.ageGroup] : null;

  const handleCheer = async () => {
    if (!onCheer || cheering || hasCheered) return;
    setCheering(true);
    try {
      await onCheer(letter.id);
      setHasCheered(true);
      localStorage.setItem(`cheered:${letter.id}`, '1');
    } finally {
      setCheering(false);
    }
  };

  return (
    <article
      className={`relative flex flex-col justify-between rounded-2xl border-2 p-5 shadow-xl transition-transform duration-200 hover:-translate-y-1 ${theme.wrapper}`}
    >
      {/* Top header: tracking stamp & behavior */}
      <div>
        <div className={`mb-3 flex flex-wrap items-center justify-between gap-2 border-b pb-3 ${theme.headerBorder}`}>
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${theme.badge}`}>
            <span>{behavior.emoji}</span>
            <span>{behavior.badge}</span>
          </span>

          <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold tracking-wider opacity-75">
            <Stamp className="h-3.5 w-3.5" />
            {letter.trackingCode}
          </span>
        </div>

        {/* Main Wish highlight */}
        {letter.mainWish && (
          <div className={`mb-3 flex items-start gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${theme.wishBox}`}>
            <Gift className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Deseo principal: {letter.mainWish}</span>
          </div>
        )}

        {/* Message body */}
        <p className="font-hand text-xl leading-snug whitespace-pre-line sm:text-[22px]">
          “{letter.message}”
        </p>
      </div>

      {/* Footer: Author, city, date, cheer */}
      <div className={`mt-4 flex items-end justify-between gap-3 border-t pt-3 ${theme.headerBorder}`}>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">
            {ageInfo ? `${ageInfo.emoji} ` : ''}
            {letter.authorName}
          </p>
          <p className="flex items-center gap-1 truncate text-xs opacity-75">
            <MapPin className="h-3 w-3 shrink-0" />
            <span>
              {letter.city}
              {letter.country ? `, ${letter.country}` : ''} · {formatRelativeTime(letter.createdAt)}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={handleCheer}
          disabled={cheering || hasCheered || !onCheer}
          title={hasCheered ? '¡Espíritu navideño enviado!' : 'Enviar espíritu navideño'}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
            hasCheered
              ? 'border-amber-500/40 bg-amber-400/25 text-amber-900 cursor-default'
              : 'border-stone-400/40 bg-white/70 text-stone-800 hover:bg-amber-300/40 cursor-pointer'
          }`}
        >
          <Sparkles className={`h-3.5 w-3.5 ${hasCheered ? 'text-amber-600' : 'text-red-700'}`} />
          <span>{letter.spiritCount}</span>
        </button>
      </div>
    </article>
  );
}
