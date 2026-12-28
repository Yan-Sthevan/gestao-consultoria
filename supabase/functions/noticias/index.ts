// Notícias para a versão leve do caderno (/caderno/kindle/#/noticias).
// O navegador não consegue ler os feeds direto (CORS); esta função lê e devolve em JSON.
// Só responde a quem está logado: o conteúdo é dos jornais, para leitura pessoal, e não deve ficar público.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { juntar, lerFeed, lerPagina, type Pagina, podeAbrir } from './rss.ts';

// Para acrescentar um jornal, basta incluir o RSS dele aqui. A página agrupa por tema, nesta ordem.
// pagina: para os que mandam só o resumo no RSS e têm o texto aberto no site; é lido quando a notícia é aberta.
const JORNAIS: { id: string; nome: string; tema: string; feeds: string[]; ignorar?: RegExp; pagina?: Pagina }[] = [
  {
    id: 'bbc-brasil',
    nome: 'BBC News Brasil',
    tema: 'Atualidades',
    feeds: ['https://feeds.bbci.co.uk/portuguese/rss.xml'],
    pagina: { endereco: 'https://www.bbc.com/portuguese/', inicio: '<main', blocos: /Paragraph_paragraph|subheading|BulletedList_/ },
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
    pagina: { endereco: 'https://gkpb.com.br/', inicio: 'brxe-post-content', blocos: /wp-block-(?:paragraph|heading|list|quote)/ },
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

async function texto(link: string) {
  const pagina = JORNAIS.find((j) => j.pagina && podeAbrir(link, j.pagina))?.pagina;
  if (!pagina) return json({ message: 'Este jornal não tem o texto aberto.' }, 400);
  try {
    const r = await fetch(link, { signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error(`${r.status}`);
    return json({ html: lerPagina(await r.text(), pagina, link) });
  } catch (e) {
    console.error(link, e);
    return json({ message: 'O site do jornal não respondeu.' }, 502);
  }
}

async function montar() {
  return await Promise.all(
    JORNAIS.map(async ({ id, nome, tema, feeds, ignorar, pagina }) => {
      const lidos = await Promise.allSettled(feeds.map(buscar));
      for (const l of lidos) if (l.status === 'rejected') console.error(id, l.reason);
      const listas = lidos.flatMap((l) => (l.status === 'fulfilled' ? [l.value.filter((n) => !ignorar?.test(n.titulo))] : []));
      return { id, nome, tema, falhou: listas.length === 0, abre: !!pagina, noticias: juntar(listas, POR_JORNAL) };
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

  // ?texto=<link>: o texto de uma notícia
  const link = new URL(req.url).searchParams.get('texto');
  if (link) return await texto(link);

  if (!guardado || Date.now() - guardado.em > 10 * 60000) {
    const jornais = await montar();
    if (jornais.some((j) => j.falhou)) return json({ em: Date.now(), jornais });
    guardado = { em: Date.now(), jornais };
  }
  return json(guardado);
});
