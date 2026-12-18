import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import type { Letter, ListLettersResponse } from '../../shared/letterSchema';
import { LetterCard } from './LetterCard';

export function RecentLetters() {
  const [letters, setLetters] = useState<Letter[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchLetters = useCallback(async (cursor?: string) => {
    const isLoadMore = Boolean(cursor);
    if (isLoadMore) {
      setLoadingMore(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const url = cursor
        ? `/api/letters?limit=9&cursor=${encodeURIComponent(cursor)}`
        : '/api/letters?limit=9';
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error('No se pudieron cargar las cartas');
      }
      const data = (await res.json()) as ListLettersResponse;
      setLetters((prev) => (isLoadMore ? [...prev, ...data.items] : data.items));
      setNextCursor(data.nextCursor);
    } catch {
      setError('No pudimos conectar con el buzón del Polo Norte.');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    void fetchLetters();
  }, [fetchLetters]);

  useEffect(() => {
    const handleNewLetter = (event: Event) => {
      const customEvent = event as CustomEvent<Letter>;
      const newLetter = customEvent.detail;
      if (!newLetter) return;
      setLetters((prev) => {
        if (prev.some((item) => item.id === newLetter.id)) return prev;
        return [newLetter, ...prev];
      });
    };

    window.addEventListener('santa:letter-created', handleNewLetter);
    return () => window.removeEventListener('santa:letter-created', handleNewLetter);
  }, []);

  const handleCheer = async (id: string) => {
    const res = await fetch(`/api/letters/${encodeURIComponent(id)}/cheer`, {
      method: 'POST',
    });
    if (!res.ok) return;
    const data = (await res.json()) as { id: string; spiritCount: number };
    setLetters((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, spiritCount: data.spiritCount } : item
      )
    );
  };

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-200">
            <Sparkles className="h-3.5 w-3.5" />
            Muro Navideño Público
          </span>
          <h2 className="mt-2 font-display text-4xl text-amber-300 sm:text-5xl">
            Cartas Recientes en el Buzón
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            Lee los deseos de otras personas alrededor del mundo y envíales espíritu navideño.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void fetchLetters()}
          disabled={loading}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/15 bg-night-900/70 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-amber-300/40 hover:text-amber-200"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-400/30 bg-red-950/50 p-6 text-center text-sm text-red-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-56 animate-pulse rounded-2xl border border-white/10 bg-night-900/60 p-5"
            />
          ))}
        </div>
      ) : letters.length === 0 ? (
        <div className="rounded-2xl border border-amber-300/20 bg-night-900/60 p-10 text-center">
          <p className="font-display text-3xl text-amber-200">
            ¡El buzón espera la primera carta!
          </p>
          <p className="mt-1 text-sm text-slate-300">
            Sé la primera persona en escribirle a Santa esta Navidad.
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {letters.map((letter) => (
              <LetterCard key={letter.id} letter={letter} onCheer={handleCheer} />
            ))}
          </div>

          {nextCursor && (
            <div className="mt-8 text-center">
              <button
                type="button"
                onClick={() => void fetchLetters(nextCursor)}
                disabled={loadingMore}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-amber-300/40 bg-amber-400/15 px-6 py-2.5 text-sm font-semibold text-amber-200 transition hover:bg-amber-400/25 disabled:opacity-60"
              >
                {loadingMore ? 'Cargando más cartas...' : 'Ver más cartas recientes'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
