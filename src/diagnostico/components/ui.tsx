import { ArrowLeft, ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { STATUSES, type DiagnosticStatus } from '../lib/diagnostics';
import { FINDING_STATUSES, type FindingStatus } from '../lib/findings';
import { level, LEVELS } from '../lib/radar';

export const primaryButton =
  'inline-flex min-h-11 items-center justify-center rounded-xl bg-ink px-5 font-medium text-white hover:bg-black/80 disabled:opacity-60';
export const secondaryButton =
  'inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-white px-5 font-medium hover:border-field';
export const dangerButton =
  'inline-flex min-h-11 items-center justify-center rounded-xl border border-bad bg-white px-5 font-medium text-bad hover:bg-bad-bg';
export const dangerLink = 'min-h-11 px-3 whitespace-nowrap text-bad underline disabled:opacity-60';
export const field = 'min-h-11 w-full min-w-0 rounded-xl border border-field bg-white px-3 text-base';

/** Ação secundária: ícone e texto em cobre, sem moldura. */
export const textAction = 'inline-flex min-h-11 items-center gap-1.5 font-medium text-accent-ink hover:underline disabled:opacity-60';
/** Uma lista é um só painel com linhas divididas, não um cartão por item. */
export const panel = 'rounded-2xl border border-line bg-white';

/** Título da tela, com a ação principal ao lado. */
export const PageTitle = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="flex min-h-11 flex-wrap items-center justify-between gap-3">
    <h2 className="font-serif text-3xl md:text-4xl">{title}</h2>
    {children}
  </div>
);

/** Painel com título; `action` fica à direita dele. */
export const Panel = ({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) => (
  <section className={panel} aria-label={title}>
    <div className="flex min-h-14 items-center justify-between gap-3 py-1.5 pr-3 pl-4">
      <h3 className="font-serif text-xl">{title}</h3>
      {action}
    </div>
    {children}
  </section>
);

/** Linha que abre outra tela. Vai dentro de um `li`. */
export const LinkRow = ({ to, end, children }: { to: string; end?: ReactNode; children: ReactNode }) => (
  <Link to={to} className="flex min-h-15 items-center gap-3 py-3 pr-3 pl-4 hover:bg-bg">
    <span className="min-w-0 flex-1">{children}</span>
    {end}
    <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-field" />
  </Link>
);

export const BackLink = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link to={to} className="inline-flex min-h-11 items-center gap-2 self-start text-muted hover:text-ink">
    <ArrowLeft size={18} aria-hidden="true" />
    {children}
  </Link>
);

export const Loading = () => (
  <p role="status" className="py-12 text-center text-muted">
    Carregando…
  </p>
);

export const LoadError = ({ message, retry }: { message: string; retry: () => void }) => (
  <div role="alert" className="rounded-2xl border border-line bg-white p-6 text-center">
    <p className="mb-4">{message}</p>
    <button type="button" className={secondaryButton} onClick={retry}>
      Tentar de novo
    </button>
  </div>
);

export const ErrorText = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="rounded-xl bg-bad-bg px-4 py-3 text-bad">
    {children}
  </p>
);

/** Barra de proporção, de 0 a 1. O número precisa estar escrito ao lado. */
export const Bar = ({ value, square, dark }: { value: number; square?: boolean; dark?: boolean }) => (
  <span aria-hidden="true" className={`block overflow-hidden ${square ? 'h-1' : 'h-1.5 rounded-full'} ${dark ? 'bg-white/20' : 'bg-line'}`}>
    <span className={`block h-full bg-accent ${square ? '' : 'rounded-full'}`} style={{ width: `${value * 100}%` }} />
  </span>
);

type Tone = 'ok' | 'warn' | 'bad' | 'neutral';
const TONES: Record<Tone, string> = { ok: 'bg-ok-bg text-ok', warn: 'bg-warn-bg text-warn', bad: 'bg-bad-bg text-bad', neutral: 'bg-paper text-ink' };

export const Badge = ({ tone, children }: { tone: Tone; children: ReactNode }) => (
  <span className={`rounded-full px-3 py-1 text-sm font-medium whitespace-nowrap ${TONES[tone]}`}>{children}</span>
);

export const StatusBadge = ({ status }: { status: DiagnosticStatus }) => (
  <Badge tone={status === 'concluido' ? 'ok' : 'warn'}>{STATUSES[status]}</Badge>
);

const FINDING_TONES = { aberto: 'neutral', em_tratamento: 'warn', resolvido: 'ok' } as const;

export const FindingBadge = ({ status }: { status: FindingStatus }) => <Badge tone={FINDING_TONES[status]}>{FINDING_STATUSES[status]}</Badge>;

const LEVEL_TONES = { critico: 'bad', desenvolvimento: 'warn', estruturado: 'ok' } as const;

/** Nível da nota. Sem nota, não mostra nada. */
export const LevelBadge = ({ grade }: { grade: number | null }) =>
  grade === null ? null : <Badge tone={LEVEL_TONES[level(grade)]}>{LEVELS[level(grade)]}</Badge>;
