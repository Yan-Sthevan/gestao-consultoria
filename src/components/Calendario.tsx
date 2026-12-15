import { useEffect, useState } from 'react';
import { horasNoDia, type Evento } from '../lib/schedule';
import { addDays, DIAS_LONGOS, fromISO, hoje, MESES, relativo, toISO, weekday } from '../lib/dates';
import { CORES, MODALIDADE_LABEL } from '../lib/catalog';
import { cap } from '../lib/format';
import { Button, Segmented } from './ui';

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

/** Telas estreitas (celular): a grade do mês não tem espaço para os nomes, então abre na lista. */
const ESTREITA = '(max-width: 860px)';
function useEstreita() {
  const [sim, setSim] = useState(() => typeof window !== 'undefined' && window.matchMedia(ESTREITA).matches);
  useEffect(() => {
    const mq = window.matchMedia(ESTREITA);
    const f = () => setSim(mq.matches);
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, []);
  return sim;
}

/** Nome curto para caber no quadradinho do dia: sem "Ltda", "S/A" e afins. */
const nomeCurto = (nome = '') => nome.replace(/\s+(ltda\.?|s\/?a\.?|me|epp|eireli)$/i, '').trim();

export function Calendario({ mes, setMes, eventos, onPick, onDia }: { mes: string; setMes: (m: string) => void; eventos: Evento[]; onPick: (e: Evento) => void; onDia?: (data: string) => void }) {
  const estreita = useEstreita();
  const [escolha, setEscolha] = useState<'mes' | 'lista' | null>(null);
  const vista = escolha ?? (estreita ? 'lista' : 'mes');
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
        <div className="row cal-ctrl">
          <Segmented
            value={vista}
            onChange={setEscolha}
            options={[
              { value: 'mes', label: 'Mês' },
              { value: 'lista', label: 'Agenda' },
            ]}
          />
          <Button size="sm" onClick={() => setMes(h.slice(0, 7))}>Hoje</Button>
          <Button size="sm" variant="ghost" icon="left" aria-label="Mês anterior" onClick={() => setMes(mudarMes(mes, -1))} />
          <Button size="sm" variant="ghost" icon="right" aria-label="Próximo mês" onClick={() => setMes(mudarMes(mes, 1))} />
        </div>
      </div>
      {vista === 'lista' ? (
        <ListaDoMes mes={mes} eventos={eventos} onPick={onPick} />
      ) : (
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
                <div key={per.nome} className={`cal-per cal-${per.nome}`} aria-label={per.rotulo}>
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
                      <span>{nomeCurto(e.cliente?.nome)}</span>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          );
        })}
      </div>
      )}
      <div className="cal-legend">
        <span><i className="dot cal-leg-previsto" /> Previsto</span>
        <span><i className="dot" style={{ background: 'var(--copper)' }} /> Realizado</span>
        <span><i className="dot cal-leg-pendente" /> Passou sem registro</span>
        <span style={{ textDecoration: 'line-through' }}>Cancelado</span>
        {vista === 'mes' && <span className="cal-legend-dica">Em cada dia, manhã em cima e tarde embaixo</span>}
      </div>
    </div>
  );
}

/** Os encontros do mês em lista, agrupados por dia (a vista padrão no celular). */
function ListaDoMes({ mes, eventos, onPick }: { mes: string; eventos: Evento[]; onPick: (e: Evento) => void }) {
  const h = hoje();
  const doMes = eventos.filter((e) => e.data.startsWith(mes));
  const dias = [...new Set(doMes.map((e) => e.data))].sort();
  if (!dias.length) return <p className="cal-lista-vazia">Nenhum encontro neste mês.</p>;
  return (
    <div className="cal-lista">
      {dias.map((d) => (
        <section key={d} className={`cal-lista-dia ${d === h ? 'today' : ''} ${d < h ? 'passou' : ''}`}>
          <h3>
            <b>{fromISO(d).getDate()}</b>
            <span>{cap(DIAS_LONGOS[weekday(d)])}</span>
            {Math.abs((fromISO(d).getTime() - fromISO(h).getTime()) / 864e5) < 7 && <small>{cap(relativo(d))}</small>}
          </h3>
          <div className="cal-lista-evs">
            {doMes
              .filter((e) => e.data === d)
              .map((e) => (
                <button key={e.chave} type="button" className={`cal-lista-ev ${e.situacao}`} style={{ ['--c' as string]: CORES[e.consultoria.cor % CORES.length] }} onClick={() => onPick(e)}>
                  <span className="cal-lista-hora">
                    <b>{e.horario}</b>
                    <small>{horasNoDia(e.consultoria, e.origem || e.data)}h</small>
                  </span>
                  <span className="cal-lista-txt">
                    <span className="cell-main">{e.cliente?.nome}</span>
                    <span className="cell-sub">
                      {e.consultoria.titulo} · {MODALIDADE_LABEL[e.consultoria.modalidade]}
                      {e.remarcado ? ' · remarcado' : ''}
                    </span>
                  </span>
                  <span className={`cal-lista-sit ${e.situacao}`}>
                    {e.situacao === 'realizado' ? 'Realizado' : e.situacao === 'cancelado' ? 'Cancelado' : e.situacao === 'pendente' ? 'Sem registro' : 'Previsto'}
                  </span>
                </button>
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}
