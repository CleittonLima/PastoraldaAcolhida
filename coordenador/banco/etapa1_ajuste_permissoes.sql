-- =====================================================================
-- AJUSTE DE PERMISSÕES (corrige "permission denied for table membros")
-- Projetos novos do Supabase não liberam as tabelas automaticamente.
-- Aqui liberamos o ACESSO; quem pode ver/mexer em cada linha continua
-- sendo controlado pelas regras de segurança (RLS) da Etapa 1.
-- Pode rodar quantas vezes quiser.
-- =====================================================================
grant usage on schema public to anon, authenticated;

-- Usuários logados: acesso às tabelas (as regras RLS filtram o que cada um vê)
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

-- Visitantes (antes do login): só o nome/logo do sistema
grant select on public.config to anon;
revoke all on public.membros_publico from anon;

-- Tabelas criadas no futuro já nascem liberadas do mesmo jeito
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;
alter default privileges in schema public grant execute on functions to authenticated;

-- Fotos (caso o ajuste anterior não tenha sido rodado)
drop policy if exists fotos_ler on storage.objects;
create policy fotos_ler on storage.objects for select to authenticated using (bucket_id = 'fotos');
