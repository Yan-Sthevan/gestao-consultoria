import { useState } from 'react';
import type { Config, OrcFrente } from '../lib/types';
import { categoria, ordenarCategorias } from '../lib/catalog';
import { Button, NumberInput } from './ui';
import { Icon } from './Icon';
import { fmtHoras, fmtHorasItem, horasFrente, horasItem } from '../lib/horas';

/** Escolha do escopo por categoria: marcar a categoria abre a lista do catálogo desmarcada,
 *  e você escolhe item por item (ou "Marcar todos"). Itens digitados valem só para este cliente.
 *  Com `comHoras`, mostra as horas estimadas de cada item (só no editor; não saem no orçamento),
 *  já multiplicadas pelo `fator` do porte do cliente. */
export function EscolhaEscopo({ cfg, valor, onChange, comHoras = false, fator = 1, porte }: { cfg: Config; valor: OrcFrente[]; onChange: (v: OrcFrente[]) => void; comHoras?: boolean; fator?: number; porte?: string }) {
  const [extras, setExtras] = useState<Record<string, string>>({});
  // categorias já marcadas abrem recolhidas (mostram só o resumo); as marcadas agora abrem expandidas
  const [fechadas, setFechadas] = useState<Set<string>>(() => new Set(valor.length > 1 ? valor.map((x) => x.frente) : []));
  const alternarAberta = (id: string) =>
    setFechadas((f) => {
      const n = new Set(f);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const doValor = (id: string) => valor.find((x) => x.frente === id);

  const setItens = (id: string, itens: string[] | null, horasNovas?: Record<string, number>) => {
    const outras = valor.filter((x) => x.frente !== id);
    // mantém as horas anotadas dos itens que continuam no escopo
    const horas = Object.fromEntries(Object.entries({ ...doValor(id)?.horas, ...horasNovas }).filter(([t]) => itens?.includes(t)));
    const g: OrcFrente = Object.keys(horas).length ? { frente: id, itens: itens ?? [], horas } : { frente: id, itens: itens ?? [] };
    const nova = itens === null ? outras : [...outras, g];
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
    if (!atual.includes(t)) setItens(id, [...atual, t], categoria(cfg, id).itens.includes(t) ? undefined : { [t]: cfg.horasItemPadrao });
    setExtras((p) => ({ ...p, [id]: '' }));
  };

  // categorias do catálogo + as que só existem neste escopo (apagadas do catálogo depois)
  const ids = ordenarCategorias(cfg, [...cfg.catalogo.map((c) => c.id), ...valor.map((x) => x.frente)]);

  return (
    <div className="escolha-escopo">
      {comHoras && porte && <p className="field-hint escopo-porte">Horas já ajustadas ao porte do cliente: {porte}. Itens digitados para o cliente valem as horas que você anotar.</p>}
      {ids.map((id) => {
        const cat = categoria(cfg, id);
        const sel = doValor(id);
        const proprios = (sel?.itens ?? []).filter((x) => !cat.itens.includes(x));
        const todos = cat.itens.length > 0 && cat.itens.every((x) => sel?.itens.includes(x));
        const fechada = !!sel && fechadas.has(id);
        return (
          <div key={id} className={`frente-pick ${sel ? 'on' : ''} ${fechada ? 'fechada' : ''}`}>
            <div className="frente-pick-head">
              <label className="frente-pick-marca">
                <input
                  type="checkbox"
                  checked={!!sel}
                  onChange={() => {
                    if (!sel) setFechadas((f) => new Set([...f].filter((x) => x !== id)));
                    setItens(id, sel ? null : []);
                  }}
                />
                <b>{cat.nome}</b>
              </label>
              <small>{sel ? `${sel.itens.length} de ${cat.itens.length + proprios.length} marcados${comHoras ? ` · ${fmtHoras(horasFrente(cfg, sel, fator))}` : ''}` : cat.resumo}</small>
              {sel && (
                <button type="button" className="frente-pick-abrir" onClick={() => alternarAberta(id)} aria-expanded={!fechada} aria-label={fechada ? `Mostrar itens de ${cat.nome}` : `Recolher ${cat.nome}`}>
                  <Icon name={fechada ? 'down' : 'up'} size={16} />
                </button>
              )}
            </div>
            {sel && fechada && (
              <button type="button" className="frente-pick-resumo" onClick={() => alternarAberta(id)}>
                {sel.itens.length ? sel.itens.join(' · ') : 'Nenhum item marcado ainda'}
              </button>
            )}
            {sel && !fechada && (
              <div className="frente-pick-body">
                {cat.itens.length > 0 && (
                  <button type="button" className="link-btn marcar-todos" onClick={() => setItens(id, todos ? proprios.filter((x) => sel.itens.includes(x)) : ordenar(id, [...new Set([...cat.itens, ...sel.itens])]))}>
                    {todos ? 'Desmarcar todos' : 'Marcar todos'}
                  </button>
                )}
                <div className="itens-grade">
                  {[...cat.itens, ...proprios].map((it) => {
                    const meu = proprios.includes(it);
                    return (
                      <div key={it} className={`check-linha ${comHoras ? 'com-horas' : ''}`}>
                        <label className="check-item">
                          <input type="checkbox" checked={sel.itens.includes(it)} onChange={() => alternar(id, it)} />
                          <span>{it}</span>
                        </label>
                        {comHoras &&
                          (meu ? (
                            <span className="item-h editavel" title="Horas deste item">
                              <NumberInput value={horasItem(cfg, sel, it)} min={0} onChange={(h) => setItens(id, sel.itens, { [it]: Math.max(0, h) })} aria-label={`Horas de ${it}`} />h
                            </span>
                          ) : (
                            <span className="item-h">{fmtHorasItem(horasItem(cfg, sel, it, fator))}</span>
                          ))}
                      </div>
                    );
                  })}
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
