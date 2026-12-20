-- O pepper nasce aqui, dentro do banco, e fica escrito apenas no corpo da função:
-- não existe em nenhum arquivo do repositório.
DO $mig$
DECLARE
  pepper text := encode(extensions.gen_random_bytes(32), 'hex');
BEGIN
  EXECUTE format($f$
    CREATE OR REPLACE FUNCTION public.encrypt_cpf(cpf_plain text)
    RETURNS text
    LANGUAGE sql
    IMMUTABLE SECURITY DEFINER
    SET search_path TO 'public', 'extensions'
    AS $body$
      SELECT CASE
        WHEN cpf_plain IS NULL OR cpf_plain = '' THEN NULL
        ELSE encode(extensions.hmac(convert_to(cpf_plain, 'UTF8'), decode(%L, 'hex'), 'sha256'), 'hex')
      END;
    $body$
  $f$, pepper);
END
$mig$;

-- Reescreve as colunas geradas no lugar (PostgreSQL 17): recalcula todas as linhas
-- e refaz os índices, sem DROP COLUMN e sem disparar triggers de updated_at.
ALTER TABLE public.patients
  ALTER COLUMN cpf_hash SET EXPRESSION AS (public.encrypt_cpf(cpf));
ALTER TABLE public.teleconsultas
  ALTER COLUMN patient_cpf_hash SET EXPRESSION AS (public.encrypt_cpf(patient_cpf));

-- authenticated e service_role mantêm EXECUTE: a coluna gerada é calculada com o
-- papel de quem grava a linha, e sem EXECUTE o insert de paciente falha (medido).
REVOKE EXECUTE ON FUNCTION public.encrypt_cpf(text) FROM PUBLIC, anon;

COMMENT ON FUNCTION public.encrypt_cpf(text) IS
  'HMAC-SHA256 do CPF com pepper fixo no corpo da função. Não é cifragem: serve só para busca por igualdade.';
COMMENT ON COLUMN public.patients.cpf_hash IS
  'HMAC-SHA256 do CPF (pepper no corpo de encrypt_cpf), só para busca por igualdade. O CPF em texto puro continua na coluna cpf desta mesma linha.';
COMMENT ON COLUMN public.teleconsultas.patient_cpf_hash IS
  'HMAC-SHA256 do CPF do paciente (pepper no corpo de encrypt_cpf), só para busca por igualdade. O CPF em texto puro continua na coluna patient_cpf desta mesma linha.';