import { beforeEach, describe, expect, it, vi } from 'vitest';

const calls: string[] = [];
let insertError: { code: string } | null = null;
let removeError: Error | null = null;
let uploadError: { statusCode: string } | null = null;

vi.mock('../supabase', () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: { user: { id: 'conta' } } } }) },
    storage: {
      from: () => ({
        upload: async (path: string) => (calls.push(`envia ${path}`), { error: uploadError }),
        remove: async (paths: string[]) => (calls.push(`apaga foto ${paths}`), { error: removeError }),
      }),
    },
    from: () => ({
      // evidencias e acoes: nenhuma ligação
      select: () => ({ eq: () => Object.assign(Promise.resolve({ data: [], error: null }), { returns: async () => ({ data: [], error: null }) }) }),
      insert: async (row: { texto: string }) => (calls.push(`insere ${row.texto}`), { error: insertError }),
      update: (row: { texto: string }) => ({ eq: () => ({ select: () => ({ single: async () => (calls.push(`atualiza ${row.texto}`), { error: null }) }) }) }),
      delete: () => ({ eq: async () => (calls.push('apaga linha'), { error: null }) }),
    }),
  },
}));

const { createObservation, deleteObservation, uploadPhoto } = await import('../observations');
const { fitWithin } = await import('../photo');

beforeEach(() => {
  calls.length = 0;
  insertError = removeError = uploadError = null;
});

const fields = { area: 'compras' as const, texto: 'novo', foto_caminho: null };
const saved = { id: '1', area: 'compras' as const, texto: 'x', criado_em: '', foto_caminho: 'a/b/c/f.jpg' };
const diagnostic = { id: 'diag', cliente_id: 'cli' } as Parameters<typeof uploadPhoto>[0];

describe('envio repetido', () => {
  it('atualiza quando a tentativa anterior já tinha sido gravada', async () => {
    insertError = { code: '23505' };
    await createObservation('1', 'd', fields);
    expect(calls).toEqual(['insere novo', 'atualiza novo']);
  });
  it('repassa os outros erros', async () => {
    insertError = { code: '42501' };
    await expect(createObservation('1', 'd', fields)).rejects.toMatchObject({ code: '42501' });
  });
  it('aceita a foto que já tinha chegado', async () => {
    uploadError = { statusCode: '409' };
    expect(await uploadPhoto(diagnostic, { id: 'f', blob: new Blob() })).toBe('conta/cli/diag/f.jpg');
    uploadError = { statusCode: '403' };
    await expect(uploadPhoto(diagnostic, { id: 'f', blob: new Blob() })).rejects.toBeTruthy();
  });
});

describe('exclusão', () => {
  it('apaga a foto antes da linha', async () => {
    await deleteObservation(saved);
    expect(calls).toEqual(['apaga foto a/b/c/f.jpg', 'apaga linha']);
  });
  it('mantém a linha se a foto não puder ser apagada', async () => {
    removeError = new Error('x');
    await expect(deleteObservation(saved)).rejects.toThrow();
    expect(calls).toEqual(['apaga foto a/b/c/f.jpg']);
  });
  it('sem foto, apaga só a linha', async () => {
    await deleteObservation({ ...saved, foto_caminho: null });
    expect(calls).toEqual(['apaga linha']);
  });
});

describe('tamanho da foto', () => {
  it('reduz pelo maior lado e nunca aumenta', () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3000, 4000)).toEqual({ width: 1200, height: 1600 });
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });
});
