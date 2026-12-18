// Programa de parceiros: leitura do painel do próprio parceiro.
import { supabase } from '@/integrations/supabase/client';

export {
  slugParceiroValido,
  linkParceiro,
  formatarCentavos,
  META_ASSINATURAS_PARCEIRO,
} from '../../supabase/functions/_shared/parceiro-programa';

export type PainelParceiro = {
  slug: string;
  nome: string;
  ativo: boolean;
  franquia_gratuita: number;
  comissao_pct: number;
  cadastros: number;
  assinaturas_ativas: number;
  meta: number;
  faltam: number;
  comissao_mes_centavos: number;
};

/** Devolve null para quem não é a conta de um parceiro. */
export async function buscarPainelParceiro(): Promise<PainelParceiro | null> {
  const { data, error } = await supabase.rpc('parceiro_painel');
  if (error) throw error;
  return (data as unknown as PainelParceiro) ?? null;
}

/** Endereço público do app, para montar o link que o parceiro divulga. */
export function origemDoApp(): string {
  const o = window.location.origin;
  // No ambiente de edição o link copiado deve apontar para o app no ar.
  return /lovable\.app$|localhost|127\.0\.0\.1/.test(new URL(o).hostname) ? 'https://acesso.mindmed.online' : o;
}
