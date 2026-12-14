# YB Gestão

App de gestão da consultoria **Yan Begnini · Estratégia e Gestão**.

O visual junta a estrutura dos apps V3 (menu lateral, neutros pedra, cartões finos) com a identidade de [yan.pro.br](https://yan.pro.br): **DM Serif Display** nos títulos e números, **Inter** no texto, preto `#0B0B0B`, papel `#F2F2F2` e cobre `#B5643C`.

## O que tem

| Página | O que faz |
| --- | --- |
| **Painel** | Encontros da semana, encontros que passaram sem registro, andamento do escopo de cada cliente, orçamentos aguardando resposta e mensalidades do mês. |
| **Consultorias** | Calendário mensal gerado pela frequência de cada consultoria (semanal, quinzenal ou mensal, ex.: "1ª quarta do mês"). Clique num encontro para marcar como realizado, cancelar, remarcar e registrar pauta, anotações e próximos passos. |
| **Consultoria (detalhe)** | Escopo fechado em checklist por frente, com percentual entregue; próximos encontros e histórico com as anotações; formato e valores; botão para o app de indicadores e plano de ação liberado para a empresa. |
| **Clientes** | Base de clientes com vários contatos por empresa (atalho para WhatsApp e e-mail), situação (ativo, prospect, inativo), consultorias e orçamentos de cada um. |
| **Orçamentos** | Editor com prévia ao vivo. O escopo sai do catálogo das cinco frentes do site (Estratégia, Gestão, Comercial, Operacional, Tecnologia), com itens extras por cliente. Imprime em A4 no padrão do site (capa preta, títulos em serifa com destaque cobre, rodapé "Vamos começar?"). Aprovado, vira consultoria com escopo, frequência e valor. |
| **Levar para a agenda** | Exporta as consultorias em iCal (.ics) para Google Agenda, Apple Calendário ou Outlook. Cada consultoria vira um evento recorrente (RRULE), com cancelamentos (EXDATE), remarcações e anotações (RECURRENCE-ID). Também dá para exportar uma consultoria só, pela página dela. |
| **Financeiro** | Mensalidades geradas pelo valor de cada consultoria, com vencimento, baixa de pagamento, atrasos e os últimos seis meses. |
| **Configurações** | Seus dados (saem no orçamento), padrões de validade, pagamento e condições, numeração, catálogo de serviços e backup. |

## Rodar no computador

Precisa do [Node.js](https://nodejs.org) 20 ou mais novo.

```bash
npm install
npm run dev        # abre em http://localhost:5173
npm run build      # gera a pasta dist/ para publicar
```

## Publicar

É um site estático (pasta `dist/`). Funciona em qualquer hospedagem:

- **Vercel ou Netlify**: importe o repositório. Comando de build `npm run build`, pasta de saída `dist`.
- **GitHub Pages**: publique o conteúdo de `dist/` (o build usa caminhos relativos, funciona em subpasta).

## Onde ficam os dados

Nesta primeira versão tudo fica salvo **no navegador** (localStorage). Isso quer dizer:

- os dados não passam de um computador para outro;
- limpar os dados do navegador apaga tudo.

Use **Configurações → Exportar backup** com frequência. O app abre com empresas fictícias de exemplo; **Configurações → Começar do zero** limpa tudo e mantém seus dados e o catálogo.

## Próximos passos sugeridos

1. **Login e banco de dados (Supabase)**: acessar do celular e do computador, com os mesmos dados. A camada de dados está toda em `src/lib/store.ts`, então a troca fica concentrada ali.
   Com isso vem a **agenda por assinatura**: uma função no servidor devolve o mesmo `.ics` de `src/lib/ical.ts` num link secreto (`webcal://…`), e o Google, o Apple e o Outlook buscam as mudanças sozinhos.
2. **Contrato**: gerar o contrato a partir do orçamento aprovado, no mesmo layout.
3. **Relatório mensal para o cliente**: resumo dos encontros, entregas do escopo e próximos passos, para imprimir ou enviar.
4. **Horas e rentabilidade**: horas dedicadas por cliente (encontros + trabalho fora) e valor por hora real.
5. **Pipeline comercial**: origem do contato (indicação, site, evento) e data do próximo follow-up dos prospects.
6. **Lembretes**: aviso de encontro no dia anterior e de mensalidade vencendo.

## Estrutura

```
src/
  App.tsx                 menu lateral e rotas (#/clientes, #/consultorias/:id …)
  styles.css              design: tokens, componentes e o layout A4 do orçamento
  lib/
    types.ts              modelo de dados
    store.ts              salvar e carregar (localStorage)
    schedule.ts           agenda gerada pela frequência e mensalidades
    catalog.ts            frentes e entregáveis do site, textos padrão
    actions.ts            orçamento → consultoria, duplicar, encontros
    ical.ts               exportação iCal (.ics) da agenda
    seed.ts               dados de exemplo
  components/             botões, modais, calendário, documento do orçamento
  pages/                  uma tela por arquivo
```
