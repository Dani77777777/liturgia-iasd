-- =====================================================================
-- Liturgia IASD — acessos: PREPARAR (22/12/2026)
-- Executar no Supabase: Dashboard › SQL Editor › colar › Run.
-- É seguro executar mais do que uma vez.
--
-- Cria as tabelas de acessos e as funções de apoio. NÃO fecha nada: o site
-- antigo e o novo continuam a funcionar. Quem fecha a escrita é o ficheiro
-- 20261227_fechar_escrita.sql.
--
-- Depois de executar, criar o primeiro administrador (ver o fim do ficheiro).
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Tabelas
--    papel: admin       tudo na sua igreja, incluindo dar e tirar acessos
--           editor      cultos, modelos, funções, escala e projeção
--           operador    controlo ao vivo, substituições e mensagens à tribuna
--           responsavel só marca pessoas nas funções de dbAcessosFuncoes
-- ---------------------------------------------------------------------
create table if not exists public."dbAcessos" (
  user_id    uuid not null references auth.users(id) on delete cascade,
  igreja_id  bigint not null references public."dbIgrejas"(id) on delete cascade,
  papel      text not null check (papel in ('admin', 'editor', 'operador', 'responsavel')),
  nome       text check (nome is null or char_length(btrim(nome)) between 1 and 120),
  created_at timestamptz not null default now(),
  primary key (user_id, igreja_id)
);
create index if not exists "dbAcessos_igreja_id" on public."dbAcessos" (igreja_id);

create table if not exists public."dbAcessosFuncoes" (
  user_id   uuid not null references auth.users(id) on delete cascade,
  funcao_id bigint not null references public."dbFuncoes"(id) on delete cascade,
  primary key (user_id, funcao_id)
);
create index if not exists "dbAcessosFuncoes_funcao_id" on public."dbAcessosFuncoes" (funcao_id);

-- No Supabase as tabelas novas nascem abertas a toda a gente: tirar tudo e dar
-- só a leitura. Ninguém escreve aqui diretamente, nem um administrador: os
-- acessos mudam-se só pelas funções liturgia_guardar_acesso/liturgia_tirar_acesso.
revoke all on public."dbAcessos", public."dbAcessosFuncoes" from public, anon, authenticated;
grant select on public."dbAcessos", public."dbAcessosFuncoes" to authenticated;

alter table public."dbAcessos" enable row level security;
alter table public."dbAcessosFuncoes" enable row level security;

drop policy if exists "acessos_ver_os_meus" on public."dbAcessos";
create policy "acessos_ver_os_meus" on public."dbAcessos"
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "acessos_funcoes_ver_as_minhas" on public."dbAcessosFuncoes";
create policy "acessos_funcoes_ver_as_minhas" on public."dbAcessosFuncoes"
  for select to authenticated using (user_id = (select auth.uid()));


-- ---------------------------------------------------------------------
-- 2. Funções de apoio, usadas pelas regras das tabelas
--    Falam sempre de quem está a fazer o pedido, nunca de outra pessoa.
-- ---------------------------------------------------------------------

-- Papel de quem pede, nesta igreja (null = sem acesso).
create or replace function public.liturgia_papel(p_igreja_id bigint)
returns text
language sql stable security definer
set search_path = ''
as $$
  select a.papel from public."dbAcessos" a
  where a.user_id = (select auth.uid()) and a.igreja_id = p_igreja_id;
$$;

-- Pode mudar cultos, modelos, funções e projeção desta igreja?
create or replace function public.liturgia_pode_editar(p_igreja_id bigint)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(public.liturgia_papel(p_igreja_id) in ('admin', 'editor'), false);
$$;

-- É responsável por esta função (por exemplo, Diáconos)?
create or replace function public.liturgia_responsavel_por(p_funcao_id bigint)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public."dbAcessosFuncoes" af
    join public."dbFuncoes" f on f.id = af.funcao_id
    join public."dbAcessos" a on a.user_id = af.user_id and a.igreja_id = f.igreja_id
    where af.user_id = (select auth.uid())
      and af.funcao_id = p_funcao_id
      and a.papel = 'responsavel'
  );
$$;

create or replace function public.liturgia_igreja_do_evento(p_evento_id bigint)
returns bigint
language sql stable security definer
set search_path = ''
as $$ select igreja_id from public."dbEventos" where id = p_evento_id; $$;

create or replace function public.liturgia_igreja_da_funcao(p_funcao_id bigint)
returns bigint
language sql stable security definer
set search_path = ''
as $$ select igreja_id from public."dbFuncoes" where id = p_funcao_id; $$;

create or replace function public.liturgia_igreja_do_modelo(p_modelo_id bigint)
returns bigint
language sql stable security definer
set search_path = ''
as $$ select igreja_id from public."dbLiturgiaModelos" where id = p_modelo_id; $$;

create or replace function public.liturgia_igreja_do_membro(p_membro_id bigint)
returns bigint
language sql stable security definer
set search_path = ''
as $$ select id_igreja from public."dbMembros" where id = p_membro_id; $$;


-- ---------------------------------------------------------------------
-- 3. Gerir acessos (só administradores da igreja)
-- ---------------------------------------------------------------------

-- Contas desta igreja e contas que ainda não têm acesso a nenhuma. As contas
-- que só têm acesso a outras igrejas não aparecem.
create or replace function public.liturgia_contas(p_igreja_id bigint)
returns table (user_id uuid, email text, nome text, papel text, funcoes bigint[], ultima_entrada timestamptz)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if public.liturgia_papel(p_igreja_id) is distinct from 'admin' then
    raise exception 'Só um administrador desta igreja pode ver as contas.' using errcode = '42501';
  end if;

  return query
    select u.id, u.email::text, a.nome, a.papel,
           coalesce((select array_agg(af.funcao_id order by af.funcao_id)
                     from public."dbAcessosFuncoes" af
                     join public."dbFuncoes" f on f.id = af.funcao_id
                     where af.user_id = u.id and f.igreja_id = p_igreja_id), '{}'::bigint[]),
           u.last_sign_in_at
    from auth.users u
    left join public."dbAcessos" a on a.user_id = u.id and a.igreja_id = p_igreja_id
    where a.user_id is not null
       or not exists (select 1 from public."dbAcessos" o where o.user_id = u.id)
    order by (a.papel is null), lower(coalesce(a.nome, u.email::text));
end;
$$;

-- Conta com este email exato (para dar acesso a quem já o tem noutra igreja).
create or replace function public.liturgia_procurar_conta(p_igreja_id bigint, p_email text)
returns uuid
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if public.liturgia_papel(p_igreja_id) is distinct from 'admin' then
    raise exception 'Só um administrador desta igreja pode procurar contas.' using errcode = '42501';
  end if;
  return (select u.id from auth.users u where lower(u.email::text) = lower(btrim(p_email)) limit 1);
end;
$$;

-- Trava os acessos da igreja e recusa se p_user_id for o único administrador.
create or replace function public.liturgia_proteger_ultimo_admin(p_igreja_id bigint, p_user_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public."dbAcessos" where igreja_id = p_igreja_id and user_id = p_user_id and papel = 'admin')
     and not exists (select 1 from public."dbAcessos" where igreja_id = p_igreja_id and user_id <> p_user_id and papel = 'admin') then
    raise exception 'Esta pessoa é o único administrador da igreja. Dá primeiro esse papel a outra pessoa.' using errcode = 'P0001';
  end if;
end;
$$;

-- Dar acesso ou mudar o papel. p_funcoes só conta para o papel "responsavel".
create or replace function public.liturgia_guardar_acesso(
  p_igreja_id bigint, p_user_id uuid, p_papel text, p_nome text default null, p_funcoes bigint[] default '{}')
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  -- Um pedido de cada vez por igreja: dois administradores não se podem tirar um ao outro.
  perform pg_catalog.pg_advisory_xact_lock(20261222, p_igreja_id::integer);

  if public.liturgia_papel(p_igreja_id) is distinct from 'admin' then
    raise exception 'Só um administrador desta igreja pode dar acessos.' using errcode = '42501';
  end if;
  if p_papel is null or p_papel not in ('admin', 'editor', 'operador', 'responsavel') then
    raise exception 'Papel desconhecido.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from auth.users where id = p_user_id) then
    raise exception 'Esta conta já não existe.' using errcode = 'P0001';
  end if;
  if p_papel = 'responsavel' then
    if coalesce(cardinality(p_funcoes), 0) = 0 then
      raise exception 'Escolhe pelo menos uma função para o responsável.' using errcode = 'P0001';
    end if;
    if exists (select 1 from unnest(p_funcoes) as x(id)
               where public.liturgia_igreja_da_funcao(x.id) is distinct from p_igreja_id) then
      raise exception 'Há funções que não são desta igreja.' using errcode = 'P0001';
    end if;
  end if;
  if p_papel <> 'admin' then
    perform public.liturgia_proteger_ultimo_admin(p_igreja_id, p_user_id);
  end if;

  insert into public."dbAcessos" (user_id, igreja_id, papel, nome)
  values (p_user_id, p_igreja_id, p_papel, nullif(btrim(p_nome), ''))
  on conflict (user_id, igreja_id) do update set papel = excluded.papel, nome = excluded.nome;

  delete from public."dbAcessosFuncoes" af
  using public."dbFuncoes" f
  where f.id = af.funcao_id and f.igreja_id = p_igreja_id and af.user_id = p_user_id;

  if p_papel = 'responsavel' then
    insert into public."dbAcessosFuncoes" (user_id, funcao_id)
    select distinct p_user_id, x.id from unnest(p_funcoes) as x(id);
  end if;
end;
$$;

create or replace function public.liturgia_tirar_acesso(p_igreja_id bigint, p_user_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(20261222, p_igreja_id::integer);

  if public.liturgia_papel(p_igreja_id) is distinct from 'admin' then
    raise exception 'Só um administrador desta igreja pode tirar acessos.' using errcode = '42501';
  end if;
  perform public.liturgia_proteger_ultimo_admin(p_igreja_id, p_user_id);

  delete from public."dbAcessosFuncoes" af
  using public."dbFuncoes" f
  where f.id = af.funcao_id and f.igreja_id = p_igreja_id and af.user_id = p_user_id;
  delete from public."dbAcessos" where igreja_id = p_igreja_id and user_id = p_user_id;
end;
$$;


-- ---------------------------------------------------------------------
-- 4. Quem pode chamar o quê
--    As funções novas também nascem abertas a toda a gente: fechar todas e
--    abrir só a quem tem login.
-- ---------------------------------------------------------------------
do $$
declare
  f regprocedure;
begin
  foreach f in array array[
    'public.liturgia_papel(bigint)',
    'public.liturgia_pode_editar(bigint)',
    'public.liturgia_responsavel_por(bigint)',
    'public.liturgia_igreja_do_evento(bigint)',
    'public.liturgia_igreja_da_funcao(bigint)',
    'public.liturgia_igreja_do_modelo(bigint)',
    'public.liturgia_igreja_do_membro(bigint)',
    'public.liturgia_contas(bigint)',
    'public.liturgia_procurar_conta(bigint, text)',
    'public.liturgia_guardar_acesso(bigint, uuid, text, text, bigint[])',
    'public.liturgia_tirar_acesso(bigint, uuid)'
  ]::regprocedure[] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
revoke all on function public.liturgia_proteger_ultimo_admin(bigint, uuid) from public, anon, authenticated;

-- Para a API do Supabase reconhecer logo as tabelas e funções novas.
notify pgrst, 'reload schema';


-- ---------------------------------------------------------------------
-- 5. Primeiro administrador
-- Criar a conta em Authentication › Users. Depois, numa query nova, trocar o
-- email, tirar os "--" e executar. Dá o papel em todas as igrejas desta base.
-- ---------------------------------------------------------------------
-- insert into public."dbAcessos" (user_id, igreja_id, papel, nome)
-- select u.id, i.id, 'admin', 'O meu nome'
-- from auth.users u cross join public."dbIgrejas" i
-- where lower(u.email) = lower('eu@exemplo.pt')
-- on conflict (user_id, igreja_id) do update set papel = 'admin';
