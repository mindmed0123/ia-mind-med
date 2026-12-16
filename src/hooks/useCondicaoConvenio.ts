import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { formatarValorConvenio, type ValorConvenio, type VisaoConvenio } from '@/lib/convenio';

export type CondicaoConvenio = {
  visao: VisaoConvenio;
  slug?: string;
  rotulo?: string;
  disponivel?: boolean;
  precos?: Record<string, ValorConvenio> | null;
};

/**
 * Condição de convênio da conta logada, decidida no servidor. Conta que não
 * veio pelo link recebe visao "nada" e nenhum dado do convênio.
 */
export function useCondicaoConvenio() {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ['condicao-convenio', user?.id],
    enabled: !!user,
    staleTime: 60_000,
    queryFn: async (): Promise<CondicaoConvenio> => {
      const { data, error } = await supabase.functions.invoke('convenio-condicao');
      if (error || !data?.visao) return { visao: 'nada' };
      return data as CondicaoConvenio;
    },
  });
  const condicao: CondicaoConvenio = (user && query.data) || { visao: 'nada' };
  /** Valor do convênio para o plano, já formatado; null quando não se aplica. */
  const precoConvenio = (planId: string): string | null => {
    const v = condicao.visao === 'aplicada' ? condicao.precos?.[planId] : undefined;
    return v ? formatarValorConvenio(v) : null;
  };
  return { condicao, precoConvenio, recarregar: query.refetch };
}
