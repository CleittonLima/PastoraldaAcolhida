-- =====================================================================
--  ETAPA 4D — Missas que não são toda semana
--  Ex.: "1ª sexta do mês", "2ª e 4ª quinta", "último domingo".
--  Cole no SQL Editor do Supabase e clique em Run (pode rodar de novo).
-- =====================================================================
-- semanas = em quais semanas do mês acontece (1 a 5; -1 = última)
-- vazio/nulo = toda semana
alter table public.horarios add column if not exists semanas smallint[];
alter table public.horarios drop constraint if exists horarios_semanas_validas;
alter table public.horarios add constraint horarios_semanas_validas
  check (semanas is null or semanas <@ array[1,2,3,4,5,-1]::smallint[]);
