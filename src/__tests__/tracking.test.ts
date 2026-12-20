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

  it.each(ROTAS_LOGADAS)('vindo de uma página pública para %s: GA desligado e nada entregue ao pixel nem ao GA', (rota) => {
    vi.useFakeTimers();
    aoMudarDeRota('/');
    const antesFb = fb().length;
    const antesGa = ga().length;

    ir(rota);
    expect((window as any)[GA_OFF]).toBe(true); // desligado na própria navegação, antes de qualquer efeito
    aoMudarDeRota(window.location.pathname);
    disparaTudo();
    vi.advanceTimersByTime(10_000);

    expect(fb().length).toBe(antesFb);
    expect(ga().length).toBe(antesGa);
    expect((window as any)[GA_OFF]).toBe(true);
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
      aoMudarDeRota(window.location.pathname);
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

  it('cadastro → dashboard: depois que o sign_up saiu, o GA volta a ficar desligado no dashboard', () => {
    vi.useFakeTimers();
    ir('/cadastro');
    aoMudarDeRota('/cadastro');
    trackCompleteRegistration('user-1');
    ir('/dashboard');
    aoMudarDeRota('/dashboard');
    expect((window as any)[GA_OFF]).toBe(false);
    vi.advanceTimersByTime(4100);
    expect((window as any)[GA_OFF]).toBe(true);
    expect(eventosGa()).toEqual(['page_view', 'sign_up']);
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

/**
 * Scripts em memória, tela clínica em silêncio. Não há mais recarga de página:
 * o pixel e o GA carregados numa página pública continuam carregados quando o
 * médico entra numa tela com dado de paciente, então a prova é a REDE, não a
 * presença do script. Aqui toda saída do navegador é interceptada e os dois
 * scripts são postos no estado "já carregados", com o comportamento que eles
 * têm de verdade: o pixel envia cada chamada por imagem e escuta a troca de
 * página; o gtag.js lê a fila, envia por beacon e também escuta a troca de página.
 */
describe('sem recarga: com os scripts carregados, tela clínica não gera requisição nem evento', () => {
  const TERCEIROS = /facebook\.com|connect\.facebook\.net|google-analytics\.com|googletagmanager\.com/;
  const ROTAS_CLINICAS = [`/historico-paciente/${ID}`, `/evolucao/${ID}`, `/consulta/${ID}`, '/novo-laudo', '/pacientes'];
  let rede: string[] = [];
  let chamadas: unknown[][] = [];
  let desfazer: Array<() => void> = [];
  const paraTerceiros = () => rede.filter((u) => TERCEIROS.test(u));
  const eventosChamados = () => chamadas.filter((c) => (c[0] === 'fbq' && (c[1] === 'track' || c[1] === 'trackSingle' || c[1] === 'trackCustom')) || (c[0] === 'gtag' && c[1] === 'event'));

  /** Intercepta todo caminho pelo qual uma página consegue falar com a rede. */
  function interceptarRede() {
    rede = [];
    vi.stubGlobal('fetch', vi.fn((u: unknown) => { rede.push(String((u as any)?.url ?? u)); return Promise.resolve(new Response('')); }));
    Object.defineProperty(navigator, 'sendBeacon', { configurable: true, value: (u: string) => { rede.push(String(u)); return true; } });
    const abrir = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (this: XMLHttpRequest, _m: string, u: string | URL) { rede.push(String(u)); } as any;
    const protos = [HTMLImageElement.prototype, HTMLScriptElement.prototype, HTMLIFrameElement.prototype] as any[];
    const originais = protos.map((p) => Object.getOwnPropertyDescriptor(p, 'src')!);
    protos.forEach((p, i) => Object.defineProperty(p, 'src', {
      configurable: true,
      get() { return originais[i].get!.call(this); },
      set(v: string) { rede.push(String(v)); originais[i].set!.call(this, v); },
    }));
    desfazer.push(() => {
      vi.unstubAllGlobals();
      delete (navigator as any).sendBeacon;
      XMLHttpRequest.prototype.open = abrir;
      protos.forEach((p, i) => Object.defineProperty(p, 'src', originais[i]));
    });
  }

  /** Põe pixel e GA no estado em que ficam depois que os dois scripts chegam. */
  function scriptsCarregados() {
    document.querySelectorAll('script[data-mm-tracking]').forEach((el) => el.dispatchEvent(new Event('load')));
    const f = window.fbq as any;
    const enviarFb = (ev: string) => { new Image().src = `https://www.facebook.com/tr/?ev=${ev}&dl=${encodeURIComponent(window.location.href)}`; };
    f.callMethod = (...a: unknown[]) => {
      chamadas.push(['fbq', ...a]);
      if (a[0] === 'track' || a[0] === 'trackCustom') enviarFb(String(a[1]));
      if (a[0] === 'trackSingle') enviarFb(String(a[2]));
    };
    f.queue.splice(0).forEach((a: unknown[]) => f.callMethod(...a));

    const enviarGa = (en: string) => {
      if ((window as any)[GA_OFF]) return; // o gtag.js não envia com a chave ligada
      navigator.sendBeacon(`https://www.google-analytics.com/g/collect?en=${en}&dl=${encodeURIComponent(window.location.href)}`);
    };
    const fila = window.dataLayer!;
    const empurrar = fila.push.bind(fila);
    fila.push = (...itens: unknown[]) => {
      itens.forEach((i) => {
        const a = Array.from(i as ArrayLike<unknown>);
        chamadas.push(['gtag', ...a]);
        if (a[0] === 'event') enviarGa(String(a[1]));
      });
      return empurrar(...itens);
    };

    // Os dois scripts escutam a troca de página, por cima do history do app.
    (['pushState', 'replaceState'] as const).forEach((m) => {
      const anterior = window.history[m];
      window.history[m] = function (this: History, ...a: any[]) {
        const r = (anterior as any).apply(this, a);
        if (!f.disablePushState) enviarFb('PageView');
        enviarGa('page_view');
        return r;
      } as any;
    });
  }

  /** O que um médico faz na tela: clica, digita, rola, troca de aba. */
  function usarATela() {
    const botao = document.createElement('button');
    const campo = document.createElement('input');
    document.body.append(botao, campo);
    botao.click();
    campo.value = 'Paciente Fulano';
    campo.dispatchEvent(new Event('input', { bubbles: true }));
    window.dispatchEvent(new Event('scroll'));
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('pagehide'));
    botao.remove();
    campo.remove();
  }

  beforeEach(() => {
    vi.useFakeTimers();
    chamadas = [];
    desfazer = [];
    interceptarRede();
  });
  afterEach(() => {
    desfazer.forEach((d) => d());
  });

  it('o interceptador enxerga: em página pública o evento sai para o Meta e para o Google', () => {
    ir('/precos');
    aoMudarDeRota('/precos');
    expect(paraTerceiros().sort()).toEqual(['https://connect.facebook.net/en_US/fbevents.js', 'https://www.googletagmanager.com/gtag/js?id=G-BPPM1PFH3Y']);
    scriptsCarregados();
    trackViewContent('precos');
    expect(paraTerceiros().filter((u) => /ev=ViewContent/.test(u))).toHaveLength(1);
    expect(paraTerceiros().filter((u) => /en=view_content/.test(u))).toHaveLength(1);
    expect(eventosChamados().length).toBeGreaterThan(0);
  });

  it.each(ROTAS_CLINICAS)('página pública → %s: nenhuma requisição e nenhuma chamada de evento', (rota) => {
    ir('/');
    aoMudarDeRota('/');
    scriptsCarregados();
    expect(rastreamentoCarregado()).toBe(true);
    expect(scripts()).toHaveLength(2); // os scripts ficam, de propósito
    rede = [];
    chamadas = [];

    ir(rota);
    aoMudarDeRota(window.location.pathname);
    garantirRastreamento();
    disparaTudo();
    usarATela();
    vi.advanceTimersByTime(60_000);

    expect(paraTerceiros()).toEqual([]);
    expect(eventosChamados()).toEqual([]);
    expect(chamadas).toEqual([]); // nem config, nem set: nada é entregue aos scripts
    expect(scripts()).toHaveLength(2);
    expect((window as any)[GA_OFF]).toBe(true);
  });

  it.each(['/', '/precos', '/cadastro'])('%s → /dashboard logo depois de um evento: o evento sai e nenhuma visualização do dashboard é enviada', (origem) => {
    ir(origem);
    aoMudarDeRota(origem);
    scriptsCarregados();
    rede = [];
    trackViewContent('precos');
    trackCompleteRegistration('user-1');
    const antes = paraTerceiros().length;
    expect(antes).toBe(4); // dois ao Meta, dois ao Google: já saíram

    ir('/dashboard'); // no mesmo instante, sem esperar
    aoMudarDeRota('/dashboard');
    usarATela();
    vi.advanceTimersByTime(60_000);

    expect(paraTerceiros().slice(antes)).toEqual([]);
    expect(JSON.stringify(rede)).not.toContain('dashboard');
    expect((window as any)[GA_OFF]).toBe(true);
  });

  it('dashboard → tela clínica (o primeiro clique depois do login): silêncio e sem recarga', () => {
    ir('/');
    aoMudarDeRota('/');
    scriptsCarregados();
    ir('/dashboard');
    aoMudarDeRota('/dashboard');
    rede = [];
    chamadas = [];

    ir('/novo-laudo');
    aoMudarDeRota('/novo-laudo');
    ir(`/consulta/${ID}`);
    aoMudarDeRota(window.location.pathname);
    usarATela();
    vi.advanceTimersByTime(60_000);

    expect(paraTerceiros()).toEqual([]);
    expect(chamadas).toEqual([]);
    expect(aoMudarDeRota.length).toBe(1); // o parâmetro de recarga não existe mais
    expect(readFileSync(join(process.cwd(), 'src/lib/tracking.ts'), 'utf8')).not.toMatch(/location\.reload|recarregar\(/);
  });

  it('Lead no dashboard e depois tela clínica: o temporizador do GA não religa nada', () => {
    ir('/dashboard');
    trackLead('user-1');
    scriptsCarregados();
    rede = [];
    chamadas = [];
    ir(`/historico-paciente/${ID}`);
    aoMudarDeRota(window.location.pathname);
    usarATela();
    vi.advanceTimersByTime(60_000);
    expect(paraTerceiros()).toEqual([]);
    expect(chamadas).toEqual([]);
    expect((window as any)[GA_OFF]).toBe(true);
  });

  it('voltar para a mesma página pública na mesma sessão: os scripts voltam a funcionar, sem id de paciente', () => {
    ir('/precos');
    aoMudarDeRota('/precos');
    scriptsCarregados();
    ir(`/historico-paciente/${ID}`);
    aoMudarDeRota(window.location.pathname);
    vi.advanceTimersByTime(6000);
    rede = [];
    chamadas = [];

    ir('/precos');
    aoMudarDeRota('/precos');
    trackViewContent('precos');

    expect((window as any)[GA_OFF]).toBe(false);
    expect(paraTerceiros().filter((u) => /facebook\.com\/tr/.test(u)).map((u) => /ev=(\w+)/.exec(u)![1])).toEqual(['PageView', 'ViewContent']);
    expect(paraTerceiros().filter((u) => /google-analytics/.test(u)).map((u) => /en=(\w+)/.exec(u)![1])).toEqual(['page_view', 'view_content']);
    expect(scripts()).toHaveLength(2); // os mesmos dois, nada recarregado
    expect(JSON.stringify(rede) + JSON.stringify(chamadas)).not.toContain(ID);
  });
});
