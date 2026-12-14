import { useRef, useState } from 'react';
import { getDB, limparTudo, restaurarExemplo, substituir, update, useDB, useMeta } from '../lib/store';
import type { Config, DB } from '../lib/types';
import { CATALOGO_PADRAO } from '../lib/catalog';
import { linhas, uid } from '../lib/format';
import { hoje } from '../lib/dates';
import { Badge, Button, Card, confirmar, Field, NumberInput, PageHeader } from '../components/ui';

export default function Configuracoes() {
  const db = useDB();
  const meta = useMeta();
  const cfg = db.config;
  const arquivo = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');

  const set = <K extends keyof Config>(k: K, v: Config[K]) =>
    update((d) => {
      d.config[k] = v;
    });

  const exportar = () => {
    const blob = new Blob([JSON.stringify(getDB(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `yb-gestao-backup-${hoje()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importar = async (f: File) => {
    try {
      const dados = JSON.parse(await f.text()) as DB;
      if (!Array.isArray(dados.clientes) || !dados.config) throw new Error('formato');
      if (!confirmar('Substituir todos os dados atuais pelo backup?')) return;
      substituir(dados);
      setMsg(`Backup importado: ${dados.clientes.length} clientes, ${dados.consultorias?.length ?? 0} consultorias.`);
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
              <Field label="Condições (uma por linha)" span={4}>
                <textarea rows={7} value={cfg.condicoesPadrao} onChange={(e) => set('condicoesPadrao', e.target.value)} />
              </Field>
            </div>
          </Card>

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
              <hr style={{ border: 0, borderTop: '1px solid var(--line-2)', margin: '6px 0' }} />
              <Button variant="danger" icon="trash" onClick={() => confirmar('Apagar clientes, consultorias, orçamentos e pagamentos? Suas configurações ficam.') && limparTudo()}>
                Começar do zero
              </Button>
              <Button variant="ghost" icon="repeat" onClick={() => confirmar('Substituir tudo pelos dados de exemplo?') && restaurarExemplo()}>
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
  // muda quando a lista é restaurada, para os campos de itens (não controlados) recarregarem
  const [versao, setVersao] = useState(0);
  const mexer = (fn: (cat: Config['catalogo']) => void) =>
    update((d) => {
      fn(d.config.catalogo);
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
    const aviso = n
      ? `Apagar a categoria "${c.nome}"? Ela está em ${n} orçamento(s) ou consultoria(s): os itens continuam lá, mas passam a aparecer como "Outros".`
      : `Apagar a categoria "${c.nome}"?`;
    if (confirmar(aviso)) mexer((cat) => void cat.splice(i, 1));
  };
  const nova = () => mexer((cat) => void cat.push({ id: uid(), nome: 'Nova categoria', resumo: '', itens: [] }));
  const restaurar = () => {
    if (!confirmar('Trocar suas categorias e itens pela lista padrão? Orçamentos e consultorias já criados não mudam.')) return;
    mexer((cat) => void cat.splice(0, cat.length, ...structuredClone(CATALOGO_PADRAO)));
    setVersao((v) => v + 1);
  };

  return (
    <Card title="Categorias de serviço" action={<Button size="sm" variant="ghost" onClick={restaurar}>Restaurar lista padrão</Button>}>
      <p className="muted" style={{ marginBottom: 16 }}>
        Os itens viram opções ao montar orçamentos e o escopo das consultorias. A frase aparece no orçamento, embaixo do nome da categoria.
      </p>
      <div className="cat-lista">
        {cfg.catalogo.map((c, i) => (
          <div key={`${c.id}-${versao}`} className="cat-edit">
            <div className="cat-edit-topo">
              <input className="cat-nome" value={c.nome} onChange={(e) => mexer((cat) => void (cat[i].nome = e.target.value))} aria-label="Nome da categoria" />
              <span className="muted cat-qtd">{c.itens.length} {c.itens.length === 1 ? 'item' : 'itens'}</span>
              <Button size="sm" variant="ghost" icon="up" aria-label={`Subir ${c.nome}`} disabled={i === 0} onClick={() => mover(i, -1)} />
              <Button size="sm" variant="ghost" icon="down" aria-label={`Descer ${c.nome}`} disabled={i === cfg.catalogo.length - 1} onClick={() => mover(i, 1)} />
              <Button size="sm" variant="ghost" icon="trash" aria-label={`Apagar ${c.nome}`} onClick={() => apagar(i)} />
            </div>
            <div className="form-grid">
              <Field label="Frase de apresentação" span={4}>
                <input value={c.resumo} onChange={(e) => mexer((cat) => void (cat[i].resumo = e.target.value))} placeholder="Ex.: Vender mais com previsibilidade." />
              </Field>
              <Field label="Itens (um por linha)" span={4}>
                <textarea rows={Math.min(12, Math.max(4, c.itens.length + 1))} defaultValue={c.itens.join('\n')} onBlur={(e) => mexer((cat) => void (cat[i].itens = linhas(e.target.value)))} />
              </Field>
            </div>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 14 }}>
        <Button icon="plus" onClick={nova}>Nova categoria</Button>
      </div>
    </Card>
  );
}
