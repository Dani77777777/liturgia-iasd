-- =====================================================================
-- Liturgia IASD — melhorias (27/09/2026)
-- Executar uma vez no Supabase: Dashboard › SQL Editor › colar › Run.
-- É seguro executar mais do que uma vez.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Mudar de item "NO AR" de forma atómica
--    Antes: o site e a janela de controlo faziam 2 pedidos separados
--    (terminar o atual + iniciar o próximo) e podiam ficar 2 itens no ar.
-- ---------------------------------------------------------------------

-- Limpa casos antigos com mais de um item "atual" no mesmo evento
-- (fica o que começou mais tarde).
update "dbEscalas" e
set status = 'concluido'
where e.status = 'atual'
  and exists (
    select 1 from "dbEscalas" o
    where o.evento_id = e.evento_id
      and o.status = 'atual'
      and o.id <> e.id
      and (coalesce(o.hora_inicio, 'epoch') > coalesce(e.hora_inicio, 'epoch')
           or (coalesce(o.hora_inicio, 'epoch') = coalesce(e.hora_inicio, 'epoch') and o.id > e.id))
  );

-- Garante na base de dados que só pode haver um item "atual" por evento.
create unique index if not exists "dbEscalas_um_item_atual"
  on "dbEscalas" (evento_id)
  where status = 'atual';

create or replace function public.definir_item_atual(p_evento_id bigint, p_item_id bigint default null)
returns void
language plpgsql
as $$
begin
  -- Bloqueia o evento: pedidos simultâneos para o mesmo culto ficam em fila.
  perform 1 from "dbEventos" where id = p_evento_id for update;

  update "dbEscalas"
  set status = 'concluido'
  where evento_id = p_evento_id
    and status = 'atual';

  if p_item_id is not null then
    update "dbEscalas"
    set status = 'atual', hora_inicio = now()
    where id = p_item_id
      and evento_id = p_evento_id;
  end if;
end;
$$;

grant execute on function public.definir_item_atual(bigint, bigint) to anon, authenticated;


-- ---------------------------------------------------------------------
-- 2. Hora de início do culto + mensagem livre na projeção
-- ---------------------------------------------------------------------
alter table "dbEventos" add column if not exists hora time;
alter table "dbEventos" add column if not exists mensagem_projecao text;


-- ---------------------------------------------------------------------
-- 3. Personalização da projeção (uma linha por igreja)
-- ---------------------------------------------------------------------
create table if not exists "dbLiturgiaConfig" (
  igreja_id        bigint primary key,
  logo_url         text,
  cor_fundo        text not null default '#000000',
  cor_texto        text not null default '#ffffff',
  cor_destaque     text not null default '#facc15',
  mostrar_relogio  boolean not null default true,
  mostrar_seguinte boolean not null default true,
  mensagem_espera  text,
  updated_at       timestamptz not null default now()
);

alter table "dbLiturgiaConfig" enable row level security;
drop policy if exists "acesso_publico" on "dbLiturgiaConfig";
create policy "acesso_publico" on "dbLiturgiaConfig" for all using (true) with check (true);


-- ---------------------------------------------------------------------
-- 4. Pasta pública para o logótipo da igreja
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('liturgia', 'liturgia', true)
on conflict (id) do nothing;

drop policy if exists "liturgia_ler" on storage.objects;
create policy "liturgia_ler" on storage.objects for select using (bucket_id = 'liturgia');
drop policy if exists "liturgia_enviar" on storage.objects;
create policy "liturgia_enviar" on storage.objects for insert with check (bucket_id = 'liturgia');
drop policy if exists "liturgia_atualizar" on storage.objects;
create policy "liturgia_atualizar" on storage.objects for update using (bucket_id = 'liturgia');


-- ---------------------------------------------------------------------
-- 5. Tempo real: garante que estas tabelas enviam alterações
-- ---------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['dbEscalas', 'dbEventoCargos', 'dbEventos', 'dbLiturgiaConfig'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
