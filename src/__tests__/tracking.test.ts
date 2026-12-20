import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';
import {
  politicaDaRota, aoMudarDeRota, garantirRastreamento, rastreamentoCarregado,
  localMascarado, ROTAS_PUBLICAS, ROTAS_SO_EVENTOS, __resetRastreamento,
} from '@/lib/tracking';
import {
  trackViewContent, trackInitiateCheckout, trackLead, trackCompleteRegistration, trackGA4,
} from '@/lib/metaPixel';

const ID = '3f2a9c1e-aaaa-4bbb-8ccc-1234567890ab';
const GA_OFF = 'ga-disable-G-BPPM1PFH3Y';

/** Rotas logadas que nunca podem ter pixel nem GA. */
const ROTAS_LOGADAS = [
  `/historico-paciente/${ID}`,
  `/evolucao/${ID}`,
  `/consulta/${ID}`,
  '/novo-laudo',
  '/pacientes',
  '/receituarios',
  '/agendamentos',
  '/telemedicina',
  `/sala/${ID}`,
  '/perfil',
  '/parceiro',
  '/admin',
  '/farmacovigilancia/novo',
];

const ir = (url: string) => window.history.pushState({}, '', url);
const scripts = () =>
  Array.from(document.querySelectorAll('script')).map((s) => s.src).filter((s) => /facebook|googletagmanager|google-analytics/.test(s));
/** Tudo o que foi entregue ao GA (fila que o gtag.js lê). */
const ga = () => (window.dataLayer || []).map((a) => Array.from(a as ArrayLike<unknown>));
/** Tudo o que foi entregue ao pixel antes de o script carregar. */
const fb = () => ((window.fbq as any)?.queue || []) as unknown[][];
const eventosFb = () => fb().filter((c) => c[0] === 'track' || c[0] === 'trackSingle').map((c) => (c[0] === 'track' ? c[1] : c[2]));
const eventosGa = () => ga().filter((c) => c[0] === 'event').map((c) => c[1]);
const disparaTudo = () => {
  trackViewContent('precos');
  trackInitiateCheckout('pro_mensal');
  trackLead('user-1');
  trackCompleteRegistration('user-1');
  trackGA4('qualquer');
};

beforeEach(() => {
  __resetRastreamento();
  window.__mmPixelFired = {};
  ir('/');
});
afterEach(() => {
  vi.useRealTimers();
  __resetRastreamento();
});

describe('trava: nenhuma rota logada carrega pixel ou GA', () => {
  it.each(ROTAS_LOGADAS)('%s abre sem pixel e sem GA, mesmo com evento disparado', (rota) => {
    ir(rota);
    aoMudarDeRota(window.location.pathname);
    garantirRastreamento();
    disparaTudo();
    expect(politicaDaRota(window.location.pathname)).toBe('nenhum');
    expect(scripts()).toEqual([]);
    expect(window.fbq).toBeUndefined();
    expect(window.gtag).toBeUndefined();
    expect(window.dataLayer).toBeUndefined();
    expect(rastreamentoCarregado()).toBe(false);
  });

  it.each(ROTAS_LOGADAS)('vindo de uma página pública para %s: GA desligado, nada enviado e a página recarrega sem os scripts', (rota) => {
    vi.useFakeTimers();
    aoMudarDeRota('/');
    const antesFb = fb().length;
    const antesGa = ga().length;
    const recarregar = vi.fn();

    ir(rota);
    expect((window as any)[GA_OFF]).toBe(true); // desligado na própria navegação, antes de qualquer efeito
    aoMudarDeRota(window.location.pathname, recarregar);
    disparaTudo();
    vi.advanceTimersByTime(1600);

    expect(fb().length).toBe(antesFb);
    expect(ga().length).toBe(antesGa);
    expect(recarregar).toHaveBeenCalledTimes(1);
  });

  it('a lista de rotas com rastreamento é exatamente a aprovada', () => {
    expect(ROTAS_PUBLICAS).toEqual([
      '/', '/cadastro', '/precos', '/p/:slug', '/medicos/*', '/convite/trial-vip-2024', '/verificar/:id', '/termos', '/privacidade',
    ]);
    expect(ROTAS_SO_EVENTOS).toEqual(['/dashboard']);
  });

  it('toda rota do app fora da lista aprovada fica sem rastreamento (rota nova nasce sem)', () => {
    const app = readFileSync(join(process.cwd(), 'src/App.tsx'), 'utf8');
    const rotas = Array.from(app.matchAll(/<Route\s+path="([^"]+)"/g)).map((m) => m[1]).filter((r) => r !== '*');
    expect(rotas.length).toBeGreaterThan(20);
    const comRastreamento = rotas.filter((r) => politicaDaRota(r.replace(/:\w+/g, ID)) !== 'nenhum').sort();
    expect(comRastreamento).toEqual([
      '/', '/cadastro', '/convite/trial-vip-2024', '/dashboard', '/medicos/assinatura-expirada', '/medicos/teste-gratis',
      '/p/:slug', '/precos', '/privacidade', '/termos', '/verificar/:id',
    ]);
    expect(politicaDaRota('/rota-que-nao-existe')).toBe('nenhum');
  });

  it('index.html não carrega pixel nem GA, e só src/lib/tracking.ts conhece os scripts', () => {
    const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8').replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '');
    expect(html).not.toMatch(/fbq|fbevents|facebook\.com\/tr|gtag|googletagmanager|dataLayer/);

    const achados: string[] = [];
    const varrer = (dir: string) => {
      for (const nome of readdirSync(dir)) {
        const p = join(dir, nome);
        if (statSync(p).isDirectory()) { if (nome !== '__tests__') varrer(p); continue; }
        if (!/\.(ts|tsx)$/.test(nome)) continue;
        if (/connect\.facebook\.net|googletagmanager\.com|fbevents/.test(readFileSync(p, 'utf8'))) achados.push(p.replace(process.cwd() + '/', ''));
      }
    };
    varrer(join(process.cwd(), 'src'));
    expect(achados).toEqual(['src/lib/tracking.ts']);
  });
});

describe('nenhuma URL com id de paciente vai para o GA', () => {
  const semId = () => expect(JSON.stringify(ga())).not.toContain(ID);

  it('rotas de paciente não entregam nada ao GA, nem abertas direto nem vindo de página pública', () => {
    for (const rota of [`/historico-paciente/${ID}`, `/evolucao/${ID}`, `/consulta/${ID}`]) {
      __resetRastreamento();
      ir(rota);
      aoMudarDeRota(window.location.pathname);
      disparaTudo();
      expect(window.dataLayer).toBeUndefined();

      ir('/');
      aoMudarDeRota('/');
      const antes = ga().length;
      ir(rota);
      aoMudarDeRota(window.location.pathname, () => undefined);
      disparaTudo();
      expect(ga().length).toBe(antes);
      semId();
    }
  });

  it('voltar de uma tela de paciente para uma página pública não leva o id como página anterior', () => {
    Object.defineProperty(document, 'referrer', { configurable: true, get: () => `${window.location.origin}/historico-paciente/${ID}?x=1` });
    try {
      ir('/precos');
      aoMudarDeRota('/precos');
      trackViewContent('precos');
      semId();
      expect(JSON.stringify(ga())).toContain('/historico-paciente/:id');
    } finally {
      delete (document as any).referrer;
    }
  });

  it('rota pública com identificador vai como padrão da rota, sem o id e sem o código de verificação', () => {
    ir(`/verificar/${ID}?t=segredo123&utm_source=qr`);
    aoMudarDeRota(window.location.pathname);
    const pv = ga().find((c) => c[0] === 'event' && c[1] === 'page_view')![2] as Record<string, string>;
    expect(pv.page_location).toBe(`${window.location.origin}/verificar/:id?utm_source=qr`);
    semId();
    expect(JSON.stringify(ga())).not.toContain('segredo123');
    expect(localMascarado(`/historico-paciente/${ID}`, '?a=1')).toBe(`${window.location.origin}/historico-paciente/:id`);
  });

  it('GA nasce com send_page_view desligado e página sem id mantém o endereço e a campanha', () => {
    ir('/cadastro?utm_source=meta&plan=pro');
    aoMudarDeRota('/cadastro');
    const config = ga().find((c) => c[0] === 'config')!;
    expect(config[1]).toBe('G-BPPM1PFH3Y');
    expect((config[2] as any).send_page_view).toBe(false);
    const pv = ga().find((c) => c[1] === 'page_view')![2] as Record<string, string>;
    expect(pv.page_location).toBe(`${window.location.origin}/cadastro?utm_source=meta&plan=pro`);
  });
});

describe('eventos de conversão: mesma página, mesmo nome, mesmos parâmetros, e nunca antes da fila existir', () => {
  it('/cadastro: a fila do pixel é criada na hora do evento, com init antes de tudo', () => {
    ir('/cadastro');
    expect(window.fbq).toBeUndefined(); // nada carregado ainda: o pior caso
    trackViewContent('trial_medicos');
    trackCompleteRegistration('user-1');

    expect(scripts()).toEqual(['https://connect.facebook.net/en_US/fbevents.js', 'https://www.googletagmanager.com/gtag/js?id=G-BPPM1PFH3Y']);
    const fila = fb();
    expect(fila[0].slice(0, 3)).toEqual(['set', 'autoConfig', false]);
    expect(fila[1][0]).toBe('init');
    expect(fila.slice(2)).toEqual([
      ['track', 'PageView'],
      ['track', 'ViewContent', { content_name: 'trial_medicos', content_category: 'signup' }, { eventID: expect.stringMatching(/^view_trial_medicos_/) }],
      ['track', 'CompleteRegistration', { content_category: 'signup' }, { eventID: 'signup_user-1' }],
    ]);
    expect(ga().filter((c) => c[0] === 'event').map((c) => [c[1], c[2]]).slice(1)).toEqual([
      ['view_content', { content_name: 'trial_medicos', page_location: `${window.location.origin}/cadastro` }],
      ['sign_up', { user_id: 'user-1', page_location: `${window.location.origin}/cadastro` }],
    ]);
  });

  it.each(['/cadastro', '/medicos/teste-gratis', '/p/dr-fulano', '/convite/trial-vip-2024'])('%s: CompleteRegistration e sign_up disparam', (rota) => {
    ir(rota);
    aoMudarDeRota(window.location.pathname);
    trackCompleteRegistration('user-1');
    expect(eventosFb()).toEqual(['PageView', 'CompleteRegistration']);
    expect(eventosGa()).toEqual(['page_view', 'sign_up']);
  });

  it('/precos: ViewContent e InitiateCheckout disparam', () => {
    ir('/precos');
    aoMudarDeRota('/precos');
    trackViewContent('precos');
    trackInitiateCheckout('pro_mensal');
    expect(fb().slice(3)).toEqual([
      ['track', 'ViewContent', { content_name: 'precos', content_category: 'signup' }, { eventID: expect.stringMatching(/^view_precos_/) }],
      ['track', 'InitiateCheckout', { content_name: 'pro_mensal', content_category: 'signup' }, { eventID: expect.stringMatching(/^checkout_pro_mensal_/) }],
    ]);
    expect(eventosGa()).toEqual(['page_view', 'view_content', 'initiate_checkout']);
  });

  it('/dashboard: Lead dispara, sem PageView e sem page_view', () => {
    ir('/dashboard');
    aoMudarDeRota('/dashboard');
    expect(window.fbq).toBeUndefined(); // o dashboard sozinho não carrega nada
    garantirRastreamento(); // o passo do laudo de demonstração prepara o pixel
    expect((window as any)[GA_OFF]).toBe(true); // GA calado até o evento
    expect(eventosFb()).toEqual([]);
    trackLead('user-1');
    expect(fb().slice(2)).toEqual([['track', 'Lead', { content_category: 'signup' }, { eventID: 'lead_user-1' }]]);
    expect(ga().filter((c) => c[0] === 'event').map((c) => [c[1], c[2]])).toEqual([['lead', { user_id: 'user-1', page_location: `${window.location.origin}/dashboard` }]]);
    expect((window as any)[GA_OFF]).toBe(false);
  });

  it('login (/ → /dashboard): nenhuma visualização do dashboard, e o Lead continua saindo', () => {
    aoMudarDeRota('/');
    ir('/dashboard');
    expect((window as any)[GA_OFF]).toBe(true);
    aoMudarDeRota('/dashboard');
    expect(eventosFb()).toEqual(['PageView']); // só a da página inicial
    expect(eventosGa()).toEqual(['page_view']);
    trackLead('user-1');
    expect(eventosFb()).toEqual(['PageView', 'Lead']);
    expect(eventosGa()).toEqual(['page_view', 'lead']);
    expect((window as any)[GA_OFF]).toBe(false);
  });

  it('cadastro → dashboard: o GA não é desligado em cima do sign_up que acabou de sair', () => {
    ir('/cadastro');
    aoMudarDeRota('/cadastro');
    trackCompleteRegistration('user-1');
    ir('/dashboard');
    expect((window as any)[GA_OFF]).toBe(false);
  });

  it('navegar entre páginas públicas registra uma visualização por página', () => {
    aoMudarDeRota('/');
    ir('/precos');
    aoMudarDeRota('/precos');
    aoMudarDeRota('/precos');
    expect(eventosFb()).toEqual(['PageView', 'PageView']);
    expect(eventosGa()).toEqual(['page_view', 'page_view']);
    // a segunda vai por trackSingle: o pixel descarta um track('PageView') repetido
    expect(fb().filter((c) => c[0] === 'trackSingle').map((c) => c[2])).toEqual(['PageView']);
  });
});
