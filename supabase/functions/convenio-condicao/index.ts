// O que a conta logada enxerga do convênio nas telas de planos.
// Conta sem origem no link recebe só { visao: 'nada' }: nenhum valor, rótulo ou menção.
// Os valores exibidos são lidos dos preços do convênio no Stripe (somente leitura).
import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import Stripe from 'https://esm.sh/stripe@18.5.0'
import { convenioPorSlug, visaoConvenio } from '../_shared/convenio.ts'
import { convenioDisponivel, precosConvenio } from '../_shared/convenio-precos.ts'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

type Valor = { centavos: number; intervalo: 'month' | 'year' }
const cache = new Map<string, { valor: Valor; ate: number }>()
const CACHE_MS = 10 * 60 * 1000

async function valorDoPreco(stripe: Stripe, priceId: string, intervalo: 'month' | 'year'): Promise<Valor | null> {
  const guardado = cache.get(priceId)
  if (guardado && guardado.ate > Date.now()) return guardado.valor
  const price = await stripe.prices.retrieve(priceId)
  // Um preço trocado entre os dois secrets nunca é exibido como se fosse o outro.
  if (!price.active || price.currency !== 'brl' || price.unit_amount == null
    || price.recurring?.interval !== intervalo || price.recurring?.interval_count !== 1) {
    console.error(`[CONVENIO] convenio-condicao: preço do ciclo "${intervalo}" não confere com o esperado (ativo, BRL, ${intervalo})`)
    return null
  }
  const valor: Valor = { centavos: price.unit_amount, intervalo }
  cache.set(priceId, { valor, ate: Date.now() + CACHE_MS })
  return valor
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

    const { data: profile } = await admin
      .from('profiles')
      .select('convenio_origem, parceiro_slug, sindmepa_status')
      .eq('id', userData.user.id)
      .maybeSingle()

    const visao = visaoConvenio({
      origem: profile?.convenio_origem, parceiroSlug: profile?.parceiro_slug, status: profile?.sindmepa_status,
    })
    if (visao === 'nada') return json({ visao: 'nada' })

    const convenio = convenioPorSlug(visao === 'aplicada' ? profile!.parceiro_slug : profile!.convenio_origem)
    if (!convenio) return json({ visao: 'nada' })
    const disponivel = convenioDisponivel(convenio.slug, 'convenio-condicao')

    if (visao === 'pedir') {
      return json({ visao, slug: convenio.slug, rotulo: convenio.rotulo, disponivel })
    }

    let precos: Record<string, Valor> | null = null
    const ids = precosConvenio(convenio.slug)
    const stripeKey = Deno.env.get('STRIPE_SECRET_KEY')
    if (disponivel && ids.mensal && ids.anual && stripeKey) {
      try {
        const stripe = new Stripe(stripeKey, { apiVersion: '2025-08-27.basil' })
        const [mensal, anual] = await Promise.all([
          valorDoPreco(stripe, ids.mensal, 'month'),
          valorDoPreco(stripe, ids.anual, 'year'),
        ])
        if (mensal && anual) precos = { mindmed_pro: mensal, mindmed_pro_anual: anual }
      } catch (e) {
        console.error('[CONVENIO] convenio-condicao: falha ao ler os preços', e instanceof Error ? e.message : e)
      }
    }
    return json({ visao, slug: convenio.slug, rotulo: convenio.rotulo, disponivel: !!precos, precos })
  } catch (e) {
    console.error('[CONVENIO] convenio-condicao', e instanceof Error ? e.message : e)
    return json({ error: 'ERRO_INTERNO' }, 500)
  }
})
