import { useState } from 'react';
import { useDB } from '../lib/store';
import { agenda, progresso, textoFrequencia, type Evento } from '../lib/schedule';
import { hoje, fmtData } from '../lib/dates';
import { fmtBRL0 } from '../lib/format';
import { CORES, MODALIDADE_LABEL } from '../lib/catalog';
import { STATUS_CONSULTORIA } from '../lib/labels';
import type { StatusConsultoria } from '../lib/types';
import { ir } from '../lib/router';
import { Badge, Button, Card, Empty, PageHeader, Progress, Segmented } from '../components/ui';
import { Calendario, intervaloMes } from '../components/Calendario';
import { EncontroModal } from '../components/EncontroModal';
import { ConsultoriaModal } from '../components/ConsultoriaModal';
import { Icon } from '../components/Icon';
import { AgendaModal } from '../components/AgendaModal';

export default function Consultorias() {
  const db = useDB();
  const [vista, setVista] = useState<'cal' | 'lista'>('cal');
  const [mes, setMes] = useState(hoje().slice(0, 7));
  const [foco, setFoco] = useState<string | null>(null);
  const [aberto, setAberto] = useState<Evento | null>(null);
  const [nova, setNova] = useState(false);
  const [ics, setIcs] = useState(false);
  const [filtro, setFiltro] = useState<'ativas' | StatusConsultoria>('ativas');
  const cliente = (id: string) => db.clientes.find((c) => c.id === id);

  const { ini, fim } = intervaloMes(mes);
  const eventos = agenda(db, ini, fim, foco ?? undefined);
  const andamento = db.consultorias.filter((c) => c.status === 'andamento');
  const outras = db.consultorias.filter((c) => c.status === 'planejada' || c.status === 'pausada');

  const lista = db.consultorias.filter((c) => (filtro === 'ativas' ? c.status === 'andamento' || c.status === 'planejada' : c.status === filtro));

  return (
    <>
      <PageHeader
        title="Consultorias"
        italic="em andamento"
        sub={`${andamento.length} em andamento · ${fmtBRL0(andamento.reduce((s, c) => s + c.valorMensal, 0))} por mês`}
        actions={
          <>
            <Segmented
              value={vista}
              onChange={setVista}
              options={[
                { value: 'cal', label: 'Calendário', icon: 'calendar' },
                { value: 'lista', label: 'Lista', icon: 'list' },
              ]}
            />
            <Button icon="calendar" onClick={() => setIcs(true)}>Levar para a agenda</Button>
            <Button variant="primary" icon="plus" onClick={() => setNova(true)} disabled={!db.clientes.length}>Nova consultoria</Button>
          </>
        }
      />

      {vista === 'cal' ? (
        <div className="split">
          <Calendario mes={mes} setMes={setMes} eventos={eventos} onPick={setAberto} />
          <div className="stack">
            <Card title="Em andamento" action={foco && <Button size="sm" variant="ghost" onClick={() => setFoco(null)}>Mostrar todas</Button>} pad={false}>
              {andamento.length ? (
                <div className="list">
                  {andamento.map((c) => {
                    const p = progresso(c);
                    const cor = CORES[c.cor % CORES.length];
                    return (
                      <div key={c.id} className="list-item" style={{ alignItems: 'flex-start', opacity: foco && foco !== c.id ? 0.45 : 1 }}>
                        <button type="button" onClick={() => setFoco(foco === c.id ? null : c.id)} aria-label="Filtrar calendário" title="Mostrar só esta no calendário" style={{ border: 0, background: 'none', padding: '4px 0', cursor: 'pointer' }}>
                          <span className="dot" style={{ background: cor, width: 11, height: 11 }} />
                        </button>
                        <a className="grow" href={`#/consultorias/${c.id}`} style={{ textDecoration: 'none' }}>
                          <span className="cell-main" style={{ display: 'block' }}>{cliente(c.clienteId)?.nome}</span>
                          <span className="cell-sub" style={{ display: 'block' }}>{c.titulo}</span>
                          <span className="cell-sub" style={{ display: 'block', margin: '4px 0 8px' }}>{textoFrequencia(c)}</span>
                          <Progress pct={p.pct} cor={cor} />
                        </a>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <Empty title="Nenhuma em andamento" />
              )}
            </Card>
            {outras.length > 0 && (
              <Card title="Planejadas e pausadas" pad={false}>
                <div className="list">
                  {outras.map((c) => (
                    <a key={c.id} className="list-item" href={`#/consultorias/${c.id}`}>
                      <span className="dot" style={{ background: CORES[c.cor % CORES.length] }} />
                      <span className="grow">
                        <span className="cell-main" style={{ display: 'block' }}>{cliente(c.clienteId)?.nome}</span>
                        <span className="cell-sub">{c.titulo}</span>
                      </span>
                      <Badge tom={STATUS_CONSULTORIA[c.status].tom}>{STATUS_CONSULTORIA[c.status].label}</Badge>
                    </a>
                  ))}
                </div>
              </Card>
            )}
          </div>
        </div>
      ) : (
        <>
          <div style={{ marginBottom: 14 }}>
            <Segmented
              value={filtro}
              onChange={setFiltro}
              options={[
                { value: 'ativas', label: 'Ativas e planejadas' },
                { value: 'pausada', label: 'Pausadas' },
                { value: 'concluida', label: 'Concluídas' },
              ]}
            />
          </div>
          {lista.length ? (
            <div className="grid cols-3">
              {lista.map((c) => {
                const p = progresso(c);
                const cor = CORES[c.cor % CORES.length];
                return (
                  <a key={c.id} className="c-card" href={`#/consultorias/${c.id}`} style={{ ['--c' as string]: cor }}>
                    <div className="row-between">
                      <span className="cell-sub">{cliente(c.clienteId)?.nome}</span>
                      <Badge tom={STATUS_CONSULTORIA[c.status].tom}>{STATUS_CONSULTORIA[c.status].label}</Badge>
                    </div>
                    <h3>{c.titulo}</h3>
                    <div className="c-meta">
                      <span><Icon name="repeat" size={13} />{textoFrequencia(c)}</span>
                      <span><Icon name={c.modalidade === 'online' ? 'video' : 'pin'} size={13} />{MODALIDADE_LABEL[c.modalidade]}</span>
                      <span><Icon name="calendar" size={13} />{fmtData(c.inicio)} → {c.fim ? fmtData(c.fim) : 'sem prazo'}</span>
                    </div>
                    <div>
                      <div className="row-between cell-sub" style={{ marginBottom: 6 }}>
                        <span>Escopo</span>
                        <span className="num">{p.feitos}/{p.total} · {p.pct}%</span>
                      </div>
                      <Progress pct={p.pct} cor={cor} />
                    </div>
                    <div className="row-between" style={{ borderTop: '1px solid var(--line-2)', paddingTop: 10 }}>
                      <span className="cell-sub">Mensalidade</span>
                      <span className="cell-main num">{fmtBRL0(c.valorMensal)}</span>
                    </div>
                  </a>
                );
              })}
            </div>
          ) : (
            <Card>
              <Empty title="Nada por aqui" action={filtro === 'ativas' && db.clientes.length > 0 && <Button icon="plus" onClick={() => setNova(true)}>Nova consultoria</Button>}>
                {db.clientes.length ? 'Crie uma consultoria ou converta um orçamento aprovado.' : 'Cadastre um cliente primeiro.'}
              </Empty>
            </Card>
          )}
        </>
      )}
      {aberto && <EncontroModal ev={aberto} onClose={() => setAberto(null)} />}
      {ics && <AgendaModal onClose={() => setIcs(false)} />}
      {nova && <ConsultoriaModal onClose={() => setNova(false)} onSaved={(id) => ir(`consultorias/${id}`)} />}
    </>
  );
}
