-- =====================================================================
-- Liturgia IASD — acessos: FECHAR A ESCRITA (27/12/2026)
-- Executar no Supabase: Dashboard › SQL Editor › colar › Run.
-- É seguro executar mais do que uma vez.
--
-- SÓ executar depois de: 20261222_acessos.sql, site com login publicado,
-- pessoas convidadas e pelo menos um administrador.
-- Se alguma coisa falhar: 20261227_reabrir_escrita.sql volta ao estado anterior.
--
-- Leitura: aberta a todos, como antes.
-- Escrita: só com login e com o papel certo na igreja do registo.
-- Sem login (app de computador): só mudar de item e a mensagem à tribuna, em
-- cultos de 7 dias antes a 7 dias depois de hoje.
-- Não mexe em dbMembros nem em dbIgrejas (ver 20261227_fechar_membros.sql).
-- =====================================================================

begin;

-- Sem administradores ninguém conseguiria mudar nada: não avançar.
do $$
begin
  if to_regclass('public."dbAcessos"') is null then
    raise exception 'Falta executar primeiro o ficheiro 20261222_acessos.sql.';
  end if;
  if not exists (select 1 from public."dbAcessos" where papel = 'admin') then
    raise exception 'Ainda não há nenhum administrador. Ver o fim do ficheiro 20261222_acessos.sql.';
  end if;
end $$;


-- ---------------------------------------------------------------------
-- 1. Tirar todas as regras e permissões antigas
--    As regras somam-se: uma antiga que ficasse deixava a tabela aberta.
-- ---------------------------------------------------------------------
do $$
declare
  t text;
  r record;
begin
  foreach t in array array['dbEventos', 'dbEscalas', 'dbEventoCargos', 'dbFuncoes', 'dbLiturgiaModelos',
                           'dbModeloCargos', 'dbLiturgiaConfig', 'dbLiturgiaAlcunhas'] loop
    for r in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy %I on public.%I', r.policyname, t);
    end loop;
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('grant insert, update, delete on public.%I to authenticated', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "liturgia_ler" on public.%I for select to anon, authenticated using (true)', t);
  end loop;
end $$;


-- ---------------------------------------------------------------------
-- 2. Escrita com login: administradores e editores da igreja do registo
-- ---------------------------------------------------------------------
create policy "liturgia_criar" on public."dbEventos" for insert to authenticated
  with check (public.liturgia_pode_editar(igreja_id));
create policy "liturgia_mudar" on public."dbEventos" for update to authenticated
  using (public.liturgia_pode_editar(igreja_id)) with check (public.liturgia_pode_editar(igreja_id));
create policy "liturgia_apagar" on public."dbEventos" for delete to authenticated
  using (public.liturgia_pode_editar(igreja_id));

create policy "liturgia_criar" on public."dbEscalas" for insert to authenticated
  with check (public.liturgia_pode_editar(public.liturgia_igreja_do_evento(evento_id)));
create policy "liturgia_mudar" on public."dbEscalas" for update to authenticated
  using (public.liturgia_pode_editar(public.liturgia_igreja_do_evento(evento_id)))
  with check (public.liturgia_pode_editar(public.liturgia_igreja_do_evento(evento_id)));
create policy "liturgia_apagar" on public."dbEscalas" for delete to authenticated
  using (public.liturgia_pode_editar(public.liturgia_igreja_do_evento(evento_id)));

-- A função tem de ser da igreja do culto (senão uma igreja prendia funções de outra).
create policy "liturgia_criar" on public."dbEventoCargos" for insert to authenticated
  with check (public.liturgia_pode_editar(public.liturgia_igreja_do_evento(evento_id))
              and public.liturgia_igreja_da_funcao(funcao_id) = public.liturgia_igreja_do_evento(evento_id));
create policy "liturgia_mudar" on public."dbEventoCargos" for update to authenticated
  using (public.liturgia_pode_editar(public.liturgia_igreja_do_evento(evento_id)))
  with check (public.liturgia_pode_editar(public.liturgia_igreja_do_evento(evento_id)));
create policy "liturgia_apagar" on public."dbEventoCargos" for delete to authenticated
  using (public.liturgia_pode_editar(public.liturgia_igreja_do_evento(evento_id)));

create policy "liturgia_criar" on public."dbFuncoes" for insert to authenticated
  with check (public.liturgia_pode_editar(igreja_id));
create policy "liturgia_mudar" on public."dbFuncoes" for update to authenticated
  using (public.liturgia_pode_editar(igreja_id)) with check (public.liturgia_pode_editar(igreja_id));
create policy "liturgia_apagar" on public."dbFuncoes" for delete to authenticated
  using (public.liturgia_pode_editar(igreja_id));

create policy "liturgia_criar" on public."dbLiturgiaModelos" for insert to authenticated
  with check (public.liturgia_pode_editar(igreja_id));
create policy "liturgia_mudar" on public."dbLiturgiaModelos" for update to authenticated
  using (public.liturgia_pode_editar(igreja_id)) with check (public.liturgia_pode_editar(igreja_id));
create policy "liturgia_apagar" on public."dbLiturgiaModelos" for delete to authenticated
  using (public.liturgia_pode_editar(igreja_id));

create policy "liturgia_criar" on public."dbModeloCargos" for insert to authenticated
  with check (public.liturgia_pode_editar(public.liturgia_igreja_do_modelo(modelo_id))
              and public.liturgia_igreja_da_funcao(funcao_id) = public.liturgia_igreja_do_modelo(modelo_id));
create policy "liturgia_mudar" on public."dbModeloCargos" for update to authenticated
  using (public.liturgia_pode_editar(public.liturgia_igreja_do_modelo(modelo_id)))
  with check (public.liturgia_pode_editar(public.liturgia_igreja_do_modelo(modelo_id)));
create policy "liturgia_apagar" on public."dbModeloCargos" for delete to authenticated
  using (public.liturgia_pode_editar(public.liturgia_igreja_do_modelo(modelo_id)));

create policy "liturgia_criar" on public."dbLiturgiaConfig" for insert to authenticated
  with check (public.liturgia_pode_editar(igreja_id));
create policy "liturgia_mudar" on public."dbLiturgiaConfig" for update to authenticated
  using (public.liturgia_pode_editar(igreja_id)) with check (public.liturgia_pode_editar(igreja_id));
create policy "liturgia_apagar" on public."dbLiturgiaConfig" for delete to authenticated
  using (public.liturgia_pode_editar(igreja_id));

create policy "liturgia_criar" on public."dbLiturgiaAlcunhas" for insert to authenticated
  with check (public.liturgia_pode_editar(public.liturgia_igreja_do_membro(membro_id)));
create policy "liturgia_mudar" on public."dbLiturgiaAlcunhas" for update to authenticated
  using (public.liturgia_pode_editar(public.liturgia_igreja_do_membro(membro_id)))
  with check (public.liturgia_pode_editar(public.liturgia_igreja_do_membro(membro_id)));
create policy "liturgia_apagar" on public."dbLiturgiaAlcunhas" for delete to authenticated
  using (public.liturgia_pode_editar(public.liturgia_igreja_do_membro(membro_id)));


-- ---------------------------------------------------------------------
-- 3. Operador (computador do som) e responsável por funções
--    Estas regras dizem em que linhas mexem; o ponto 4 diz em que colunas.
-- ---------------------------------------------------------------------
create policy "liturgia_operador" on public."dbEventos" for update to authenticated
  using (public.liturgia_papel(igreja_id) = 'operador')
  with check (public.liturgia_papel(igreja_id) = 'operador');
create policy "liturgia_operador" on public."dbEscalas" for update to authenticated
  using (public.liturgia_papel(public.liturgia_igreja_do_evento(evento_id)) = 'operador')
  with check (public.liturgia_papel(public.liturgia_igreja_do_evento(evento_id)) = 'operador');
create policy "liturgia_operador" on public."dbEventoCargos" for update to authenticated
  using (public.liturgia_papel(public.liturgia_igreja_do_evento(evento_id)) = 'operador')
  with check (public.liturgia_papel(public.liturgia_igreja_do_evento(evento_id)) = 'operador');

create policy "liturgia_responsavel_criar" on public."dbEventoCargos" for insert to authenticated
  with check (public.liturgia_responsavel_por(funcao_id)
              and public.liturgia_igreja_da_funcao(funcao_id) = public.liturgia_igreja_do_evento(evento_id));
create policy "liturgia_responsavel_mudar" on public."dbEventoCargos" for update to authenticated
  using (public.liturgia_responsavel_por(funcao_id)) with check (public.liturgia_responsavel_por(funcao_id));
create policy "liturgia_responsavel_apagar" on public."dbEventoCargos" for delete to authenticated
  using (public.liturgia_responsavel_por(funcao_id));


-- ---------------------------------------------------------------------
-- 4. Que colunas podem mudar o operador e o responsável
--    As regras do ponto 3 não veem o valor antigo nem distinguem colunas.
-- ---------------------------------------------------------------------

-- Participantes de um item sem os dados da substituição.
create or replace function public.liturgia_sem_substituto(p_participantes jsonb)
returns jsonb
language sql immutable
set search_path = ''
as $$
  select coalesce(jsonb_agg(
           jsonb_strip_nulls(x.p - array['substituto_id', 'substituto_nome', 'motivo_substitucao']) order by x.n), '[]'::jsonb)
  from jsonb_array_elements(case when jsonb_typeof(p_participantes) = 'array' then p_participantes else '[]'::jsonb end)
       with ordinality as x(p, n);
$$;

create or replace function public.liturgia_limitar_colunas()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_papel text;
  v_livres text[];
begin
  -- Sem login são as permissões por coluna que mandam (ponto 5); no SQL Editor não há limites.
  if (select auth.uid()) is null then
    return new;
  end if;

  if tg_table_name = 'dbEventos' then
    v_papel := public.liturgia_papel((to_jsonb(old) ->> 'igreja_id')::bigint);
  else
    v_papel := public.liturgia_papel(public.liturgia_igreja_do_evento((to_jsonb(old) ->> 'evento_id')::bigint));
  end if;

  if v_papel = 'operador' then
    v_livres := case tg_table_name
      when 'dbEventos' then array['mensagem_projecao']
      when 'dbEscalas' then array['status', 'hora_inicio', 'participantes',
                                  'pessoa_id', 'pessoa_nome', 'substituto_id', 'motivo_substitucao']
      when 'dbEventoCargos' then array['substituto_id', 'motivo_substitucao', 'confirmado']
    end;
    -- Num item, o operador troca o substituto mas não a pessoa marcada.
    if tg_table_name = 'dbEscalas'
       and jsonb_typeof(to_jsonb(old) -> 'participantes') = 'array'
       and public.liturgia_sem_substituto(to_jsonb(new) -> 'participantes')
           is distinct from public.liturgia_sem_substituto(to_jsonb(old) -> 'participantes') then
      raise exception 'O operador só pode fazer substituições.' using errcode = '42501';
    end if;
  elsif v_papel = 'responsavel' and tg_table_name = 'dbEventoCargos' then
    v_livres := array['pessoa_id', 'pessoa_nome', 'substituto_id', 'motivo_substitucao', 'confirmado'];
  else
    return new;
  end if;

  if (to_jsonb(new) - v_livres) is distinct from (to_jsonb(old) - v_livres) then
    raise exception 'Sem permissão para mudar isto.' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.liturgia_limitar_colunas() from public, anon, authenticated;

drop trigger if exists liturgia_limitar_colunas on public."dbEventos";
create trigger liturgia_limitar_colunas before update on public."dbEventos"
  for each row execute function public.liturgia_limitar_colunas();
drop trigger if exists liturgia_limitar_colunas on public."dbEscalas";
create trigger liturgia_limitar_colunas before update on public."dbEscalas"
  for each row execute function public.liturgia_limitar_colunas();
drop trigger if exists liturgia_limitar_colunas on public."dbEventoCargos";
create trigger liturgia_limitar_colunas before update on public."dbEventoCargos"
  for each row execute function public.liturgia_limitar_colunas();


-- ---------------------------------------------------------------------
-- 5. Sem login: o que a app de computador precisa, e só à volta de hoje
--    O limite está no "with check" e não no "using" de propósito: assim um
--    culto antigo dá erro, em vez de ser ignorado sem ninguém saber.
-- ---------------------------------------------------------------------
create or replace function public.liturgia_culto_proximo(p_data timestamptz)
returns boolean
language sql stable
set search_path = ''
as $$
  -- dbEventos.data é a meia-noite UTC do dia do culto
  select coalesce(abs((p_data at time zone 'UTC')::date - (now() at time zone 'Europe/Lisbon')::date) <= 7, false);
$$;

create or replace function public.liturgia_evento_proximo(p_evento_id bigint)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce((select public.liturgia_culto_proximo(e.data) from public."dbEventos" e where e.id = p_evento_id), false);
$$;

revoke all on function public.liturgia_culto_proximo(timestamptz), public.liturgia_evento_proximo(bigint) from public;
grant execute on function public.liturgia_culto_proximo(timestamptz), public.liturgia_evento_proximo(bigint) to anon, authenticated;

grant update (status, hora_inicio) on public."dbEscalas" to anon;
grant update (mensagem_projecao) on public."dbEventos" to anon;

create policy "liturgia_app_sem_login" on public."dbEscalas" for update to anon
  using (true) with check (public.liturgia_evento_proximo(evento_id));
create policy "liturgia_app_sem_login" on public."dbEventos" for update to anon
  using (true) with check (public.liturgia_culto_proximo(data));

grant execute on function public.definir_item_atual(bigint, bigint) to anon, authenticated;


-- ---------------------------------------------------------------------
-- 6. Logótipo: enviar e mudar só administradores e editores dessa igreja
--    O site guarda-o em logos/igreja-<id>-<data>.<extensão>.
-- ---------------------------------------------------------------------
create or replace function public.liturgia_pode_mudar_logo(p_caminho text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(public.liturgia_pode_editar(substring(p_caminho from '^logos/igreja-([0-9]{1,15})-')::bigint), false);
$$;
revoke all on function public.liturgia_pode_mudar_logo(text) from public, anon;
grant execute on function public.liturgia_pode_mudar_logo(text) to authenticated;

drop policy if exists "liturgia_enviar" on storage.objects;
create policy "liturgia_enviar" on storage.objects for insert to authenticated
  with check (bucket_id = 'liturgia' and public.liturgia_pode_mudar_logo(name));
drop policy if exists "liturgia_atualizar" on storage.objects;
create policy "liturgia_atualizar" on storage.objects for update to authenticated
  using (bucket_id = 'liturgia' and public.liturgia_pode_mudar_logo(name))
  with check (bucket_id = 'liturgia' and public.liturgia_pode_mudar_logo(name));

notify pgrst, 'reload schema';

commit;

-- Igrejas que ficaram sem administrador (o ideal é não aparecer nenhuma).
select i.id, i.local as igreja_sem_administrador
from public."dbIgrejas" i
where not exists (select 1 from public."dbAcessos" a where a.igreja_id = i.id and a.papel = 'admin')
order by i.local;
