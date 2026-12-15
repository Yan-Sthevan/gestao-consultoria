import { useRef, useState } from 'react';
import { limparTudo, restaurarExemplo, substituir, update, updateComDesfazer, useDB, useMeta } from '../lib/store';
import { baixarBackup } from '../components/ErroTela';
import { BackupsNuvem } from '../components/BackupsNuvem';
import { setTema, useTema } from '../lib/tema';
import type { Config, DB } from '../lib/types';
import { CATALOGO_PADRAO } from '../lib/catalog';
import { uid } from '../lib/format';
import { DIA_INTEIRO, fmtHoras, MEIO_PERIODO } from '../lib/horas';
import { Icon } from '../components/Icon';
import { avisar, Badge, Button, Card, confirmar, Field, Segmented, fmtMoeda, MoneyInput, NumberInput, PageHeader } from '../components/ui';

export default function Configuracoes() {
  const db = useDB();
  const meta = useMeta();
  const tema = useTema();
  const cfg = db.config;
  const arquivo = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');

  const set = <K extends keyof Config>(k: K, v: Config[K]) =>
    update((d) => {
      d.config[k] = v;
    });

  const exportar = baixarBackup;

  const importar = async (f: File) => {
    try {
      const dados = JSON.parse(await f.text()) as DB;
      if (!Array.isArray(dados.clientes) || !dados.config) throw new Error('formato');
      if (!(await confirmar('Todos os dados atuais serão trocados pelos do arquivo.', { titulo: 'Importar backup?', ok: 'Substituir', perigo: true }))) return;
      const desfazer = substituir(dados);
      setMsg(`Backup importado: ${dados.clientes.length} clientes, ${dados.consultorias?.length ?? 0} consultorias.`);
      avisar('Backup importado.', desfazer);
    } catch {
      setMsg('Arquivo inválido. Use um backup exportado por este app.');
    }
  };

  return (
    <>
      <PageHeader title="Configurações" sub="Dados que aparecem nos orçamentos, catálogo de serviços e backup." />
      <div className="split">
        <div className="stack">
          <Card title="Seus dados">
            <div className="form-grid">
              <Field label="Nome">
                <input value={cfg.nome} onChange={(e) => set('nome', e.target.value)} />
              </Field>
              <Field label="Assinatura">
                <input value={cfg.assinatura} onChange={(e) => set('assinatura', e.target.value)} />
              </Field>
              <Field label="CNPJ">
                <input value={cfg.cnpj} onChange={(e) => set('cnpj', e.target.value)} placeholder="Aparece na assinatura do orçamento" />
              </Field>
              <Field label="Chave PIX">
                <input value={cfg.pix} onChange={(e) => set('pix', e.target.value)} />
              </Field>
              <Field label="E-mail">
                <input value={cfg.email} onChange={(e) => set('email', e.target.value)} />
              </Field>
              <Field label="WhatsApp">
                <input value={cfg.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} />
              </Field>
              <Field label="Cidade">
                <input value={cfg.cidade} onChange={(e) => set('cidade', e.target.value)} />
              </Field>
              <Field label="Site">
                <input value={cfg.site} onChange={(e) => set('site', e.target.value)} />
              </Field>
              <Field label="Nome do app de indicadores" span={4} hint="Aparece no botão que abre o app de cada empresa">
                <input value={cfg.nomeAppKpi} onChange={(e) => set('nomeAppKpi', e.target.value)} />
              </Field>
            </div>
          </Card>

          <CatalogoEditor db={db} />
        </div>

        <div className="stack">
          <Card title="Aparência">
            <div className="row-between" style={{ flexWrap: 'wrap' }}>
              <span className="muted">Tema deste aparelho</span>
              <Segmented
                value={tema}
                onChange={setTema}
                options={[
                  { value: 'claro', label: 'Claro' },
                  { value: 'escuro', label: 'Escuro' },
                  { value: 'sistema', label: 'Automático' },
                ]}
              />
            </div>
          </Card>

          <Card title="Padrões do orçamento">
            <div className="form-grid">
              <Field label="Validade (dias)">
                <NumberInput value={cfg.validadePadrao} onChange={(n) => set('validadePadrao', n)} min={1} />
              </Field>
              <Field label="Próximo número">
                <NumberInput value={cfg.proximoNumero} onChange={(n) => set('proximoNumero', Math.max(1, n))} min={1} />
              </Field>
              <Field label="Forma de pagamento" span={4}>
                <textarea rows={3} value={cfg.pagamentoPadrao} onChange={(e) => set('pagamentoPadrao', e.target.value)} />
              </Field>
              <Field label="Nota abaixo do Formato" span={4} hint="Sai no orçamento impresso, abaixo das horas de encontro; a primeira frase fica em destaque. Em branco, não aparece.">
                <textarea rows={4} value={cfg.notaFormato ?? ''} onChange={(e) => set('notaFormato', e.target.value)} />
              </Field>
              <Field label="Condições (uma por linha)" span={4}>
                <textarea rows={7} value={cfg.condicoesPadrao} onChange={(e) => set('condicoesPadrao', e.target.value)} />
              </Field>
            </div>
          </Card>

          <PorteEditor cfg={cfg} />
          <ValoresEditor cfg={cfg} />

          <Card title="Dados" action={db.exemplo && <Badge tom="copper">Com dados de exemplo</Badge>}>
            <p className="muted" style={{ marginBottom: 12 }}>
              {meta.email
                ? <>Tudo fica salvo na nuvem, na conta <b>{meta.email}</b>, e acessível no computador e no celular. O backup é uma cópia extra.</>
                : 'Tudo fica salvo neste navegador. Exporte um backup de vez em quando.'}
            </p>
            <div className="stack" style={{ gap: 8 }}>
              <Button icon="download" onClick={exportar}>Exportar backup</Button>
              <Button icon="upload" onClick={() => arquivo.current?.click()}>Importar backup</Button>
              <input ref={arquivo} type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && importar(e.target.files[0])} />
              {msg && <p className="field-hint">{msg}</p>}
              <BackupsNuvem />
              <hr style={{ border: 0, borderTop: '1px solid var(--line-2)', margin: '6px 0' }} />
              <Button variant="danger" icon="trash" onClick={async () => (await confirmar('Clientes, consultorias, encontros, orçamentos e pagamentos serão apagados. Suas configurações ficam.', { titulo: 'Começar do zero?', ok: 'Apagar tudo', perigo: true })) && avisar('Dados apagados.', limparTudo())}>
                Começar do zero
              </Button>
              <Button variant="ghost" icon="repeat" onClick={async () => (await confirmar('Seus clientes, consultorias e orçamentos serão trocados pelos de exemplo.', { titulo: 'Carregar exemplo?', ok: 'Carregar exemplo', perigo: true })) && avisar('Dados de exemplo carregados.', restaurarExemplo())}>
                Carregar exemplo
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}

/** Categorias de serviço: os itens viram opções ao montar orçamentos e o escopo das consultorias. */
function CatalogoEditor({ db }: { db: DB }) {
  const cfg = db.config;
  const [abertas, setAbertas] = useState<Set<string>>(new Set());
  const [novo, setNovo] = useState<Record<string, { texto: string; horas: number }>>({});
  const mexer = (fn: (cat: Config['catalogo']) => void) =>
    update((d) => {
      fn(d.config.catalogo);
    });
  const alternar = (id: string) =>
    setAbertas((a) => {
      const n = new Set(a);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const usos = (id: string) =>
    db.orcamentos.filter((o) => o.frentes.some((f) => f.frente === id)).length +
    db.consultorias.filter((c) => c.escopo.some((i) => i.frente === id)).length;

  const mover = (i: number, passo: number) =>
    mexer((cat) => {
      const j = i + passo;
      if (j < 0 || j >= cat.length) return;
      [cat[i], cat[j]] = [cat[j], cat[i]];
    });
  const apagar = (i: number) => {
    const c = cfg.catalogo[i];
    const n = usos(c.id);
    const desfazer = updateComDesfazer((d) => void d.config.catalogo.splice(i, 1));
    avisar(n ? `Categoria "${c.nome}" apagada. Nos ${n} orçamentos e consultorias que a usam, os itens passam a aparecer como "Outros".` : `Categoria "${c.nome}" apagada.`, desfazer);
  };
  const nova = () => {
    const id = uid();
    mexer((cat) => void cat.push({ id, nome: 'Nova categoria', resumo: '', itens: [], horas: {} }));
    setAbertas((a) => new Set(a).add(id));
  };
  const restaurar = async () => {
    if (!(await confirmar('Suas categorias, itens e horas serão trocados pela lista padrão. Orçamentos e consultorias já criados não mudam.', { titulo: 'Restaurar a lista padrão?', ok: 'Restaurar' }))) return;
    avisar('Lista padrão restaurada.', updateComDesfazer((d) => void d.config.catalogo.splice(0, d.config.catalogo.length, ...structuredClone(CATALOGO_PADRAO))));
  };

  const renomearItem = (i: number, antigo: string, texto: string) => {
    const t = texto.trim();
    if (!t || t === antigo) return;
    mexer((cat) => {
      const c = cat[i];
      if (c.itens.includes(t)) return;
      c.itens = c.itens.map((x) => (x === antigo ? t : x));
      if (antigo in c.horas) c.horas[t] = c.horas[antigo];
      delete c.horas[antigo];
    });
  };
  const apagarItem = (i: number, texto: string) =>
    mexer((cat) => {
      cat[i].itens = cat[i].itens.filter((x) => x !== texto);
      delete cat[i].horas[texto];
    });
  const moverItem = (i: number, j: number, passo: number) =>
    mexer((cat) => {
      const it = cat[i].itens;
      const k = j + passo;
      if (k < 0 || k >= it.length) return;
      [it[j], it[k]] = [it[k], it[j]];
    });
  const incluirItem = (i: number, id: string) => {
    const n = novo[id];
    const t = n?.texto.trim();
    if (!t) return;
    mexer((cat) => {
      if (cat[i].itens.includes(t)) return;
      cat[i].itens.push(t);
      cat[i].horas[t] = n.horas || cfg.horasItemPadrao;
    });
    setNovo((p) => ({ ...p, [id]: { texto: '', horas: n.horas } }));
  };

  return (
    <Card title="Categorias de serviço" action={<Button size="sm" variant="ghost" onClick={restaurar}>Restaurar lista padrão</Button>}>
      <p className="muted" style={{ marginBottom: 16 }}>
        Os itens viram opções ao montar orçamentos e o escopo das consultorias. As horas de cada item são só para você: servem para estimar a duração no orçamento e nunca aparecem para o cliente.
      </p>
      <div className="cat-lista">
        {cfg.catalogo.map((c, i) => {
          const aberta = abertas.has(c.id);
          const total = c.itens.reduce((s, t) => s + (c.horas[t] ?? cfg.horasItemPadrao), 0);
          const n = novo[c.id] ?? { texto: '', horas: cfg.horasItemPadrao };
          return (
            <div key={c.id} className={`cat-edit ${aberta ? 'aberta' : ''}`}>
              <div className="cat-edit-topo">
                <input className="cat-nome" value={c.nome} onChange={(e) => mexer((cat) => void (cat[i].nome = e.target.value))} aria-label="Nome da categoria" />
                <button type="button" className="cat-qtd" onClick={() => alternar(c.id)} aria-expanded={aberta}>
                  {c.itens.length} {c.itens.length === 1 ? 'item' : 'itens'} · {fmtHoras(total)}
                  <Icon name={aberta ? 'up' : 'down'} size={14} />
                </button>
                <Button size="sm" variant="ghost" icon="up" aria-label={`Subir ${c.nome}`} title="Subir" disabled={i === 0} onClick={() => mover(i, -1)} />
                <Button size="sm" variant="ghost" icon="down" aria-label={`Descer ${c.nome}`} title="Descer" disabled={i === cfg.catalogo.length - 1} onClick={() => mover(i, 1)} />
                <Button size="sm" variant="ghost" icon="trash" aria-label={`Apagar ${c.nome}`} title="Apagar categoria" onClick={() => apagar(i)} />
              </div>
              {aberta && (
                <div className="cat-edit-corpo">
                  <Field label="Frase de apresentação" hint="Aparece no orçamento, embaixo do nome da categoria">
                    <input value={c.resumo} onChange={(e) => mexer((cat) => void (cat[i].resumo = e.target.value))} placeholder="Ex.: Vender mais com previsibilidade." />
                  </Field>
                  <div className="itens-tabela">
                    <div className="itens-tabela-cab">
                      <span>Item</span>
                      <span>Horas</span>
                    </div>
                    {c.itens.map((t, j) => (
                      <div key={`${j}-${t}`} className="itens-tabela-linha">
                        <input defaultValue={t} onBlur={(e) => renomearItem(i, t, e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} aria-label="Item" />
                        <NumberInput value={c.horas[t] ?? cfg.horasItemPadrao} onChange={(h) => mexer((cat) => void (cat[i].horas[t] = Math.max(0, h)))} min={0} step={1} aria-label={`Horas de ${t}`} />
                        <span className="itens-tabela-acoes">
                          <Button size="sm" variant="ghost" icon="up" aria-label={`Subir ${t}`} disabled={j === 0} onClick={() => moverItem(i, j, -1)} />
                          <Button size="sm" variant="ghost" icon="down" aria-label={`Descer ${t}`} disabled={j === c.itens.length - 1} onClick={() => moverItem(i, j, 1)} />
                          <Button size="sm" variant="ghost" icon="x" aria-label={`Apagar ${t}`} onClick={() => apagarItem(i, t)} />
                        </span>
                      </div>
                    ))}
                    <div className="itens-tabela-linha nova">
                      <input value={n.texto} onChange={(e) => setNovo((p) => ({ ...p, [c.id]: { ...n, texto: e.target.value } }))} onKeyDown={(e) => e.key === 'Enter' && incluirItem(i, c.id)} placeholder="Novo item" aria-label={`Novo item de ${c.nome}`} />
                      <NumberInput value={n.horas} onChange={(h) => setNovo((p) => ({ ...p, [c.id]: { ...n, horas: Math.max(0, h) } }))} min={0} aria-label="Horas do novo item" />
                      <span className="itens-tabela-acoes">
                        <Button size="sm" icon="plus" onClick={() => incluirItem(i, c.id)}>Incluir</Button>
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div style={{ marginTop: 14 }}>
        <Button icon="plus" onClick={nova}>Nova categoria</Button>
      </div>
    </Card>
  );
}

/** Faixas de porte: o fator multiplica as horas do escopo conforme o número de funcionários do cliente. */
function PorteEditor({ cfg }: { cfg: Config }) {
  const mexer = (fn: (c: Config) => void) =>
    update((d) => {
      fn(d.config);
    });
  const faixas = cfg.faixasPorte;
  const incluir = () =>
    mexer((c) => {
      const f = c.faixasPorte;
      const ultimoLimite = f.length > 1 ? (f[f.length - 2].ate ?? 0) : 0;
      f.splice(f.length - 1, 0, { ate: ultimoLimite + 10, fator: f[f.length - 1]?.fator ?? 1 });
    });
  return (
    <Card title="Horas e porte">
      <p className="muted" style={{ marginBottom: 14 }}>
        As horas do catálogo valem para uma empresa pequena. No orçamento, o total do escopo é multiplicado pelo fator da faixa do cliente.
      </p>
      <div className="porte-lista">
        {faixas.map((f, i) => {
          const de = i > 0 ? (faixas[i - 1].ate ?? 0) + 1 : 0;
          const ultima = i === faixas.length - 1;
          return (
            <div key={i} className="porte-linha">
              <span className="porte-nome">
                {ultima ? (
                  de > 0 ? `Acima de ${de - 1}` : 'Qualquer porte'
                ) : (
                  <>
                    {de > 0 ? `${de} a` : 'Até'}
                    <NumberInput value={f.ate ?? 0} min={de || 1} onChange={(n) => mexer((c) => void (c.faixasPorte[i].ate = Math.max(de || 1, n)))} aria-label={`Limite da faixa ${i + 1}`} />
                  </>
                )}
                <small>funcionários</small>
              </span>
              <span className="porte-fator">
                <small>×</small>
                <NumberInput value={f.fator} step={0.1} min={0.1} onChange={(n) => mexer((c) => void (c.faixasPorte[i].fator = Math.max(0.1, n)))} aria-label={`Fator da faixa ${i + 1}`} />
              </span>
              <Button size="sm" variant="ghost" icon="x" aria-label={`Apagar faixa ${i + 1}`} disabled={ultima} onClick={() => mexer((c) => void c.faixasPorte.splice(i, 1))} />
            </div>
          );
        })}
      </div>
      <div className="row-between" style={{ marginTop: 12 }}>
        <Button size="sm" icon="plus" onClick={incluir}>Nova faixa</Button>
      </div>
      <div className="form-grid" style={{ marginTop: 16 }}>
        <Field label="Horas de um item digitado à mão" span={4} hint="Vale para itens incluídos só para um cliente; dá para ajustar no orçamento">
          <NumberInput value={cfg.horasItemPadrao} min={0} onChange={(n) => mexer((c) => void (c.horasItemPadrao = Math.max(0, n)))} />
        </Field>
      </div>
    </Card>
  );
}

/** Preços de referência para a sugestão de valor do orçamento. Não aparecem para o cliente. */
function ValoresEditor({ cfg }: { cfg: Config }) {
  const mexer = (fn: (c: Config) => void) =>
    update((d) => {
      fn(d.config);
    });
  const hora = cfg.valorHora || 0;
  return (
    <Card title="Valores" action={<Badge tom="neutral">Só para você</Badge>}>
      <p className="muted" style={{ marginBottom: 14 }}>
        A sugestão de valor do orçamento multiplica as horas de encontro contratadas por estes preços. Meio período e diária são opcionais,
        para cobrar diferente de horas × valor da hora.
      </p>
      <div className="form-grid">
        <Field label="Valor da hora (R$)" span={4}>
          <MoneyInput value={hora} onChange={(n) => mexer((c) => void (c.valorHora = Math.max(0, n)))} />
        </Field>
        <Field label={`Meio período, ${MEIO_PERIODO}h`} span={2} hint={hora ? `Em branco: R$ ${fmtMoeda(hora * MEIO_PERIODO)}` : 'Opcional'}>
          <MoneyInput vazioSeZero value={cfg.valorMeioPeriodo || 0} placeholder={hora ? fmtMoeda(hora * MEIO_PERIODO) : ''} onChange={(n) => mexer((c) => void (c.valorMeioPeriodo = Math.max(0, n)))} />
        </Field>
        <Field label={`Diária, ${DIA_INTEIRO}h`} span={2} hint={hora ? `Em branco: R$ ${fmtMoeda(hora * DIA_INTEIRO)}` : 'Opcional'}>
          <MoneyInput vazioSeZero value={cfg.valorDiaria || 0} placeholder={hora ? fmtMoeda(hora * DIA_INTEIRO) : ''} onChange={(n) => mexer((c) => void (c.valorDiaria = Math.max(0, n)))} />
        </Field>
      </div>
    </Card>
  );
}
