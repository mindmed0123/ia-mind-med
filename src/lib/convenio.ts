// Convênios com link exclusivo: definições compartilhadas com o servidor.
import {
  ERRO_CONVENIO_INDISPONIVEL,
  MENSAGEM_CONVENIO_INDISPONIVEL,
} from '../../supabase/functions/_shared/convenio';

export {
  convenioPorSlug,
  textoConsentimento,
  type Convenio,
} from '../../supabase/functions/_shared/convenio';

/**
 * Mensagem para o médico quando o pagamento do convênio está indisponível.
 * Devolve null para qualquer outro erro do checkout.
 */
export async function mensagemConvenioIndisponivel(error: unknown): Promise<string | null> {
  try {
    const ctx = (error as { context?: Response })?.context;
    if (!ctx || typeof ctx.clone !== 'function') return null;
    const body = await ctx.clone().json();
    return body?.error === ERRO_CONVENIO_INDISPONIVEL ? MENSAGEM_CONVENIO_INDISPONIVEL : null;
  } catch {
    return null;
  }
}

export { visaoConvenio, type VisaoConvenio } from '../../supabase/functions/_shared/convenio';

/** Código de erro devolvido por uma edge function (campo `error` do corpo). */
export async function codigoErroFuncao(error: unknown): Promise<string | null> {
  try {
    const ctx = (error as { context?: Response })?.context;
    if (!ctx || typeof ctx.clone !== 'function') return null;
    const body = await ctx.clone().json();
    return typeof body?.error === 'string' ? body.error : null;
  } catch {
    return null;
  }
}

export type ValorConvenio = { centavos: number; intervalo: 'month' | 'year' };

/** Formata o valor vindo do servidor (centavos + ciclo) para exibição. */
export function formatarValorConvenio(v: ValorConvenio): string {
  const reais = v.centavos / 100;
  const casas = v.centavos % 100 ? 2 : 0;
  const fmt = reais.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
  return `R$ ${fmt}${v.intervalo === 'year' ? '/ano' : '/mês'}`;
}
