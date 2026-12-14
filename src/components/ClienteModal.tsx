import { useState } from 'react';
import type { Cliente, Contato } from '../lib/types';
import { update } from '../lib/store';
import { hoje } from '../lib/dates';
import { uid } from '../lib/format';
import { Button, Field, Modal } from './ui';
import { buscarCnpj, cnpjValido, formatarCnpj } from '../lib/receita';

const novoContato = (): Contato => ({ id: uid(), nome: '', cargo: '', email: '', telefone: '' });

export function ClienteModal({ cliente, onClose, onSaved }: { cliente?: Cliente; onClose: () => void; onSaved?: (id: string) => void }) {
  const [f, setF] = useState<Cliente>(
    () =>
      structuredClone(cliente) ?? {
        id: uid(), nome: '', razaoSocial: '', cnpj: '', segmento: '', cidade: '', funcionarios: '',
        status: 'prospect', contatos: [novoContato()], observacoes: '', criadoEm: hoje(),
      },
  );
  const set = <K extends keyof Cliente>(k: K, v: Cliente[K]) => setF((p) => ({ ...p, [k]: v }));
  const setContato = (i: number, k: keyof Contato, v: string) =>
    setF((p) => ({ ...p, contatos: p.contatos.map((c, j) => (j === i ? { ...c, [k]: v } : c)) }));

  // Busca na Receita: razão social sempre vem da Receita; nome, segmento, cidade e o 1º contato só se estiverem vazios
  const [receita, setReceita] = useState<{ estado: 'buscando' | 'ok' | 'erro'; texto: string } | null>(null);
  const buscarReceita = async () => {
    setReceita({ estado: 'buscando', texto: 'Consultando a Receita…' });
    try {
      const r = await buscarCnpj(f.cnpj);
      setF((p) => {
        const [c0, ...resto] = p.contatos;
        const c0Vazio = !c0 || !(c0.nome.trim() || c0.email.trim() || c0.telefone.trim());
        const contato0 = c0Vazio && (r.socio || r.telefone || r.email)
          ? { ...(c0 ?? novoContato()), nome: r.socio?.nome ?? '', cargo: r.socio?.cargo ?? '', email: r.email, telefone: r.telefone }
          : c0;
        return {
          ...p,
          cnpj: r.cnpj,
          razaoSocial: r.razaoSocial || p.razaoSocial,
          nome: p.nome.trim() ? p.nome : r.nomeFantasia || r.razaoSocial,
          segmento: p.segmento.trim() ? p.segmento : r.atividade,
          cidade: p.cidade.trim() ? p.cidade : r.cidade,
          contatos: contato0 ? [contato0, ...resto] : resto,
        };
      });
      setReceita({ estado: 'ok', texto: `Dados da Receita preenchidos${r.situacao ? ` · situação ${r.situacao.toLowerCase()}` : ''}. Confira antes de salvar.` });
    } catch (e) {
      setReceita({ estado: 'erro', texto: (e as Error).message });
    }
  };

  const salvar = () => {
    if (!f.nome.trim()) return;
    const limpo = { ...f, contatos: f.contatos.filter((c) => c.nome.trim() || c.email.trim() || c.telefone.trim()) };
    update((d) => {
      const i = d.clientes.findIndex((c) => c.id === f.id);
      if (i >= 0) d.clientes[i] = limpo;
      else d.clientes.push(limpo);
    });
    onSaved?.(f.id);
    onClose();
  };

  return (
    <Modal
      wide
      title={cliente ? 'Editar cliente' : 'Novo cliente'}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" icon="check" onClick={salvar} disabled={!f.nome.trim()}>Salvar</Button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Nome da empresa">
          <input autoFocus value={f.nome} onChange={(e) => set('nome', e.target.value)} placeholder="Como você chama a empresa" />
        </Field>
        <Field label="Razão social">
          <input value={f.razaoSocial} onChange={(e) => set('razaoSocial', e.target.value)} />
        </Field>
        <div className="field" style={{ gridColumn: 'span 2' }}>
          <label className="field-label" htmlFor="cliente-cnpj">CNPJ</label>
          <div className="campo-com-botao">
            <input
              id="cliente-cnpj"
              value={f.cnpj}
              inputMode="numeric"
              placeholder="00.000.000/0000-00"
              onChange={(e) => { set('cnpj', e.target.value); setReceita(null); }}
              onBlur={() => set('cnpj', formatarCnpj(f.cnpj))}
              onKeyDown={(e) => { if (e.key === 'Enter' && cnpjValido(f.cnpj)) { e.preventDefault(); buscarReceita(); } }}
            />
            <Button icon="search" onClick={buscarReceita} disabled={!cnpjValido(f.cnpj) || receita?.estado === 'buscando'}>
              {receita?.estado === 'buscando' ? 'Buscando…' : 'Buscar na Receita'}
            </Button>
          </div>
          {receita ? (
            <span className={`field-hint ${receita.estado === 'erro' ? 'hint-erro' : receita.estado === 'ok' ? 'hint-ok' : ''}`} role="status">{receita.texto}</span>
          ) : f.cnpj.replace(/\D/g, '').length === 14 && !cnpjValido(f.cnpj) ? (
            <span className="field-hint hint-erro">CNPJ inválido. Confira os números.</span>
          ) : null}
        </div>
        <Field label="Situação" span={1}>
          <select value={f.status} onChange={(e) => set('status', e.target.value as Cliente['status'])}>
            <option value="prospect">Prospect</option>
            <option value="ativo">Ativo</option>
            <option value="inativo">Inativo</option>
          </select>
        </Field>
        <Field label="Segmento" span={1}>
          <input value={f.segmento} onChange={(e) => set('segmento', e.target.value)} placeholder="Indústria, varejo…" />
        </Field>
        <Field label="Cidade" span={3}>
          <input value={f.cidade} onChange={(e) => set('cidade', e.target.value)} placeholder="Chapecó · SC" />
        </Field>
        <Field label="Funcionários" span={1}>
          <input value={f.funcionarios} onChange={(e) => set('funcionarios', e.target.value)} placeholder="Ex.: 45" />
        </Field>
      </div>

      <p className="section-label">Contatos</p>
      {f.contatos.map((c, i) => (
        <div key={c.id} className="form-grid" style={{ alignItems: 'end' }}>
          <Field label="Nome" span={1}><input value={c.nome} onChange={(e) => setContato(i, 'nome', e.target.value)} /></Field>
          <Field label="Cargo" span={1}><input value={c.cargo} onChange={(e) => setContato(i, 'cargo', e.target.value)} /></Field>
          <Field label="E-mail" span={1}><input type="email" value={c.email} onChange={(e) => setContato(i, 'email', e.target.value)} /></Field>
          <div className="row" style={{ gridColumn: 'span 1' }}>
            <Field label="Telefone" span={1}><input value={c.telefone} onChange={(e) => setContato(i, 'telefone', e.target.value)} /></Field>
            <Button variant="ghost" icon="x" aria-label="Remover contato" onClick={() => setF((p) => ({ ...p, contatos: p.contatos.filter((_, j) => j !== i) }))} />
          </div>
        </div>
      ))}
      <div>
        <Button size="sm" icon="plus" onClick={() => setF((p) => ({ ...p, contatos: [...p.contatos, novoContato()] }))}>Adicionar contato</Button>
      </div>

      <Field label="Observações" span={4}>
        <textarea value={f.observacoes} onChange={(e) => set('observacoes', e.target.value)} placeholder="Contexto, momento da empresa, como chegou até você" />
      </Field>
    </Modal>
  );
}
