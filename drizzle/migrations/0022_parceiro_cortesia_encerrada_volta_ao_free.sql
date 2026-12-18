CREATE OR REPLACE FUNCTION public.admin_parceiro_vincular_conta(p_slug text, p_email text, p_actor uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_uid uuid; v_anterior uuid; v_sub public.subscriptions%ROWTYPE; v_cortesia text;
  v_fim timestamptz := now() + interval '10 years'; v_encerrada boolean := false;
BEGIN
  SELECT conta_id INTO v_anterior FROM public.parceiros WHERE slug = p_slug;
  IF NOT FOUND THEN RAISE EXCEPTION 'PARCEIRO_NAO_ENCONTRADO'; END IF;
  SELECT id INTO v_uid FROM public.profiles WHERE lower(email) = lower(trim(p_email)) ORDER BY created_at LIMIT 1;
  IF v_uid IS NULL THEN RAISE EXCEPTION 'CONTA_NAO_ENCONTRADA'; END IF;
  IF EXISTS (SELECT 1 FROM public.parceiros WHERE conta_id = v_uid AND slug <> p_slug) THEN
    RAISE EXCEPTION 'CONTA_DE_OUTRO_PARCEIRO';
  END IF;
  UPDATE public.parceiros SET conta_id = v_uid WHERE slug = p_slug;

  -- A conta que deixou de ser a do parceiro perde só a cortesia dada por este vínculo
  -- e volta a ser uma conta gratuita comum (uma assinatura paga futura é reconhecida).
  IF v_anterior IS NOT NULL AND v_anterior <> v_uid THEN
    UPDATE public.subscriptions
      SET status = 'CANCELED'::subscription_status, current_period_end = now(),
          plan_origem = 'mindmed_free', updated_at = now()
      WHERE user_id = v_anterior AND plan_origem = 'courtesy_admin'
        AND stripe_subscription_id IS NULL AND status = 'ACTIVE';
    v_encerrada := FOUND;
  END IF;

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
    jsonb_build_object('parceiro', p_slug, 'cortesia', v_cortesia, 'ate', CASE WHEN v_cortesia = 'concedida' THEN v_fim END,
      'conta_anterior', v_anterior, 'cortesia_anterior_encerrada', v_encerrada), p_actor);
  RETURN jsonb_build_object('ok', true, 'cortesia', v_cortesia, 'cortesia_anterior_encerrada', v_encerrada);
END $$;
REVOKE ALL ON FUNCTION public.admin_parceiro_vincular_conta(text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_parceiro_vincular_conta(text, text, uuid) TO service_role;