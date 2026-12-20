REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;

-- Único acesso direto a tabela que o app faz sem login: a rota /p/<slug>.
GRANT SELECT (slug, nome, tipo, franquia_gratuita) ON public.parceiros TO anon;

-- Tabelas novas criadas por migração (papel postgres) não nascem mais abertas a anon.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM anon;

-- O padrão do papel supabase_admin pertence à plataforma; tenta e registra se não puder.
DO $$
BEGIN
  EXECUTE 'ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public REVOKE ALL ON TABLES FROM anon';
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'default privileges de supabase_admin não alterado: %', SQLERRM;
END $$;