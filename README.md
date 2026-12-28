# YB Gestão

App de gestão da consultoria **Yan Begnini · Estratégia e Gestão**.

O visual junta a estrutura dos apps V3 (menu lateral, neutros pedra, cartões finos) com a identidade de [yan.pro.br](https://yan.pro.br): **DM Serif Display** nos títulos e números, **Inter** no texto, preto `#0B0B0B`, papel `#F2F2F2` e cobre `#B5643C`.

## O que tem

| Página | O que faz |
| --- | --- |
| **Painel** | Encontros da semana, encontros que passaram sem registro, andamento do escopo de cada cliente, orçamentos aguardando resposta e mensalidades do mês. |
| **Consultorias** | Calendário mensal gerado pela frequência de cada consultoria (2× por semana, semanal, quinzenal ou mensal, ex.: "1ª quarta do mês"). Clique num encontro para marcar como realizado, cancelar, remarcar e registrar pauta, anotações e próximos passos. Cada consultoria tem a duração do contrato em meses (vem do orçamento): o número de encontros e o término são calculados a partir do início, e mudar o início reprograma os encontros previstos. |
| **Consultoria (detalhe)** | Escopo fechado em checklist por categoria (com sugestões do catálogo ao adicionar um entregável), com percentual entregue; próximos encontros e histórico com as anotações; formato e valores; botão para o app de indicadores e plano de ação liberado para a empresa. |
| **Clientes** | Base de clientes com vários contatos por empresa (atalho para WhatsApp e e-mail), situação (ativo, prospect, inativo), consultorias e orçamentos de cada um. |
| **Orçamentos** | Editor com prévia ao vivo. O escopo sai do catálogo de categorias (Estratégia, Financeiro, Pessoas, Comercial, Marketing, Operações, Compras e estoque, Tecnologia, Governança): você marca a categoria e escolhe item por item (ou "Marcar todos"), e ainda pode digitar itens só daquele cliente. Um quadro **Horas estimadas** (só no editor, nunca no orçamento impresso) soma as horas dos itens (a lista do escopo já mostra cada item com o fator do porte do cliente) e sugere formatos por prazo: você escolhe em quanto tempo (2 a 12 meses) e vê as combinações que cobrem as horas com menos sobra, como "1 dia inteiro + 1 meio período por semana" (6h + 3h; os turnos são de 3h e 6h), "2 meios períodos por semana" ou "1 dia inteiro a cada 15 dias", com um botão para usar a sugestão. No 2× por semana cada dia pode ter a sua duração. Com o valor da hora (e, se quiser, do meio período e da diária) em Configurações, cada sugestão mostra o preço por mês e no total, e o quadro Investimento sugere o valor para o formato atual, calculado pelas horas de encontro contratadas. Os valores em reais aparecem no formato 1.000,00. Imprime em A4 no padrão do site (capa preta, títulos em serifa com destaque cobre, rodapé "Vamos começar?"). Aprovado, vira consultoria com escopo, frequência e valor. |
| **Assinar na agenda** | Link iCal pessoal para o Google Agenda, Apple Calendário ou Outlook. Cada consultoria vira um evento recorrente, com cancelamentos, remarcações e anotações, e a agenda se atualiza sozinha. |
| **Financeiro** | Mensalidades geradas pelo valor de cada consultoria, com vencimento, atrasos (do mês e de todos os meses) e os últimos seis meses. A baixa registra a data em que o dinheiro entrou, o valor recebido e uma anotação, e pode ser corrigida ou desfeita depois. No celular, a tabela vira lista. |
| **Caderno** (`/caderno`) | Página própria em [gestao.yan.pro.br/caderno](https://gestao.yan.pro.br/caderno): um menu com os cadernos, e cada caderno com quantas folhas quiser. A folha é um editor de texto simples, como um Word enxuto: título, texto, títulos e subtítulos, negrito, itálico, sublinhado, listas, citação e link. Salva sozinho enquanto você escreve (mesma nuvem e mesmo login da gestão), colar do Word ou de sites traz só a formatação básica, e a folha imprime ou vira PDF. No celular, o menu vira a primeira tela. |
| **Central da consultoria** (`/consultoria`) | Página própria em [gestao.yan.pro.br/consultoria](https://gestao.yan.pro.br/consultoria); o endereço antigo, `/diagnostico`, leva para ela. A primeira etapa é o diagnóstico: empresas com a evolução das notas, Radar de Maturidade, com 60 perguntas em 9 áreas, notas e gráfico, observações com foto, problemas, plano de ação, visão geral e análises em gráficos (com Ishikawa), com PDF. Exporta e exclui os dados de um cliente. Usa a mesma sessão da gestão e não carrega orçamentos nem valores. Regras em `src/diagnostico/CLAUDE.md`; decisões e banco em `docs/diagnostico/`. |
| **Caderno no Kindle** (`/caderno/kindle/`) | Versão leve para o navegador do Kindle Paperwhite: preto no branco, letras e botões grandes, sem animação, sem bibliotecas (JavaScript antigo, ES5). Mesmo login e mesmos cadernos da versão completa. Se o teclado do Kindle não abrir no editor com formatação, o **modo só texto** edita a folha numa caixa de texto comum. O Kindle que abre `/caderno` vai direto para ela. |
| **Notícias** (`/caderno/noticias/`) | Notícias por tema na versão leve do caderno, com o mesmo login: atualidades (BBC News Brasil), negócios (Brazil Journal, Pequenas Empresas & Grandes Negócios, Financial Times), finanças (InfoMoney, InvestNews) e marketing (Meio & Mensagem, GKPB). Quase todos abrem com o texto completo (o da BBC e o do GKPB são lidos da página da notícia quando ela é aberta); o Financial Times traz só título e resumo, porque é pago, e o Meio & Mensagem, só manchetes (o site bloqueia leitura automática, então vêm pelo Google Notícias). A última leitura fica guardada no aparelho. A função `supabase/functions/noticias` lê os feeds; a lista de jornais está no `index.ts` dela. |
| **Configurações** | Seus dados (saem no orçamento), tema (claro, escuro ou automático), padrões de validade, pagamento e condições, numeração, categorias de serviço com as horas de cada item (criar, renomear, reordenar, apagar e restaurar a lista padrão), faixas de porte por número de funcionários com o fator de horas, backup em arquivo e cópias na nuvem (uma automática por semana, com restaurar). |

## No ar

- **App:** https://gestao.yan.pro.br (publica sozinho a cada push no `main`: o GitHub Actions gera o build e envia a pasta `dist/` por FTPS, em `.github/workflows/deploy.yml`)
- **Configuração do envio** (GitHub → Settings → Secrets and variables → Actions):
  - Secrets: `FTP_SERVER` (`ftp.yan.pro.br`), `FTP_USERNAME` e `FTP_PASSWORD`
  - Opcionais (variable ou secret): `FTP_PORT` (padrão `21`) e `FTP_SERVER_DIR` (padrão `./`, a pasta onde o usuário FTP já entra; mude só se a conta FTP abrir fora da pasta do app)
  - Opcional: `SUPABASE_ACCESS_TOKEN` (supabase.com → Account → Access Tokens), para publicar a função da agenda sozinho
- **Banco e login:** Supabase, projeto `frahhzsmklwunlxformm`

## Onde ficam os dados

No **Supabase**, com login por e-mail e senha. Cada tabela tem RLS: cada conta só lê e altera os próprios dados, e sem login nada é acessível.

Não há cadastro pelo app: só você cria contas, no painel do Supabase em **Authentication → Users → Add user → Create new user** (marque *Auto Confirm User*). Deixe desligado **Authentication → Sign In / Providers → Allow new users to sign up**, senão a API do Supabase ainda aceita cadastros mesmo sem o botão.

O app guarda uma cópia no aparelho: abre rápido, aguenta ficar sem internet com a aba aberta e envia o que mudou quando a conexão volta (o status aparece no rodapé do menu). Só o que foi alterado é enviado. Mudanças feitas em outro aparelho chegam na hora (Supabase Realtime), e também ao voltar para a aba e a cada 2 minutos; se os dois aparelhos mexeram, o que foi alterado aqui vence registro a registro.

Excluir uma consultoria, um cliente, um orçamento, um encontro ou uma categoria mostra um aviso com **Desfazer** (ou Ctrl+Z) por alguns segundos, no lugar da confirmação.

| Tabela | O que guarda |
| --- | --- |
| `clientes`, `consultorias`, `encontros`, `pagamentos`, `orcamentos` | Um registro do app por linha (`id`, `data` em JSON) |
| `configuracao` | Seus dados, catálogo e padrões do orçamento |
| `agenda_token` | O token secreto do link da agenda |
| `cadernos`, `folhas` | O caderno (mesmo formato: `id`, `data` em JSON). O texto da folha é HTML simples |
| `diagnosticos`, `radar_perguntas`, `medicoes`, `respostas`, `notas_consultor`, `observacoes`, `achados`, `evidencias`, `causas_possiveis`, `acoes`, `copias_diagnostico` | Usadas só pela página da consultoria. Ficam fora do backup da gestão e têm cópias próprias, uma por semana, em `copias_diagnostico`. As fotos das observações ficam no bucket privado `observacoes` |
| `backups` | Cópias completas: uma por semana (pg_cron, segunda às 3h de Brasília) e as feitas pelo app; ficam as 12 mais recentes |

A estrutura está em `supabase/migrations/`. A migração `20261215000000_tempo_real_backup.sql` liga o tempo real e cria o backup semanal; a `20261217000000_caderno.sql` cria as tabelas do caderno (aplique antes de publicar: sem ela a gestão continua funcionando, mas o caderno avisa que não está ativo).

Importar um backup de antes do caderno não mexe nele. Uma conta nova abre direto, vazia.

## Agenda por assinatura

A função `supabase/functions/agenda-ics` devolve as consultorias em iCal para quem tiver o link com o token. O Google, o Apple e o Outlook buscam esse link periodicamente. Em **Consultorias → Assinar na agenda** você copia o link, assina com um clique e pode gerar um link novo (o antigo deixa de funcionar).

O gerador é o mesmo do app (`src/lib/ical.ts`). O GitHub Actions confere se `ical.js` está em dia com ele (falha se não estiver) e publica a função sozinho quando ela muda, se o secret `SUPABASE_ACCESS_TOKEN` estiver cadastrado. Para fazer à mão, depois de mudar esse arquivo:

```bash
npm run build:fn                                   # empacota em supabase/functions/agenda-ics/ical.js
npx supabase functions deploy agenda-ics           # publica (precisa de login no Supabase CLI)
```

## Notícias

A função `supabase/functions/noticias` precisa estar publicada. O GitHub Actions publica quando ela muda (com o secret `SUPABASE_ACCESS_TOKEN`); à mão: `npx supabase functions deploy noticias`.

## Design: Arc Library

Os componentes são os mesmos do Aprova e do Eixo: a [Arc Library](https://github.com/kuratlielia/arc-library) (MIT, `src/arc/LICENSE-arc.txt`), com o cobre do site como acento e a **DM Serif Display** nos títulos e números.

| Onde | O quê |
| --- | --- |
| `src/arc/arc-tokens.css` | tokens da Arc (cores, cantos, alturas, sombras, movimento); o acento cobre está no fim do arquivo |
| `src/registry/` | componentes da Arc usados aqui: botão, etiqueta, segmentos, progresso, estado vazio, janela e contador animado |
| `src/components/ui.tsx` | a API que as telas usam (`Button`, `Badge`, `Modal`, `Segmented`, `Progress`, `Empty`, `Stat`…), por dentro a Arc |
| `src/styles.css` | o restante do visual (menu, cartões, tabelas, calendário, orçamento A4) nos tokens da Arc |

## Buscar dados da Receita

No cadastro de cliente, **Buscar na Receita** (ao lado do CNPJ) consulta a [BrasilAPI](https://brasilapi.com.br/docs#tag/CNPJ), gratuita e sem chave. Preenche a razão social e, se estiverem vazios, o nome, o segmento (atividade principal), a cidade e o primeiro contato (sócio, telefone e e-mail). Código em `src/lib/receita.ts`.

## Rodar no computador

Precisa do [Node.js](https://nodejs.org) 20 ou mais novo.

```bash
npm install
npm run dev        # abre em http://localhost:5173
npm run build      # gera a pasta dist/
npm test           # testes (datas, agenda, mensalidades, horas, sincronização)
```

Os testes rodam em todo pull request e antes de cada publicação (`.github/workflows/verificar.yml`): se falharem, nada vai para o ar.

O arquivo `.env` aponta para o Supabase (os dois valores são públicos; a proteção dos dados é o RLS). Sem ele, o app roda só no navegador, sem login, com dados de exemplo.

## Próximos passos sugeridos

1. **Contrato**: gerar o contrato a partir do orçamento aprovado, no mesmo layout.
2. **Relatório mensal para o cliente**: resumo dos encontros, entregas do escopo e próximos passos.
3. **Horas e rentabilidade**: horas dedicadas por cliente e valor por hora real.
4. **Pipeline comercial**: origem do contato e data do próximo follow-up dos prospects.
5. **Renovações e saúde da carteira**: aviso de contrato terminando e de cliente com sinais de risco.

## Estrutura

```
src/
  App.tsx                 menu lateral e rotas (#/clientes, #/consultorias/:id …)
  diagnostico/            a página /consultoria (React Router e Tailwind, só nela)
  caderno/                a página /caderno (Caderno.tsx, Editor.tsx, acoes.ts, caderno.css)
  styles.css              design: tokens, componentes e o layout A4 do orçamento
  lib/
    types.ts              modelo de dados
    store.ts              dados: cópia local + sincronização com o Supabase (tempo real, desfazer)
    sinc.ts               o que mudou entre duas versões (testado em lib/__tests__)
    tema.ts               tema claro, escuro ou automático
    supabase.ts           cliente do Supabase
    schedule.ts           agenda gerada pela frequência e mensalidades
    catalog.ts            categorias e itens padrão, textos padrão
    actions.ts            orçamento → consultoria, duplicar, encontros
    ical.ts               gerador iCal da agenda por assinatura
    html.ts               limpeza do HTML das folhas do caderno
    seed.ts               dados de exemplo
  components/             botões, modais, calendário, documento do orçamento
  pages/                  uma tela por arquivo (Acesso.tsx = login)
consultoria/index.html    entrada da página /consultoria
diagnostico/index.html    endereço antigo, leva para /consultoria
caderno/index.html        entrada da página /caderno
caderno/kindle/index.html versão leve do caderno (um arquivo só, ES5)
supabase/
  migrations/             estrutura do banco
  functions/agenda-ics/   link da agenda por assinatura
```
