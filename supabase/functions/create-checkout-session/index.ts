import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { resolverParceiro, PLANOS_COM_CUPOM } from "../_shared/parceiros.ts";
import { safeAppOrigin } from "../_shared/allowed-origin.ts";
import { PRO_ANNUAL_PRICE_ID } from "../_shared/stripe-subscription-sync.ts";
import { decidirCheckout, ERRO_CONVENIO_INDISPONIVEL, MENSAGEM_CONVENIO_INDISPONIVEL } from "../_shared/convenio.ts";
import { precosConvenio } from "../_shared/convenio-precos.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// MindMed price IDs (via secrets — nunca hardcoded)
// Só Pro Mensal e Pro Anual estão à venda; Starter e Fundador saíram da venda.
const PRICES: Record<string, string | undefined> = {
  mindmed_pro:       Deno.env.get("STRIPE_PRICE_PRO_MONTHLY"),
  mindmed_pro_anual: PRO_ANNUAL_PRICE_ID,
};

const PLAN_TO_DB: Record<string, string> = {
  mindmed_starter:   "STARTER",
  mindmed_pro:       "PRO",
  mindmed_pro_anual: "PRO",
  mindmed_fundador:  "PRO",
};

const PLANOS_ANUAIS = ["mindmed_pro_anual", "mindmed_fundador"];

const ATTR_KEYS = ["utm_source","utm_medium","utm_campaign","utm_content","utm_term","fbclid","gclid","mm_lp","landing_path","referrer","fbc","fbp"];

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[CREATE-CHECKOUT] ${step}${detailsStr}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    logStep("Function started");

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY is not set");

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

    // Require authenticated caller
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });
    const jwt = authHeader.replace("Bearer ", "");
    const { data: claims, error: authErr } = await userClient.auth.getClaims(jwt);
    if (authErr || !claims?.claims?.sub) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }
    const authedUserId = claims.claims.sub as string;
    const authedEmail = (claims.claims.email as string | undefined) ?? null;

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false }
    });

    const body = await req.json();
    const { name, whatsapp, plan = "mindmed_pro", attribution = {}, parceiro } = body;

    // Parceiro: token inválido/ausente é ignorado em silêncio
    const p = resolverParceiro(parceiro);

    // Sanitiza atribuição: só strings conhecidas, máximo 200 caracteres cada
    const attr: Record<string, string> = {};
    for (const k of ATTR_KEYS) {
      const v = attribution?.[k];
      if (typeof v === "string" && v.length > 0) attr[k] = v.slice(0, 200);
    }

    // Never trust client-supplied user identity
    const userId = authedUserId;
    const email = authedEmail ?? body.email;

    logStep("Received request", { userId, email, plan, attr });

    if (!userId || !email) {
      throw new Error("Authenticated user has no email");
    }

    if (!(plan in PRICES)) {
      throw new Error(`Invalid plan: ${plan}`);
    }

    // Atribuição first-touch salva no perfil completa o que o navegador não trouxe.
    const { data: prof } = await supabase
      .from("profiles")
      .select("utm_source, utm_medium, utm_campaign, utm_content, utm_term, gclid, fbclid, fbc, fbp, mm_lp, landing_page, plan_inicial, parceiro_slug, sindmepa_status")
      .eq("id", userId)
      .maybeSingle();
    if (prof) {
      for (const k of ["utm_source","utm_medium","utm_campaign","utm_content","utm_term","gclid","fbclid","fbc","fbp","mm_lp"] as const) {
        const v = (prof as Record<string, unknown>)[k];
        if (!attr[k] && typeof v === "string" && v) attr[k] = v.slice(0, 200);
      }
      if (!attr.landing_path && typeof prof.landing_page === "string" && prof.landing_page) attr.landing_path = prof.landing_page.slice(0, 200);
      if (typeof prof.plan_inicial === "string" && prof.plan_inicial) attr.plan_inicial = prof.plan_inicial.slice(0, 20);
    }

    // Canal do convênio: preço próprio (secrets) e teste de 7 dias na primeira assinatura.
    // Conta do convênio nunca cai no preço de tabela em silêncio.
    const { data: subAtual } = await supabase
      .from("subscriptions")
      .select("stripe_subscription_id")
      .eq("user_id", userId)
      .maybeSingle();
    const decisao = decidirCheckout({
      plan,
      parceiroSlug: prof?.parceiro_slug,
      status: prof?.sindmepa_status,
      precos: prof?.parceiro_slug ? precosConvenio(prof.parceiro_slug) : {},
      jaTeveAssinatura: !!subAtual?.stripe_subscription_id,
    });
    if (decisao.tipo === "indisponivel") {
      console.error(`[CREATE-CHECKOUT] Convênio ${prof?.parceiro_slug}: secret do preço ausente para o plano ${plan}; checkout recusado`);
      return new Response(
        JSON.stringify({ error: ERRO_CONVENIO_INDISPONIVEL, message: MENSAGEM_CONVENIO_INDISPONIVEL }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    const noConvenio = decisao.tipo === "convenio";

    // Cupom de parceiro (caminho antigo): nunca somado ao preço do convênio,
    // nem aplicado a quem teve a filiação negada.
    const filiacaoNegada = prof?.sindmepa_status === "negado" && p?.slug === prof?.parceiro_slug;
    const discounts = p && !noConvenio && !filiacaoNegada && PLANOS_COM_CUPOM.includes(plan) ? [{ coupon: p.cupom }] : undefined;
    const parceiroMeta: Record<string, string> = noConvenio
      ? { parceiro: prof!.parceiro_slug as string, convenio: prof!.parceiro_slug as string, convenio_status: String(prof!.sindmepa_status) }
      : discounts && p ? { parceiro: p.slug } : {};

    const priceId = noConvenio ? decisao.priceId : PRICES[plan];
    if (!priceId) {
      return new Response(
        JSON.stringify({ error: `Price ID não configurado para o plano: ${plan}` }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Free → Pro: sem período de teste; a garantia de 30 dias cobre o risco.
    // Só o canal do convênio tem teste antes da primeira cobrança.
    const trialDays: number | undefined = noConvenio && decisao.trialDias > 0 ? decisao.trialDias : undefined;
    logStep("Trial policy", { plan, trialDays: trialDays ?? 0, convenio: noConvenio });

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });

    // Reuse only a Stripe customer that provably belongs to this account: the id
    // stored for this user, or an e-mail match tagged with this user's id. An
    // untagged e-mail match may belong to someone else (e-mails are unconfirmed).
    const { data: subCustomer } = await supabase
      .from("subscriptions")
      .select("stripe_customer_id")
      .eq("user_id", userId)
      .not("stripe_customer_id", "is", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    let customerId: string | null = (subCustomer?.stripe_customer_id as string | undefined) ?? null;
    if (customerId) {
      const stored = await stripe.customers.retrieve(customerId).catch(() => null);
      if (!stored || (stored as Stripe.DeletedCustomer).deleted) customerId = null;
    }
    if (!customerId) {
      const customers = await stripe.customers.list({ email, limit: 10 });
      const owned = customers.data.find((c: Stripe.Customer) => !c.deleted && c.metadata?.user_id === userId);
      customerId = owned?.id ?? null;
    }

    if (customerId) {
      logStep("Found existing customer", { customerId });
    } else {
      const customer = await stripe.customers.create({
        email,
        name,
        phone: whatsapp,
        metadata: { user_id: userId }
      });
      customerId = customer.id;
      logStep("Created new customer", { customerId });
    }

    // Create checkout session with 7-day trial
    const origin = safeAppOrigin(req);

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      mode: "subscription",
      locale: "pt-BR",
      payment_method_types: ["card"],
      payment_method_collection: "always",
      billing_address_collection: "auto",
      allow_promotion_codes: false,
      ...(discounts ? { discounts } : {}),

      // Atribuição: permite ver no painel do Stripe de qual campanha veio cada assinatura
      client_reference_id: userId,

      line_items: [{ price: priceId, quantity: 1 }],

      subscription_data: {
        ...(trialDays ? {
          trial_period_days: trialDays,
          trial_settings: {
            end_behavior: { missing_payment_method: "cancel" as const },
          },
        } : {}),
        metadata: {
          user_id: userId,
          plan: plan,
          ...attr,
          ...parceiroMeta,
        },
      },

      metadata: {
        user_id: userId,
        plan: plan,
        ...attr,
        ...parceiroMeta,
      },

      custom_text: {
        submit: {
          message: trialDays
            ? "Seus 7 dias de teste começam agora e nada é cobrado neste momento. " +
              "Se você cancelar antes do fim do teste, não há cobrança. " +
              "E se depois da primeira cobrança você não estiver satisfeito, devolvemos 100% do valor em até 30 dias."
            : "A cobrança acontece agora. Garantia de 30 dias: se não estiver satisfeito, devolvemos 100% do valor, sem formulário e sem pergunta.",
        },
      },


      success_url: `${origin}/dashboard?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/precos?checkout=canceled`,
    });

    logStep("Created checkout session", { sessionId: session.id, url: session.url });

    // Vínculo com o parceiro: só quando o cupom foi aplicado e só se a conta ainda não tem vínculo.
    if (discounts && p) {
      const { error: parceiroError } = await supabase
        .from("profiles")
        .update({ parceiro_slug: p.slug })
        .eq("id", userId)
        .is("parceiro_slug", null);
      if (parceiroError) logStep("Error saving parceiro_slug", { error: parceiroError });
    }

    // Update user's subscription status to pending_checkout
    const now = new Date();
    const { error: subError } = await supabase
      .from("subscriptions")
      .upsert({
        user_id: userId,
        status: "PENDING_CHECKOUT",
        plan: PLAN_TO_DB[plan] ?? "PRO",
        plan_origem: plan,
        billing_cycle: PLANOS_ANUAIS.includes(plan) ? "ANNUAL" : "MONTHLY",
        stripe_customer_id: customerId,
        current_period_start: now.toISOString(),
        current_period_end: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        payment_provider: "stripe",
      }, {
        onConflict: "user_id",
        ignoreDuplicates: false,
      });

    if (subError) {
      logStep("Error updating subscription", { error: subError });
      // Don't throw - continue with checkout
    }

    return new Response(JSON.stringify({ url: session.url, sessionId: session.id }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
