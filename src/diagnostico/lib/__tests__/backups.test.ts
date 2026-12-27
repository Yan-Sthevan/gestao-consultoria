import { describe, expect, it, vi } from 'vitest';

vi.mock('../supabase', () => ({ supabase: {} }));
const { companiesIn, missingIn } = await import('../backups');

const item = (id: string, cliente_id: string, cliente_nome: string) => ({ id, cliente_id, cliente_nome, tipo: 'inicial' as const, data: '2026-01-01', nome: null });

describe('cópias de segurança', () => {
  it('só oferece restaurar o que não existe mais', () => {
    const backup = { resumo: [item('1', 'a', 'A'), item('2', 'a', 'A')] };
    expect(missingIn(backup, new Set(['1', '9'])).map((d) => d.id)).toEqual(['2']);
  });
  it('lista cada empresa uma vez, com o nome da cópia mais nova', () => {
    const backups = [{ resumo: [item('1', 'z', 'Nome novo')] }, { resumo: [item('1', 'z', 'Nome antigo'), item('2', 'a', 'Água')] }];
    expect(companiesIn(backups)).toEqual([{ id: 'a', name: 'Água' }, { id: 'z', name: 'Nome novo' }]);
  });
});
