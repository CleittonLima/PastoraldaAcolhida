-- =====================================================================
--  ETAPA 4C — Nome e logo da paróquia (tela de boas-vindas)
--  Cole no SQL Editor do Supabase e clique em Run (pode rodar de novo).
-- =====================================================================
alter table public.config add column if not exists paroquia_nome text default 'Paróquia Nossa Senhora do Rosário';
alter table public.config add column if not exists paroquia_logo_url text;
update public.config set paroquia_nome = 'Paróquia Nossa Senhora do Rosário' where paroquia_nome is null;
