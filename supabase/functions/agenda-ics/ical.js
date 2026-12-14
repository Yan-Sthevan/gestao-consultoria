// Gerado por npm run build:fn a partir de src/lib/ical.ts. Não edite.

// src/lib/dates.ts
var pad = (n) => String(n).padStart(2, "0");
var toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
var fromISO = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
var hoje = () => toISO(/* @__PURE__ */ new Date());
var addDays = (s, n) => {
  const d = fromISO(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
};
var addMonths = (s, n) => {
  const d = fromISO(s);
  const dia = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const ultimo = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(dia, ultimo));
  return toISO(d);
};
var weekday = (s) => fromISO(s).getDay();
var diffDays = (a, b) => Math.round((fromISO(b).getTime() - fromISO(a).getTime()) / 864e5);
var diasNoMes = (ano, mes0) => new Date(ano, mes0 + 1, 0).getDate();
var DIAS = ["domingo", "segunda", "ter\xE7a", "quarta", "quinta", "sexta", "s\xE1bado"];

// src/lib/catalog.ts
var cat = (id, nome, resumo, itens) => ({
  id,
  nome,
  resumo,
  itens: itens.map(([t]) => t),
  horas: Object.fromEntries(itens)
});
var CATALOGO_PADRAO = [
  cat("estrategia", "Estrat\xE9gia", "Para onde a empresa vai e o que deixar de fazer.", [
    ["Diagn\xF3stico da empresa", 16],
    ["An\xE1lise de mercado e concorr\xEAncia", 8],
    ["Miss\xE3o, vis\xE3o e valores", 4],
    ["An\xE1lise SWOT", 4],
    ["Planejamento estrat\xE9gico anual", 16],
    ["Metas e prioridades por trimestre", 8],
    ["Plano de a\xE7\xE3o com respons\xE1veis e prazos", 8],
    ["Portf\xF3lio de produtos e servi\xE7os", 8],
    ["Expans\xE3o de mercados e canais", 12],
    ["Viabilidade de novos investimentos", 12]
  ]),
  cat("financeiro", "Financeiro", "Saber onde a empresa ganha e perde dinheiro.", [
    ["DRE gerencial", 12],
    ["Fluxo de caixa", 12],
    ["Or\xE7amento anual", 16],
    ["Plano de contas gerencial", 8],
    ["Custos e ponto de equil\xEDbrio", 12],
    ["Margem por produto ou servi\xE7o", 12],
    ["Forma\xE7\xE3o de pre\xE7o", 12],
    ["Capital de giro e endividamento", 8],
    ["Contas a pagar e a receber", 8],
    ["Painel de indicadores financeiros", 12]
  ]),
  cat("pessoas", "Pessoas", "A pessoa certa no lugar certo, sabendo o que se espera dela.", [
    ["Organograma", 4],
    ["Cargos e descri\xE7\xF5es de fun\xE7\xE3o", 12],
    ["Plano de cargos e sal\xE1rios", 24],
    ["Recrutamento e sele\xE7\xE3o", 8],
    ["Onboarding de colaboradores", 8],
    ["Avalia\xE7\xE3o de desempenho", 16],
    ["Remunera\xE7\xE3o vari\xE1vel", 12],
    ["Plano de treinamento", 8],
    ["Pesquisa de clima", 8],
    ["Desenvolvimento de l\xEDderes", 16]
  ]),
  cat("comercial", "Comercial", "Vender mais com previsibilidade.", [
    ["Pol\xEDtica comercial", 8],
    ["Implanta\xE7\xE3o de CRM", 16],
    ["Defini\xE7\xE3o de margens", 8],
    ["Pol\xEDtica de descontos", 4],
    ["Comissionamento", 8],
    ["Metas por vendedor", 8],
    ["Funil de vendas e convers\xE3o", 8],
    ["Processo de vendas", 12],
    ["Roteiro de atendimento", 8],
    ["Carteira de clientes (curva ABC)", 6],
    ["P\xF3s-venda e recompra", 8],
    ["Rotina com a equipe de vendas", 12]
  ]),
  cat("marketing", "Marketing", "Ser lembrado e gerar contatos de forma constante.", [
    ["Posicionamento e p\xFAblico-alvo", 8],
    ["Identidade visual e da marca", 8],
    ["Site e presen\xE7a digital", 8],
    ["Redes sociais", 8],
    ["Gera\xE7\xE3o de leads", 12],
    ["Calend\xE1rio de campanhas", 6],
    ["Materiais de venda (cat\xE1logo, apresenta\xE7\xE3o)", 8],
    ["Indicadores de marketing", 6]
  ]),
  cat("operacoes", "Opera\xE7\xF5es", "A rotina funcionando sem depender do dono.", [
    ["Mapeamento de processos", 24],
    ["Procedimentos operacionais (POPs)", 16],
    ["Rotinas por setor", 12],
    ["Indicadores de produ\xE7\xE3o ou servi\xE7o", 12],
    ["Planejamento e controle da produ\xE7\xE3o (PCP)", 24],
    ["Qualidade e retrabalho", 12],
    ["Redu\xE7\xE3o de desperd\xEDcios", 12],
    ["Layout e fluxo produtivo", 12],
    ["Programa 5S", 16],
    ["Reuni\xE3o di\xE1ria com l\xEDderes", 8]
  ]),
  cat("compras", "Compras e estoque", "Comprar bem e ter o que precisa, sem dinheiro parado.", [
    ["Pol\xEDtica de compras", 8],
    ["Cadastro e avalia\xE7\xE3o de fornecedores", 8],
    ["Cota\xE7\xE3o e negocia\xE7\xE3o", 8],
    ["Gest\xE3o de estoque", 16],
    ["Estoque m\xEDnimo e ponto de pedido", 8],
    ["Invent\xE1rio e acuracidade", 12],
    ["Curva ABC de materiais", 6]
  ]),
  cat("tecnologia", "Tecnologia", "Menos trabalho repetitivo e informa\xE7\xE3o na hora.", [
    ["Mapeamento de automa\xE7\xF5es", 8],
    ["Escolha ou troca de ERP", 16],
    ["Integra\xE7\xE3o com ERP", 16],
    ["Aplicativo sob medida", 24],
    ["Painel de indicadores (BI)", 16],
    ["Relat\xF3rios autom\xE1ticos", 8],
    ["Checklists e formul\xE1rios digitais", 8],
    ["Intelig\xEAncia artificial no dia a dia", 8],
    ["Seguran\xE7a e backup de dados", 4]
  ]),
  cat("governanca", "Governan\xE7a", "Decis\xF5es claras entre s\xF3cios e uma empresa preparada para o futuro.", [
    ["Acordo de s\xF3cios", 12],
    ["Conselho consultivo", 12],
    ["Reuni\xE3o mensal de resultados", 12],
    ["Planejamento de sucess\xE3o", 16],
    ["Separa\xE7\xE3o entre pessoa f\xEDsica e empresa", 8],
    ["Calend\xE1rio de obriga\xE7\xF5es e prazos", 4]
  ])
];
var MODALIDADE_LABEL = {
  presencial: "Presencial",
  online: "Online",
  hibrido: "H\xEDbrido"
};

// src/lib/horas.ts
var SEMANAS_POR_MES = 4;
var ENCONTROS_POR_MES = {
  duas: 2 * SEMANAS_POR_MES,
  semanal: SEMANAS_POR_MES,
  quinzenal: SEMANAS_POR_MES / 2,
  mensal: 1
};
var encontrosNoContrato = (frequencia, meses) => Math.max(1, Math.round(ENCONTROS_POR_MES[frequencia] * (meses || 1)));

// src/lib/schedule.ts
function nthWeekday(ano, mes0, dia, n) {
  if (n >= 5) {
    const d2 = new Date(ano, mes0, diasNoMes(ano, mes0));
    while (d2.getDay() !== dia) d2.setDate(d2.getDate() - 1);
    return toISO(d2);
  }
  const d = new Date(ano, mes0, 1);
  while (d.getDay() !== dia) d.setDate(d.getDate() + 1);
  d.setDate(d.getDate() + (n - 1) * 7);
  return toISO(d);
}
function ocorrencias(c, de, ate) {
  if (!c.inicio) return [];
  const ini = c.inicio > de ? c.inicio : de;
  let fim = c.fim && c.fim < ate ? c.fim : ate;
  if (c.status === "pausada") {
    const ontem = addDays(hoje(), -1);
    if (ontem < fim) fim = ontem;
  }
  if (c.status === "concluida" && !c.fim) return [];
  if (ini > fim) return [];
  if (c.frequencia === "duas") {
    const datas = [...ocorrencias({ ...c, frequencia: "semanal" }, de, ate), ...ocorrencias({ ...c, frequencia: "semanal", diaSemana: c.diaSemana2 }, de, ate)];
    return [...new Set(datas)].sort();
  }
  const out = [];
  if (c.frequencia === "mensal") {
    const d2 = fromISO(ini);
    let ano = d2.getFullYear();
    let mes = d2.getMonth();
    for (let i = 0; i < 240; i++) {
      const data = nthWeekday(ano, mes, c.diaSemana, c.semanaDoMes);
      if (data > fim) break;
      if (data >= ini) out.push(data);
      mes++;
      if (mes > 11) {
        mes = 0;
        ano++;
      }
    }
    return out;
  }
  const passo = c.frequencia === "semanal" ? 7 : 14;
  let primeira = c.inicio;
  while (weekday(primeira) !== c.diaSemana) primeira = addDays(primeira, 1);
  let d = primeira;
  if (d < ini) d = addDays(d, Math.ceil(diffDays(d, ini) / passo) * passo);
  while (d <= fim) {
    out.push(d);
    d = addDays(d, passo);
  }
  return out;
}
var totalEncontros = (c) => encontrosNoContrato(c.frequencia, c.meses);
function datasDoContrato(c) {
  if (!c.inicio) return [];
  const base = { ...c, status: "andamento", fim: "" };
  return ocorrencias(base, c.inicio, addMonths(c.inicio, (c.meses || 1) + 3)).slice(0, totalEncontros(c));
}
var fimDoContrato = (c) => datasDoContrato(c).at(-1) ?? (c.inicio ? addMonths(c.inicio, c.meses || 1) : "");
var fimEmVigor = (c) => c.status === "concluida" && c.fim ? c.fim : c.meses && c.inicio ? fimDoContrato(c) : c.fim;
function textoFrequencia(c) {
  const dia = DIAS[c.diaSemana];
  const masc = c.diaSemana === 0 || c.diaSemana === 6;
  const hora = c.horario ? ` \xB7 ${c.horario}` : "";
  if (c.frequencia === "duas") {
    const [a, b] = [c.diaSemana, c.diaSemana2].sort((x, y) => (x + 6) % 7 - (y + 6) % 7);
    return a === b ? `${masc ? "Todo" : "Toda"} ${dia}${hora}` : `${a === 0 || a === 6 ? "Todo" : "Toda"} ${DIAS[a]} e ${DIAS[b]}${hora}`;
  }
  if (c.frequencia === "semanal") return `${masc ? "Todo" : "Toda"} ${dia}${hora}`;
  if (c.frequencia === "quinzenal") return `${dia[0].toUpperCase() + dia.slice(1)}, a cada 15 dias${hora}`;
  const ord = c.semanaDoMes >= 5 ? masc ? "\xDAltimo" : "\xDAltima" : `${c.semanaDoMes}${masc ? "\xBA" : "\xAA"}`;
  return `${ord} ${dia} do m\xEAs${hora}`;
}
function horasNoDia(c, data) {
  const segundo = c.frequencia === "duas" && c.diaSemana2 !== c.diaSemana && !!data && weekday(data) === c.diaSemana2;
  return segundo ? c.duracaoH2 ?? c.duracaoH : c.duracaoH;
}
function textoHoras(c) {
  if (c.frequencia !== "duas" || c.diaSemana === c.diaSemana2 || (c.duracaoH2 ?? c.duracaoH) === c.duracaoH) return `${c.duracaoH}h cada`;
  return `${c.duracaoH}h ${c.diaSemana === 0 || c.diaSemana === 6 ? "no" : "na"} ${DIAS[c.diaSemana]} e ${c.duracaoH2}h ${c.diaSemana2 === 0 || c.diaSemana2 === 6 ? "no" : "na"} ${DIAS[c.diaSemana2]}`;
}

// src/lib/ical.ts
var TZ = "America/Sao_Paulo";
var DOMINIO = "yb-gestao";
var DIA_ICS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
var VTIMEZONE = [
  "BEGIN:VTIMEZONE",
  `TZID:${TZ}`,
  "BEGIN:STANDARD",
  "DTSTART:19700101T000000",
  "TZOFFSETFROM:-0300",
  "TZOFFSETTO:-0300",
  "TZNAME:-03",
  "END:STANDARD",
  "END:VTIMEZONE"
];
var texto = (s) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
function dobrar(linha) {
  const enc = new TextEncoder();
  if (enc.encode(linha).length <= 75) return linha;
  const partes = [];
  let atual = "";
  let bytes = 0;
  for (const ch of linha) {
    const b = enc.encode(ch).length;
    const limite = partes.length ? 74 : 75;
    if (bytes + b > limite) {
      partes.push(atual);
      atual = "";
      bytes = 0;
    }
    atual += ch;
    bytes += b;
  }
  partes.push(atual);
  return partes.join("\r\n ");
}
var local = (data, hora) => `${data.replace(/-/g, "")}T${(hora || "09:00").replace(":", "")}00`;
function fimLocal(data, hora, horas) {
  const [h, m] = (hora || "09:00").split(":").map(Number);
  const d = fromISO(data);
  d.setHours(h, m + Math.round((horas || 1) * 60), 0, 0);
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
}
var agoraUTC = () => (/* @__PURE__ */ new Date()).toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
var ateUTC = (data) => `${addDays(data, 1).replace(/-/g, "")}T025959Z`;
function regra(c, ultimo) {
  const dia = DIA_ICS[c.diaSemana];
  let r = c.frequencia === "duas" ? `FREQ=WEEKLY;BYDAY=${[.../* @__PURE__ */ new Set([dia, DIA_ICS[c.diaSemana2]])].join(",")}` : c.frequencia === "semanal" ? `FREQ=WEEKLY;BYDAY=${dia}` : c.frequencia === "quinzenal" ? `FREQ=WEEKLY;INTERVAL=2;BYDAY=${dia}` : `FREQ=MONTHLY;BYDAY=${c.semanaDoMes >= 5 ? -1 : c.semanaDoMes}${dia}`;
  if (ultimo) r += `;UNTIL=${ateUTC(ultimo)}`;
  return r;
}
function ultimoDia(c) {
  if (c.status === "pausada") {
    const ontem = addDays(hoje(), -1);
    return c.fim && c.fim < ontem ? c.fim : ontem;
  }
  return c.fim;
}
function gerarICS(db, consultoriaId) {
  const stamp = agoraUTC();
  const L = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//${db.config.nome}//YB Gest\xE3o//PT-BR`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${texto(`Consultorias \xB7 ${db.config.nome}`)}`,
    `X-WR-TIMEZONE:${TZ}`,
    ...VTIMEZONE
  ];
  const lista = db.consultorias.filter((c) => !consultoriaId || c.id === consultoriaId);
  for (const gravada of lista) {
    const orig = { ...gravada, fim: fimEmVigor(gravada) };
    const h2 = orig.duracaoH2 ?? orig.duracaoH;
    const dividir = orig.frequencia === "duas" && orig.diaSemana !== orig.diaSemana2 && h2 !== orig.duracaoH;
    const series = dividir ? [
      { c: { ...orig, frequencia: "semanal" }, sufixo: "", extras: true },
      { c: { ...orig, frequencia: "semanal", diaSemana: orig.diaSemana2, duracaoH: h2 }, sufixo: "-2", extras: false }
    ] : [{ c: orig, sufixo: "", extras: true }];
    for (const { c, sufixo, extras } of series) {
      const cli = db.clientes.find((x) => x.id === c.clienteId);
      const resumo = `${cli?.nome ?? "Cliente"} \xB7 ${c.titulo}`;
      const lugar = c.modalidade === "online" ? "Online" : cli?.cidade ?? "";
      const base = [c.titulo, `${MODALIDADE_LABEL[c.modalidade]} \xB7 ${textoHoras(orig)}`, textoFrequencia(orig)].join("\n");
      const uid = `consultoria-${c.id}${sufixo}@${DOMINIO}`;
      const encontros = db.encontros.filter(
        (e) => e.consultoriaId === c.id && (dividir ? e.origem ? weekday(e.origem) === c.diaSemana : extras : true)
      );
      const ultimo = ultimoDia(c);
      const semSerie = c.status === "concluida" && !c.fim || ultimo && ultimo < c.inicio;
      const janela = c.frequencia === "mensal" ? addMonths(c.inicio, 2) : addDays(c.inicio, 21);
      const primeira = semSerie ? "" : ocorrencias({ ...c, status: "andamento", fim: ultimo }, c.inicio, janela)[0] ?? "";
      const validas = new Set(primeira ? ocorrencias({ ...c, status: "andamento", fim: ultimo }, c.inicio, ultimo || addMonths(hoje(), 60)) : []);
      const evento = (props) => L.push("BEGIN:VEVENT", ...props, "END:VEVENT");
      const comum = (data, hora, desc, horas = c.duracaoH) => [
        `DTSTAMP:${stamp}`,
        `DTSTART;TZID=${TZ}:${local(data, hora)}`,
        `DTEND;TZID=${TZ}:${fimLocal(data, hora, horas)}`,
        `SUMMARY:${texto(resumo)}`,
        ...lugar ? [`LOCATION:${texto(lugar)}`] : [],
        `DESCRIPTION:${texto(desc)}`,
        "CATEGORIES:Consultoria",
        "TRANSP:OPAQUE"
      ];
      const descEncontro = (e) => [
        base,
        e.status === "realizado" ? "\nRealizado" : e.status === "cancelado" ? `
Cancelado${e.motivo ? `: ${e.motivo}` : ""}` : "",
        e.pauta && `
Pauta: ${e.pauta}`,
        e.notas && `
${e.status === "realizado" ? "Resumo do dia" : "Anota\xE7\xF5es"}: ${e.notas}`,
        e.proximosPassos && `
Pr\xF3ximos passos: ${e.proximosPassos}`
      ].filter(Boolean).join("\n");
      if (primeira) {
        const exdates = encontros.filter((e) => e.origem && validas.has(e.origem) && e.status === "cancelado").map((e) => local(e.origem, c.horario));
        evento([
          `UID:${uid}`,
          ...comum(primeira, c.horario, base),
          `RRULE:${regra(c, ultimo)}`,
          ...exdates.length ? [`EXDATE;TZID=${TZ}:${exdates.join(",")}`] : []
        ]);
      }
      for (const e of encontros) {
        const daSerie = primeira && e.origem && validas.has(e.origem);
        if (daSerie && e.status === "cancelado") continue;
        if (!daSerie && e.status === "cancelado") continue;
        if (daSerie) {
          evento([`UID:${uid}`, `RECURRENCE-ID;TZID=${TZ}:${local(e.origem, c.horario)}`, ...comum(e.data, e.horario || c.horario, descEncontro(e))]);
        } else {
          evento([`UID:encontro-${e.id}@${DOMINIO}`, ...comum(e.data, e.horario || c.horario, descEncontro(e), horasNoDia(orig, e.origem || e.data))]);
        }
      }
    }
  }
  L.push("END:VCALENDAR");
  return L.map(dobrar).join("\r\n") + "\r\n";
}
export {
  gerarICS
};
