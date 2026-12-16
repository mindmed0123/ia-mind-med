// Público: diz se o slug é um convênio válido e se a condição está disponível.
// Nunca devolve valores nem ids de preço.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { z } from 'npm:zod@3.23.8'
import { convenioPorSlug } from '../_shared/convenio.ts'
import { convenioDisponivel } from '../_shared/convenio-precos.ts'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

const Body = z.object({ slug: z.string().max(40) })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  const parsed = Body.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400)
  const convenio = convenioPorSlug(parsed.data.slug)
  if (!convenio) return json({ valido: false, disponivel: false })
  return json({ valido: true, rotulo: convenio.rotulo, disponivel: convenioDisponivel(convenio.slug, 'convenio-info') })
})
