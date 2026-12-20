import { useEffect, useState, useCallback } from "react";
import { useNavigate, Navigate } from "react-router-dom";
import { useAppState, invalidateAppCache } from "@/hooks/useAppState";
import { syncSubscriptionWithStripe } from "@/lib/subscription-sync";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Activity, LogOut, FileAudio, FileText, Settings, Shield, Users, Pill, Bot, History, Calendar, UserPlus, Video, Sparkles } from "lucide-react";
import { MindChatWidget } from "@/components/chat/MindChatWidget";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import { useAdmin } from "@/hooks/useAdmin";
import { AudioUploader } from "@/components/audio/AudioUploader";
import { AudioRecorder } from "@/components/audio/AudioRecorder";
import { LgpdConsent } from "@/components/consent/LgpdConsent";
import { TermoAtualizadoAviso } from "@/components/consent/TermoAtualizadoAviso";
import { QuotaDisplay } from "@/components/quota/QuotaDisplay";
import { FranquiaStatus } from "@/components/quota/FranquiaStatus";
import { ProductivityMetrics } from "@/components/dashboard/ProductivityMetrics";
import { LaudoHistory } from "@/components/dashboard/LaudoHistory";
import { UpgradeBanner } from "@/components/upgrade/UpgradeBanner";
import { OnboardingWizard } from "@/components/onboarding/OnboardingWizard";
import { ChecklistAtivacao } from "@/components/onboarding/ChecklistAtivacao";
import { useOnboarding } from "@/hooks/useOnboarding";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { TrialReminderBanner } from "@/components/trial/TrialReminderBanner";
import { getCloudFunctionHeaders } from "@/lib/cloud-function-auth";
import { useOrganization } from "@/hooks/useOrganization";
import { useQuery } from "@tanstack/react-query";
import { buscarPainelParceiro } from "@/lib/parceiro";
import { useProfessionalProfile } from "@/hooks/useProfessionalProfile";
import { ProfessionalProfileGate } from "@/components/profile/ProfessionalProfileGate";
import { docLabel } from "@/lib/professional-profile";


const Dashboard = () => {
  const { user, signOut, loading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { isAdmin, loading: adminLoading } = useAdmin();
  // Só a conta vinculada a um parceiro recebe dados aqui; para as demais o servidor devolve vazio.
  const { data: painelParceiro } = useQuery({ queryKey: ['parceiro-painel', user?.id], enabled: !!user, queryFn: buscarPainelParceiro });
  const ehParceiro = !!painelParceiro;
  const { needsWelcome, loading: onboardingChecking, completeOnboarding, needsLgpdConsent, termoDesatualizado, lgpdConsentLoading, markLgpdConsentGiven, snoozeOnboarding, laudoCount, refreshLaudoCount } = useOnboarding();
  const { hasAccess: hasAgendaAccess } = useFeatureAccess("appointments");
  const { organization } = useOrganization();
  const { subscription, refresh: refreshSubscription } = useAppState();
  const { profile: proProfile, loading: proLoading, needsProfile, isCRP, refresh: refreshProProfile } = useProfessionalProfile();
  const [skippedProfile, setSkippedProfile] = useState(false);
  const [mindChatNonce, setMindChatNonce] = useState(0);
  const isPendingCheckout = subscription?.status === "PENDING_CHECKOUT";
  const isOrgOwner = !!organization && !!user && organization.owner_id === user.id;

  // After LGPD consent is given, trigger onboarding check
  const handleConsentGiven = useCallback(() => {
    markLgpdConsentGiven();
  }, [markLgpdConsentGiven]);

  // Confirmação de checkout vinda do Stripe (?checkout=success&session_id=...).
  // Confirma direto no Stripe antes de liberar, sem depender só do webhook.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("checkout") !== "success" || !user?.id) return;
    params.delete("checkout");
    params.delete("session_id");
    const qs = params.toString();
    window.history.replaceState({}, "", window.location.pathname + (qs ? `?${qs}` : ""));

    let cancelled = false;
    (async () => {
      let result = null;
      for (let attempt = 0; attempt < 4 && !cancelled; attempt++) {
        result = await syncSubscriptionWithStripe(user.id);
        if (result?.status === "TRIALING" || result?.status === "ACTIVE") break;
        await new Promise((r) => setTimeout(r, 1500));
      }
      if (cancelled) return;
      invalidateAppCache();
      refreshSubscription();
      if (result?.status === "TRIALING") {
        toast({ title: "Teste ativado", description: "Você tem 7 dias de acesso completo. Nada foi cobrado." });
      } else if (result?.status === "ACTIVE") {
        toast({ title: "Assinatura ativada", description: "Pagamento confirmado. Seu acesso completo já está liberado." });
      } else {
        toast({
          title: "Confirmando seu pagamento",
          description: "O Stripe ainda está processando. Seu acesso será liberado em instantes; se não for, fale com o suporte no WhatsApp.",
        });
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useEffect(() => {
    if (!loading && !user) {
      navigate("/");
    }
  }, [user, loading, navigate]);


  const handleAudioUploadComplete = async (url: string, path: string) => {
    if (!user?.id) {
      return;
    }
    try {
      const { data: newLaudo, error: createError } = await supabase
        .from('laudos')
        .insert({
          user_id: user?.id,
          title: `Laudo com áudio - ${new Date().toLocaleString('pt-BR')}`,
          source_audio_url: url,
          status: 'draft',
          audio_processing_status: 'processing',
          transcript_status: 'processing',
        })
        .select()
        .single();

      if (createError) {
        throw createError;
      }

      toast({
        title: "Processando áudio...",
        description: "A transcrição e geração do laudo serão automáticas",
      });

      navigate(`/novo-laudo?id=${newLaudo.id}`);

      const headers = await getCloudFunctionHeaders();

      // Fire transcription in background - NovoLaudo polling will handle the rest
      supabase.functions.invoke('transcribe-audio', {
        body: {
          audio_url: url,
          audio_path: path,
          laudo_id: newLaudo.id,
          mode: 'complete',
        },
        headers,
      }).catch(() => {});
    } catch (error: any) {
      const status = error?.context?.status || error?.status;
      const body = error?.context?.body ?? error?.body;
      const parsedBody = typeof body === 'string' ? body : body ? (body.error || JSON.stringify(body)) : '';
      const ctxError = error?.context?.error;
      const message = ctxError || parsedBody || error?.message || 'Tente novamente';

      toast({
        title: status === 401 ? 'Sessão expirada' : 'Erro ao processar',
        description: message,
        variant: 'destructive',
      });
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/", { replace: true });
  };

  // Safety timeout for Dashboard loading
  const [loadingTimeout, setLoadingTimeout] = useState(false);
  useEffect(() => {
    if (!loading && !onboardingChecking && !lgpdConsentLoading) {
      setLoadingTimeout(false);
      return;
    }
    const t = setTimeout(() => setLoadingTimeout(true), 5000);
    return () => clearTimeout(t);
  }, [loading, onboardingChecking, lgpdConsentLoading]);

  const isLoading = (loading || onboardingChecking || lgpdConsentLoading) && !loadingTimeout;

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Activity className="w-10 h-10 text-primary mx-auto mb-3 animate-spin" />
          <p className="text-sm text-muted-foreground">Carregando dashboard...</p>
        </div>
      </div>
    );
  }

  if (!user) return null;

  // Step 1: Show LGPD consent first (blocks everything)
  if (needsLgpdConsent) {
    return (
      <div className="min-h-screen bg-gradient-subtle flex items-center justify-center p-4">
        <LgpdConsent userId={user.id} onConsentGiven={handleConsentGiven} forceOpen />
      </div>
    );
  }

  // Step 1.5: perfil profissional (conselho/registro/especialidade) — reaparece
  // a cada login enquanto não for respondido; "Preencher depois" só pula nesta sessão
  if (!proLoading && needsProfile && !skippedProfile) {
    return (
      <ProfessionalProfileGate
        initial={proProfile}
        onSaved={() => refreshProProfile()}
        onSkip={() => setSkippedProfile(true)}
      />
    );
  }

  // Step 2: onboarding guiado — primeiro contato é o laudo de demonstração
  if (needsWelcome) {
    return (
      <OnboardingWizard
        onComplete={async (laudoId) => {
          await completeOnboarding(laudoId);
          await refreshLaudoCount();
          if (isPendingCheckout) navigate("/precos", { replace: true });
        }}
        onSnooze={() => {
          snoozeOnboarding();
          if (isPendingCheckout) navigate("/precos", { replace: true });
        }}
      />
    );
  }

  // Conta criada sem cartão: depois do onboarding, escolha do plano
  if (isPendingCheckout) {
    return <Navigate to="/precos" replace />;
  }


  return (
    <div className="min-h-screen bg-gradient-subtle">
      <TrialReminderBanner />
      {termoDesatualizado && <TermoAtualizadoAviso userId={user.id} />}
      {/* Header */}
      <header className="bg-background/80 backdrop-blur-lg border-b border-border sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-6 h-6 text-primary" />
              <span className="text-xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                MindMed
              </span>
            </div>

            <div className="flex items-center gap-4">
              <span className="text-sm text-muted-foreground hidden md:block">
                {user.email}
              </span>
              {ehParceiro && (
                <Button variant="outline" onClick={() => navigate('/parceiro')}>
                  <Users className="w-5 h-5 mr-2" />
                  Parceiro
                </Button>
              )}
              {!adminLoading && isAdmin && (
                <Button variant="outline" onClick={() => navigate('/admin')}>
                  <Shield className="w-5 h-5 mr-2" />
                  Admin
                </Button>
              )}
              <Button variant="outline" size="icon" onClick={() => navigate('/perfil')}>
                <Settings className="w-5 h-5" />
              </Button>
              <Button variant="outline" onClick={handleSignOut}>
                <LogOut className="w-5 h-5 mr-2" />
                Sair
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        {laudoCount === 0 && (
          <ChecklistAtivacao
            onLaudoCreated={async (laudoId) => {
              await completeOnboarding(laudoId);
              await refreshLaudoCount();
            }}
          />
        )}
        <div className="mb-6">
          <h1 className="text-3xl font-bold mb-1">Dashboard</h1>
          <p className="text-muted-foreground">
            Gerencie seus laudos e consultas de forma simples e eficiente
          </p>
        </div>


        {/* Upgrade Banner */}
        <div className="mb-6">
          <UpgradeBanner />
        </div>

        {/* Productivity Metrics */}
        <div className="mb-8">
          <ProductivityMetrics />
        </div>

        {/* Quota + Quick Actions */}
        <div className="grid lg:grid-cols-3 gap-6 mb-8">
          <div className="lg:col-span-1">
            <QuotaDisplay />
            <FranquiaStatus />
          </div>
          <div className="lg:col-span-2">
            <Card className="shadow-soft h-full">
              <CardContent className="pt-6">
                <h3 className="text-sm font-semibold mb-4 text-muted-foreground uppercase tracking-wide">
                  Ações Rápidas
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <Button 
                    onClick={() => navigate("/novo-laudo")} 
                    className="bg-gradient-to-r from-primary to-accent hover:opacity-90 h-auto py-3"
                  >
                    <FileText className="w-5 h-5 mr-2" />
                    {isCRP ? `Novo ${docLabel('CRP')}` : 'Novo Laudo'}
                  </Button>
                  <Button 
                    onClick={() => navigate("/pacientes")} 
                    variant="outline"
                    className="h-auto py-3"
                  >
                    <Users className="w-5 h-5 mr-2" />
                    Pacientes
                  </Button>
                  {!isCRP && (
                    <Button 
                      onClick={() => navigate("/receituarios")} 
                      variant="outline"
                      className="h-auto py-3"
                    >
                      <Pill className="w-5 h-5 mr-2" />
                      Receituários
                    </Button>
                  )}
                  {hasAgendaAccess && (
                    <Button 
                      onClick={() => navigate("/agendamentos")} 
                      className="h-auto py-3 bg-gradient-to-r from-emerald-500 to-teal-600 hover:opacity-90 col-span-2"
                    >
                      <Calendar className="w-5 h-5 mr-2" />
                      Agenda médica
                    </Button>
                  )}
                  <Button
                    onClick={() => navigate("/telemedicina")}
                    className="h-auto py-3 bg-gradient-to-r from-primary to-cyan-600 hover:opacity-90 col-span-2"
                  >
                    <Video className="w-5 h-5 mr-2" />
                    Telemedicina
                  </Button>
                  {!isCRP && (
                    <Button
                      onClick={() => setMindChatNonce((n) => n + 1)}
                      variant="outline"
                      className="h-auto py-3 col-span-2 border-primary/50 font-semibold"
                    >
                      <Sparkles className="w-5 h-5 mr-2" />
                      Perguntar ao MindChat
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Main Tabs: Transcrição + Histórico */}
        <Tabs defaultValue="transcricao" className="w-full">
          <TabsList className="grid w-full grid-cols-2 mb-6">
            <TabsTrigger value="transcricao">
              <FileAudio className="w-4 h-4 mr-2" />
              Nova transcrição
            </TabsTrigger>
            <TabsTrigger value="historico">
              <History className="w-4 h-4 mr-2" />
              Histórico de Laudos
            </TabsTrigger>
          </TabsList>

          <TabsContent value="transcricao">
            <Card className="shadow-large">
              <CardContent className="pt-6">
                <h2 className="text-xl font-semibold mb-6">Nova transcrição</h2>
                <Tabs defaultValue="upload" className="w-full">
                  <TabsList className="grid w-full grid-cols-2 mb-6">
                    <TabsTrigger value="upload">
                      <FileAudio className="w-4 h-4 mr-2" />
                      Enviar arquivo
                    </TabsTrigger>
                    <TabsTrigger value="record">
                      <FileAudio className="w-4 h-4 mr-2" />
                      Gravar áudio
                    </TabsTrigger>
                  </TabsList>
                  <TabsContent value="upload">
                    <AudioUploader onUploadComplete={handleAudioUploadComplete} />
                  </TabsContent>
                  <TabsContent value="record">
                    <AudioRecorder onRecordingComplete={handleAudioUploadComplete} />
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="historico">
            <LaudoHistory />
          </TabsContent>
        </Tabs>

        <div className="mt-8 text-center text-sm text-muted-foreground">
          <p>Precisa de mais consultas?</p>
          <a href="/precos" className="text-primary hover:underline">
            Ver todos os planos →
          </a>
        </div>
      </main>

      {!isCRP && <MindChatWidget laudoId={null} openNonce={mindChatNonce} />}
    </div>
  );
};

export default Dashboard;
