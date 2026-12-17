import { update, updateComDesfazer } from '../lib/store';
import { uid } from '../lib/format';
import type { DB } from '../lib/types';

/* Alterações do caderno. Apagar devolve a função que desfaz (aviso com "Desfazer"). */

const agora = () => new Date().toISOString();
const proxima = (lista: { ordem: number }[]) => lista.reduce((m, x) => Math.max(m, x.ordem), 0) + 1;

export function novoCaderno(nome = 'Novo caderno'): string {
  const id = uid();
  update((d) => {
    d.cadernos.push({ id, nome, ordem: proxima(d.cadernos), criadoEm: agora() });
  });
  return id;
}

export function renomearCaderno(id: string, nome: string) {
  update((d) => {
    const c = d.cadernos.find((x) => x.id === id);
    if (c) c.nome = nome.trim() || 'Sem nome';
  });
}

/** Apaga o caderno e as folhas dele. */
export function apagarCaderno(id: string) {
  return updateComDesfazer((d) => {
    d.cadernos = d.cadernos.filter((x) => x.id !== id);
    d.folhas = d.folhas.filter((f) => f.cadernoId !== id);
  });
}

export function novaFolha(cadernoId: string): string {
  const id = uid();
  update((d) => {
    const t = agora();
    d.folhas.push({ id, cadernoId, titulo: '', html: '', ordem: proxima(d.folhas.filter((f) => f.cadernoId === cadernoId)), criadoEm: t, atualizadoEm: t });
  });
  return id;
}

export function salvarFolha(id: string, mudou: { titulo?: string; html?: string }) {
  update((d) => {
    const f = d.folhas.find((x) => x.id === id);
    if (!f) return;
    // só grava se algo mudou de fato (senão o Immer devolve os mesmos dados e nada é enviado)
    let mexeu = false;
    if (mudou.titulo !== undefined && mudou.titulo !== f.titulo) (f.titulo = mudou.titulo), (mexeu = true);
    if (mudou.html !== undefined && mudou.html !== f.html) (f.html = mudou.html), (mexeu = true);
    if (mexeu) f.atualizadoEm = agora();
  });
}

export function apagarFolha(id: string) {
  return updateComDesfazer((d) => {
    d.folhas = d.folhas.filter((x) => x.id !== id);
  });
}

export const cadernosEmOrdem = (db: DB) => [...db.cadernos].sort((a, b) => a.ordem - b.ordem);
export const folhasDe = (db: DB, cadernoId: string) => db.folhas.filter((f) => f.cadernoId === cadernoId).sort((a, b) => a.ordem - b.ordem);
