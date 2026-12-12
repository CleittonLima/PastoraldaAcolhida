-- =====================================================================
--  AJUSTE — Vários contatos da coordenação (nome + WhatsApp)
--  Cole no SQL Editor do Supabase e clique em Run (pode rodar de novo).
-- =====================================================================
alter table public.config add column if not exists contatos jsonb not null default '[]'::jsonb;

-- O número que já estava cadastrado vira o primeiro contato da lista
update public.config
   set contatos = jsonb_build_array(jsonb_build_object('nome', 'Coordenação', 'telefone', whatsapp_coordenador))
 where whatsapp_coordenador is not null and contatos = '[]'::jsonb;

notify pgrst, 'reload schema';
