# Mudanças no banco: Diagnóstico

| Mudança | Etapa | Situação |
|---|---|---|
| 1. Diagnósticos | 1 | Aplicada: `20261227000000_diagnosticos.sql` |
| 2. Radar de Maturidade | 2 | Aplicada: `20261227100000_radar.sql` |
| 3. Observações com foto | 3 | Aguardando aprovação |

`diagnosticos` não tem chave estrangeira para `clientes` de propósito. O "Desfazer" e a restauração de backup do gestão apagam e recriam o cliente com o mesmo `id`: com cascata, os diagnósticos seriam perdidos; com bloqueio, a sincronização falharia. Um gatilho confere o cliente na criação e guarda uma cópia do nome.

## 3. Observações com foto

Arquivo sugerido: `20261227200000_observacoes.sql`

Cria a tabela `observacoes` e o bucket privado de mesmo nome. Não altera nenhuma tabela do Orçamento.

- Texto e área são obrigatórios. A foto é opcional, uma por observação.
- As fotos ficam em `conta/cliente/diagnóstico/arquivo.jpg`. O banco só aceita o envio se o diagnóstico existir e for daquele cliente.
- O bucket aceita só JPEG, até 5 MB. O app reduz a foto e converte antes de enviar.
- Sem login, ou com outra conta, nada é visível.

```sql
-- App de Diagnóstico: observações com foto opcional.
create table public.observacoes (
  user_id uuid not null default auth.uid(),
  id uuid not null default gen_random_uuid(),
  diagnostico_id uuid not null,
  area text not null check (area in ('estrategia', 'financeiro', 'pessoas', 'comercial', 'marketing', 'operacoes', 'compras', 'tecnologia', 'governanca')),
  texto text not null check (btrim(texto) <> ''),
  foto_caminho text, -- conta/cliente/diagnóstico/arquivo.jpg, no bucket "observacoes"
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  primary key (user_id, id),
  foreign key (user_id, diagnostico_id) references public.diagnosticos (user_id, id) on delete cascade,
  -- A foto precisa estar na pasta da própria conta e do próprio diagnóstico.
  constraint observacoes_foto_na_pasta check (
    split_part(foto_caminho, '/', 1) = user_id::text and split_part(foto_caminho, '/', 3) = diagnostico_id::text
  )
);
create index observacoes_diagnostico on public.observacoes (user_id, diagnostico_id, criado_em desc);

create trigger tocar before update on public.observacoes
  for each row execute function public.tocar_atualizado_em();

alter table public.observacoes enable row level security;
create policy "dono le" on public.observacoes for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.observacoes for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera" on public.observacoes for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono apaga" on public.observacoes for delete to authenticated using ((select auth.uid()) = user_id);
revoke all on public.observacoes from anon, authenticated;
grant select, delete on public.observacoes to authenticated;
-- O app envia o id: se a internet cair e ele repetir o envio, a observação não duplica.
grant insert (id, diagnostico_id, area, texto, foto_caminho), update (area, texto, foto_caminho) on public.observacoes to authenticated;

-- Bucket privado: só JPEG, até 5 MB por foto.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('observacoes', 'observacoes', false, 5242880, array['image/jpeg']);

create policy "observacoes: dono le" on storage.objects for select to authenticated
  using (bucket_id = 'observacoes' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "observacoes: dono apaga" on storage.objects for delete to authenticated
  using (bucket_id = 'observacoes' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- Só aceita foto na pasta de um diagnóstico que existe, com o cliente certo.
create policy "observacoes: dono envia" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'observacoes'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and array_length(storage.foldername(name), 1) = 3
    and exists (
      select 1 from public.diagnosticos d
      where d.user_id = (select auth.uid())
        and d.cliente_id = (storage.foldername(objects.name))[2]
        and d.id::text = (storage.foldername(objects.name))[3]
    )
  );
```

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
