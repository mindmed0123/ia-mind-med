// Administração do convênio: lista os pendentes e confirma ou nega a filiação.
// Negar nunca cancela, bloqueia nem cobra: só muda a próxima renovação.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { z } from 'npm:zod@3.23.8'
import Stripe from 'https://esm.sh/stripe@18.5.0'
import { PRO_ANNUAL_PRICE_ID } from '../_shared/stripe-subscription-sync.ts'
import { precosConvenio } from '../_shared/convenio-precos.ts'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

const Body = z.discriminatedUnion('acao', [
  z.object({ acao: z.literal('listar') }),
  z.object({ acao: z.literal('decidir'), user_id: z.string().uuid(), decisao: z.enum(['confirmado', 'negado']) }),
])

// deno-lint-ignore no-explicit-any
type Db = any

/** Próxima renovação no valor de tabela. Sem proração: nada é cobrado agora nem retroativamente. */
async function renovarNoValorDeTabela(admin: Db, userId: string): Promise<'tabela' | 'sem_assinatura' | 'falhou'> {
  try {
    const { data: sub } = await admin
      .from('subscriptions').select('stripe_subscription_id').eq('user_id', userId).maybeSingle()
    if (!sub?.stripe_subscription_id) return 'sem_assinatura'
    const stripeKey = Deno.env.get('STRIPE_SECRET_KEY')
    if (!stripeKey) return 'falhou'
    const stripe = new Stripe(stripeKey, { apiVersion: '2025-08-27.basil' })
    const s = await stripe.subscriptions.retrieve(sub.stripe_subscription_id)
    if (!['active', 'trialing', 'past_due'].includes(s.status)) return 'sem_assinatura'
    const item = s.items.data[0]
    const p = precosConvenio('sindmepa')
    const tabela = item?.price?.id === p.mensal ? Deno.env.get('STRIPE_PRICE_PRO_MONTHLY')
      : item?.price?.id === p.anual ? PRO_ANNUAL_PRICE_ID
      : null
    if (!item || !tabela) return 'sem_assinatura' // não está no preço do convênio
    await stripe.subscriptions.update(s.id, {
      items: [{ id: item.id, price: tabela }],
      proration_behavior: 'none',
    })
    return 'tabela'
  } catch (e) {
    console.error('[CONVENIO] falha ao levar a renovação ao valor de tabela', e instanceof Error ? e.message : e)
    return 'falhou'
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  try {
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
    if (!token) return json({ error: 'Unauthorized' }, 401)
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false },
    })
    const { data: userData, error: userErr } = await admin.auth.getUser(token)
    if (userErr || !userData?.user) return json({ error: 'Unauthorized' }, 401)
    const actor = userData.user.id

    const { data: roles } = await admin.from('user_roles').select('role').eq('user_id', actor)
    // deno-lint-ignore no-explicit-any
    const isAdmin = (roles ?? []).some((r: any) => r.role === 'admin' || r.role === 'super_admin')
    if (!isAdmin) return json({ error: 'forbidden' }, 403)

    const parsed = Body.safeParse(await req.json().catch(() => null))
    if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400)

    if (parsed.data.acao === 'listar') {
      const { data, error } = await admin
        .from('profiles')
        .select('id, full_name, email, sindmepa_cpf, sindmepa_consentimento_em')
        .eq('sindmepa_status', 'pendente')
        .order('sindmepa_consentimento_em', { ascending: true })
        .order('id', { ascending: true })
        .limit(500)
      if (error) throw error
      return json({ pendentes: data ?? [] })
    }

    const { user_id, decisao } = parsed.data
    const agora = new Date().toISOString()
    const { data: updated, error: upErr } = await admin
      .from('profiles')
      .update({ sindmepa_status: decisao, sindmepa_confirmado_em: agora })
      .eq('id', user_id)
      .eq('sindmepa_status', 'pendente')
      .select('id, email, full_name')
    if (upErr) throw upErr
    if (!updated?.length) return json({ error: 'NAO_PENDENTE' }, 409)
    const perfil = updated[0]

    let renovacao: string | null = null
    let aviso: 'enviado' | 'falhou' | null = null
    if (decisao === 'negado') {
      renovacao = await renovarNoValorDeTabela(admin, user_id)
      const { error: mailErr } = await admin.functions.invoke('send-transactional-email', {
        body: {
          templateName: 'convenio-negado',
          recipientEmail: perfil.email,
          idempotencyKey: `convenio-negado-${user_id}`,
          templateData: { firstName: (perfil.full_name ?? '').trim().split(/\s+/)[0] || undefined, convenio: 'SINDMEPA' },
        },
      })
      aviso = mailErr ? 'falhou' : 'enviado'
      if (mailErr) console.error('[CONVENIO] aviso de negativa não enviado', mailErr.message)
    }

    await admin.from('audit_logs').insert({
      entity: 'CONVENIO', entity_id: user_id, user_id: actor,
      action: decisao === 'confirmado' ? 'SINDMEPA_CONFIRMADO' : 'SINDMEPA_NEGADO',
      diff: { de: 'pendente', para: decisao, em: agora, renovacao, aviso },
    })

    return json({ status: decisao, renovacao, aviso })
  } catch (e) {
    console.error('[CONVENIO] admin-convenio', e instanceof Error ? e.message : e)
    return json({ error: 'ERRO_INTERNO' }, 500)
  }
})
