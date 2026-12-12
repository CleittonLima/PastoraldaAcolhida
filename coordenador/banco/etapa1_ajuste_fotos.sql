-- AJUSTE DA ETAPA 1 (rode só se você JÁ rodou o etapa1_supabase.sql antes)
-- Permite trocar a foto do perfil depois de enviada.
create policy fotos_ler on storage.objects for select to authenticated
  using (bucket_id = 'fotos');
