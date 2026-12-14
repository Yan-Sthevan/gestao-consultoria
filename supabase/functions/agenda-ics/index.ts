// Agenda por assinatura (iCal). O Google Agenda, o Apple Calendário e o Outlook
// buscam este endereço de tempos em tempos: .../functions/v1/agenda-ics?t=TOKEN
// O token é secreto e fica na tabela agenda_token; sem ele, nada é devolvido.
// gerarICS vem de src/lib/ical.ts, empacotado em ical.js por `npm run build:fn`.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { gerarICS } from './ical.js';

const COLECOES = ['clientes', 'consultorias', 'encontros'] as const;

Deno.serve(async (req) => {
  const token = new URL(req.url).searchParams.get('t') ?? '';
  if (!/^[a-f0-9]{48,}$/.test(token)) return new Response('Link de agenda inválido.', { status: 404 });

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });
  const { data: dono, error } = await sb.from('agenda_token').select('user_id').eq('token', token).maybeSingle();
  if (error) return new Response('Erro ao ler a agenda.', { status: 500 });
  if (!dono) return new Response('Link de agenda inválido ou trocado.', { status: 404 });

  const [cfg, ...cols] = await Promise.all([
    sb.from('configuracao').select('data').eq('user_id', dono.user_id).maybeSingle(),
    ...COLECOES.map((c) => sb.from(c).select('data').eq('user_id', dono.user_id)),
  ]);
  if (cfg.error || cols.some((r) => r.error)) return new Response('Erro ao ler a agenda.', { status: 500 });

  const config = cfg.data?.data?.config ?? { nome: 'Consultorias', catalogo: {} };
  const db = {
    versao: 1,
    exemplo: false,
    config,
    clientes: cols[0].data!.map((r) => r.data),
    consultorias: cols[1].data!.map((r) => ({ linkKpi: '', ...r.data })),
    encontros: cols[2].data!.map((r) => r.data),
    pagamentos: [],
    orcamentos: [],
  };

  return new Response(gerarICS(db), {
    headers: {
      'content-type': 'text/calendar; charset=utf-8',
      'content-disposition': 'inline; filename="consultorias.ics"',
      'cache-control': 'private, max-age=300',
    },
  });
});
