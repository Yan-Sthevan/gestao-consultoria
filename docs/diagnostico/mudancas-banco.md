# Mudanças no banco: Diagnóstico

| Mudança | Etapa | Situação |
|---|---|---|
| 1. Diagnósticos | 1 | Aplicada: `20261227000000_diagnosticos.sql` |
| 2. Radar de Maturidade | 2 | Aplicada: `20261227100000_radar.sql` |
| 3. Observações com foto | 3 | Aplicada: `20261227200000_observacoes.sql` |

`diagnosticos` não tem chave estrangeira para `clientes` de propósito. O "Desfazer" e a restauração de backup do gestão apagam e recriam o cliente com o mesmo `id`: com cascata, os diagnósticos seriam perdidos; com bloqueio, a sincronização falharia. Um gatilho confere o cliente na criação e guarda uma cópia do nome.

## 3. Observações com foto

Cria a tabela `observacoes` e o bucket privado de mesmo nome. Não altera nenhuma tabela do Orçamento.

- Texto e área são obrigatórios. A foto é opcional, uma por observação.
- As fotos ficam em `conta/cliente/diagnóstico/arquivo.jpg`. O banco só aceita o envio se o diagnóstico existir e for daquele cliente.
- O bucket aceita só JPEG, até 5 MB. O app reduz a foto e converte antes de enviar.
- Sem login, ou com outra conta, nada é visível.

### Como desfazer

Apaga todas as observações. Antes, esvazie e exclua o bucket `observacoes` pelo painel do Supabase, em Storage.

```sql
drop policy "observacoes: dono le" on storage.objects;
drop policy "observacoes: dono apaga" on storage.objects;
drop policy "observacoes: dono envia" on storage.objects;
drop table public.observacoes;
```

## Pontos para as próximas etapas


- **Catálogo sem identificador (etapa 5).** Os itens de escopo são textos dentro de um JSON. Renomear um item no Orçamento quebraria a ligação com as perguntas. Também não existe item "inativo": ele só some da lista.
- **Catálogo junto com horas e preços (etapa 5).** Os itens ficam no mesmo registro das horas e valores. Uma visão no banco deve entregar ao Diagnóstico só categoria e item.
- **Backup (etapa 6).** A cópia semanal do Orçamento lista as tabelas uma a uma e não incluirá os diagnósticos.
- **Fotos na exclusão (etapa 6).** Excluir um diagnóstico apaga as observações, mas não os arquivos das fotos. A exclusão dos dados de um cliente precisa apagar os arquivos primeiro.
