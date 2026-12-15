import { useState } from 'react';
import { update, updateComDesfazer, useDB } from '../lib/store';
import { agenda, progresso, textoFrequencia, horasNoDia, textoHoras, totalEncontros, type Evento } from '../lib/schedule';
import { addDays, fmtData, hoje } from '../lib/dates';
import { fmtBRL, normalizarUrl, uid } from '../lib/format';
import { CORES, MODALIDADE_LABEL, categoria, ordenarCategorias } from '../lib/catalog';
import { SITUACAO_EVENTO, STATUS_CONSULTORIA } from '../lib/labels';
import type { Consultoria, StatusConsultoria } from '../lib/types';
import { ir } from '../lib/router';
import { avisar, Badge, Button, Card, Empty, PageHeader, Progress, Segmented, btn } from '../components/ui';
import { ConsultoriaModal } from '../components/ConsultoriaModal';
import { EncontroModal, type EventoBase } from '../components/EncontroModal';
import { LinhaEvento } from './Painel';
import { Icon } from '../components/Icon';

export default function ConsultoriaDetalhe({ id }: { id: string }) {
  const db = useDB();
  const [editar, setEditar] = useState(false);
  const [aberto, setAberto] = useState<EventoBase | null>(null);
  const [aba, setAba] = useState<'proximos' | 'historico'>('proximos');
  const [novoItem, setNovoItem] = useState('');
  const [novaFrente, setNovaFrente] = useState(db.config.catalogo[0]?.id ?? 'outros');
  const c = db.consultorias.find((x) => x.id === id);
  if (!c) return <Empty title="Consultoria não encontrada" action={<a className={btn('secondary', 'md')} href="#/consultorias">Voltar</a>} />;

  const cli = db.clientes.find((x) => x.id === c.clienteId);
  const cor = CORES[c.cor % CORES.length];
  const p = progresso(c);
  const h = hoje();
  const proximos = agenda(db, h, addDays(h, 120), id).slice(0, 8);
  const historico = agenda(db, c.inicio, addDays(h, -1), id).reverse();
  const realizados = historico.filter((e) => e.situacao === 'realizado').length;
  const orc = db.orcamentos.find((o) => o.id === c.orcamentoId);
  const frentesUsadas = ordenarCategorias(db.config, c.escopo.map((i) => i.frente));
  // sugestões do catálogo para a categoria escolhida (sem os itens que já estão no escopo)
  const sugestoes = categoria(db.config, novaFrente).itens.filter((t) => !c.escopo.some((i) => i.frente === novaFrente && i.texto === t));

  const mexer = (fn: (x: Consultoria) => void) =>
    update((d) => {
      const x = d.consultorias.find((y) => y.id === id);
      if (x) fn(x);
    });

  const addItem = () => {
    const texto = novoItem.trim();
    if (!texto) return;
    mexer((x) => x.escopo.push({ id: uid(), frente: novaFrente, texto, feito: false }));
    setNovoItem('');
  };

  const status = (s: StatusConsultoria) =>
    mexer((x) => {
      x.status = s;
      if (s === 'concluida' && (!x.fim || x.fim > h)) x.fim = h;
    });

  const excluir = () => {
    const nome = cli?.nome ? `${c.titulo} (${cli.nome})` : c.titulo;
    const desfazer = updateComDesfazer((d) => {
      d.consultorias = d.consultorias.filter((x) => x.id !== id);
      d.encontros = d.encontros.filter((e) => e.consultoriaId !== id);
      d.pagamentos = d.pagamentos.filter((e) => e.consultoriaId !== id);
      d.orcamentos.forEach((o) => o.consultoriaId === id && (o.consultoriaId = ''));
    });
    ir('consultorias');
    avisar(`Consultoria excluída: ${nome}.`, () => {
      desfazer();
      ir(`consultorias/${id}`);
    });
  };

  const extra = () => setAberto({ consultoria: c, cliente: cli, data: h, horario: c.horario, origem: '' });

  return (
    <>
      <PageHeader
        back={{ href: '#/consultorias', label: 'Consultorias' }}
        title={c.titulo}
        sub={
          <span className="row" style={{ flexWrap: 'wrap' }}>
            <span className="dot" style={{ background: cor }} />
            <a href={`#/clientes/${c.clienteId}`}>{cli?.nome}</a>
            <span>·</span>
            <span>{textoFrequencia(c)}</span>
          </span>
        }
        actions={
          <>
            <select value={c.status} onChange={(e) => status(e.target.value as StatusConsultoria)} aria-label="Situação" style={{ width: 190 }}>
              {Object.entries(STATUS_CONSULTORIA).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
            <Button icon="edit" onClick={() => setEditar(true)}>Editar</Button>
            <Button variant="primary" icon="plus" onClick={extra}>Encontro extra</Button>
          </>
        }
      />

      <div className="split">
        <div className="stack">
          <Card
            title={
              <span className="row">
                Escopo fechado <span className="muted num" style={{ fontWeight: 400 }}>{p.feitos} de {p.total} entregues</span>
              </span>
            }
            action={<span className="num" style={{ fontFamily: 'var(--serif)', fontSize: 22 }}>{p.pct}%</span>}
            pad={false}
          >
            <div style={{ padding: '14px 18px 4px' }}>
              <Progress pct={p.pct} cor={cor} />
            </div>
            {frentesUsadas.length === 0 && <Empty title="Escopo vazio">Adicione os entregáveis combinados com o cliente.</Empty>}
            {frentesUsadas.map((f, n) => {
              const itens = c.escopo.filter((i) => i.frente === f);
              return (
                <div key={f} className="escopo-frente">
                  <h3>
                    <span className="escopo-num">{String(n + 1).padStart(2, '0')}</span>
                    {categoria(db.config, f).nome}
                    <small>{itens.filter((i) => i.feito).length}/{itens.length}</small>
                  </h3>
                  {itens.map((i) => (
                    <label key={i.id} className={`check-item ${i.feito ? 'done' : ''}`}>
                      <input type="checkbox" checked={i.feito} onChange={() => mexer((x) => { const it = x.escopo.find((y) => y.id === i.id); if (it) it.feito = !it.feito; })} />
                      <span>{i.texto}</span>
                      <button type="button" className={btn('ghost', 'sm', true, 'x')} aria-label="Remover item" onClick={(e) => { e.preventDefault(); mexer((x) => { x.escopo = x.escopo.filter((y) => y.id !== i.id); }); }}>×</button>
                    </label>
                  ))}
                </div>
              );
            })}
            <div className="add-row" style={{ padding: '10px 18px 16px', margin: 0 }}>
              <select value={novaFrente} onChange={(e) => setNovaFrente(e.target.value)} style={{ width: 190, height: 'var(--control-height-sm)' }} aria-label="Categoria">
                {db.config.catalogo.map((k) => (
                  <option key={k.id} value={k.id}>{k.nome}</option>
                ))}
              </select>
              {/* o campo sugere os itens do catálogo e aceita texto livre */}
              <input list="sugestoes-escopo" value={novoItem} onChange={(e) => setNovoItem(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addItem()} placeholder="Novo entregável: escolha da lista ou digite" aria-label="Novo entregável" />
              <datalist id="sugestoes-escopo">
                {sugestoes.map((t) => <option key={t} value={t} />)}
              </datalist>
              <Button size="sm" icon="plus" onClick={addItem}>Adicionar</Button>
            </div>
          </Card>

          <Card
            title="Encontros"
            action={
              <Segmented
                value={aba}
                onChange={setAba}
                options={[
                  { value: 'proximos', label: 'Próximos' },
                  { value: 'historico', label: `Histórico (${historico.length})` },
                ]}
              />
            }
            pad={false}
          >
            {aba === 'proximos' ? (
              proximos.length ? (
                <div className="list">
                  {proximos.map((ev) => (
                    <LinhaEvento key={ev.chave} ev={ev} semCliente onClick={() => setAberto(ev)} />
                  ))}
                </div>
              ) : (
                <Empty title="Sem encontros futuros">{c.status === 'pausada' ? 'A consultoria está pausada.' : 'Confira a data de término.'}</Empty>
              )
            ) : historico.length ? (
              <div className="list">
                {historico.map((ev: Evento) => (
                  <button key={ev.chave} type="button" className="list-item" onClick={() => setAberto(ev)} style={{ alignItems: 'flex-start' }}>
                    <span className="mono muted" style={{ width: 84, flexShrink: 0, paddingTop: 2 }}>{fmtData(ev.data)}</span>
                    <span className="grow">
                      {ev.encontro?.pauta && <span className="cell-main" style={{ display: 'block' }}>{ev.encontro.pauta}</span>}
                      {ev.encontro?.status === 'cancelado' && ev.encontro.motivo && <span style={{ display: 'block', color: 'var(--text-2)' }}>Motivo: {ev.encontro.motivo}</span>}
                      {ev.encontro?.notas ? <span style={{ display: 'block', color: 'var(--text-2)' }}>{ev.encontro.notas}</span> : !ev.encontro?.pauta && !ev.encontro?.motivo && <span className="muted">Sem anotações</span>}
                      {ev.encontro?.proximosPassos && <span className="cell-sub" style={{ display: 'block', marginTop: 3 }}>→ {ev.encontro.proximosPassos}</span>}
                    </span>
                    <Badge tom={SITUACAO_EVENTO[ev.situacao].tom}>{SITUACAO_EVENTO[ev.situacao].label}</Badge>
                  </button>
                ))}
              </div>
            ) : (
              <Empty title="Nenhum encontro ainda" />
            )}
          </Card>
        </div>

        <div className="stack">
          <Card title={db.config.nomeAppKpi}>
            {c.linkKpi ? (
              <div className="stack" style={{ gap: 10 }}>
                <p className="muted" style={{ fontSize: 13 }}>Indicadores e plano de ação de {cli?.nome ?? 'cliente'}.</p>
                <a className={btn('primary', 'md')} href={c.linkKpi} target="_blank" rel="noopener noreferrer">
                  <Icon name="external" size={15} stroke={2} /> Abrir {db.config.nomeAppKpi.toLowerCase()}
                </a>
                <span className="cell-sub" style={{ overflowWrap: 'anywhere' }}>{c.linkKpi.replace(/^https?:\/\//, '')}</span>
              </div>
            ) : (
              <div className="stack" style={{ gap: 8 }}>
                <p className="muted" style={{ fontSize: 13 }}>Cole o endereço do app liberado para esta empresa.</p>
                <input
                  type="url"
                  inputMode="url"
                  placeholder="https://"
                  aria-label={`Link do ${db.config.nomeAppKpi.toLowerCase()}`}
                  onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                  onBlur={(e) => {
                    const url = normalizarUrl(e.target.value);
                    if (url) mexer((x) => { x.linkKpi = url; });
                  }}
                />
              </div>
            )}
          </Card>
          <Card title="Formato">
            <dl className="kv">
              <dt>Situação</dt><dd><Badge tom={STATUS_CONSULTORIA[c.status].tom}>{STATUS_CONSULTORIA[c.status].label}</Badge></dd>
              <dt>Frequência</dt><dd>{textoFrequencia(c)}</dd>
              <dt>Encontros</dt><dd>{textoHoras(c)}</dd>
              <dt>Contrato</dt><dd>{c.meses} {c.meses === 1 ? 'mês' : 'meses'} · {totalEncontros(c)} encontros</dd>
              <dt>Modalidade</dt><dd>{MODALIDADE_LABEL[c.modalidade]}</dd>
              <dt>Início</dt><dd>{fmtData(c.inicio)}</dd>
              <dt>Término</dt><dd>{c.fim ? fmtData(c.fim) : 'Sem prazo'}</dd>
              <dt>Realizados</dt><dd className="num">{realizados} de {totalEncontros(c)} · {historico.filter((e) => e.situacao === 'realizado').reduce((s, e) => s + horasNoDia(c, e.origem || e.data), 0)}h</dd>
            </dl>
          </Card>
          <Card title="Valores">
            <dl className="kv">
              <dt>Mensalidade</dt><dd className="num">{fmtBRL(c.valorMensal)}</dd>
              <dt>Vencimento</dt><dd>Dia {c.diaVencimento}</dd>
              <dt>Orçamento</dt>
              <dd>{orc ? <a href={`#/orcamentos/${orc.id}`} className="mono">{orc.numero}</a> : '—'}</dd>
            </dl>
          </Card>
          <Card title="Anotações gerais">
            <textarea
              key={c.id}
              defaultValue={c.notas}
              rows={5}
              placeholder="Combinados, acessos, pessoas-chave…"
              onBlur={(e) => e.target.value !== c.notas && mexer((x) => { x.notas = e.target.value; })}
              aria-label="Anotações gerais"
            />
          </Card>
          <div>
            <Button variant="danger" size="sm" icon="trash" onClick={excluir}>Excluir consultoria</Button>
          </div>
        </div>
      </div>
      {editar && <ConsultoriaModal consultoria={c} onClose={() => setEditar(false)} />}
      {aberto && <EncontroModal ev={aberto} onClose={() => setAberto(null)} />}
    </>
  );
}
