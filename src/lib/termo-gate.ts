/**
 * Portão do termo de adesão no momento de finalizar ou assinar um documento.
 *
 * Quem está em dia passa direto. Quem assinou uma versão anterior vê o termo
 * e, assinando, a ação continua de onde parou. A gravação segue pela RPC
 * accept_terms, dentro do LgpdConsent.
 */
import { supabase } from '@/integrations/supabase/client';
import { situacaoTermo } from '@/lib/termo-adesao';

type Abridor = () => Promise<boolean>;

let abridor: Abridor | null = null;
let contaEmDia: string | null = null;
const ouvintes = new Set<() => void>();

/** O TermoGateHost registra aqui quem abre o diálogo. */
export function registrarAbridorTermo(fn: Abridor): () => void {
  abridor = fn;
  return () => {
    if (abridor === fn) abridor = null;
  };
}

/** Avisa quem mostra o aviso do termo que a versão atual foi assinada. */
export function aoAssinarTermo(cb: () => void): () => void {
  ouvintes.add(cb);
  return () => {
    ouvintes.delete(cb);
  };
}

function marcarEmDia(userId: string) {
  contaEmDia = userId;
  ouvintes.forEach((cb) => {
    try { cb(); } catch { /* um ouvinte nunca derruba a finalização */ }
  });
}

/** Só para testes. */
export function __resetTermoGate() {
  abridor = null;
  contaEmDia = null;
  ouvintes.clear();
}

/**
 * Devolve true quando a ação pode continuar: termo em dia, ou assinado agora.
 * Devolve false quando o médico fechou o termo sem assinar.
 * Falha de rede não trava o médico (mesma regra do useOnboarding).
 */
export async function exigirTermoAtual(): Promise<boolean> {
  let userId: string | undefined;
  try {
    const { data } = await supabase.auth.getSession();
    userId = data.session?.user.id;
  } catch {
    return true;
  }
  if (!userId) return true;
  if (contaEmDia === userId) return true;

  try {
    const { data: perfil, error } = await supabase
      .from('profiles')
      .select('lgpd_consent_given, lgpd_consent_version')
      .eq('id', userId)
      .single();
    if (error) return true;
    if (situacaoTermo(perfil) === 'em_dia') {
      contaEmDia = userId;
      return true;
    }
  } catch {
    return true;
  }

  if (!abridor) return true;
  const assinou = await abridor();
  if (assinou) marcarEmDia(userId);
  return assinou;
}
