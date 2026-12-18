// Administração do programa de parceiros: criar, listar, ativar/desativar e
// vincular a conta do parceiro. Nada aqui fala com o Stripe.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { z } from 'npm:zod@3.23.8'
import { SLUG_PARCEIRO_REGEX } from '../_shared/parceiro-programa.ts'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

const Slug = z.string().regex(SLUG_PARCEIRO_REGEX)
const Body = z.discriminatedUnion('acao', [
  z.object({ acao: z.literal('listar') }),
  z.object({
    acao: z.literal('criar'),
    nome: z.string().trim().min(1).max(120),
    slug: Slug,
    tipo: z.enum(['convenio', 'medico']),
    franquia_gratuita: z.number().int().min(1).max(200),
    comissao_pct: z.number().min(0).max(100),
  }),
  z.object({ acao: z.literal('ativar'), slug: Slug, ativo: z.boolean() }),
  z.object({ acao: z.literal('vincular'), slug: Slug, email: z.string().trim().email().max(255) }),
])

const ERROS_VINCULO = ['PARCEIRO_NAO_ENCONTRADO', 'CONTA_NAO_ENCONTRADA', 'CONTA_DE_OUTRO_PARCEIRO']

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
    if (!parsed.success) return json({ error: 'DADOS_INVALIDOS', campos: parsed.error.flatten().fieldErrors }, 400)
    const body = parsed.data

    if (body.acao === 'listar') {
      const { data, error } = await admin.rpc('admin_parceiros_lista')
      if (error) throw error
      return json({ parceiros: data ?? [] })
    }

    if (body.acao === 'criar') {
      const { error } = await admin.from('parceiros').insert({
        slug: body.slug, nome: body.nome, tipo: body.tipo,
        franquia_gratuita: body.franquia_gratuita, comissao_pct: body.comissao_pct,
      })
      if (error) {
        if (error.code === '23505') return json({ error: 'SLUG_EM_USO' }, 409)
        throw error
      }
      await admin.from('audit_logs').insert({
        entity: 'PARCEIRO', entity_id: actor, user_id: actor, action: 'PARCEIRO_CRIADO',
        diff: { slug: body.slug, nome: body.nome, tipo: body.tipo, franquia_gratuita: body.franquia_gratuita, comissao_pct: body.comissao_pct },
      })
      return json({ ok: true, slug: body.slug })
    }

    if (body.acao === 'ativar') {
      // Só o link de parceiro médico liga e desliga; o convênio tem fluxo próprio.
      const { data: atual } = await admin.from('parceiros').select('tipo').eq('slug', body.slug).maybeSingle()
      if (atual?.tipo === 'convenio') return json({ error: 'CONVENIO_NAO_DESATIVA' }, 409)
      const { data, error } = await admin.from('parceiros').update({ ativo: body.ativo }).eq('slug', body.slug).select('slug')
      if (error) throw error
      if (!data?.length) return json({ error: 'PARCEIRO_NAO_ENCONTRADO' }, 404)
      await admin.from('audit_logs').insert({
        entity: 'PARCEIRO', entity_id: actor, user_id: actor,
        action: body.ativo ? 'PARCEIRO_ATIVADO' : 'PARCEIRO_DESATIVADO', diff: { slug: body.slug },
      })
      return json({ ok: true, ativo: body.ativo })
    }

    const { data, error } = await admin.rpc('admin_parceiro_vincular_conta', {
      p_slug: body.slug, p_email: body.email, p_actor: actor,
    })
    if (error) {
      const codigo = ERROS_VINCULO.find((c) => (error.message ?? '').includes(c))
      if (codigo) return json({ error: codigo }, codigo === 'CONTA_DE_OUTRO_PARCEIRO' ? 409 : 404)
      throw error
    }
    return json(data)
  } catch (e) {
    console.error('[PARCEIROS] admin-parceiros', e instanceof Error ? e.message : e)
    return json({ error: 'ERRO_INTERNO' }, 500)
  }
})
