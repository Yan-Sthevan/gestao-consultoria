import { beforeEach, describe, expect, it, vi } from 'vitest';

/* Bucket simulado: pasta do cliente com subpastas de diagnósticos. */
let files: string[] = [];
let stuck = '';
let rowError: { code: string } | null = null;
const calls: string[] = [];

vi.mock('../supabase', () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: { user: { id: 'conta' } } } }) },
    storage: {
      from: () => ({
        list: async (path: string, { limit }: { limit: number }) => {
          const names = new Set(files.filter((f) => f.startsWith(`${path}/`)).map((f) => f.slice(path.length + 1).split('/')[0]));
          return { data: [...names].slice(0, limit).map((name) => ({ name })), error: null };
        },
        remove: async (paths: string[]) => {
          calls.push(`fotos ${paths.length}`);
          files = files.filter((f) => f === stuck || !paths.includes(f));
          return { error: null };
        },
      }),
    },
    from: (table: string) => ({ delete: () => ({ eq: async (column: string, value: string) => (calls.push(`${table} ${column}=${value}`), { error: rowError }) }) }),
  },
}));

const { countClientData, deleteClientData } = await import('../clientData');
const { exportFileName, exportHtml } = await import('../exportHtml');
const { nextActions, topFindings } = await import('../findings');

beforeEach(() => {
  files = ['conta/c1/d1/a.jpg', 'conta/c1/d1/b.jpg', 'conta/c1/d2/c.jpg', 'conta/c2/d3/outro.jpg'];
  stuck = '';
  rowError = null;
  calls.length = 0;
});

describe('excluir dados de um cliente', () => {
  it('apaga as fotos antes dos registros, só deste cliente', async () => {
    await deleteClientData('c1');
    expect(calls).toEqual(['fotos 2', 'fotos 1', 'diagnosticos cliente_id=c1']);
    expect(files).toEqual(['conta/c2/d3/outro.jpg']);
  });
  it('mantém os registros se uma foto não sair, e pode ser repetida', async () => {
    stuck = 'conta/c1/d1/b.jpg';
    await expect(deleteClientData('c1')).rejects.toMatchObject({ message: 'Algumas fotos não puderam ser apagadas. Tente de novo.' });
    expect(calls.some((c) => c.startsWith('diagnosticos'))).toBe(false);
    stuck = '';
    await deleteClientData('c1');
    expect(files).toEqual(['conta/c2/d3/outro.jpg']);
  });
  it('apaga pastas com mais fotos do que cabem em uma consulta', async () => {
    files = Array.from({ length: 1500 }, (_, i) => `conta/c1/d1/${i}.jpg`);
    await deleteClientData('c1');
    expect(files).toEqual([]);
  });
  it('repassa a falha do banco', async () => {
    rowError = { code: '500' };
    await expect(deleteClientData('c1')).rejects.toEqual(rowError);
  });
});

const action = (id: string, prazo: string | null, situacao = 'a_fazer') => ({ id, achado_id: 'f' as string | null, resposta_id: null as string | null, observacao_id: null, observacoes: null, o_que: `Ação ${id}`, por_que: 'x', responsavel: null, prazo, situacao, criado_em: id });
const finding = (id: string, impacto: number, situacao = 'aberto', acoes: unknown[] = []) => ({ id, titulo: `Problema ${id}`, area: 'compras', causa: null, custo_mensal: 1500, impacto, esforco: 1, situacao, criado_em: id, evidencias: [], causas_possiveis: [{ id: 'k', categoria: 'metodo', texto: 'Sem <i>contagem</i>' }], acoes });

describe('visão geral', () => {
  it('mostra os 3 problemas de maior impacto, sem os resolvidos', () => {
    const list = [finding('a', 2), finding('b', 5, 'resolvido'), finding('c', 4), finding('d', 1), finding('e', 3)] as never;
    expect(topFindings(list).map((f) => f.id)).toEqual(['c', 'e', 'a']);
  });
  it('mostra 5 ações abertas, as atrasadas primeiro e as sem prazo por último', () => {
    const list = [
      ...[action('1', null), action('2', '2026-05-01'), action('3', '2020-01-01', 'concluida'), action('4', '2020-02-01')],
      ...[action('5', '2026-04-01'), action('6', '2026-06-01'), action('7', '2026-07-01')],
    ] as never;
    expect(nextActions(list).map((a) => a.id)).toEqual(['4', '5', '2', '6', '7']);
  });
});

describe('exportação', () => {
  const data = {
    clientId: 'c1',
    clientName: 'Padaria <b>&"Pão"',
    diagnostics: [
      {
        diagnostic: { tipo: 'inicial', data: '2026-12-27', situacao: 'concluido', peso_consultor: 0.1 },
        measurements: [
          { nome: 'Inicial', data: '2026-12-27', situacao: 'concluida', peso_consultor: 0.1, notas_consultor: [{ area: 'compras', nota: 10 }], respostas: [{ id: 'q', area: 'compras', texto: 'Conta o estoque?', resposta: 'parcial' }] },
        ],
        observations: [
          { area: 'compras', texto: '<script>alert(1)</script>', criado_em: '2026-12-27T12:00:00Z', foto_caminho: 'ok.jpg' },
          { area: 'compras', texto: 'Sem a foto', criado_em: '2026-12-27T12:00:00Z', foto_caminho: 'falhou.jpg' },
        ],
        findings: [finding('a', 5, 'aberto', [{ ...action('1', '2026-05-01'), causa_id: 'k' }])],
        actions: [action('1', '2026-05-01'), { ...action('2', null), achado_id: null, resposta_id: 'q' }],
      },
    ],
  } as never;
  const html = exportHtml(data, { 'ok.jpg': 'data:image/jpeg;base64,AAAA' });

  it('nunca transforma texto digitado em código', () => {
    expect(html).not.toMatch(/<script|<b>/);
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('Padaria &lt;b&gt;&amp;&quot;Pão&quot;');
  });
  it('traz notas, respostas, fotos, problemas e ações, e acusa a foto que faltou', () => {
    for (const text of ['5,5 (Em desenvolvimento)', 'Conta o estoque?', 'Parcial', 'src="data:image/jpeg;base64,AAAA"', 'Foto não incluída', 'Problema a', 'Ação 1', '01/05/2026']) expect(html).toContain(text);
  });
  it('traz as ações sem problema, com a origem, uma única vez', () => {
    expect(html).toContain('Origem: Radar: Parcial. Conta o estoque?');
    expect(html.split('Ação 1').length).toBe(2);
  });
  it('traz as causas possíveis com a categoria', () => expect(html).toContain('Método: <span class="t">Sem &lt;i&gt;contagem&lt;/i&gt;</span>'));
  it('traz a causa da ação e omite a causa principal vazia', () => {
    expect(html).toContain('<p class="t m">Causa: Sem &lt;i&gt;contagem&lt;/i&gt;</p>');
    expect(html).not.toContain('Causa principal');
  });
  it('dá nome seguro ao arquivo', () => {
    expect(exportFileName('Padaria São João / Matriz', '2026-12-27')).toBe('diagnostico-padaria-sao-joao-matriz-2026-12-27.html');
    expect(exportFileName('***', '2026-12-27')).toBe('diagnostico-cliente-2026-12-27.html');
  });
  it('conta o que será apagado', () => {
    expect(countClientData(data)).toEqual({ diagnostics: 1, observations: 2, photos: 2, findings: 1, actions: 2 });
  });
});
