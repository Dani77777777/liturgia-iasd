-- =====================================================================
-- Liturgia IASD — itens flexíveis (28/09/2026)
-- Executar DEPOIS de 20260927_melhorias_liturgia.sql, no SQL Editor.
-- É seguro executar mais do que uma vez.
--
-- Cada item da escala passa a poder ter várias pessoas (ou ligações a
-- funções como "Pregador") e música ao mesmo tempo. As colunas antigas
-- (pessoa_id, pessoa_nome, substituto_id...) continuam a ser preenchidas
-- com a primeira pessoa, para versões antigas do programa.
-- =====================================================================

alter table "dbEscalas" add column if not exists participantes jsonb;

-- Converte o que já existe: a pessoa de cada item passa a ser o 1.º participante.
update "dbEscalas" e
set participantes = case
  when e.pessoa_id is not null or nullif(e.pessoa_nome, '') is not null then
    jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
      'pessoa_id', e.pessoa_id,
      'nome', coalesce((select m.nome from "dbMembros" m where m.id = e.pessoa_id), nullif(e.pessoa_nome, '')),
      'substituto_id', e.substituto_id,
      'substituto_nome', (select s.nome from "dbMembros" s where s.id = e.substituto_id),
      'motivo_substitucao', e.motivo_substitucao
    )))
  when e.tipo = 'responsabilidade' then '[{}]'::jsonb  -- lugar por preencher
  else '[]'::jsonb
end
where e.participantes is null;
