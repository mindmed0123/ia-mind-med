// Registra CPF + consentimento destacado do convênio para a conta que nasceu
// pelo link exclusivo (profiles.convenio_origem). É aqui, e só com o
// consentimento, que a conta passa a ser vinculada ao parceiro.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { z } from 'npm:zod@3.23.8'
import { convenioPorSlug, cpfDigitos, cpfValido, podeRegistrarConsentimento, textoConsentimento } from '../_shared/convenio.ts'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

const Body = z.object({
  slug: z.string().max(40),
  cpf: z.string().max(20),
  consentimento: z.literal(true),
  versao: z.string().max(60),
  // Pedido feito pela rota do convênio por quem já tinha conta: o link é a credencial.
  viaLink: z.boolean().optional(),
})

function ipDeOrigem(req: Request): string | null {
  const fwd = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  const ip = fwd || req.headers.get('cf-connecting-ip') || req.headers.get('x-real-ip')
  return ip ? ip.slice(0, 64) : null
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
    const userId = userData.user.id

    const parsed = Body.safeParse(await req.json().catch(() => null))
    if (!parsed.success) return json({ error: 'DADOS_INVALIDOS', campos: parsed.error.flatten().fieldErrors }, 400)

    const convenio = convenioPorSlug(parsed.data.slug)
    if (!convenio) return json({ error: 'CONVENIO_DESCONHECIDO' }, 400)
    if (!cpfValido(parsed.data.cpf)) return json({ error: 'CPF_INVALIDO' }, 400)
    if (parsed.data.versao !== convenio.consentimentoVersao) return json({ error: 'VERSAO_DESATUALIZADA' }, 409)

    // O texto aceito precisa ser exatamente o guardado para a versão.
    const { data: registro } = await admin
      .from('convenio_consentimento_textos')
      .select('texto')
      .eq('versao', convenio.consentimentoVersao)
      .eq('parceiro_slug', convenio.slug)
      .maybeSingle()
    if (!registro || registro.texto !== textoConsentimento(convenio)) {
      console.error(`[CONVENIO] texto da versão ${convenio.consentimentoVersao} não confere com o guardado no banco`)
      return json({ error: 'TEXTO_NAO_REGISTRADO' }, 500)
    }

    const { data: profile } = await admin
      .from('profiles')
      .select('convenio_origem, parceiro_slug, sindmepa_status')
      .eq('id', userId)
      .maybeSingle()
    // Conta criada pelo link deste convênio, ou conta que chegou agora pela rota do convênio.
    if (!profile || !podeRegistrarConsentimento({ origem: profile.convenio_origem, slug: convenio.slug, viaLink: parsed.data.viaLink })) {
      return json({ error: 'CONTA_FORA_DO_CONVENIO' }, 403)
    }
    if (profile.sindmepa_status) return json({ error: 'JA_REGISTRADO', status: profile.sindmepa_status }, 409)
    // O vínculo só é gravado quando nulo; conta já ligada a outro parceiro não é trocada.
    if (profile.parceiro_slug && profile.parceiro_slug !== convenio.slug) {
      return json({ error: 'CONTA_VINCULADA_A_OUTRO_PARCEIRO' }, 409)
    }

    const { data: updated, error: upErr } = await admin
      .from('profiles')
      .update({
        // Origem (quando ainda nula), vínculo e consentimento na mesma operação.
        convenio_origem: profile.convenio_origem ?? convenio.slug,
        parceiro_slug: convenio.slug,
        sindmepa_cpf: cpfDigitos(parsed.data.cpf),
        sindmepa_consentimento_em: new Date().toISOString(),
        sindmepa_consentimento_versao: convenio.consentimentoVersao,
        sindmepa_consentimento_ip: ipDeOrigem(req),
        sindmepa_status: 'pendente',
      })
      .eq('id', userId)
      .is('sindmepa_status', null)
      .or(`parceiro_slug.is.null,parceiro_slug.eq.${convenio.slug}`)
      .select('id')
    if (upErr) throw upErr
    if (!updated?.length) return json({ error: 'JA_REGISTRADO' }, 409)

    return json({ status: 'pendente' })
  } catch (e) {
    console.error('[CONVENIO] registrar-consentimento', e instanceof Error ? e.message : e)
    return json({ error: 'ERRO_INTERNO' }, 500)
  }
})
