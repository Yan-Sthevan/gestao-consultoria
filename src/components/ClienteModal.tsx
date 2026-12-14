import { useState } from 'react';
import type { Cliente, Contato } from '../lib/types';
import { update } from '../lib/store';
import { hoje } from '../lib/dates';
import { uid } from '../lib/format';
import { Button, Field, Modal } from './ui';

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
        <Field label="CNPJ" span={1}>
          <input value={f.cnpj} onChange={(e) => set('cnpj', e.target.value)} placeholder="00.000.000/0000-00" />
        </Field>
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
        <Field label="Funcionários" span={1}>
          <input value={f.funcionarios} onChange={(e) => set('funcionarios', e.target.value)} placeholder="Ex.: 45" />
        </Field>
        <Field label="Cidade" span={4}>
          <input value={f.cidade} onChange={(e) => set('cidade', e.target.value)} placeholder="Chapecó · SC" />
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
