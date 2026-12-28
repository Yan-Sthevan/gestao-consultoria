// Notícias para a versão leve do caderno (/caderno/kindle/#/noticias).
// O navegador não consegue ler os feeds direto (CORS); esta função lê e devolve em JSON.
// Só responde a quem está logado: o conteúdo é dos jornais, para leitura pessoal, e não deve ficar público.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { juntar, lerFeed } from './rss.ts';

// Para acrescentar um jornal, basta incluir o RSS dele aqui. A página agrupa por tema, nesta ordem.
const JORNAIS: { id: string; nome: string; tema: string; feeds: string[]; ignorar?: RegExp }[] = [
  {
    id: 'bbc-brasil',
    nome: 'BBC News Brasil',
    tema: 'Atualidades',
    feeds: ['https://feeds.bbci.co.uk/portuguese/rss.xml'],
  },
  {
    id: 'brazil-journal',
    nome: 'Brazil Journal',
    tema: 'Negócios',
    feeds: ['https://braziljournal.com/feed/'],
  },
  {
    id: 'pegn',
    nome: 'Pequenas Empresas & Grandes Negócios',
    tema: 'Negócios',
    feeds: ['https://pox.globo.com/rss/pegn/'],
  },
  {
    id: 'financial-times',
    nome: 'Financial Times',
    tema: 'Negócios',
    feeds: ['https://www.ft.com/rss/home', 'https://www.ft.com/companies?format=rss'],
  },
  {
    id: 'infomoney',
    nome: 'InfoMoney',
    tema: 'Finanças',
    feeds: ['https://www.infomoney.com.br/feed/', 'https://www.infomoney.com.br/feed/?paged=2'],
  },
  {
    id: 'investnews',
    nome: 'InvestNews',
    tema: 'Finanças',
    feeds: ['https://investnews.com.br/feed/'],
  },
  {
    // O site bloqueia leitura automática: aqui vêm só as manchetes, pelo RSS do Google Notícias.
    id: 'meio-e-mensagem',
    nome: 'Meio & Mensagem',
    tema: 'Marketing',
    feeds: ['https://news.google.com/rss/search?q=site:meioemensagem.com.br+when:14d&hl=pt-BR&gl=BR&ceid=BR:pt-419'],
    ignorar: /^jurado /, // páginas de perfil de jurados de prêmios, não são notícia
  },
  {
    id: 'gkpb',
    nome: 'GKPB',
    tema: 'Marketing',
    feeds: ['https://gkpb.com.br/feed/'],
  },
];
const POR_JORNAL = 15;

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, apikey, content-type',
  'access-control-allow-methods': 'GET, OPTIONS',
};

const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), {
    status,
    headers: { ...CORS, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-store' },
  });

async function buscar(url: string) {
  const r = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return lerFeed(await r.text());
}

async function montar() {
  return await Promise.all(
    JORNAIS.map(async ({ id, nome, tema, feeds, ignorar }) => {
      const lidos = await Promise.allSettled(feeds.map(buscar));
      for (const l of lidos) if (l.status === 'rejected') console.error(id, l.reason);
      const listas = lidos.flatMap((l) => (l.status === 'fulfilled' ? [l.value.filter((n) => !ignorar?.test(n.titulo))] : []));
      return { id, nome, tema, falhou: listas.length === 0, noticias: juntar(listas, POR_JORNAL) };
    }),
  );
}

// Guarda por 10 minutos enquanto a função está acordada, para não pedir aos jornais a cada toque.
let guardado: { em: number; jornais: Awaited<ReturnType<typeof montar>> } | null = null;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });

  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data.user) return json({ message: 'Entre de novo.' }, 401);

  if (!guardado || Date.now() - guardado.em > 10 * 60000) {
    const jornais = await montar();
    if (jornais.some((j) => j.falhou)) return json({ em: Date.now(), jornais });
    guardado = { em: Date.now(), jornais };
  }
  return json(guardado);
});
