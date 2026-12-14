import { useState } from 'react';
import type { Config, OrcFrente } from '../lib/types';
import { categoria, ordenarCategorias } from '../lib/catalog';
import { Button } from './ui';

/** Escolha do escopo por categoria: marcar a categoria abre a lista do catálogo desmarcada,
 *  e você escolhe item por item (ou "Marcar todos"). Itens digitados valem só para este cliente. */
export function EscolhaEscopo({ cfg, valor, onChange }: { cfg: Config; valor: OrcFrente[]; onChange: (v: OrcFrente[]) => void }) {
  const [extras, setExtras] = useState<Record<string, string>>({});
  const doValor = (id: string) => valor.find((x) => x.frente === id);

  const setItens = (id: string, itens: string[] | null) => {
    const outras = valor.filter((x) => x.frente !== id);
    const nova = itens === null ? outras : [...outras, { frente: id, itens }];
    onChange(ordenarCategorias(cfg, nova.map((x) => x.frente)).map((k) => nova.find((x) => x.frente === k)!));
  };
  /** mantém a ordem do catálogo; os digitados vão no fim */
  const ordenar = (id: string, itens: string[]) => {
    const cat = categoria(cfg, id).itens;
    return [...itens].sort((a, b) => (cat.indexOf(a) + 1 || 999) - (cat.indexOf(b) + 1 || 999));
  };
  const alternar = (id: string, item: string) => {
    const atual = doValor(id)?.itens ?? [];
    setItens(id, ordenar(id, atual.includes(item) ? atual.filter((x) => x !== item) : [...atual, item]));
  };
  const incluir = (id: string) => {
    const t = (extras[id] ?? '').trim();
    if (!t) return;
    const atual = doValor(id)?.itens ?? [];
    if (!atual.includes(t)) setItens(id, [...atual, t]);
    setExtras((p) => ({ ...p, [id]: '' }));
  };

  // categorias do catálogo + as que só existem neste escopo (apagadas do catálogo depois)
  const ids = ordenarCategorias(cfg, [...cfg.catalogo.map((c) => c.id), ...valor.map((x) => x.frente)]);

  return (
    <div className="escolha-escopo">
      {ids.map((id) => {
        const cat = categoria(cfg, id);
        const sel = doValor(id);
        const proprios = (sel?.itens ?? []).filter((x) => !cat.itens.includes(x));
        const todos = cat.itens.length > 0 && cat.itens.every((x) => sel?.itens.includes(x));
        return (
          <div key={id} className={`frente-pick ${sel ? 'on' : ''}`}>
            <label className="frente-pick-head">
              <input type="checkbox" checked={!!sel} onChange={() => setItens(id, sel ? null : [])} />
              <b>{cat.nome}</b>
              <small>{sel ? `${sel.itens.length} de ${cat.itens.length + proprios.length} marcados` : cat.resumo}</small>
            </label>
            {sel && (
              <div className="frente-pick-body">
                {cat.itens.length > 0 && (
                  <button type="button" className="link-btn marcar-todos" onClick={() => setItens(id, todos ? proprios.filter((x) => sel.itens.includes(x)) : ordenar(id, [...new Set([...cat.itens, ...sel.itens])]))}>
                    {todos ? 'Desmarcar todos' : 'Marcar todos'}
                  </button>
                )}
                <div className="itens-grade">
                  {[...cat.itens, ...proprios].map((it) => (
                    <label key={it} className="check-item">
                      <input type="checkbox" checked={sel.itens.includes(it)} onChange={() => alternar(id, it)} />
                      <span>{it}</span>
                    </label>
                  ))}
                </div>
                <div className="add-row">
                  <input value={extras[id] ?? ''} onChange={(e) => setExtras((p) => ({ ...p, [id]: e.target.value }))} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), incluir(id))} placeholder="Item específico deste cliente" aria-label={`Novo item de ${cat.nome}`} />
                  <Button size="sm" icon="plus" onClick={() => incluir(id)}>Incluir</Button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
