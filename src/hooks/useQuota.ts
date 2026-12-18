import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface QuotaStatus {
  hasSubscription: boolean;
  plan: 'starter' | 'pro' | null;
  remaining: number | null;
  used?: number;
  total?: number;
  unlimited: boolean;
  status?: string;
}

export const useQuota = () => {
  const [quotaStatus, setQuotaStatus] = useState<QuotaStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchQuotaStatus = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setQuotaStatus({
          hasSubscription: false,
          plan: null,
          remaining: 0,
          unlimited: false
        });
        return;
      }

      const { data, error } = await supabase.rpc('get_quota_status' as any);

      if (error) throw error;

      const result = data as any;

      setQuotaStatus({
        hasSubscription: result.has_subscription,
        plan: result.plan,
        remaining: result.remaining,
        used: result.used,
        total: result.total,
        unlimited: result.unlimited,
        status: result.status
      });
    } catch (_error) {
      toast({
        title: 'Erro',
        description: 'Não foi possível carregar informações do plano.',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const consumeQuota = async (): Promise<boolean> => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return false;

      const { data, error } = await supabase.rpc('check_and_consume_quota' as any);

      if (error) throw error;

      const result = data as any;

      if (!result.allowed) {
        if (result.reason === 'quota_exceeded') {
          window.location.assign('/medicos/assinatura-expirada?motivo=limite');
          toast({
            title: 'Limite atingido',
            description: `Você usou as ${result.franquia_total ?? 5} consultas gratuitas da sua conta. Assine o Pro para continuar sem limites.`,
            variant: 'destructive'
          });
        } else {
          toast({
            title: 'Acesso negado',
            description: 'Você precisa de uma assinatura ativa para usar este recurso.',
            variant: 'destructive'
          });
        }
        return false;
      }

      await fetchQuotaStatus();
      return true;
    } catch (_error) {
      toast({
        title: 'Erro',
        description: 'Não foi possível processar a operação.',
        variant: 'destructive'
      });
      return false;
    }
  };

  useEffect(() => {
    fetchQuotaStatus();
  }, []);

  return {
    quotaStatus,
    loading,
    refreshQuota: fetchQuotaStatus,
    consumeQuota
  };
};
