import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Clock, Feather, Lock, Mail, Send, Sparkles, AlertCircle } from 'lucide-react';
import {
  AGE_GROUPS,
  AGE_GROUP_LABELS,
  BEHAVIOR_LABELS,
  BEHAVIOR_STATUSES,
  PAPER_THEME_LABELS,
  PAPER_THEMES,
  createLetterSchema,
  type AgeGroup,
  type BehaviorStatus,
  type Letter,
  type PaperTheme,
} from '../../shared/letterSchema';
import { SantaMailbox } from '../scene/SantaMailbox';

interface FormState {
  authorName: string;
  city: string;
  country: string;
  ageGroup: AgeGroup | '';
  behaviorStatus: BehaviorStatus;
  mainWish: string;
  message: string;
  paperTheme: PaperTheme;
  isPublic: boolean;
  website: string; // honeypot
}

const INITIAL_FORM: FormState = {
  authorName: '',
  city: '',
  country: '',
  ageGroup: '',
  behaviorStatus: 'good',
  mainWish: '',
  message: '',
  paperTheme: 'classic',
  isPublic: true,
  website: '',
};

const SANTA_WAITING_STEPS = [
  { afterMs: 0, text: '📬 Entregando tu carta en la oficina del Polo Norte...' },
  { afterMs: 1200, text: '👓 Santa está leyendo tu carta junto a la chimenea...' },
  { afterMs: 2800, text: '🪶 Mojando la pluma en tinta dorada mágica...' },
  { afterMs: 4800, text: '✨ Sellando tu respuesta con lacre navideño...' },
];

export function MailboxExperience() {
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [justSent, setJustSent] = useState(false);
  const [sentLetter, setSentLetter] = useState<Letter | null>(null);
  const [santaReply, setSantaReply] = useState<string | null>(null);
  const [loadingReply, setLoadingReply] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [replyDurationMs, setReplyDurationMs] = useState<number | null>(null);
  const [revealedLength, setRevealedLength] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!loadingReply) return;
    const startedAt = performance.now();
    setElapsedMs(0);
    const interval = window.setInterval(() => {
      setElapsedMs(performance.now() - startedAt);
    }, 100);
    return () => window.clearInterval(interval);
  }, [loadingReply]);

  useEffect(() => {
    if (!santaReply) {
      setRevealedLength(0);
      return;
    }
    setRevealedLength(0);
    const total = santaReply.length;
    const step = Math.max(1, Math.ceil(total / 45));
    const interval = window.setInterval(() => {
      setRevealedLength((prev) => {
        const next = prev + step;
        if (next >= total) {
          window.clearInterval(interval);
          return total;
        }
        return next;
      });
    }, 20);
    return () => window.clearInterval(interval);
  }, [santaReply]);

  const activeTheme = PAPER_THEME_LABELS[form.paperTheme];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFieldErrors({});

    const payload = {
      ...form,
      ageGroup: form.ageGroup || undefined,
      country: form.country || undefined,
      mainWish: form.mainWish || undefined,
    };

    const parsed = createLetterSchema.safeParse(payload);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      setErrorMsg(parsed.error.issues[0]?.message ?? 'Revisa los campos marcados.');
      return;
    }

    setSubmitting(true);
    setSantaReply(null);
    setReplyError(null);
    setReplyDurationMs(null);
    setLoadingReply(true);

    const replyStart = performance.now();
    const cartaPromise = fetch('/api/carta', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nombre: parsed.data.authorName,
        ciudad: parsed.data.city,
        carta: parsed.data.message,
      }),
    })
      .then(async (res) => {
        const data = (await res.json()) as { respuesta?: string; error?: string };
        if (!res.ok || !data.respuesta) {
          throw new Error(
            data.error ?? 'Santa Claus no pudo responder en este momento.'
          );
        }
        return data.respuesta;
      })
      .then((respuesta) => {
        setReplyDurationMs(performance.now() - replyStart);
        setSantaReply(respuesta);
      })
      .catch((err: unknown) => {
        const msg =
          err instanceof Error
            ? err.message
            : 'No pudimos recibir la respuesta de Santa Claus.';
        setReplyError(msg);
      })
      .finally(() => {
        setLoadingReply(false);
      });

    try {
      const response = await fetch('/api/letters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const body = (await response.json()) as { letter?: Letter; error?: string };

      if (!response.ok || !body.letter) {
        setErrorMsg(body.error ?? 'No pudimos entregar tu carta al trineo. Intenta otra vez.');
        return;
      }

      setJustSent(true);
      setSentLetter(body.letter);

      if (body.letter.isPublic) {
        window.dispatchEvent(new CustomEvent('santa:letter-created', { detail: body.letter }));
      }

      setTimeout(() => setJustSent(false), 1800);
      await cartaPromise;
    } catch {
      setErrorMsg('Error de conexión con la oficina postal del Polo Norte.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setSentLetter(null);
    setSantaReply(null);
    setReplyError(null);
    setReplyDurationMs(null);
    setElapsedMs(0);
    setLoadingReply(false);
    setForm(INITIAL_FORM);
    setFieldErrors({});
    setErrorMsg(null);
  };

  const currentWaitingStep =
    [...SANTA_WAITING_STEPS].reverse().find((s) => elapsedMs >= s.afterMs)?.text ??
    SANTA_WAITING_STEPS[0].text;
  const waitingProgressPct = Math.min(92, Math.round((elapsedMs / 6000) * 92) + 8);

  return (
    <div className="grid items-start gap-8 lg:grid-cols-12">
      {/* Left column: Mailbox animation + Live Letter Preview */}
      <div className="flex flex-col items-center gap-6 lg:col-span-5">
        <div className="w-full rounded-3xl border border-amber-300/20 bg-night-900/75 p-6 text-center shadow-2xl backdrop-blur-md">
          <SantaMailbox isSending={submitting} justSent={justSent} />
          <p className="mt-2 font-display text-2xl text-amber-200">
            Expreso del Polo Norte
          </p>
          <p className="text-xs text-slate-300/85">
            {loadingReply
              ? 'Santa está escribiendo su respuesta...'
              : submitting
                ? 'Sellando tu carta con lacre mágico...'
                : justSent
                  ? '¡Carta depositada en el trineo!'
                  : 'Tu carta viajará directo al taller de Santa'}
          </p>
        </div>

        {/* Live miniature letter preview */}
        <div className="w-full">
          <p className="mb-2 flex items-center justify-between text-xs font-semibold tracking-wider text-amber-200/80 uppercase">
            <span>Vista previa de tu pergamino</span>
            <span>{activeTheme.label}</span>
          </p>
          <div className={`rounded-2xl border-2 p-5 shadow-lg transition-colors ${activeTheme.previewBg}`}>
            <div className="mb-2 flex items-center justify-between border-b border-current/15 pb-2 text-xs font-semibold">
              <span>Para: Santa Claus 🎅</span>
              <span>
                {BEHAVIOR_LABELS[form.behaviorStatus].emoji}{' '}
                {BEHAVIOR_LABELS[form.behaviorStatus].badge}
              </span>
            </div>
            {form.mainWish.trim() && (
              <p className="mb-2 rounded-lg bg-black/5 px-2.5 py-1 text-xs font-semibold">
                🎁 Deseo: {form.mainWish}
              </p>
            )}
            <p className="font-hand min-h-20 text-xl leading-snug whitespace-pre-line">
              {form.message.trim() ||
                'Querido Santa, este año me gustaría desearte una muy Feliz Navidad...'}
            </p>
            <p className="mt-3 text-right text-xs font-bold opacity-80">
              — {form.authorName.trim() || 'Tu nombre'},{' '}
              {form.city.trim() || 'Tu ciudad'}
              {form.country.trim() ? `, ${form.country.trim()}` : ''}
            </p>
          </div>
        </div>
      </div>

      {/* Right column: Interactive Form or Delivery Receipt */}
      <div className="lg:col-span-7">
        {sentLetter ? (
          <div className="rounded-3xl border-2 border-amber-400/50 bg-night-900/90 p-7 text-center shadow-2xl backdrop-blur-md sm:p-10">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300 ring-2 ring-emerald-400/40">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <h3 className="font-display text-4xl text-amber-300">
              ¡Carta enviada al Polo Norte!
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-200">
              Gracias, <strong className="text-white">{sentLetter.authorName}</strong>. Santa y
              los elfos ya recibieron tu carta desde <strong className="text-white">{sentLetter.city}</strong>.
            </p>

            <div className="mx-auto mt-6 max-w-xs rounded-2xl border border-amber-300/30 bg-night-950/70 px-5 py-4">
              <p className="text-[11px] font-semibold tracking-widest text-amber-200/75 uppercase">
                Sello de rastreo navideño
              </p>
              <p className="mt-1 font-mono text-2xl font-bold tracking-wider text-amber-300">
                {sentLetter.trackingCode}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {sentLetter.isPublic
                  ? 'Ya aparece en el muro de cartas recientes'
                  : 'Guardada de forma privada solo para Santa'}
              </p>
            </div>

            {/* Santa Claus AI Reply */}
            <div
              className={`mx-auto mt-6 max-w-lg rounded-2xl border p-5 text-left shadow-xl transition-all duration-500 ${
                santaReply
                  ? 'border-amber-300/60 bg-gradient-to-br from-red-950/75 via-night-950/90 to-emerald-950/60 ring-2 ring-amber-400/30'
                  : 'border-amber-300/35 bg-gradient-to-br from-red-950/60 via-night-950/80 to-emerald-950/50'
              }`}
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-amber-300/15 pb-2.5">
                <p className="flex items-center gap-2 text-xs font-bold tracking-wider text-amber-300 uppercase">
                  <span>🎅 Respuesta de Santa Claus</span>
                </p>
                {loadingReply && !santaReply && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber-200">
                    <Clock className="h-3 w-3 animate-spin" />
                    {(elapsedMs / 1000).toFixed(1)} s
                  </span>
                )}
                {santaReply && replyDurationMs !== null && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-200">
                    ⚡ Respondida en {(replyDurationMs / 1000).toFixed(1)} s
                  </span>
                )}
              </div>

              {loadingReply && !santaReply && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2.5 text-sm font-medium text-amber-100">
                    <Feather className="h-4 w-4 shrink-0 animate-bounce text-amber-300" />
                    <span>{currentWaitingStep}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-red-500 via-amber-400 to-emerald-400 transition-all duration-200"
                      style={{ width: `${waitingProgressPct}%` }}
                    />
                  </div>
                  <div className="space-y-2 pt-1">
                    <div className="h-3 w-11/12 animate-pulse rounded bg-amber-200/15" />
                    <div className="h-3 w-4/5 animate-pulse rounded bg-amber-200/10" />
                    <div className="h-3 w-2/3 animate-pulse rounded bg-amber-200/10" />
                  </div>
                </div>
              )}

              {santaReply && (
                <p className="font-hand text-xl leading-relaxed whitespace-pre-line text-amber-50">
                  {santaReply.slice(0, revealedLength)}
                  {revealedLength < santaReply.length && (
                    <span className="ml-0.5 inline-block h-5 w-0.5 animate-pulse bg-amber-300 align-middle" />
                  )}
                </p>
              )}

              {!loadingReply && replyError && !santaReply && (
                <p className="text-sm text-red-200/90">
                  {replyError}
                </p>
              )}
            </div>

            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-red-600 px-6 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-red-500"
              >
                <Mail className="h-4 w-4" />
                Escribir otra carta
              </button>
              {sentLetter.isPublic && (
                <a
                  href="#cartas-recientes"
                  className="inline-flex items-center gap-2 rounded-full border border-amber-300/40 bg-amber-400/10 px-6 py-3 text-sm font-semibold text-amber-200 transition hover:bg-amber-400/20"
                >
                  <Sparkles className="h-4 w-4" />
                  Ver en el muro
                </a>
              )}
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="rounded-3xl border border-amber-300/25 bg-night-900/85 p-6 shadow-2xl backdrop-blur-md sm:p-8"
          >
            <div className="mb-6 flex items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2 className="font-display text-3xl text-amber-300 sm:text-4xl">
                  Redacta tu Carta a Santa
                </h2>
                <p className="text-xs text-slate-300 sm:text-sm">
                  Completa tus datos, elige el papel y deposítala en el buzón.
                </p>
              </div>
              <span className="hidden rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-200 sm:inline-flex">
                🎄 Navidad 2026
              </span>
            </div>

            {/* Honeypot hidden from humans */}
            <div className="hidden" aria-hidden="true">
              <label htmlFor="website">No llenar este campo</label>
              <input
                id="website"
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
              />
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-400/40 bg-red-950/60 px-4 py-3 text-sm text-red-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              {/* Author Name */}
              <div>
                <label htmlFor="authorName" className="mb-1.5 block text-xs font-semibold text-amber-100">
                  Tu nombre o apodo *
                </label>
                <input
                  id="authorName"
                  type="text"
                  required
                  maxLength={50}
                  placeholder="Ej. Sofía Martínez"
                  value={form.authorName}
                  onChange={(e) => setForm({ ...form, authorName: e.target.value })}
                  className="w-full rounded-xl border border-white/15 bg-night-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-400 outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/30"
                />
                {fieldErrors.authorName && (
                  <p className="mt-1 text-xs text-red-300">{fieldErrors.authorName}</p>
                )}
              </div>

              {/* City */}
              <div>
                <label htmlFor="city" className="mb-1.5 block text-xs font-semibold text-amber-100">
                  Ciudad *
                </label>
                <input
                  id="city"
                  type="text"
                  required
                  maxLength={60}
                  placeholder="Ej. Guadalajara"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  className="w-full rounded-xl border border-white/15 bg-night-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-400 outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/30"
                />
                {fieldErrors.city && (
                  <p className="mt-1 text-xs text-red-300">{fieldErrors.city}</p>
                )}
              </div>

              {/* Country */}
              <div>
                <label htmlFor="country" className="mb-1.5 block text-xs font-semibold text-amber-100">
                  País (opcional)
                </label>
                <input
                  id="country"
                  type="text"
                  maxLength={50}
                  placeholder="Ej. México"
                  value={form.country}
                  onChange={(e) => setForm({ ...form, country: e.target.value })}
                  className="w-full rounded-xl border border-white/15 bg-night-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-400 outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/30"
                />
              </div>

              {/* Main wish */}
              <div>
                <label htmlFor="mainWish" className="mb-1.5 block text-xs font-semibold text-amber-100">
                  Deseo principal (opcional)
                </label>
                <input
                  id="mainWish"
                  type="text"
                  maxLength={80}
                  placeholder="Ej. Salud para mi familia / Un Lego"
                  value={form.mainWish}
                  onChange={(e) => setForm({ ...form, mainWish: e.target.value })}
                  className="w-full rounded-xl border border-white/15 bg-night-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-400 outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/30"
                />
              </div>
            </div>

            {/* Age Group */}
            <div className="mt-4">
              <span className="mb-1.5 block text-xs font-semibold text-amber-100">
                ¿Quién escribe? (opcional)
              </span>
              <div className="flex flex-wrap gap-2">
                {AGE_GROUPS.map((group) => {
                  const selected = form.ageGroup === group;
                  const meta = AGE_GROUP_LABELS[group];
                  return (
                    <button
                      key={group}
                      type="button"
                      onClick={() =>
                        setForm({ ...form, ageGroup: selected ? '' : group })
                      }
                      className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                        selected
                          ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                          : 'border-white/15 bg-night-950/60 text-slate-300 hover:border-white/30'
                      }`}
                    >
                      {meta.emoji} {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Behavior status */}
            <div className="mt-4">
              <span className="mb-1.5 block text-xs font-semibold text-amber-100">
                ¿Cómo te portaste este año?
              </span>
              <div className="grid gap-2 sm:grid-cols-2">
                {BEHAVIOR_STATUSES.map((status) => {
                  const selected = form.behaviorStatus === status;
                  const meta = BEHAVIOR_LABELS[status];
                  return (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setForm({ ...form, behaviorStatus: status })}
                      className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                        selected
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                          : 'border-white/15 bg-night-950/60 text-slate-300 hover:border-white/30'
                      }`}
                    >
                      <span className="text-base">{meta.emoji}</span>
                      <span>{meta.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Message */}
            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="message" className="text-xs font-semibold text-amber-100">
                  Tu carta para Santa *
                </label>
                <span className="text-xs text-slate-400">{form.message.length}/600</span>
              </div>
              <textarea
                id="message"
                required
                rows={4}
                maxLength={600}
                placeholder="Querido Santa, este año quiero contarte..."
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                className="w-full rounded-xl border border-white/15 bg-night-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-400 outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/30"
              />
              {fieldErrors.message && (
                <p className="mt-1 text-xs text-red-300">{fieldErrors.message}</p>
              )}
            </div>

            {/* Paper theme */}
            <div className="mt-4">
              <span className="mb-1.5 block text-xs font-semibold text-amber-100">
                Elige el estilo de tu carta
              </span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {PAPER_THEMES.map((theme) => {
                  const selected = form.paperTheme === theme;
                  const meta = PAPER_THEME_LABELS[theme];
                  return (
                    <button
                      key={theme}
                      type="button"
                      onClick={() => setForm({ ...form, paperTheme: theme })}
                      className={`cursor-pointer rounded-xl border px-2.5 py-2 text-center text-xs font-semibold transition ${
                        selected
                          ? 'border-amber-400 bg-amber-400/20 text-amber-100 ring-1 ring-amber-400/50'
                          : 'border-white/15 bg-night-950/60 text-slate-300 hover:border-white/30'
                      }`}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Public visibility & Submit */}
            <div className="mt-6 flex flex-col gap-4 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={form.isPublic}
                  onChange={(e) => setForm({ ...form, isPublic: e.target.checked })}
                  className="h-4 w-4 rounded border-white/30 accent-amber-400"
                />
                <span>
                  Mostrar mi carta en el muro público
                  {!form.isPublic && (
                    <span className="ml-1 inline-flex items-center gap-1 text-amber-300">
                      <Lock className="h-3 w-3" /> (Solo Santa)
                    </span>
                  )}
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-red-600 to-red-700 px-7 py-3 text-sm font-bold text-white shadow-[0_10px_25px_rgba(220,38,38,0.45)] transition hover:from-red-500 hover:to-red-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                {submitting ? 'Enviando al Polo Norte...' : 'Depositar en el Buzón'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
