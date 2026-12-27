# Decisões aprovadas

Aprovadas em 27/12/2026. Onde houver diferença, valem sobre `src/diagnostico/CLAUDE.md`.

- **Integração:** o Diagnóstico deixou de ser um app separado e virou uma página do gestão, em `/diagnostico`. O repositório `diagnostico-consultoria` fica só como histórico.

- **Perguntas:** só as 60 da planilha, distribuídas nas 9 áreas em `checklist.csv`. Nenhuma pergunta nova.
- **Nível:** definido pela nota já arredondada para uma casa decimal.
- **Motivo da necessidade:** mostra a pergunta e a resposta. Exemplo: "Radar: Possui planejamento estratégico atualizado? Parcial".
- **Peso do consultor:** cada medição guarda uma cópia do peso ao ser concluída.
- **Conclusão:** a medição e a lista de necessidades são concluídas separadamente. Cada versão da lista aponta para uma medição.
- **Revisão de contrato:** o Diagnóstico só gera as necessidades. A comparação com o contrato fica no Orçamento.
- **Login:** a mesma sessão do gestão. O banco não distingue as duas páginas, então a leitura de clientes e catálogo é garantida só pelo código do Diagnóstico.
- **Base visual:** Tailwind, com as cores e fontes do Orçamento, que usa CSS próprio com a biblioteca Arc.
- **Radar:** medição pode ser concluída com perguntas em branco, após confirmação, e não reabre. Só uma fica aberta por vez, e cada nova começa sem respostas.
- **"Criar achado":** entra na etapa 4. O menu do diagnóstico mostra só telas prontas.
- **Exportar e excluir dados de um cliente:** etapa 6.
- **Observações:** texto e área obrigatórios, com uma foto opcional. Pertencem ao diagnóstico, não a uma medição, e continuam editáveis depois de concluí-la.
- **Fotos:** reduzidas no aparelho para até 1600 px, sem a localização da original. Abrem por link de 10 minutos.
