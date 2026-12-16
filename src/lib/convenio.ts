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
