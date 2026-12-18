import { useQuery } from '@tanstack/react-query';
import { Link, Navigate } from 'react-router-dom';
import { ArrowLeft, Copy, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/contexts/AuthContext';
import { buscarPainelParceiro, formatarCentavos, linkParceiro, origemDoApp } from '@/lib/parceiro';
import NotFound from './NotFound';

/** Espelho dos resultados do parceiro. Não paga, não guarda dados bancários. */
export default function ParceiroPainel() {
  const { user, loading: authLoading } = useAuth();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['parceiro-painel', user?.id],
    enabled: !!user,
    queryFn: buscarPainelParceiro,
  });

  if (!authLoading && !user) return <Navigate to="/" replace />;
  if (authLoading || isLoading) {
    return <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>;
  }
  if (isError) {
    return <div className="min-h-screen flex items-center justify-center px-4"><p className="text-sm text-destructive">Não foi possível carregar o painel agora. Tente de novo em instantes.</p></div>;
  }
  if (!data) return <NotFound />;

  const link = linkParceiro(origemDoApp(), data.slug);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success('Link copiado.');
    } catch {
      toast.error('Não foi possível copiar. Selecione o link e copie manualmente.');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-subtle">
      <main className="container mx-auto max-w-4xl px-4 py-8 space-y-6">
        <div>
          <Button variant="ghost" size="sm" asChild className="mb-2 -ml-2">
            <Link to="/dashboard"><ArrowLeft className="w-4 h-4 mr-2" />Voltar</Link>
          </Button>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">Painel do parceiro</h1>
          <p className="text-muted-foreground">{data.nome}</p>
        </div>

        {!data.ativo && (
          <p role="status" className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-md p-3">
            Seu link está desativado: novos cadastros por ele entram como conta comum. Quem já entrou continua contando.
          </p>
        )}

        <Card className="border-primary/30">
          <CardHeader className="pb-2">
            <CardDescription>Assinaturas ativas pelo seu link</CardDescription>
            <CardTitle className="text-6xl font-bold text-primary tabular-nums" data-testid="parceiro-ativas">
              {data.assinaturas_ativas}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-medium text-foreground" data-testid="parceiro-faltam">
              {data.faltam > 0 ? `Faltam ${data.faltam} para ${data.meta}` : `Você chegou a ${data.meta} assinaturas ativas`}
            </p>
            <p className="text-sm text-muted-foreground">O marco de {data.meta} dá acesso aos congressos.</p>
            <p className="mt-3 text-xs text-muted-foreground">
              Ativa = assinatura paga em dia ou em período de teste neste momento. Cancelada, vencida ou gratuita não conta.
            </p>
          </CardContent>
        </Card>

        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Comissão do mês</CardDescription>
              <CardTitle className="text-3xl tabular-nums" data-testid="parceiro-comissao">
                {formatarCentavos(data.comissao_mes_centavos)}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                {Number(data.comissao_pct).toLocaleString('pt-BR')}% do valor mensal das assinaturas ativas que já pagam.
                Plano anual conta 1/12 por mês; assinatura em teste entra quando houver a primeira cobrança.
                O pagamento é combinado e feito fora do app.
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Cadastros pelo seu link</CardDescription>
              <CardTitle className="text-3xl tabular-nums" data-testid="parceiro-cadastros">{data.cadastros}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">Contas criadas pelo link, mesmo sem assinar.</p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Seu link</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <code className="flex-1 break-all rounded-md bg-muted px-3 py-2 text-sm" data-testid="parceiro-link">{link}</code>
            <Button onClick={copiar}><Copy className="w-4 h-4 mr-2" />Copiar link</Button>
          </CardContent>
          <CardContent className="pt-0">
            <p className="text-xs text-muted-foreground">
              Quem cria a conta por ele começa com {data.franquia_gratuita} consultas gratuitas.
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
