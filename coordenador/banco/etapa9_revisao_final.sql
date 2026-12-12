-- =====================================================================
-- ETAPA 9 — Revisão final de segurança
-- Fecha as funções do banco para quem NÃO está logado.
-- (Elas já conferiam quem chama; isto é só uma camada a mais.)
-- Pode rodar quantas vezes quiser.
-- =====================================================================

-- 1) Ninguém de fora (anon/public) executa funções do esquema public
revoke execute on all functions in schema public from public, anon;

-- 2) Quem está logado (membros e coordenadores) continua podendo usar
grant execute on all functions in schema public to authenticated;

-- 3) Funções criadas no futuro já nascem fechadas para quem não está logado
alter default privileges in schema public revoke execute on functions from public, anon;
alter default privileges in schema public grant execute on functions to authenticated;

notify pgrst, 'reload schema';
