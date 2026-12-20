import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { getAttribution } from '@/lib/attribution';
import { trackViewContent, trackCompleteRegistration } from '@/lib/metaPixel';
import { validatePhone } from '@/lib/validation';
import { planFromSiteParam } from '@/lib/subscription-plans';
import { Checkbox } from '@/components/ui/checkbox';
import { convenioPorSlug, textoConsentimento } from '@/lib/convenio';
import { isValidCpf, maskCpf } from '@/lib/cpf';
import {
  Brain,
  Shield,
  Clock,
  FileText,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Check,
} from 'lucide-react';

const maskPhone = (value: string) => {
  const d = value.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
};

const PASSWORD_RULES = [
  { label: 'Mínimo de 8 caracteres', test: (p: string) => p.length >= 8 },
  { label: 'Uma letra maiúscula', test: (p: string) => /[A-Z]/.test(p) },
  { label: 'Uma letra minúscula', test: (p: string) => /[a-z]/.test(p) },
  { label: 'Um número', test: (p: string) => /[0-9]/.test(p) },
];

/** Parceiro médico que indicou a conta (link /p/<slug>), já validado contra a tabela. */
export type ParceiroLink = { slug: string; nome: string; franquia: number };

export default function MedicosTrial({ parceiro }: { parceiro?: ParceiroLink } = {}) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState({ whatsapp: false, password: false });

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    whatsapp: '',
    password: '',
  });

  // Link exclusivo do convênio: slug validado contra o catálogo; desconhecido = cadastro comum.
  // No link de parceiro médico não existe convênio: sem CPF, sem consentimento.
  const convenio = useMemo(() => (parceiro ? undefined : convenioPorSlug(searchParams.get('parceiro'))), [searchParams, parceiro]);
  const [cpf, setCpf] = useState('');
  const [consentimento, setConsentimento] = useState(false);
  const [cpfTouched, setCpfTouched] = useState(false);
  const [convenioIndisponivel, setConvenioIndisponivel] = useState(false);
  const cpfOk = isValidCpf(cpf);
  // CPF só é exigido de quem dá o consentimento; sem ele o cadastro segue normal.
  const cpfComErro = !!convenio && !cpfOk && (consentimento ? cpfTouched : cpfTouched && cpf.length > 0);

  useEffect(() => {
    if (!convenio) return;
    let ativo = true;
    supabase.functions
      .invoke('convenio-info', { body: { slug: convenio.slug } })
      .then(({ data }) => { if (ativo && data?.valido && data.disponivel === false) setConvenioIndisponivel(true); })
      .catch(() => {});
    return () => { ativo = false; };
  }, [convenio]);

  const canceled = searchParams.get('checkout') === 'canceled';
  // Plano escolhido no site (first-touch): free, pro_mensal ou pro_anual.
  const [planParam] = useState<string | null>(() => {
    const fromUrl = searchParams.get('plan');
    try {
      if (fromUrl) sessionStorage.setItem('mm_plan', fromUrl.slice(0, 20));
      return fromUrl || sessionStorage.getItem('mm_plan');
    } catch { return fromUrl; }
  });

  useEffect(() => {
    trackViewContent('trial_medicos');
  }, []);

  // Parceiro: apenas carrega adiante; a validação é no servidor
  useEffect(() => {
    const parceiro = searchParams.get('parceiro');
    if (parceiro && !convenioPorSlug(parceiro)) {
      try { sessionStorage.setItem('mm_parceiro', parceiro.slice(0, 100)); } catch { /* ignore */ }
    }
  }, [searchParams]);

  const phoneOk = validatePhone(formData.whatsapp);
  const passwordChecks = useMemo(
    () => PASSWORD_RULES.map((r) => ({ ...r, ok: r.test(formData.password) })),
    [formData.password]
  );
  const passwordOk = passwordChecks.every((c) => c.ok);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ whatsapp: true, password: true });

    if (!phoneOk || !passwordOk) return;
    const comConsentimento = !!convenio && consentimento;
    if (comConsentimento && !cpfOk) { setCpfTouched(true); return; }

    setLoading(true);

    try {
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          emailRedirectTo: `${window.location.origin}/dashboard`,
          data: {
            full_name: formData.name,
            ...getAttribution(),
            ...(planParam ? { plan_inicial: planParam } : {}),
            // Só a origem: o vínculo com o convênio nasce do consentimento, no servidor.
            ...(convenio ? { convenio_origem: convenio.slug } : {}),
            // Indicação de parceiro: o servidor confere o slug e grava vínculo e franquia.
            ...(parceiro ? { parceiro_ref: parceiro.slug } : {}),
          },
        },
      });

      if (authError) {
        if (/already registered|already been registered/i.test(authError.message)) {
          toast.error('Este e-mail já tem conta. Entre com sua senha para continuar.');
          navigate('/?email=' + encodeURIComponent(formData.email));
          return;
        }
        throw authError;
      }

      if (!authData.user) {
        throw new Error('Erro ao criar conta');
      }

      trackCompleteRegistration(authData.user.id);

      const { error: profileError } = await supabase
        .from('profiles')
        .update({
          full_name: formData.name,
          whatsapp: formData.whatsapp,
        })
        .eq('id', authData.user.id);

      if (profileError) {
        console.error('Erro ao salvar WhatsApp no perfil:', profileError);
      }

      if (convenio && comConsentimento) {
        const { error: convenioError } = await supabase.functions.invoke('registrar-consentimento-convenio', {
          body: { slug: convenio.slug, cpf, consentimento: true, versao: convenio.consentimentoVersao },
        });
        if (convenioError) {
          toast.error(`Sua conta foi criada, mas não conseguimos registrar a condição ${convenio.rotulo}. Fale com o suporte no WhatsApp.`);
        }
      }

      const checkoutPlan = planFromSiteParam(planParam);
      if (checkoutPlan) {
        try {
          const { data: ck } = await supabase.functions.invoke('create-checkout-session', {
            body: { name: formData.name, whatsapp: formData.whatsapp, plan: checkoutPlan, attribution: getAttribution() },
          });
          if (ck?.url) { window.location.href = ck.url; return; }
        } catch { /* segue para o painel no Free */ }
      }

      navigate('/dashboard', { replace: true });
    } catch (error: any) {
      const msg = String(error?.message || '');
      if (/weak|pwned/i.test(msg)) {
        toast.error('Essa senha é muito comum. Escolha outra, com números e letras variadas.');
      } else {
        toast.error('Não conseguimos criar sua conta agora. Confira os dados e tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  };

  const benefits = [
    { icon: Brain, text: 'IA que gera laudos completos automaticamente' },
    { icon: FileText, text: 'Laudo estruturado com CID-10 para você revisar e assinar' },
    { icon: Clock, text: 'O prontuário pronto no fim da consulta' },
    { icon: Shield, text: 'Dados criptografados em trânsito e em repouso, com trilha de auditoria' },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5">
      <div className="container mx-auto px-4 py-8 lg:py-12">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-2 mb-4">
            <Brain className="w-10 h-10 text-primary" />
            <span className="text-3xl font-bold text-primary">MindMed</span>
          </div>
          <h1 className="text-2xl lg:text-4xl font-bold text-foreground mb-2">
            Crie sua conta gratuita
          </h1>
          <p className="text-muted-foreground text-lg">
            Leva menos de um minuto e não pede cartão.
          </p>
          {parceiro && (
            <p className="mt-2 text-sm text-muted-foreground">
              {parceiro.franquia > 5
                ? `Por indicação de ${parceiro.nome}, sua conta nasce com ${parceiro.franquia} consultas gratuitas em vez de 5.`
                : `Conta criada por indicação de ${parceiro.nome}.`}
            </p>
          )}
        </div>

        {canceled && (
          <div className="max-w-md mx-auto mb-6">
            <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-lg p-4 text-center">
              <p className="font-medium">Checkout cancelado</p>
              <p className="text-sm">Você pode tentar novamente quando quiser.</p>
            </div>
          </div>
        )}

        <div className="grid lg:grid-cols-2 gap-8 max-w-5xl mx-auto">
          {/* Benefits */}
          <div className="space-y-6 order-2 lg:order-1">
            <Card className="border-primary/20 bg-primary/5">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-primary">
                  <Sparkles className="w-5 h-5" />
                  O que você vai ter acesso
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {benefits.map((benefit, index) => (
                  <div key={index} className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <benefit.icon className="w-5 h-5 text-primary" />
                    </div>
                    <p className="text-foreground pt-2">{benefit.text}</p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3 mb-4">
                  <CheckCircle2 className="w-6 h-6 text-green-500" />
                  <span className="font-semibold text-foreground">Garantia total</span>
                </div>
                <ul className="space-y-2 text-muted-foreground">
                  <li>• Plano Free sem cartão: {parceiro?.franquia ?? 5} consultas gratuitas, sem renovação · 10 mensagens do MindChat por mês</li>
                  <li>• Nada é cobrado para começar</li>
                  <li>• No Pro, cancele em dois cliques, dentro da plataforma</li>
                  <li>• Garantia de 30 dias após a primeira cobrança do Pro</li>
                  <li>• Suporte prioritário via WhatsApp</li>
                </ul>
              </CardContent>
            </Card>
          </div>

          {/* Form */}
          <Card className="shadow-lg order-1 lg:order-2">
            <CardHeader>
              <CardTitle>Criar sua conta</CardTitle>
              <CardDescription>Sem cartão para criar a conta.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div className="space-y-2">
                  <Label htmlFor="name">Nome</Label>
                  <Input
                    id="name"
                    type="text"
                    autoComplete="name"
                    placeholder="Dr. João Silva"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email">E-mail</Label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="seu@email.com"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="whatsapp">WhatsApp</Label>
                  <Input
                    id="whatsapp"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel"
                    placeholder="(11) 99999-9999"
                    value={formData.whatsapp}
                    onChange={(e) =>
                      setFormData({ ...formData, whatsapp: maskPhone(e.target.value) })
                    }
                    onBlur={() => setTouched((t) => ({ ...t, whatsapp: true }))}
                    aria-invalid={touched.whatsapp && !phoneOk}
                    required
                  />
                  {touched.whatsapp && !phoneOk ? (
                    <p className="text-xs text-destructive">
                      Informe um número válido com DDD, por exemplo (11) 99999-9999.
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Para enviar seu acesso e tirar dúvidas. Não usamos para disparo em massa.
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password">Senha</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Crie uma senha"
                      className="pr-10"
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                      aria-invalid={touched.password && !passwordOk}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <ul className="space-y-1 pt-1">
                    {passwordChecks.map((rule) => (
                      <li
                        key={rule.label}
                        className={`flex items-center gap-2 text-xs ${
                          rule.ok ? 'text-green-600' : 'text-muted-foreground'
                        }`}
                      >
                        <Check className={`w-3.5 h-3.5 ${rule.ok ? 'opacity-100' : 'opacity-40'}`} />
                        {rule.label}
                      </li>
                    ))}
                  </ul>
                </div>

                {convenio && (
                  <fieldset className="space-y-3 rounded-lg border border-primary/40 bg-primary/5 p-4">
                    <legend className="px-1 text-sm font-semibold text-primary">Condição {convenio.rotulo}</legend>
                    {convenioIndisponivel && (
                      <p role="alert" className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md p-2">
                        A condição do convênio {convenio.rotulo} está indisponível no momento. Você pode criar sua conta
                        agora, sem nenhuma cobrança; a assinatura pelo convênio fica bloqueada até a condição voltar.
                      </p>
                    )}
                    <div className="space-y-2">
                      <Label htmlFor="cpf">CPF</Label>
                      <Input
                        id="cpf"
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder="000.000.000-00"
                        value={cpf}
                        onChange={(e) => setCpf(maskCpf(e.target.value))}
                        onBlur={() => setCpfTouched(true)}
                        aria-invalid={cpfComErro}
                      />
                      {/* Linha sempre presente: o aviso não desloca a caixa de consentimento no meio do clique. */}
                      <p className="text-xs text-destructive min-h-4" aria-live="polite">
                        {cpfComErro ? 'CPF inválido. Confira os números.' : ''}
                      </p>
                    </div>
                    <div className="flex items-start gap-3">
                      <Checkbox
                        id="consentimento-convenio"
                        checked={consentimento}
                        onCheckedChange={(v) => setConsentimento(v === true)}
                        className="mt-0.5"
                      />
                      <Label htmlFor="consentimento-convenio" className="text-sm font-normal leading-snug cursor-pointer">
                        {textoConsentimento(convenio)}
                      </Label>
                    </div>
                  </fieldset>
                )}

                <Button type="submit" className="w-full h-12 text-lg" disabled={loading}>
                  {loading ? (
                    <span className="flex items-center gap-2">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current" />
                      Criando sua conta...
                    </span>
                  ) : (
                    <span className="flex items-center gap-2">
                      Criar minha conta
                      <ArrowRight className="w-5 h-5" />
                    </span>
                  )}
                </Button>

                <p className="text-xs text-center text-muted-foreground leading-relaxed">
                  Ao criar a conta você aceita os{' '}
                  <a href="/termos" className="text-primary underline" target="_blank" rel="noreferrer">
                    Termos de Uso
                  </a>{' '}
                  e a{' '}
                  <a href="/privacidade" className="text-primary underline" target="_blank" rel="noreferrer">
                    Política de Privacidade
                  </a>
                  .
                </p>
              </form>

              <div className="mt-6 pt-4 border-t text-center">
                <p className="text-sm text-muted-foreground">
                  Já tem uma conta?{' '}
                  <button
                    onClick={() => navigate('/')}
                    className="text-primary font-medium hover:underline"
                  >
                    Fazer login
                  </button>
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
