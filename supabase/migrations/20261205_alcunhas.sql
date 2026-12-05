-- =====================================================================
-- Liturgia IASD — alcunhas dos membros (05/12/2026)
-- Executar no Supabase: Dashboard › SQL Editor › colar › Run.
-- É seguro executar mais do que uma vez.
--
-- A alcunha é o nome que aparece no cartão do OBS/Streamlabs em vez do
-- nome completo. Fica numa tabela só da liturgia: a tabela "dbMembros"
-- (e o nome completo) é partilhada com outro programa e não é alterada.
-- =====================================================================

create table if not exists "dbLiturgiaAlcunhas" (
  membro_id  bigint primary key references "dbMembros"(id) on delete cascade,
  alcunha    text not null check (char_length(btrim(alcunha)) between 1 and 40),
  updated_at timestamptz not null default now()
);

alter table "dbLiturgiaAlcunhas" enable row level security;
drop policy if exists "acesso_publico" on "dbLiturgiaAlcunhas";
create policy "acesso_publico" on "dbLiturgiaAlcunhas" for all using (true) with check (true);
