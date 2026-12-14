import { useState } from 'react';
import { update, useDB } from '../lib/store';
import { FRENTES, type Frente, type Orcamento, type StatusOrcamento } from '../lib/types';
import { hoje } from '../lib/dates';
import { fmtBRL } from '../lib/format';
import { STATUS_ORCAMENTO } from '../lib/labels';
import { converterEmConsultoria, duplicarOrcamento, valorFinal, valorTotal } from '../lib/actions';
import { ir } from '../lib/router';
import { Badge, Button, Card, confirmar, Empty, Field, NumberInput, PageHeader, btn } from '../components/ui';
import { ClienteModal } from '../components/ClienteModal';
import { OrcamentoDoc } from '../components/OrcamentoDoc';

export default function OrcamentoEditor({ id }: { id: string }) {
  const db = useDB();
  const [novoCli, setNovoCli] = useState(false);
  const [extras, setExtras] = useState<Record<string, string>>({});
  const o = db.orcamentos.find((x) => x.id === id);
  if (!o) return <Empty title="Orçamento não encontrado" action={<a className={btn('secondary', 'md')} href="#/orcamentos">Voltar</a>} />;

  const cli = db.clientes.find((c) => c.id === o.clienteId);
  const set = <K extends keyof Orcamento>(k: K, v: Orcamento[K]) =>
    update((d) => {
      const x = d.orcamentos.find((y) => y.id === id);
      if (x) {
        x[k] = v;
        x.atualizadoEm = hoje();
      }
    });

  const frente = (f: Frente) => o.frentes.find((x) => x.frente === f);
  const setFrenteItens = (f: Frente, itens: string[] | null) => {
    const outras = o.frentes.filter((x) => x.frente !== f);
    const nova = itens === null ? outras : [...outras, { frente: f, itens }];
    set('frentes', FRENTES.flatMap((k) => nova.filter((x) => x.frente === k)));
  };
  const toggleItem = (f: Frente, item: string) => {
    const atual = frente(f)?.itens ?? [];
    const cat = db.config.catalogo[f].itens;
    const novo = atual.includes(item) ? atual.filter((x) => x !== item) : [...atual, item];
    // mantém a ordem do catálogo, extras no fim
    novo.sort((a, b) => (cat.indexOf(a) + 1 || 99) - (cat.indexOf(b) + 1 || 99));
    setFrenteItens(f, novo);
  };
  const addExtra = (f: Frente) => {
    const t = (extras[f] ?? '').trim();
    if (!t) return;
    setFrenteItens(f, [...(frente(f)?.itens ?? []), t]);
    setExtras((p) => ({ ...p, [f]: '' }));
  };

  const converter = () => {
    if (!o.clienteId) return alert('Escolha o cliente antes de converter.');
    ir(`consultorias/${converterEmConsultoria(o)}`);
  };
  const excluir = () => {
    if (!confirmar(`Excluir o orçamento ${o.numero}?`)) return;
    update((d) => {
      d.orcamentos = d.orcamentos.filter((x) => x.id !== id);
    });
    ir('orcamentos');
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
            <select value={o.status} onChange={(e) => set('status', e.target.value as StatusOrcamento)} aria-label="Situação" style={{ width: 140 }}>
              {Object.entries(STATUS_ORCAMENTO).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
            <Button icon="copy" onClick={() => ir(`orcamentos/${duplicarOrcamento(o)}`)}>Duplicar</Button>
            {o.consultoriaId ? (
              <a className={btn('secondary', 'md')} href={`#/consultorias/${o.consultoriaId}`}>Ver consultoria</a>
            ) : (
              o.status === 'aprovado' && <Button icon="convert" onClick={converter}>Virar consultoria</Button>
            )}
            <a className={btn('primary', 'md')} href={`#/orcamentos/${o.id}/imprimir`}>Imprimir / PDF</a>
          </>
        }
      />

      <div className="editor">
        <div className="editor-form">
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

          <Card title="Escopo">
            {FRENTES.map((f) => {
              const cat = db.config.catalogo[f];
              const sel = frente(f);
              const custom = (sel?.itens ?? []).filter((x) => !cat.itens.includes(x));
              return (
                <div key={f} className="frente-pick">
                  <label className="frente-pick-head">
                    <input type="checkbox" checked={!!sel} onChange={() => setFrenteItens(f, sel ? null : [...cat.itens])} />
                    <b>{cat.nome}</b>
                    <small>{sel ? `${sel.itens.length} itens` : cat.resumo.slice(0, 48) + '…'}</small>
                  </label>
                  {sel && (
                    <div className="frente-pick-body">
                      {[...cat.itens, ...custom].map((it) => (
                        <label key={it} className="check-item">
                          <input type="checkbox" checked={sel.itens.includes(it)} onChange={() => toggleItem(f, it)} />
                          <span>{it}</span>
                        </label>
                      ))}
                      <div className="add-row">
                        <input value={extras[f] ?? ''} onChange={(e) => setExtras((p) => ({ ...p, [f]: e.target.value }))} onKeyDown={(e) => e.key === 'Enter' && addExtra(f)} placeholder="Item específico deste cliente" aria-label={`Novo item de ${cat.nome}`} />
                        <Button size="sm" icon="plus" onClick={() => addExtra(f)}>Incluir</Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
            <label className="check-item" style={{ marginTop: 12 }}>
              <input type="checkbox" checked={o.mostrarEtapas} onChange={(e) => set('mostrarEtapas', e.target.checked)} />
              <span>Mostrar as quatro etapas (Diagnóstico, Plano, Execução, Acompanhamento)</span>
            </label>
          </Card>

          <Card title="Formato">
            <div className="form-grid">
              <Field label="Frequência" span={1}>
                <select value={o.frequencia} onChange={(e) => set('frequencia', e.target.value as Orcamento['frequencia'])}>
                  <option value="semanal">Semanal</option>
                  <option value="quinzenal">Quinzenal</option>
                  <option value="mensal">Mensal</option>
                </select>
              </Field>
              <Field label="Horas/encontro" span={1}>
                <NumberInput value={o.encontrosHoras} onChange={(n) => set('encontrosHoras', n)} step={0.5} min={0} />
              </Field>
              <Field label="Modalidade" span={1}>
                <select value={o.modalidade} onChange={(e) => set('modalidade', e.target.value as Orcamento['modalidade'])}>
                  <option value="presencial">Presencial</option>
                  <option value="online">Online</option>
                  <option value="hibrido">Híbrido</option>
                </select>
              </Field>
              <Field label="Duração (meses)" span={1}>
                <NumberInput value={o.duracaoMeses} onChange={(n) => set('duracaoMeses', n)} min={1} />
              </Field>
            </div>
          </Card>

          <Card title="Investimento">
            <div className="form-grid">
              <Field label="Cobrança" span={1}>
                <select value={o.tipoInvestimento} onChange={(e) => set('tipoInvestimento', e.target.value as Orcamento['tipoInvestimento'])}>
                  <option value="mensal">Mensalidade</option>
                  <option value="fechado">Projeto fechado</option>
                </select>
              </Field>
              <Field label={o.tipoInvestimento === 'mensal' ? 'Valor mensal (R$)' : 'Valor do projeto (R$)'} span={2}>
                <NumberInput value={o.valor} onChange={(n) => set('valor', n)} step={100} min={0} />
              </Field>
              <Field label="Desconto (%)" span={1}>
                <NumberInput value={o.desconto} onChange={(n) => set('desconto', Math.max(0, Math.min(100, n)))} min={0} />
              </Field>
              <Field label="Forma de pagamento" span={4}>
                <textarea rows={2} value={o.pagamento} onChange={(e) => set('pagamento', e.target.value)} />
              </Field>
            </div>
            <div className="row-between" style={{ marginTop: 14, padding: '12px 14px', background: 'var(--bg)', borderRadius: 8 }}>
              <span className="muted">{o.tipoInvestimento === 'mensal' ? `${fmtBRL(valorFinal(o))} × ${o.duracaoMeses} meses` : 'Total'}</span>
              <span style={{ fontFamily: 'var(--serif)', fontSize: 22 }} className="num">{fmtBRL(valorTotal(o))}</span>
            </div>
          </Card>

          <Card title="Condições">
            <Field label="Uma condição por linha" span={4}>
              <textarea rows={5} value={o.condicoes} onChange={(e) => set('condicoes', e.target.value)} />
            </Field>
          </Card>

          <div>
            <Button variant="danger" size="sm" icon="trash" onClick={excluir}>Excluir orçamento</Button>
          </div>
        </div>

        <div className="editor-preview" aria-label="Pré-visualização">
          <OrcamentoDoc o={o} db={db} />
        </div>
      </div>
      {novoCli && <ClienteModal onClose={() => setNovoCli(false)} onSaved={(cid) => set('clienteId', cid)} />}
    </>
  );
}
