import type { Evento } from '../lib/schedule';
import { addDays, fromISO, hoje, MESES, toISO, weekday } from '../lib/dates';
import { CORES } from '../lib/catalog';
import { Button } from './ui';

const DOW = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
/** O calendário começa no domingo (o resto do app, como "esta semana" no Painel, segue de segunda a domingo). */
const inicioDomingo = (s: string) => addDays(s, -weekday(s));
const fimDeSemana = (s: string) => weekday(s) === 0 || weekday(s) === 6;
/** Cada dia é dividido em manhã (antes do meio-dia) e tarde. */
const PERIODOS = [
  { nome: 'manha', rotulo: 'Manhã' },
  { nome: 'tarde', rotulo: 'Tarde' },
] as const;
const periodo = (horario: string) => (horario && horario >= '12:00' ? 'tarde' : 'manha');

/** Intervalo visível do mês (semanas completas, de domingo a sábado). */
export function intervaloMes(mes: string) {
  const [y, m] = mes.split('-').map(Number);
  const ini = inicioDomingo(toISO(new Date(y, m - 1, 1)));
  const ultimo = toISO(new Date(y, m, 0));
  let fim = addDays(inicioDomingo(ultimo), 6);
  if (fim < ultimo) fim = addDays(fim, 7);
  return { ini, fim };
}

export function mudarMes(mes: string, n: number) {
  const [y, m] = mes.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function Calendario({ mes, setMes, eventos, onPick, onDia }: { mes: string; setMes: (m: string) => void; eventos: Evento[]; onPick: (e: Evento) => void; onDia?: (data: string) => void }) {
  const { ini, fim } = intervaloMes(mes);
  const dias: string[] = [];
  for (let d = ini; d <= fim; d = addDays(d, 1)) dias.push(d);
  const porDia = new Map<string, Evento[]>();
  for (const e of eventos) porDia.set(e.data, [...(porDia.get(e.data) ?? []), e]);
  const [y, m] = mes.split('-').map(Number);
  const h = hoje();
  const doMes = eventos.filter((e) => e.data.startsWith(mes) && e.situacao !== 'cancelado').length;

  return (
    <div className="cal">
      <div className="cal-head">
        <h2 className="cal-month">
          {MESES[m - 1]} {y}
          <em>{doMes} encontros</em>
        </h2>
        <div className="row">
          <Button size="sm" onClick={() => setMes(h.slice(0, 7))}>Hoje</Button>
          <Button size="sm" variant="ghost" icon="left" aria-label="Mês anterior" onClick={() => setMes(mudarMes(mes, -1))} />
          <Button size="sm" variant="ghost" icon="right" aria-label="Próximo mês" onClick={() => setMes(mudarMes(mes, 1))} />
        </div>
      </div>
      <div className="cal-grid">
        {DOW.map((d, i) => (
          <div key={d} className={`cal-dow ${i === 0 || i === 6 ? 'fds' : ''}`}>{d}</div>
        ))}
        {dias.map((d) => {
          const fora = fromISO(d).getMonth() !== m - 1;
          const evs = porDia.get(d) ?? [];
          return (
            <div key={d} className={`cal-day ${fora ? 'out' : ''} ${fimDeSemana(d) ? 'fds' : ''} ${d === h ? 'today' : ''}`} onDoubleClick={() => onDia?.(d)}>
              <span className="cal-num">{fromISO(d).getDate()}</span>
              {PERIODOS.map((per) => (
                <div key={per.nome} className={`cal-per cal-${per.nome}`}>
                  {/* os nomes das metades aparecem só no domingo, como legenda da semana */}
                  {weekday(d) === 0 && <span className="cal-per-nome">{per.rotulo}</span>}
                  {evs.filter((e) => periodo(e.horario) === per.nome).map((e) => (
                    <button
                      key={e.chave}
                      type="button"
                      className={`ev ${e.situacao}`}
                      style={{ ['--c' as string]: CORES[e.consultoria.cor % CORES.length] }}
                      onClick={() => onPick(e)}
                      title={`${e.horario} · ${e.cliente?.nome ?? ''} · ${e.consultoria.titulo}${e.remarcado ? ' (remarcado)' : ''}`}
                    >
                      <b>{e.horario}</b>
                      <span>{e.cliente?.nome}</span>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          );
        })}
      </div>
      <div className="cal-legend">
        <span><i className="dot" style={{ background: '#EFE3DC' }} /> Previsto</span>
        <span><i className="dot" style={{ background: 'var(--copper)' }} /> Realizado</span>
        <span><i className="dot" style={{ background: '#fff', boxShadow: 'inset 0 0 0 1px var(--copper)' }} /> Passou sem registro</span>
        <span style={{ textDecoration: 'line-through' }}>Cancelado</span>
      </div>
    </div>
  );
}
