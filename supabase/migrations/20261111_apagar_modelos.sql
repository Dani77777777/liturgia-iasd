-- =====================================================================
-- Liturgia IASD — poder apagar modelos com programas (11/11/2026)
-- Executar no Supabase: Dashboard › SQL Editor › colar › Run.
-- É seguro executar mais do que uma vez.
--
-- Antes: apagar um modelo dava erro se já houvesse programas (dbEventos)
-- criados a partir dele, por causa da chave estrangeira modelo_id.
-- Agora: ao apagar o modelo, os programas ficam e só perdem a ligação
-- (modelo_id passa a null); as funções do modelo (dbModeloCargos) vão com ele.
-- =====================================================================

do $$
declare
  r record;
begin
  -- Remove as chaves estrangeiras atuais, seja qual for o nome que tenham.
  for r in
    select c.conname, c.conrelid::regclass as tabela
    from pg_constraint c
    where c.contype = 'f'
      and c.confrelid = '"dbLiturgiaModelos"'::regclass
      and c.conrelid in ('"dbEventos"'::regclass, '"dbModeloCargos"'::regclass)
  loop
    execute format('alter table %s drop constraint %I', r.tabela, r.conname);
  end loop;
end $$;

-- Programas: mantêm-se, só perdem a ligação ao modelo.
alter table "dbEventos"
  add constraint "dbEventos_modelo_id_fkey"
  foreign key (modelo_id) references "dbLiturgiaModelos"(id) on delete set null;

-- Funções do modelo: só fazem sentido com o modelo, apagam-se com ele.
alter table "dbModeloCargos"
  add constraint "dbModeloCargos_modelo_id_fkey"
  foreign key (modelo_id) references "dbLiturgiaModelos"(id) on delete cascade;
