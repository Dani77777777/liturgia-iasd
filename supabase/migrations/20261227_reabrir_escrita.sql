-- =====================================================================
-- Liturgia IASD — acessos: REABRIR A ESCRITA (só em caso de problema)
-- Executar no Supabase: Dashboard › SQL Editor › colar › Run.
-- É seguro executar mais do que uma vez.
--
-- Desfaz 20261227_fechar_escrita.sql e 20261227_fechar_membros.sql: as regras
-- voltam a ser as de 22/12/2026, com a escrita aberta a toda a gente.
-- Os acessos já dados (dbAcessos) ficam guardados. Não apaga dados.
-- Para fechar outra vez, executar de novo os ficheiros de fechar.
-- =====================================================================

begin;

drop trigger if exists liturgia_limitar_colunas on public."dbEventos";
drop trigger if exists liturgia_limitar_colunas on public."dbEscalas";
drop trigger if exists liturgia_limitar_colunas on public."dbEventoCargos";

do $$
declare
  t text;
  r record;
begin
  foreach t in array array['dbEventos', 'dbEscalas', 'dbEventoCargos', 'dbFuncoes', 'dbLiturgiaModelos', 'dbModeloCargos',
                           'dbLiturgiaConfig', 'dbLiturgiaAlcunhas', 'dbMembros', 'dbIgrejas'] loop
    for r in select policyname from pg_policies
             where schemaname = 'public' and tablename = t and policyname like 'liturgia\_%' loop
      execute format('drop policy %I on public.%I', r.policyname, t);
    end loop;
    execute format('grant all on public.%I to anon, authenticated', t);
  end loop;

  -- Antes de 27/12/2026 estas não tinham RLS…
  foreach t in array array['dbEventos', 'dbEscalas', 'dbEventoCargos', 'dbFuncoes', 'dbLiturgiaModelos', 'dbModeloCargos',
                           'dbMembros', 'dbIgrejas'] loop
    execute format('alter table public.%I disable row level security', t);
  end loop;

  -- …e estas tinham RLS com uma regra aberta.
  foreach t in array array['dbLiturgiaConfig', 'dbLiturgiaAlcunhas'] loop
    execute format('drop policy if exists "acesso_publico" on public.%I', t);
    execute format('create policy "acesso_publico" on public.%I for all using (true) with check (true)', t);
  end loop;
end $$;

drop policy if exists "liturgia_enviar" on storage.objects;
create policy "liturgia_enviar" on storage.objects for insert with check (bucket_id = 'liturgia');
drop policy if exists "liturgia_atualizar" on storage.objects;
create policy "liturgia_atualizar" on storage.objects for update using (bucket_id = 'liturgia');

notify pgrst, 'reload schema';

commit;
