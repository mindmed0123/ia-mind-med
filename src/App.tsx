import { RouteTracking } from "@/components/RouteTracking";
import { RouteTitle } from "@/components/RouteTitle";
import { TermoGateHost } from "@/components/consent/TermoGateHost";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { slugParceiroValido } from "../supabase/functions/_shared/parceiro-programa";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";

// Link exclusivo de convênio: slug válido abre o cadastro com a condição já
// aplicada; qualquer outro valor cai no cadastro comum, sem erro.
// Quem já chega logado vê o pedido da condição em vez do cadastro. A decisão é
// tomada uma vez, na chegada, para o cadastro não ser trocado no meio do envio.
function RotaConvenio() {
  const { search } = useLocation();
  const { user, loading } = useAuth();
  const [logadoAoChegar, setLogadoAoChegar] = useState<boolean | null>(null);
  useEffect(() => {
    if (!loading) setLogadoAoChegar((atual) => (atual === null ? !!user : atual));
  }, [loading, user]);
  const convenio = convenioPorSlug(new URLSearchParams(search).get('parceiro'));
  if (!convenio) return <Navigate to={`/cadastro${search}`} replace />;
  if (logadoAoChegar === null) return null;
  return logadoAoChegar && user ? <ConvenioLogado convenio={convenio} /> : <MedicosTrial />;
}

// Link de parceiro médico: slug ativo abre o cadastro com a indicação registrada;
// desconhecido, inativo ou de convênio cai no cadastro comum, sem erro.
function RotaParceiro() {
  const { slug = '' } = useParams();
  const { search } = useLocation();
  const s = slug.toLowerCase();
  const valido = slugParceiroValido(s);
  const { data, isLoading } = useQuery({
    queryKey: ['parceiro-link', s],
    enabled: valido,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('parceiros').select('slug, nome, franquia_gratuita').eq('slug', s).eq('tipo', 'medico').maybeSingle();
      if (error) throw error;
      return data ?? null;
    },
  });
  if (valido && isLoading) return <PageLoader />;
  if (!valido || !data) return <Navigate to={`/cadastro${search}`} replace />;
  return <MedicosTrial parceiro={{ slug: data.slug, nome: data.nome, franquia: data.franquia_gratuita }} />;
}
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import ConvenioLogado from "./pages/ConvenioLogado";
import { DocumentGuards } from "@/components/signature/DocumentGuards";
import { SubscriptionGuard } from "@/components/guards/SubscriptionGuard";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { lazy, Suspense, useEffect, useState } from "react";
import { convenioPorSlug } from "@/lib/convenio";
import { Activity } from "lucide-react";

// Eager load: auth page (entry point)
import Auth from "./pages/Auth";

// Lazy load all other pages
const Dashboard = lazy(() => import("./pages/Dashboard"));
const NovoLaudo = lazy(() => import("./pages/NovoLaudo"));
const Perfil = lazy(() => import("./pages/Perfil"));
const Receituarios = lazy(() => import("./pages/Receituarios"));
const Pacientes = lazy(() => import("./pages/Pacientes"));
const HistoricoPaciente = lazy(() => import("./pages/HistoricoPaciente"));
const EvolutionReport = lazy(() => import("./pages/EvolutionReport"));
const Admin = lazy(() => import("./pages/Admin"));
const NotFound = lazy(() => import("./pages/NotFound"));
const MedicosTrial = lazy(() => import("./pages/MedicosTrial"));
const AssinaturaExpirada = lazy(() => import("./pages/AssinaturaExpirada"));
const TrialConvite = lazy(() => import("./pages/TrialConvite"));
const VerificarLaudo = lazy(() => import("./pages/VerificarLaudo"));
const Unsubscribe = lazy(() => import("./pages/Unsubscribe"));
const Termos = lazy(() => import("./pages/Termos"));
const ParceiroPainel = lazy(() => import("./pages/ParceiroPainel"));
const Precos = lazy(() => import("./pages/Precos"));
const Privacidade = lazy(() => import("./pages/Privacidade"));
const Agendamentos = lazy(() => import("./pages/Agendamentos"));
const Agendar = lazy(() => import("./pages/Agendar"));
const AceitarConvite = lazy(() => import("./pages/AceitarConvite"));
const Telemedicina = lazy(() => import("./pages/Telemedicina"));
const Consulta = lazy(() => import("./pages/Consulta"));
const SalaPaciente = lazy(() => import("./pages/SalaPaciente"));

const OAuthConsent = lazy(() => import("./pages/OAuthConsent"));
const FarmacovigilanciaNovo = lazy(() => import("./pages/FarmacovigilanciaNovo"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Avoid hammering Supabase: keep data fresh for 60s, cache for 5min
      staleTime: 60_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      refetchOnReconnect: 'always',
      retry: 1,
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
    },
    mutations: {
      retry: 0,
    },
  },
});

const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center">
    <div className="text-center">
      <Activity className="w-10 h-10 text-primary mx-auto mb-3 animate-spin" />
      <p className="text-sm text-muted-foreground">Carregando...</p>
    </div>
  </div>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <DocumentGuards />
          <TermoGateHost />
          <RouteTitle />
          <RouteTracking />
          <ErrorBoundary>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                {/* Public routes */}
                <Route path="/" element={<Auth />} />
                <Route path="/cadastro" element={<MedicosTrial />} />
                <Route path="/medicos/teste-gratis" element={<RotaConvenio />} />
                <Route path="/p/:slug" element={<RotaParceiro />} />
                <Route path="/medicos/assinatura-expirada" element={<AssinaturaExpirada />} />
                <Route path="/convite/trial-vip-2024" element={<TrialConvite />} />
                <Route path="/unsubscribe" element={<Unsubscribe />} />
                <Route path="/precos" element={<Precos />} />
                <Route path="/termos" element={<Termos />} />
                <Route path="/privacidade" element={<Privacidade />} />
                <Route path="/verificar/:id" element={<VerificarLaudo />} />
                <Route path="/agendar" element={<Agendar />} />
                <Route path="/aceitar-convite" element={<AceitarConvite />} />
                <Route path="/sala/:id" element={<SalaPaciente />} />
                <Route path="/.lovable/oauth/consent" element={<OAuthConsent />} />
                
                {/* Protected routes */}
                <Route path="/dashboard" element={<SubscriptionGuard allowPendingCheckout><Dashboard /></SubscriptionGuard>} />
                <Route path="/novo-laudo" element={<SubscriptionGuard allowEmbedded><NovoLaudo /></SubscriptionGuard>} />
                <Route path="/perfil" element={<SubscriptionGuard><Perfil /></SubscriptionGuard>} />
                <Route path="/receituarios" element={<SubscriptionGuard><Receituarios /></SubscriptionGuard>} />
                <Route path="/pacientes" element={<SubscriptionGuard><Pacientes /></SubscriptionGuard>} />
                <Route path="/historico-paciente/:patientId" element={<SubscriptionGuard><HistoricoPaciente /></SubscriptionGuard>} />
                <Route path="/evolucao/:patientId" element={<SubscriptionGuard><EvolutionReport /></SubscriptionGuard>} />
                {/* Só exige login: o painel é do parceiro, com ou sem assinatura. */}
                <Route path="/parceiro" element={<ParceiroPainel />} />
                <Route path="/admin" element={<SubscriptionGuard><Admin /></SubscriptionGuard>} />
                <Route path="/agendamentos" element={<SubscriptionGuard><Agendamentos /></SubscriptionGuard>} />
                <Route path="/telemedicina" element={<SubscriptionGuard><Telemedicina /></SubscriptionGuard>} />
                <Route path="/consulta/:id" element={<SubscriptionGuard><Consulta /></SubscriptionGuard>} />
                
                <Route path="/farmacovigilancia/novo" element={<SubscriptionGuard><FarmacovigilanciaNovo /></SubscriptionGuard>} />

                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </ErrorBoundary>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
