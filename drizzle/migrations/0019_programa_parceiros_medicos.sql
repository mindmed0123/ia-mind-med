CREATE TABLE public.parceiros (
  slug text PRIMARY KEY,
  nome text NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('convenio','medico')),
  franquia_gratuita integer NOT NULL DEFAULT 5,
  comissao_pct numeric(5,2) NOT NULL DEFAULT 0,
  somente_documentacao boolean NOT NULL DEFAULT false,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  conta_id uuid UNIQUE REFERENCES public.profiles(id) ON DELETE SET NULL,
  CONSTRAINT parceiros_slug_formato CHECK (slug ~ '^[a-z0-9-]{2,40}$'),
  CONSTRAINT parceiros_nome_tamanho CHECK (length(trim(nome)) BETWEEN 1 AND 120),
  CONSTRAINT parceiros_franquia_faixa CHECK (franquia_gratuita BETWEEN 1 AND 200),
  CONSTRAINT parceiros_comissao_faixa CHECK (comissao_pct BETWEEN 0 AND 100),
  CONSTRAINT parceiros_medico_sem_restricao CHECK (tipo <> 'medico' OR somente_documentacao = false)
);
COMMENT ON TABLE public.parceiros IS 'Fonte da verdade do catálogo de parceiros. Escrita exclusiva do servidor.';
COMMENT ON COLUMN public.parceiros.conta_id IS 'Conta do próprio parceiro: é ela que enxerga o painel /parceiro.';

GRANT SELECT (slug, nome, tipo, franquia_gratuita) ON public.parceiros TO anon, authenticated;
GRANT ALL ON public.parceiros TO service_role;
ALTER TABLE public.parceiros ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Parceiros ativos: leitura das colunas públicas" ON public.parceiros
  FOR SELECT TO anon, authenticated USING (ativo);

INSERT INTO public.parceiros (slug, nome, tipo, franquia_gratuita, comissao_pct, somente_documentacao) VALUES
  ('sbacv', 'SBACV', 'convenio', 5, 0, false),
  ('sindmepa', 'SINDMEPA', 'convenio', 5, 0, true);

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS franquia_total integer NOT NULL DEFAULT 5;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_franquia_total_faixa CHECK (franquia_total BETWEEN 1 AND 200);
COMMENT ON COLUMN public.profiles.franquia_total IS 'Consultas gratuitas da conta, sem renovação. Gravado pelo servidor na criação da conta (5, ou a franquia do parceiro de origem).';
ALTER TABLE public.profiles ADD CONSTRAINT profiles_parceiro_slug_fkey FOREIGN KEY (parceiro_slug) REFERENCES public.parceiros(slug);
CREATE INDEX IF NOT EXISTS profiles_parceiro_slug_idx ON public.profiles (parceiro_slug) WHERE parceiro_slug IS NOT NULL;

-- A restrição passa a ser lida da tabela; desativar o parceiro não muda quem já entrou.
CREATE OR REPLACE FUNCTION public.parceiro_somente_documentacao(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p JOIN public.parceiros r ON r.slug = p.parceiro_slug
    WHERE p.id = _user_id AND r.somente_documentacao)
$$;

CREATE OR REPLACE FUNCTION public.proteger_franquia_profiles()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user IN ('authenticated','anon') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.consultas_gratuitas_usadas := 0;
      NEW.franquia_total := 5;
    ELSIF NEW.consultas_gratuitas_usadas IS DISTINCT FROM OLD.consultas_gratuitas_usadas THEN
      RAISE EXCEPTION 'O contador de consultas gratuitas só pode ser alterado pelo servidor';
    ELSIF NEW.franquia_total IS DISTINCT FROM OLD.franquia_total THEN
      RAISE EXCEPTION 'O total de consultas gratuitas só pode ser alterado pelo servidor';
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.enforce_free_laudo_limit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_used integer; v_total integer;
BEGIN
  IF NEW.user_id IS NULL OR public.is_paid_user(NEW.user_id) THEN RETURN NEW; END IF;
  IF NEW.is_demo THEN RETURN NEW; END IF;
  SELECT consultas_gratuitas_usadas, franquia_total INTO v_used, v_total FROM public.profiles WHERE id = NEW.user_id;
  v_total := COALESCE(v_total, 5);
  IF COALESCE(v_used,0) >= v_total THEN
    RAISE EXCEPTION 'FRANQUIA_ESGOTADA' USING ERRCODE = 'P0001',
      HINT = format('Suas %s consultas gratuitas foram utilizadas. Escolha um plano para continuar.', v_total);
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.free_usage()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_uid uuid := auth.uid(); v_chat integer; v_used integer; v_total integer; v_paid boolean;
BEGIN
  IF v_uid IS NULL THEN RETURN NULL; END IF;
  v_paid := public.is_paid_user(v_uid);
  SELECT chat INTO v_chat FROM public.usage_counters WHERE user_id = v_uid AND month = date_trunc('month', now())::date;
  SELECT consultas_gratuitas_usadas, franquia_total INTO v_used, v_total FROM public.profiles WHERE id = v_uid;
  v_used := COALESCE(v_used,0); v_total := COALESCE(v_total,5);
  RETURN jsonb_build_object('paid', v_paid, 'assinante', v_paid,
    'laudos', v_used, 'laudos_limit', v_total,
    'franquia_total', v_total, 'franquia_usada', v_used, 'franquia_restante', GREATEST(v_total - v_used, 0),
    'chat', COALESCE(v_chat,0), 'chat_limit', 10);
END $$;

CREATE OR REPLACE FUNCTION public.check_and_consume_quota()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_uid uuid := auth.uid(); v_used integer; v_total integer;
BEGIN
  IF v_uid IS NULL THEN RETURN jsonb_build_object('allowed', false, 'reason', 'not_authenticated', 'remaining', 0); END IF;
  IF public.is_paid_user(v_uid) THEN RETURN jsonb_build_object('allowed', true, 'plan', 'pro', 'remaining', null, 'unlimited', true); END IF;
  SELECT consultas_gratuitas_usadas, franquia_total INTO v_used, v_total FROM public.profiles WHERE id = v_uid;
  v_used := COALESCE(v_used, 0); v_total := COALESCE(v_total, 5);
  IF v_used >= v_total THEN RETURN jsonb_build_object('allowed', false, 'reason', 'quota_exceeded', 'code', 'FRANQUIA_ESGOTADA', 'remaining', 0, 'plan', 'free', 'franquia_total', v_total); END IF;
  RETURN jsonb_build_object('allowed', true, 'plan', 'free', 'remaining', v_total - v_used, 'unlimited', false, 'franquia_total', v_total);
END $$;

-- Criação da conta: o link do convênio grava só a origem; o link de um parceiro
-- médico ativo grava o vínculo e a franquia dele. Convênio nunca vincula aqui.
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_trial_days INTEGER; v_has_manual_trial BOOLEAN; v_plan plan_type; v_credits INTEGER;
  v_org_id UUID; v_full_name TEXT; m jsonb; v_origem TEXT;
  v_ref TEXT; v_parc_slug TEXT; v_franquia INTEGER;
BEGIN
  m := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
  v_has_manual_trial := (m ? 'trial_days') AND COALESCE(m->>'trial_days', '') ~ '^[0-9]{1,4}$';
  v_trial_days := CASE WHEN v_has_manual_trial THEN LEAST(GREATEST((m->>'trial_days')::integer, 1), 15) ELSE NULL END;
  v_full_name := m->>'full_name';
  v_origem := COALESCE(NULLIF(m->>'convenio_origem',''), NULLIF(m->>'convenio_slug',''));
  v_ref := lower(trim(COALESCE(m->>'parceiro_ref','')));
  IF v_ref ~ '^[a-z0-9-]{2,40}$' THEN
    SELECT slug, franquia_gratuita INTO v_parc_slug, v_franquia
    FROM public.parceiros WHERE slug = v_ref AND ativo AND tipo = 'medico';
  END IF;
  IF v_has_manual_trial AND v_trial_days > 7 THEN v_plan := 'PRO'; v_credits := NULL;
  ELSE v_plan := 'STARTER'; v_credits := 10; END IF;

  INSERT INTO public.profiles (id, email, full_name, utm_source, utm_medium, utm_campaign, utm_content, utm_term,
    mm_lp, fbc, fbp, gclid, fbclid, landing_page, plan_inicial, convenio_origem, parceiro_slug, franquia_total)
  VALUES (NEW.id, NEW.email, v_full_name,
    NULLIF(m->>'utm_source',''), NULLIF(m->>'utm_medium',''), NULLIF(m->>'utm_campaign',''),
    NULLIF(m->>'utm_content',''), NULLIF(m->>'utm_term',''),
    NULLIF(m->>'mm_lp',''), NULLIF(m->>'fbc',''), NULLIF(m->>'fbp',''), NULLIF(m->>'gclid',''),
    LEFT(NULLIF(m->>'fbclid',''), 500), NULLIF(m->>'landing_page',''),
    CASE WHEN m->>'plan_inicial' IN ('free','pro_mensal','pro_anual') THEN m->>'plan_inicial' ELSE NULL END,
    CASE WHEN v_origem IN ('sindmepa') THEN v_origem ELSE NULL END,
    v_parc_slug, COALESCE(v_franquia, 5));

  IF v_has_manual_trial THEN
    INSERT INTO public.subscriptions (user_id, plan, status, current_period_start, current_period_end, trial_start, trial_end, remaining_starter_credits, quota_used)
    VALUES (NEW.id, v_plan, 'TRIALING', now(), now() + (v_trial_days || ' days')::interval, now(), now() + (v_trial_days || ' days')::interval, v_credits, 0);
  ELSE
    INSERT INTO public.subscriptions (user_id, plan, status, current_period_start, current_period_end, trial_start, trial_end, remaining_starter_credits, quota_used, plan_origem)
    VALUES (NEW.id, v_plan, 'PENDING_CHECKOUT', now(), now(), NULL, NULL, v_credits, 0, 'mindmed_free');
  END IF;

  INSERT INTO public.organizations (name, owner_id)
  VALUES (COALESCE(v_full_name, split_part(NEW.email, '@', 1)) || ' - Consultório', NEW.id)
  RETURNING id INTO v_org_id;
  INSERT INTO public.organization_members (organization_id, user_id, role, display_name) VALUES (v_org_id, NEW.id, 'owner', v_full_name);
  INSERT INTO public.appointment_types (organization_id, name, duration_minutes, color, display_order) VALUES
    (v_org_id, 'Primeira consulta', 60, '#3b82f6', 1), (v_org_id, 'Retorno', 30, '#10b981', 2),
    (v_org_id, 'Avaliação', 45, '#f59e0b', 3), (v_org_id, 'Teleconsulta', 30, '#8b5cf6', 4);
  RETURN NEW;
END;
$function$;

-- Números de um parceiro. "Ativa" = assinatura no Stripe em ACTIVE, ou em TRIALING ainda dentro do teste.
-- Base da comissão: valor mensal das que já pagam (anual conta 1/12; em teste ainda não entra).
CREATE OR REPLACE FUNCTION public.parceiro_metricas(p_slug text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH contas AS (SELECT id FROM public.profiles WHERE parceiro_slug = p_slug),
  subs AS (
    SELECT s.status, s.amount_cents, s.billing_interval
    FROM public.subscriptions s JOIN contas c ON c.id = s.user_id
    WHERE s.stripe_subscription_id IS NOT NULL
      AND (s.status = 'ACTIVE' OR (s.status = 'TRIALING' AND (s.trial_end IS NULL OR s.trial_end > now())))
  )
  SELECT jsonb_build_object(
    'cadastros', (SELECT count(*) FROM contas),
    'assinaturas_ativas', (SELECT count(*) FROM subs),
    'base_mes_centavos', (SELECT COALESCE(round(sum(CASE
        WHEN status = 'ACTIVE' AND amount_cents IS NOT NULL
          THEN CASE WHEN billing_interval = 'year' THEN amount_cents / 12.0 ELSE amount_cents END
        ELSE 0 END)), 0) FROM subs))
$$;
REVOKE ALL ON FUNCTION public.parceiro_metricas(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.parceiro_metricas(text) TO service_role;

-- Painel do próprio parceiro: só devolve dados de quem é a conta vinculada.
CREATE OR REPLACE FUNCTION public.parceiro_painel()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v public.parceiros%ROWTYPE; m jsonb; v_ativas integer;
BEGIN
  IF auth.uid() IS NULL THEN RETURN NULL; END IF;
  SELECT * INTO v FROM public.parceiros WHERE conta_id = auth.uid();
  IF NOT FOUND THEN RETURN NULL; END IF;
  m := public.parceiro_metricas(v.slug);
  v_ativas := (m->>'assinaturas_ativas')::integer;
  RETURN jsonb_build_object(
    'slug', v.slug, 'nome', v.nome, 'ativo', v.ativo,
    'franquia_gratuita', v.franquia_gratuita, 'comissao_pct', v.comissao_pct,
    'cadastros', (m->>'cadastros')::integer,
    'assinaturas_ativas', v_ativas,
    'meta', 50, 'faltam', GREATEST(50 - v_ativas, 0),
    'comissao_mes_centavos', round((m->>'base_mes_centavos')::numeric * v.comissao_pct / 100));
END $$;
REVOKE ALL ON FUNCTION public.parceiro_painel() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.parceiro_painel() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_parceiros_lista()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'slug', r.slug, 'nome', r.nome, 'tipo', r.tipo, 'franquia_gratuita', r.franquia_gratuita,
    'comissao_pct', r.comissao_pct, 'somente_documentacao', r.somente_documentacao, 'ativo', r.ativo,
    'created_at', r.created_at,
    'conta_email', (SELECT email FROM public.profiles WHERE id = r.conta_id),
    'cadastros', (x.m->>'cadastros')::integer,
    'assinaturas_ativas', (x.m->>'assinaturas_ativas')::integer,
    'comissao_mes_centavos', round((x.m->>'base_mes_centavos')::numeric * r.comissao_pct / 100)
  ) ORDER BY r.created_at DESC, r.slug), '[]'::jsonb)
  FROM public.parceiros r CROSS JOIN LATERAL (SELECT public.parceiro_metricas(r.slug) AS m) x
$$;
REVOKE ALL ON FUNCTION public.admin_parceiros_lista() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_parceiros_lista() TO service_role;

-- Liga uma conta existente ao parceiro e concede o Pro de cortesia, sem Stripe.
-- Quem já tem assinatura viva no Stripe não é tocado.
CREATE OR REPLACE FUNCTION public.admin_parceiro_vincular_conta(p_slug text, p_email text, p_actor uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_uid uuid; v_sub public.subscriptions%ROWTYPE; v_cortesia text; v_fim timestamptz := now() + interval '10 years';
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.parceiros WHERE slug = p_slug) THEN
    RAISE EXCEPTION 'PARCEIRO_NAO_ENCONTRADO';
  END IF;
  SELECT id INTO v_uid FROM public.profiles WHERE lower(email) = lower(trim(p_email)) ORDER BY created_at LIMIT 1;
  IF v_uid IS NULL THEN RAISE EXCEPTION 'CONTA_NAO_ENCONTRADA'; END IF;
  IF EXISTS (SELECT 1 FROM public.parceiros WHERE conta_id = v_uid AND slug <> p_slug) THEN
    RAISE EXCEPTION 'CONTA_DE_OUTRO_PARCEIRO';
  END IF;
  UPDATE public.parceiros SET conta_id = v_uid WHERE slug = p_slug;

  SELECT * INTO v_sub FROM public.subscriptions WHERE user_id = v_uid;
  IF v_sub.stripe_subscription_id IS NOT NULL AND v_sub.status IN ('ACTIVE','TRIALING','PAST_DUE') THEN
    v_cortesia := 'ja_assinante';
  ELSE
    INSERT INTO public.subscriptions (user_id, plan, status, current_period_start, current_period_end, payment_provider, plan_origem)
    VALUES (v_uid, 'PRO'::plan_type, 'ACTIVE'::subscription_status, now(), v_fim, 'courtesy', 'courtesy_admin')
    ON CONFLICT (user_id) DO UPDATE
      SET plan = 'PRO'::plan_type, status = 'ACTIVE'::subscription_status,
          current_period_start = now(), current_period_end = v_fim,
          trial_start = NULL, trial_end = NULL,
          payment_provider = 'courtesy', plan_origem = 'courtesy_admin', updated_at = now();
    v_cortesia := 'concedida';
  END IF;

  INSERT INTO public.audit_logs(entity, entity_id, action, diff, user_id)
  VALUES ('PARCEIRO', v_uid, 'PARCEIRO_CONTA_VINCULADA',
    jsonb_build_object('parceiro', p_slug, 'cortesia', v_cortesia, 'ate', CASE WHEN v_cortesia = 'concedida' THEN v_fim END), p_actor);
  RETURN jsonb_build_object('ok', true, 'cortesia', v_cortesia);
END $$;
REVOKE ALL ON FUNCTION public.admin_parceiro_vincular_conta(text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_parceiro_vincular_conta(text, text, uuid) TO service_role;