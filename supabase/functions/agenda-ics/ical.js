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
function textoFrequencia(c) {
  const dia = DIAS[c.diaSemana];
  const masc = c.diaSemana === 0 || c.diaSemana === 6;
  const hora = c.horario ? ` \xB7 ${c.horario}` : "";
  if (c.frequencia === "semanal") return `${masc ? "Todo" : "Toda"} ${dia}${hora}`;
  if (c.frequencia === "quinzenal") return `${dia[0].toUpperCase() + dia.slice(1)}, a cada 15 dias${hora}`;
  const ord = c.semanaDoMes >= 5 ? masc ? "\xDAltimo" : "\xDAltima" : `${c.semanaDoMes}${masc ? "\xBA" : "\xAA"}`;
  return `${ord} ${dia} do m\xEAs${hora}`;
}

// src/lib/catalog.ts
var MODALIDADE_LABEL = {
  presencial: "Presencial",
  online: "Online",
  hibrido: "H\xEDbrido"
};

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
  let r = c.frequencia === "semanal" ? `FREQ=WEEKLY;BYDAY=${dia}` : c.frequencia === "quinzenal" ? `FREQ=WEEKLY;INTERVAL=2;BYDAY=${dia}` : `FREQ=MONTHLY;BYDAY=${c.semanaDoMes >= 5 ? -1 : c.semanaDoMes}${dia}`;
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
  for (const c of lista) {
    const cli = db.clientes.find((x) => x.id === c.clienteId);
    const resumo = `${cli?.nome ?? "Cliente"} \xB7 ${c.titulo}`;
    const lugar = c.modalidade === "online" ? "Online" : cli?.cidade ?? "";
    const base = [c.titulo, `${MODALIDADE_LABEL[c.modalidade]} \xB7 ${c.duracaoH}h`, textoFrequencia(c)].join("\n");
    const uid = `consultoria-${c.id}@${DOMINIO}`;
    const encontros = db.encontros.filter((e) => e.consultoriaId === c.id);
    const ultimo = ultimoDia(c);
    const semSerie = c.status === "concluida" && !c.fim || ultimo && ultimo < c.inicio;
    const janela = c.frequencia === "mensal" ? addMonths(c.inicio, 2) : addDays(c.inicio, 21);
    const primeira = semSerie ? "" : ocorrencias({ ...c, status: "andamento", fim: ultimo }, c.inicio, janela)[0] ?? "";
    const validas = new Set(primeira ? ocorrencias({ ...c, status: "andamento", fim: ultimo }, c.inicio, ultimo || addMonths(hoje(), 60)) : []);
    const evento = (props) => L.push("BEGIN:VEVENT", ...props, "END:VEVENT");
    const comum = (data, hora, desc) => [
      `DTSTAMP:${stamp}`,
      `DTSTART;TZID=${TZ}:${local(data, hora)}`,
      `DTEND;TZID=${TZ}:${fimLocal(data, hora, c.duracaoH)}`,
      `SUMMARY:${texto(resumo)}`,
      ...lugar ? [`LOCATION:${texto(lugar)}`] : [],
      `DESCRIPTION:${texto(desc)}`,
      "CATEGORIES:Consultoria",
      "TRANSP:OPAQUE"
    ];
    const descEncontro = (e) => [
      base,
      e.status === "realizado" ? "\nRealizado" : "",
      e.pauta && `
Pauta: ${e.pauta}`,
      e.notas && `
Anota\xE7\xF5es: ${e.notas}`,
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
        evento([`UID:encontro-${e.id}@${DOMINIO}`, ...comum(e.data, e.horario || c.horario, descEncontro(e))]);
      }
    }
  }
  L.push("END:VCALENDAR");
  return L.map(dobrar).join("\r\n") + "\r\n";
}
export {
  gerarICS
};
