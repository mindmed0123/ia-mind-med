ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS convenio_origem text;

-- Contas que já consentiram só podem ter vindo pelo link: origem conhecida. Nenhum vínculo é alterado.
UPDATE public.profiles
SET convenio_origem = parceiro_slug
WHERE convenio_origem IS NULL
  AND parceiro_slug IN ('sindmepa')
  AND sindmepa_consentimento_em IS NOT NULL;

-- Mantenha a lista de slugs igual a supabase/functions/_shared/convenio.ts
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_convenio_origem_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_convenio_origem_check
  CHECK (convenio_origem IS NULL OR convenio_origem IN ('sindmepa'));

COMMENT ON COLUMN public.profiles.convenio_origem IS 'Rastro de origem: a conta foi criada pelo link exclusivo deste convênio. Não liga restrição de parceiro, não dá desconto e não muda o produto. Escrita exclusiva do servidor.';
COMMENT ON COLUMN public.profiles.parceiro_slug IS 'Vínculo com parceiro. Gravado somente pelo servidor e apenas quando nulo: ao registrar o consentimento do convênio, ou no checkout com cupom. Nunca na criação da conta.';

CREATE OR REPLACE FUNCTION public.proteger_campos_sindmepa()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user IN ('authenticated','anon') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.sindmepa_cpf := NULL; NEW.sindmepa_consentimento_em := NULL; NEW.sindmepa_consentimento_versao := NULL;
      NEW.sindmepa_consentimento_ip := NULL; NEW.sindmepa_status := NULL; NEW.sindmepa_confirmado_em := NULL;
      NEW.convenio_origem := NULL;
    ELSIF NEW.sindmepa_cpf IS DISTINCT FROM OLD.sindmepa_cpf
       OR NEW.sindmepa_consentimento_em IS DISTINCT FROM OLD.sindmepa_consentimento_em
       OR NEW.sindmepa_consentimento_versao IS DISTINCT FROM OLD.sindmepa_consentimento_versao
       OR NEW.sindmepa_consentimento_ip IS DISTINCT FROM OLD.sindmepa_consentimento_ip
       OR NEW.sindmepa_status IS DISTINCT FROM OLD.sindmepa_status
       OR NEW.sindmepa_confirmado_em IS DISTINCT FROM OLD.sindmepa_confirmado_em
       OR NEW.convenio_origem IS DISTINCT FROM OLD.convenio_origem THEN
      RAISE EXCEPTION 'Os dados do convênio só podem ser alterados pelo servidor';
    END IF;
  END IF;
  RETURN NEW;
END $$;

-- A criação da conta guarda só a origem; o vínculo (parceiro_slug) nasce do consentimento.
-- A chave antiga convenio_slug é lida apenas como origem, para a versão do app ainda no ar.
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_trial_days INTEGER; v_has_manual_trial BOOLEAN; v_plan plan_type; v_credits INTEGER;
  v_org_id UUID; v_full_name TEXT; m jsonb; v_origem TEXT;
BEGIN
  m := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
  v_has_manual_trial := (m ? 'trial_days') AND COALESCE(m->>'trial_days', '') ~ '^[0-9]{1,4}$';
  v_trial_days := CASE WHEN v_has_manual_trial THEN LEAST(GREATEST((m->>'trial_days')::integer, 1), 15) ELSE NULL END;
  v_full_name := m->>'full_name';
  v_origem := COALESCE(NULLIF(m->>'convenio_origem',''), NULLIF(m->>'convenio_slug',''));
  IF v_has_manual_trial AND v_trial_days > 7 THEN v_plan := 'PRO'; v_credits := NULL;
  ELSE v_plan := 'STARTER'; v_credits := 10; END IF;

  INSERT INTO public.profiles (id, email, full_name, utm_source, utm_medium, utm_campaign, utm_content, utm_term,
    mm_lp, fbc, fbp, gclid, fbclid, landing_page, plan_inicial, convenio_origem)
  VALUES (NEW.id, NEW.email, v_full_name,
    NULLIF(m->>'utm_source',''), NULLIF(m->>'utm_medium',''), NULLIF(m->>'utm_campaign',''),
    NULLIF(m->>'utm_content',''), NULLIF(m->>'utm_term',''),
    NULLIF(m->>'mm_lp',''), NULLIF(m->>'fbc',''), NULLIF(m->>'fbp',''), NULLIF(m->>'gclid',''),
    LEFT(NULLIF(m->>'fbclid',''), 500), NULLIF(m->>'landing_page',''),
    CASE WHEN m->>'plan_inicial' IN ('free','pro_mensal','pro_anual') THEN m->>'plan_inicial' ELSE NULL END,
    CASE WHEN v_origem IN ('sindmepa') THEN v_origem ELSE NULL END);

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