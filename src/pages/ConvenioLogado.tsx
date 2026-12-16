import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Activity } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { CondicaoConvenioForm } from '@/components/convenio/CondicaoConvenioForm';
import type { Convenio } from '@/lib/convenio';

/** Rota do convênio para quem já está logado: pedir a condição ou ver que ela já existe. */
export default function ConvenioLogado({ convenio }: { convenio: Convenio }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['convenio-logado', user?.id, convenio.slug],
    enabled: !!user,
    queryFn: async () => {
      const [perfil, info] = await Promise.all([
        supabase.from('profiles').select('sindmepa_status').eq('id', user!.id).single(),
        supabase.functions.invoke('convenio-info', { body: { slug: convenio.slug } }),
      ]);
      if (perfil.error) throw perfil.error;
      return { status: perfil.data.sindmepa_status as string | null, indisponivel: info.data?.disponivel === false };
    },
  });

  const aplicada = async () => {
    await queryClient.invalidateQueries({ queryKey: ['condicao-convenio'] });
    navigate('/precos');
  };

  return (
    <div className="min-h-screen gradient-subtle px-4 py-12">
      <div className="max-w-md mx-auto">
        <Link to="/" className="flex items-center justify-center gap-2 text-2xl font-bold mb-8">
          <Activity className="w-8 h-8 text-primary" />
          <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">MindMed</span>
        </Link>
        <Card className="shadow-soft">
          <CardHeader>
            <CardTitle className="text-xl">Condição {convenio.rotulo}</CardTitle>
            <CardDescription>Você está na conta {user?.email}.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {isLoading && <p className="text-sm text-muted-foreground">Carregando...</p>}
            {isError && (
              <p role="alert" className="text-sm text-destructive">
                Não conseguimos carregar sua conta agora. Recarregue a página.
              </p>
            )}
            {data && !data.status && (
              <>
                <p className="text-sm text-muted-foreground">
                  Informe seu CPF para aplicar a condição {convenio.rotulo} a esta conta.
                </p>
                <CondicaoConvenioForm convenio={convenio} viaLink indisponivel={data.indisponivel} onAplicada={aplicada} />
              </>
            )}
            {data?.status && (
              <p className="text-sm">
                {data.status === 'negado'
                  ? `O pedido da condição ${convenio.rotulo} desta conta já foi analisado.`
                  : `A condição ${convenio.rotulo} já está aplicada a esta conta.`}{' '}
                <Link to="/precos" className="text-primary hover:underline font-medium">Ver planos</Link>
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
