// Componentes do app com a mesma API de antes; por dentro, a Arc Library (a mesma cópia do Aprova e do Eixo).
import { useState, type CSSProperties, type ReactNode } from 'react';
import { Icon } from './Icon';
import arcBtn from '@/registry/components/button/button.module.css';
import arcBadge from '@/registry/components/badge/badge.module.css';
import SegmentedControl from '@/registry/components/segmented-control/segmented-control';
import { Progress as ArcProgress } from '@/registry/components/progress/progress';
import { EmptyState } from '@/registry/components/empty-state/empty-state';
import { Dialog, DialogContent } from '@/registry/components/dialog/dialog';
import { AnimatedCounter } from '@/registry/components/animated-counter/animated-counter';

type Variante = 'primary' | 'secondary' | 'ghost' | 'danger';
type Tamanho = 'sm' | 'md';

/** Classes do botão da Arc, para usar também em links (<a>). */
export function btn(variant: Variante = 'secondary', size: Tamanho = 'md', soIcone = false, extra = '') {
  return [arcBtn.button, arcBtn[variant], arcBtn[size], 'btn-leve', soIcone && (size === 'sm' ? 'btn-icone btn-icone-sm' : 'btn-icone'), extra].filter(Boolean).join(' ');
}

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variante;
  size?: Tamanho;
  icon?: string;
};

/** Botão da Arc. Sem motion por botão: o "aperto" com mola fica no CSS (.btn-leve), como no Aprova. */
export function Button({ variant = 'secondary', size = 'md', icon, children, className = '', ...rest }: BtnProps) {
  return (
    <button type="button" className={btn(variant, size, !children, className)} {...rest}>
      {icon && <Icon name={icon} size={size === 'sm' ? 15 : 16} stroke={2} />}
      {children}
    </button>
  );
}

/** Título de página na serifa do site, com uma palavra em itálico cobre. */
export function PageHeader({ title, italic, sub, actions, back }: { title: string; italic?: string; sub?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <header className="page-header arc-entra">
      <div className="page-header-text">
        {back && (
          <a className="back-link" href={back.href}>
            <Icon name="back" size={15} /> {back.label}
          </a>
        )}
        <h1 className="page-title">
          {title} {italic && <em>{italic}</em>}
        </h1>
        {sub && <p className="page-sub">{sub}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

export function Card({ title, action, children, className = '', pad = true }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; pad?: boolean }) {
  return (
    <section className={`card ${className}`}>
      {(title || action) && (
        <div className="card-head">
          {title && <h2 className="card-title">{title}</h2>}
          {action}
        </div>
      )}
      <div className={pad ? 'card-body' : 'card-list'}>{children}</div>
    </section>
  );
}

export type Tom = 'neutral' | 'copper' | 'green' | 'amber' | 'red' | 'blue';
const TOM: Record<Tom, string> = { neutral: 'neutral', copper: 'neutral', green: 'success', amber: 'warning', red: 'danger', blue: 'info' };

/** Etiqueta da Arc (um <span> só, sem motion: listas longas continuam leves). */
export function Badge({ tom = 'neutral', children }: { tom?: Tom; children: ReactNode }) {
  return <span className={[arcBadge.badge, arcBadge[TOM[tom]], arcBadge.md, tom === 'copper' && 'badge-cobre'].filter(Boolean).join(' ')}>{children}</span>;
}

export function Field({ label, hint, children, span }: { label: string; hint?: string; children: ReactNode; span?: 1 | 2 | 3 | 4 }) {
  return (
    <label className="field" style={span ? { gridColumn: `span ${span}` } : undefined}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

/** Janela da Arc (entra com mola, Esc e clique fora fecham). O app monta a janela só quando está aberta. */
export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  return (
    <Dialog open onOpenChange={(aberta) => !aberta && onClose()}>
      <DialogContent title={title} className={`janela ${wide ? 'janela-larga' : ''}`} aria-describedby={undefined}>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </DialogContent>
    </Dialog>
  );
}

/** Estado vazio da Arc. */
export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <EmptyState
      className={typeof children === 'string' ? 'vazio' : 'vazio vazio-so-titulo'}
      title={title}
      description={typeof children === 'string' ? children : ''}
      action={action || undefined}
    />
  );
}

/** Seletor em pílula da Arc (o escolhido desliza com mola). */
export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string; icon?: string }[]; onChange: (v: T) => void }) {
  return <SegmentedControl options={options.map((o) => ({ value: o.value, label: o.label }))} value={value} onValueChange={(v) => onChange(v as T)} />;
}

/** Barra de progresso da Arc; `cor` troca o acento só desta barra. */
export function Progress({ pct, cor }: { pct: number; cor?: string }) {
  return <ArcProgress value={Math.round(pct)} aria-label={`${Math.round(pct)}% concluído`} className="barra" style={cor ? ({ '--arc-accent': cor } as CSSProperties) : undefined} />;
}

export function Avatar({ texto, cor }: { texto: string; cor?: string }) {
  return (
    <span className="avatar" style={cor ? { background: cor, color: '#fff' } : undefined} aria-hidden="true">
      {texto}
    </span>
  );
}

/** Número de destaque no jeito do metric-card da Arc. Número puro rola com o contador animado. */
export function Stat({ label, value, sub, moeda, sufixo }: { label: string; value: ReactNode; sub?: ReactNode; moeda?: boolean; sufixo?: string }) {
  return (
    <div className="stat">
      <span className="stat-label">{label}</span>
      <span className="stat-value">
        {typeof value === 'number' ? <AnimatedCounter value={Math.round(value)} prefix={moeda ? 'R$\u00a0' : ''} suffix={sufixo} locale="pt-BR" animateOnView /> : value}
      </span>
      {sub && <span className="stat-sub">{sub}</span>}
    </div>
  );
}

export function NumberInput({ value, onChange, step = 1, min, ...rest }: { value: number; onChange: (n: number) => void; step?: number; min?: number } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  return (
    <input
      type="number"
      inputMode="decimal"
      value={Number.isFinite(value) ? value : ''}
      step={step}
      min={min}
      onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))}
      {...rest}
    />
  );
}

export const fmtMoeda = (n: number) => (Number.isFinite(n) ? n : 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Lê um valor digitado no jeito brasileiro: "1.000,50", "1000,5", "1000" e também "1000.50". */
export function lerMoeda(s: string) {
  let t = s.replace(/[^\d,.]/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (!/^\d+\.\d{1,2}$/.test(t)) t = t.replace(/\./g, ''); // "1.000" = mil; "1000.5" = decimal
  const n = Number(t);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

/** Campo de dinheiro: mostra 1.000,00 e aceita o que for digitado. `vazioSeZero` deixa o campo em branco no zero
 *  (para valores opcionais, com o placeholder mostrando o que vale no lugar). */
export function MoneyInput({ value, onChange, vazioSeZero, ...rest }: { value: number; onChange: (n: number) => void; vazioSeZero?: boolean } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const [texto, setTexto] = useState<string | null>(null);
  const mostrado = vazioSeZero && !value ? '' : fmtMoeda(value);
  return (
    <input
      type="text"
      inputMode="decimal"
      value={texto ?? mostrado}
      onFocus={(e) => {
        setTexto(mostrado);
        e.currentTarget.select();
      }}
      onChange={(e) => {
        setTexto(e.target.value);
        onChange(lerMoeda(e.target.value));
      }}
      onBlur={() => setTexto(null)}
      {...rest}
    />
  );
}

export function confirmar(msg: string) {
  return window.confirm(msg);
}
