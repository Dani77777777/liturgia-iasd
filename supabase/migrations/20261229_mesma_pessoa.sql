-- =====================================================================
-- Liturgia IASD — funções que a mesma pessoa pode fazer (29/12/2026)
-- Executar no Supabase: Dashboard › SQL Editor › colar › Run.
-- É seguro executar mais do que uma vez. Não muda nenhuma escala.
--
-- Precisa de 20261228_escala_geral.sql.
--    combina_com   ids de outras funções que quem faz esta também pode fazer
--                  no mesmo dia, ex.: Entrada e Tribuna. Continuam a ser
--                  funções separadas. Vale nos dois sentidos: a escala
--                  sugere a pessoa e não avisa que tem duas funções.
-- Escolhe-se no site, em Definições › Funções.
-- =====================================================================

alter table public."dbFuncoes" add column if not exists combina_com bigint[] not null default '{}';

notify pgrst, 'reload schema';

select 'Feito. Escolher no site, em Definições › Funções, o que a mesma pessoa pode fazer.' as resultado;
