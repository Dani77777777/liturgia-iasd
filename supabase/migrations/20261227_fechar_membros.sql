-- =====================================================================
-- Liturgia IASD — acessos: FECHAR MEMBROS E IGREJAS (27/12/2026)
-- Executar no Supabase: Dashboard › SQL Editor › colar › Run.
-- É seguro executar mais do que uma vez.
--
-- !! SÓ executar quando já ninguém usar a Comissão de Nomeações: ela escreve
-- !! nestas duas tabelas sem login e deixa de o conseguir fazer.
-- Precisa de 20261227_fechar_escrita.sql. Para desfazer: 20261227_reabrir_escrita.sql.
--
-- dbMembros: escrevem administradores e editores da igreja.
-- dbIgrejas: só o administrador muda a sua. Criar e apagar igrejas é no painel.
-- A leitura continua aberta, porque a app de computador precisa dela.
--
-- Prepara também a página Membros do site: a nacionalidade deixa de ser
-- obrigatória (o site não a pede) e passa a dar para apagar quem já esteve
-- escalado; o lugar fica vazio nesses cultos. Reabrir não desfaz esta parte.
-- =====================================================================

begin;

do $$
declare
  t text;
  r record;
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'dbEventos' and policyname = 'liturgia_mudar') then
    raise exception 'Falta executar primeiro o ficheiro 20261227_fechar_escrita.sql.';
  end if;

  foreach t in array array['dbMembros', 'dbIgrejas'] loop
    for r in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy %I on public.%I', r.policyname, t);
    end loop;
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "liturgia_ler" on public.%I for select to anon, authenticated using (true)', t);
  end loop;
end $$;

grant insert, update, delete on public."dbMembros" to authenticated;
create policy "liturgia_criar" on public."dbMembros" for insert to authenticated
  with check (public.liturgia_pode_editar(id_igreja));
create policy "liturgia_mudar" on public."dbMembros" for update to authenticated
  using (public.liturgia_pode_editar(id_igreja)) with check (public.liturgia_pode_editar(id_igreja));
create policy "liturgia_apagar" on public."dbMembros" for delete to authenticated
  using (public.liturgia_pode_editar(id_igreja));

grant update on public."dbIgrejas" to authenticated;
create policy "liturgia_mudar" on public."dbIgrejas" for update to authenticated
  using (public.liturgia_papel(id) = 'admin') with check (public.liturgia_papel(id) = 'admin');

do $$
declare
  r record;
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'dbMembros' and column_name = 'nacionalidade') then
    alter table public."dbMembros" alter column nacionalidade drop not null;
  end if;

  -- Chaves da liturgia que impedem apagar um membro: passam a "on delete set null".
  for r in
    select c.conname, c.conrelid::regclass as tabela, a.attname as coluna
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and c.confrelid = 'public."dbMembros"'::regclass and c.confdeltype in ('a', 'r')
      and c.conrelid in ('public."dbEscalas"'::regclass, 'public."dbEventoCargos"'::regclass)
      and a.attname in ('pessoa_id', 'substituto_id')
  loop
    execute format('alter table %s drop constraint %I, add constraint %I foreign key (%I) references public."dbMembros"(id) on delete set null',
                   r.tabela, r.conname, r.conname, r.coluna);
  end loop;
end $$;

notify pgrst, 'reload schema';

commit;
