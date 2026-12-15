import { useEffect, useState, type ReactNode } from 'react';
import { update, updateComDesfazer, useDB } from '../lib/store';
import type { Cliente, DB, Orcamento, StatusOrcamento } from '../lib/types';
import { hoje } from '../lib/dates';
import { fmtBRL } from '../lib/format';
import { STATUS_ORCAMENTO } from '../lib/labels';
import { converterEmConsultoria, duplicarOrcamento, valorFinal, valorTotal } from '../lib/actions';
import { ir } from '../lib/router';
import { avisar, Badge, Button, Card, Empty, Field, fmtMoeda, MoneyInput, NumberInput, PageHeader, btn } from '../components/ui';
import { ClienteModal } from '../components/ClienteModal';
import { Icon } from '../components/Icon';
import { OrcamentoDoc } from '../components/OrcamentoDoc';
import { EscolhaEscopo } from '../components/EscolhaEscopo';
import { capacidade, descreverFormato, fmtFator, fmtHoras, fmtMeses, horasDoFormato, horasEscopo, mesmoFormato, nomeFaixa, porteDoOrcamento, encontrosNoContrato, PRAZOS, prazoInicial, SEMANAS_POR_MES, sugestoesNoPrazo, temPreco, valorPorMes, type Formato } from '../lib/horas';

const ABAS = [
  { k: 'cliente', nome: 'Cliente' },
  { k: 'escopo', nome: 'Escopo e horas' },
  { k: 'formato', nome: 'Formato e valor' },
  { k: 'condicoes', nome: 'Condições' },
] as const;
type Aba = (typeof ABAS)[number]['k'];

export default function OrcamentoEditor({ id }: { id: string }) {
  const db = useDB();
  const [novoCli, setNovoCli] = useState(false);
  const [aba, setAba] = useState<Aba>('cliente');
  const [cheia, setCheia] = useState(false);
  const o = db.orcamentos.find((x) => x.id === id);
  const iAba = ABAS.findIndex((a) => a.k === aba);
  // ao trocar de aba, volta ao topo do formulário
  useEffect(() => {
    const topo = document.querySelector('.editor');
    if (topo && topo.getBoundingClientRect().top < 0) topo.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [aba]);
  if (!o) return <Empty title="Orçamento não encontrado" action={<a className={btn('secondary', 'md')} href="#/orcamentos">Voltar</a>} />;

  const cli = db.clientes.find((c) => c.id === o.clienteId);
  const nItens = o.frentes.reduce((n, f) => n + f.itens.length, 0);
  const porte = porteDoOrcamento(db.config, o, cli);
  const set = <K extends keyof Orcamento>(k: K, v: Orcamento[K]) =>
    update((d) => {
      const x = d.orcamentos.find((y) => y.id === id);
      if (x) {
        x[k] = v;
        x.atualizadoEm = hoje();
      }
    });

  const converter = () => {
    if (!o.clienteId) return avisar('Escolha o cliente antes de converter.');
    ir(`consultorias/${converterEmConsultoria(o)}`);
  };
  const excluir = () => {
    const desfazer = updateComDesfazer((d) => {
      d.orcamentos = d.orcamentos.filter((x) => x.id !== id);
    });
    ir('orcamentos');
    avisar(`Orçamento ${o.numero} excluído.`, () => {
      desfazer();
      ir(`orcamentos/${id}`);
    });
  };

  return (
    <>
      <PageHeader
        back={{ href: '#/orcamentos', label: 'Orçamentos' }}
        title="Orçamento"
        italic={o.numero}
        sub={
          <span className="row">
            <Badge tom={STATUS_ORCAMENTO[o.status].tom}>{STATUS_ORCAMENTO[o.status].label}</Badge>
            <span>Salvo automaticamente</span>
          </span>
        }
        actions={
          <>
            <Button icon="copy" onClick={() => ir(`orcamentos/${duplicarOrcamento(o)}`)}>Duplicar</Button>
            {o.consultoriaId && <a className={btn('secondary', 'md')} href={`#/consultorias/${o.consultoriaId}`}>Ver consultoria</a>}
            <a className={btn('primary', 'md')} href={`#/orcamentos/${o.id}/imprimir`}>Imprimir / PDF</a>
          </>
        }
      />

      <div className="editor">
        <div className="editor-form">
          <div className="abas" role="tablist" aria-label="Partes do orçamento">
            {ABAS.map((a, i) => (
              <button key={a.k} type="button" role="tab" aria-selected={aba === a.k} className={`aba ${aba === a.k ? 'on' : ''}`} onClick={() => setAba(a.k)}>
                <span className="aba-n">{i + 1}</span>
                {a.nome}
                {a.k === 'escopo' && nItens > 0 && <small>{nItens}</small>}
              </button>
            ))}
          </div>

          {aba === 'cliente' && (
            <>
              <Card title="Cliente">
                <div className="form-grid">
                  <Field label="Empresa">
                    <div className="row">
                      <select
                        value={o.clienteId}
                        onChange={(e) => {
                          const c = db.clientes.find((x) => x.id === e.target.value);
                          update((d) => {
                            const x = d.orcamentos.find((y) => y.id === id)!;
                            x.clienteId = e.target.value;
                            if (c && !x.contatoNome) x.contatoNome = c.contatos[0]?.nome ?? '';
                          });
                        }}
                      >
                        <option value="">Escolha…</option>
                        {db.clientes.map((c) => (
                          <option key={c.id} value={c.id}>{c.nome}</option>
                        ))}
                      </select>
                      <Button icon="plus" aria-label="Novo cliente" title="Novo cliente" onClick={() => setNovoCli(true)} />
                    </div>
                  </Field>
                  <Field label="A/C (contato)">
                    <input list="contatos-orc" value={o.contatoNome} onChange={(e) => set('contatoNome', e.target.value)} />
                    <datalist id="contatos-orc">
                      {cli?.contatos.map((c) => <option key={c.id} value={c.nome} />)}
                    </datalist>
                  </Field>
                  <Field label="Título da proposta" span={4} hint="Aparece grande na capa, seguido de “para {empresa}”">
                    <input value={o.titulo} onChange={(e) => set('titulo', e.target.value)} />
                  </Field>
                  <Field label="Data">
                    <input type="date" value={o.data} onChange={(e) => set('data', e.target.value)} />
                  </Field>
                  <Field label="Validade (dias)">
                    <NumberInput value={o.validadeDias} onChange={(n) => set('validadeDias', n)} min={1} />
                  </Field>
                </div>
              </Card>

              <Card title="Contexto e objetivos">
                <div className="form-grid">
                  <Field label="O momento da empresa" span={4} hint="O que você viu no diagnóstico. Deixe uma linha em branco entre parágrafos.">
                    <textarea rows={5} value={o.contexto} onChange={(e) => set('contexto', e.target.value)} />
                  </Field>
                  <Field label="Onde queremos chegar" span={4} hint="Um objetivo por linha">
                    <textarea rows={3} value={o.objetivos} onChange={(e) => set('objetivos', e.target.value)} />
                  </Field>
                </div>
              </Card>
            </>
          )}
          {aba === 'escopo' && (
            <>
              <Card title="Escopo">
                <EscolhaEscopo
                  cfg={db.config}
                  valor={o.frentes}
                  onChange={(v) => set('frentes', v)}
                  comHoras
                  fator={porte.fator}
                  porte={`${nomeFaixa(db.config.faixasPorte, porte.indice)} (${fmtFator(porte.fator)})`}
                />
                <label className="check-item" style={{ marginTop: 12 }}>
                  <input type="checkbox" checked={o.mostrarEtapas} onChange={(e) => set('mostrarEtapas', e.target.checked)} />
                  <span>Mostrar as quatro etapas (Diagnóstico, Plano, Execução, Acompanhamento)</span>
                </label>
              </Card>
            </>
          )}
          {aba === 'formato' && (
            <>
              <Card title="Formato">
                <div className="form-grid">
                  <Field label="Frequência" span={2}>
                    <select value={o.frequencia} onChange={(e) => set('frequencia', e.target.value as Orcamento['frequencia'])}>
                      <option value="duas">2× por semana</option>
                      <option value="semanal">Semanal</option>
                      <option value="quinzenal">Quinzenal</option>
                      <option value="mensal">Mensal</option>
                    </select>
                  </Field>
                  <Field label={o.frequencia === 'duas' ? '1º encontro (h)' : 'Horas/encontro'} span={1}>
                    <NumberInput value={o.encontrosHoras} onChange={(n) => set('encontrosHoras', n)} step={0.5} min={0} />
                  </Field>
                  {o.frequencia === 'duas' && (
                    <Field label="2º encontro (h)" span={1}>
                      <NumberInput value={o.encontrosHoras2 ?? o.encontrosHoras} onChange={(n) => set('encontrosHoras2', n)} step={0.5} min={0} />
                    </Field>
                  )}
                  <Field label="Duração (meses)" span={1}>
                    <NumberInput value={o.duracaoMeses} onChange={(n) => set('duracaoMeses', n)} min={1} />
                  </Field>
                  <Field label="Modalidade" span={2}>
                    <select value={o.modalidade} onChange={(e) => set('modalidade', e.target.value as Orcamento['modalidade'])}>
                      <option value="presencial">Presencial</option>
                      <option value="online">Online</option>
                      <option value="hibrido">Híbrido</option>
                    </select>
                  </Field>
                </div>
                <label className="check-item" style={{ marginTop: 12 }}>
                  <input type="checkbox" checked={o.mostrarNotaFormato !== false} onChange={(e) => set('mostrarNotaFormato', e.target.checked)} />
                  <span>Mostrar a nota sobre o trabalho fora dos encontros (o texto fica em Configurações)</span>
                </label>
              </Card>

              <PreviaHoras db={db} o={o} cli={cli} />

              <Card title="Investimento">
                <div className="form-grid">
                  <Field label="Cobrança" span={2}>
                    <select value={o.tipoInvestimento} onChange={(e) => set('tipoInvestimento', e.target.value as Orcamento['tipoInvestimento'])}>
                      <option value="mensal">Mensalidade</option>
                      <option value="fechado">Projeto fechado</option>
                    </select>
                  </Field>
                  <Field label={o.tipoInvestimento === 'mensal' ? 'Valor mensal (R$)' : 'Valor do projeto (R$)'} span={1}>
                    <MoneyInput value={o.valor} onChange={(n) => set('valor', n)} />
                  </Field>
                  <Field label="Desconto (%)" span={1}>
                    <NumberInput value={o.desconto} onChange={(n) => set('desconto', Math.max(0, Math.min(100, n)))} min={0} />
                  </Field>
                  <Field label="Forma de pagamento" span={4}>
                    <textarea rows={2} value={o.pagamento} onChange={(e) => set('pagamento', e.target.value)} />
                  </Field>
                </div>
                <ValorSugerido db={db} o={o} onUsar={(v) => set('valor', v)} />
                <div className="row-between" style={{ marginTop: 14, padding: '12px 14px', background: 'var(--bg)', borderRadius: 8 }}>
                  <span className="muted">{o.tipoInvestimento === 'mensal' ? `${fmtBRL(valorFinal(o))} × ${o.duracaoMeses} meses` : 'Total'}</span>
                  <span style={{ fontFamily: 'var(--serif)', fontSize: 22 }} className="num">{fmtBRL(valorTotal(o))}</span>
                </div>
              </Card>
            </>
          )}
          {aba === 'condicoes' && (
            <>
              <Card title="Condições">
                <Field label="Uma condição por linha" span={4}>
                  <textarea rows={5} value={o.condicoes} onChange={(e) => set('condicoes', e.target.value)} />
                </Field>
              </Card>

              <Situacao o={o} onConverter={converter} />
            </>
          )}

          <div className="abas-pe">
            {iAba > 0 ? (
              <Button variant="ghost" icon="left" onClick={() => setAba(ABAS[iAba - 1].k)}>{ABAS[iAba - 1].nome}</Button>
            ) : (
              <span />
            )}
            {iAba < ABAS.length - 1 && (
              <Button onClick={() => setAba(ABAS[iAba + 1].k)}>
                Próximo: {ABAS[iAba + 1].nome} <Icon name="right" size={15} />
              </Button>
            )}
          </div>

          <div>
            <Button variant="danger" size="sm" icon="trash" onClick={excluir}>Excluir orçamento</Button>
          </div>
        </div>

        <div className="editor-preview" aria-label="Pré-visualização">
          <button type="button" className="previa-ampliar" onClick={() => setCheia(true)} title="Ver a prévia em tamanho real">
            <Icon name="expand" size={14} /> Ampliar
          </button>
          <OrcamentoDoc o={o} db={db} />
        </div>
      </div>
      {cheia && <PreviaCheia onClose={() => setCheia(false)}><OrcamentoDoc o={o} db={db} /></PreviaCheia>}
      {novoCli && <ClienteModal onClose={() => setNovoCli(false)} onSaved={(cid) => set('clienteId', cid)} />}
    </>
  );
}

/** Botões que mudam a situação do orçamento: enviar, aprovar, recusar, reabrir. Cada mudança pode ser desfeita. */
function Situacao({ o, onConverter }: { o: Orcamento; onConverter: () => void }) {
  const mudar = (status: StatusOrcamento, msg: string) => {
    const desfazer = updateComDesfazer((d) => {
      const x = d.orcamentos.find((y) => y.id === o.id);
      if (x) {
        x.status = status;
        x.atualizadoEm = hoje();
      }
    });
    avisar(msg, desfazer);
  };

  let texto: ReactNode;
  let botoes: ReactNode;
  if (o.status === 'rascunho') {
    texto = 'Ainda é um rascunho. Quando mandar para o cliente, marque como enviado para depois registrar a resposta.';
    botoes = <Button variant="primary" icon="mail" onClick={() => mudar('enviado', `Orçamento ${o.numero} marcado como enviado.`)}>Marcar como enviado</Button>;
  } else if (o.status === 'enviado') {
    texto = 'Enviado para o cliente. Registre aqui a resposta dele.';
    botoes = (
      <>
        <Button variant="primary" icon="check" onClick={() => mudar('aprovado', `Orçamento ${o.numero} aprovado.`)}>Aprovar</Button>
        <Button variant="danger" icon="x" onClick={() => mudar('recusado', `Orçamento ${o.numero} recusado.`)}>Recusar</Button>
        <Button variant="ghost" icon="undo" onClick={() => mudar('rascunho', `Orçamento ${o.numero} voltou para rascunho.`)}>Voltar para rascunho</Button>
      </>
    );
  } else if (o.status === 'aprovado') {
    texto = o.consultoriaId ? 'Aprovado e já transformado em consultoria.' : 'Aprovado. Transforme em consultoria para montar a agenda e as cobranças.';
    botoes = o.consultoriaId ? (
      <a className={btn('secondary', 'md')} href={`#/consultorias/${o.consultoriaId}`}>Ver consultoria</a>
    ) : (
      <>
        <Button variant="primary" icon="convert" onClick={onConverter}>Virar consultoria</Button>
        <Button variant="ghost" icon="undo" onClick={() => mudar('enviado', `Aprovação do orçamento ${o.numero} desfeita.`)}>Desfazer aprovação</Button>
      </>
    );
  } else {
    texto = 'Recusado pelo cliente.';
    botoes = <Button variant="ghost" icon="undo" onClick={() => mudar('enviado', `Orçamento ${o.numero} reaberto.`)}>Reabrir</Button>;
  }

  return (
    <Card title="Situação" action={<Badge tom={STATUS_ORCAMENTO[o.status].tom}>{STATUS_ORCAMENTO[o.status].label}</Badge>}>
      <p className="muted" style={{ margin: '0 0 14px' }}>{texto}</p>
      <div className="row situacao-botoes">{botoes}</div>
    </Card>
  );
}

/** Horas estimadas do escopo e formatos que as cobrem. Só aparece aqui: nunca vai para o orçamento impresso. */
function PreviaHoras({ db, o, cli }: { db: DB; o: Orcamento; cli?: Cliente }) {
  const cfg = db.config;
  const porte = porteDoOrcamento(cfg, o, cli);
  const total = horasEscopo(cfg, o.frentes, porte.fator);
  const formato: Formato = { frequencia: o.frequencia, horas: o.encontrosHoras, horas2: o.encontrosHoras2 ?? o.encontrosHoras };
  const cap = capacidade(formato, o.duracaoMeses);
  const dif = cap - total;
  const [escolhido, setEscolhido] = useState<number | null>(null);
  const prazos = [...new Set([...PRAZOS, o.duracaoMeses])].filter((m) => m > 0).sort((a, b) => a - b);
  const prazo = escolhido ?? prazoInicial(total, o.duracaoMeses);
  const sugestoes = sugestoesNoPrazo(total, prazo, formato);
  const porSemana = total / (prazo * SEMANAS_POR_MES);
  const comPreco = temPreco(cfg);
  const mudar = (fn: (x: Orcamento) => void) =>
    update((d) => {
      const x = d.orcamentos.find((y) => y.id === o.id);
      if (x) {
        fn(x);
        x.atualizadoEm = hoje();
      }
    });
  const auto = porte.funcionarios !== null ? `Pelo cliente: ${porte.funcionarios} funcionários` : 'Pelo cliente (sem nº de funcionários)';

  return (
    <Card title="Horas estimadas" action={<Badge tom="neutral">Só para você</Badge>}>
      {total === 0 ? (
        <p className="muted">Marque os itens do escopo para ver quantas horas ele pede e sugestões de formato.</p>
      ) : (
        <>
          <div className="horas-conta">
            <div>
              <small>Total do escopo</small>
              <b className="horas-total">{fmtHoras(total)}</b>
            </div>
            <div className="horas-porte">
              <small>Porte</small>
              <select value={porte.manual ? o.porte : -1} onChange={(e) => mudar((x) => void (x.porte = Number(e.target.value)))} aria-label="Porte da empresa">
                <option value={-1}>{auto}</option>
                {cfg.faixasPorte.map((f, i) => (
                  <option key={i} value={i}>{nomeFaixa(cfg.faixasPorte, i)} ({fmtFator(f.fator)})</option>
                ))}
              </select>
              {!porte.manual && porte.funcionarios !== null && <span className="field-hint">{nomeFaixa(cfg.faixasPorte, porte.indice)} ({fmtFator(porte.fator)})</span>}
            </div>
          </div>

          <div className={`horas-atual ${dif >= 0 ? 'ok' : 'falta'}`}>
            <span>
              Formato atual: {descreverFormato(formato)}, {fmtMeses(o.duracaoMeses)} ({encontrosNoContrato(o.frequencia, o.duracaoMeses)} encontros) = <b>{fmtHoras(cap)}</b>
            </span>
            <Badge tom={dif >= 0 ? 'green' : 'amber'}>{Math.round(dif) === 0 ? 'Na medida' : dif > 0 ? `Sobram ${fmtHoras(dif)}` : `Faltam ${fmtHoras(-dif)}`}</Badge>
          </div>

          <p className="section-label" style={{ margin: '18px 0 8px' }}>Sugestões</p>
          <span className="prazos-rot">Em quanto tempo?</span>
          <div className="prazos" role="radiogroup" aria-label="Em quanto tempo?">
            {prazos.map((m) => {
              const da = sugestoesNoPrazo(total, m).length > 0;
              return (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={m === prazo}
                  className={`prazo ${m === prazo ? 'on' : ''}`}
                  disabled={!da}
                  title={da ? undefined : 'Não cabe neste prazo nem com 2 dias inteiros por semana'}
                  onClick={() => setEscolhido(m)}
                >
                  {m}m
                </button>
              );
            })}
          </div>
          <p className="field-hint prazo-ritmo">
            Em {fmtMeses(prazo)}, o escopo pede cerca de <b>{porSemana.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}h por semana</b>.
          </p>
          {sugestoes.length > 0 ? (
            <div className="horas-sugestoes">
              {sugestoes.map((g) => {
                const atual = mesmoFormato(g, formato) && g.meses === o.duracaoMeses;
                return (
                  <div key={`${g.frequencia}-${g.horas}-${g.horas2}`} className={`horas-sugestao ${atual ? 'atual' : ''}`}>
                    <div>
                      <b>{descreverFormato(g)}</b>
                      <small>
                        {horasDoFormato(g)} · {fmtHoras(g.total)} em {fmtMeses(g.meses)} · {Math.round(g.total - total) === 0 ? 'na medida' : `sobram ${fmtHoras(g.total - total)}`}
                      </small>
                      {comPreco && (
                        <small className="sugestao-valor">
                          R$ {fmtMoeda(valorPorMes(cfg, g))} por mês · R$ {fmtMoeda(valorPorMes(cfg, g) * g.meses)} no total
                        </small>
                      )}
                    </div>
                    {atual ? (
                      <span className="muted" style={{ fontSize: 13 }}>Em uso</span>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() =>
                          mudar((x) =>
                            Object.assign(x, {
                              frequencia: g.frequencia,
                              encontrosHoras: Math.max(g.horas, g.horas2),
                              encontrosHoras2: Math.min(g.horas, g.horas2),
                              duracaoMeses: g.meses,
                            }),
                          )
                        }
                      >
                        Usar esta
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="muted">Nenhum formato cobre o escopo nesse prazo. Escolha um prazo maior.</p>
          )}
          <p className="field-hint" style={{ marginTop: 12 }}>Conta 4 semanas por mês (as semanas que sobram no ano ficam para férias e feriados). As horas de cada item ficam em Configurações.</p>
        </>
      )}
    </Card>
  );
}

/** Valor sugerido pelas horas de encontro contratadas no formato atual (Configurações › Valores). Só para você. */
function ValorSugerido({ db, o, onUsar }: { db: DB; o: Orcamento; onUsar: (v: number) => void }) {
  const cfg = db.config;
  if (!temPreco(cfg))
    return (
      <p className="field-hint valor-sugerido-vazio">
        Para ver uma sugestão de valor, informe o preço da hora em <a href="#/configuracoes">Configurações</a>.
      </p>
    );
  const formato: Formato = { frequencia: o.frequencia, horas: o.encontrosHoras, horas2: o.encontrosHoras2 ?? o.encontrosHoras };
  const mes = valorPorMes(cfg, formato);
  const v = o.tipoInvestimento === 'mensal' ? mes : mes * o.duracaoMeses;
  const igual = Math.abs(o.valor - v) < 0.01;
  return (
    <div className="valor-sugerido">
      <div>
        <small>Sugerido para {descreverFormato(formato)}, {fmtMeses(o.duracaoMeses)}</small>
        <b>
          R$ {fmtMoeda(v)} {o.tipoInvestimento === 'mensal' ? 'por mês' : 'pelo projeto'}
        </b>
      </div>
      {igual ? <span className="muted" style={{ fontSize: 13 }}>Em uso</span> : <Button size="sm" onClick={() => onUsar(v)}>Usar</Button>}
    </div>
  );
}

/** A prévia do orçamento em tamanho real, por cima da tela. Esc ou clique fora fecham. */
function PreviaCheia({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', tecla);
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', tecla);
      document.body.style.overflow = antes;
    };
  }, [onClose]);
  return (
    <div className="previa-cheia" role="dialog" aria-modal="true" aria-label="Prévia do orçamento" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <button type="button" className="previa-fechar" onClick={onClose} aria-label="Fechar prévia">
        <Icon name="x" size={18} />
      </button>
      {children}
    </div>
  );
}
