/**
 * Carregamento do Meta Pixel e do Google Analytics.
 *
 * Os dois scripts NÃO ficam no index.html. Eles só existem nas rotas da lista
 * abaixo; em qualquer outra (todas as telas com dado de paciente) nada é
 * carregado e nada é enviado. Rota nova = sem rastreamento, até entrar na lista.
 *
 * Os eventos em si (nomes e parâmetros) continuam em src/lib/metaPixel.ts.
 */
import { matchPath } from 'react-router-dom';
import { padraoDaRota, tituloDaRota } from '@/lib/page-title';

declare global {
  interface Window {
    _fbq?: unknown;
    dataLayer?: unknown[];
  }
}

const PIXEL_ID = '1609890377100542';
const GA_ID = 'G-BPPM1PFH3Y';
const FB_SRC = 'https://connect.facebook.net/en_US/fbevents.js';
const GA_SRC = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
/** Chave oficial do GA: enquanto for true, o gtag.js não envia nada. */
const GA_OFF = `ga-disable-${GA_ID}`;

/** Visualização de página + eventos. */
export const ROTAS_PUBLICAS = [
  '/',
  '/cadastro',
  '/precos',
  '/p/:slug',
  '/medicos/*',
  '/convite/trial-vip-2024',
  '/verificar/:id',
  '/termos',
  '/privacidade',
];

/** Só eventos, nunca visualização de página. Existe por causa do Lead do laudo de demonstração. */
export const ROTAS_SO_EVENTOS = ['/dashboard'];

export type PoliticaRastreamento = 'completo' | 'so_eventos' | 'nenhum';

export function politicaDaRota(pathname: string): PoliticaRastreamento {
  const bate = (lista: string[]) => lista.some((p) => matchPath({ path: p, end: true }, pathname));
  if (bate(ROTAS_PUBLICAS)) return 'completo';
  if (bate(ROTAS_SO_EVENTOS)) return 'so_eventos';
  return 'nenhum';
}

const CAMPANHA = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id', 'gclid', 'gbraid', 'wbraid', 'fbclid', 'msclkid'];

/**
 * Endereço que pode ir para o GA. Rota com identificador vira o padrão da rota
 * (/verificar/:id) e leva só parâmetros de campanha; rota sem identificador vai como está.
 */
export function localMascarado(pathname: string, search = ''): string {
  const origem = window.location.origin;
  const padrao = padraoDaRota(pathname);
  if (!padrao) return `${origem}/`;
  if (!padrao.includes(':')) return `${origem}${pathname}${search}`;
  const entrada = new URLSearchParams(search);
  const saida = new URLSearchParams();
  CAMPANHA.forEach((k) => {
    const v = entrada.get(k);
    if (v) saida.set(k, v);
  });
  const q = saida.toString();
  return `${origem}${padrao}${q ? `?${q}` : ''}`;
}

/** Página anterior: se for do próprio app, vai mascarada do mesmo jeito. */
function referenciaMascarada(): string {
  const ref = document.referrer;
  if (!ref) return '';
  try {
    const u = new URL(ref);
    if (u.origin !== window.location.origin) return ref;
    return localMascarado(u.pathname, u.search);
  } catch {
    return '';
  }
}

let carregado = false;
let ultimaVisualizacao = '';
let ultimoEventoEm = 0;
let historicoOriginal: { pushState: History['pushState']; replaceState: History['replaceState'] } | null = null;
let aoVoltar: (() => void) | null = null;

const gaDesligado = (v: boolean) => {
  (window as unknown as Record<string, boolean>)[GA_OFF] = v;
};

function carregarScript(src: string) {
  const s = document.createElement('script');
  s.async = true;
  s.src = src;
  s.dataset.mmTracking = '1';
  document.head.appendChild(s);
}

/**
 * Roda ANTES dos scripts de terceiros, então é chamado primeiro em toda navegação:
 * ao sair para uma rota sem rastreamento, o GA é desligado antes de a URL mudar.
 */
function protegerHistorico() {
  if (historicoOriginal) return;
  historicoOriginal = { pushState: window.history.pushState, replaceState: window.history.replaceState };
  const desligarSePreciso = (pathname: string) => {
    const p = politicaDaRota(pathname);
    if (p === 'nenhum') gaDesligado(true);
    // Dashboard: desliga, a não ser que um evento tenha acabado de sair (cadastro → dashboard).
    else if (p === 'so_eventos' && Date.now() - ultimoEventoEm > 2000) gaDesligado(true);
  };
  (['pushState', 'replaceState'] as const).forEach((m) => {
    const original = historicoOriginal![m];
    window.history[m] = function (this: History, state: unknown, titulo: string, url?: string | URL | null) {
      if (url != null) {
        try {
          desligarSePreciso(new URL(String(url), window.location.href).pathname);
        } catch {
          gaDesligado(true);
        }
      }
      return original.call(this, state, titulo, url);
    };
  });
  aoVoltar = () => desligarSePreciso(window.location.pathname);
  window.addEventListener('popstate', aoVoltar, true);
}

/**
 * Cria as duas filas e pede os scripts. As filas existem na hora, de forma
 * síncrona: um evento disparado antes de o script chegar fica guardado
 * (fbq.queue e dataLayer) e é enviado quando o script carrega.
 */
function instalar(politica: PoliticaRastreamento) {
  if (carregado) return;
  carregado = true;
  protegerHistorico();
  // No dashboard o GA nasce desligado (ele manda eventos por conta própria, como
  // rolagem de página) e só é ligado no instante em que um evento do app dispara.
  gaDesligado(politica !== 'completo');

  // Meta Pixel: mesma fila do snippet oficial.
  if (typeof window.fbq !== 'function') {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const n: any = function (...args: unknown[]) {
      if (n.callMethod) n.callMethod(...args);
      else n.queue.push(args);
    };
    window.fbq = n;
    if (!window._fbq) window._fbq = n;
    n.push = n;
    n.loaded = true;
    n.version = '2.0';
    n.queue = [];
    // Sem visualização automática a cada troca de página: só a que o app manda.
    n.disablePushState = true;
    carregarScript(FB_SRC);
  }
  // Sem eventos automáticos (cliques em botões, metadados da página).
  window.fbq!('set', 'autoConfig', false, PIXEL_ID);
  window.fbq!('init', PIXEL_ID);

  // Google Analytics.
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () {
    // eslint-disable-next-line prefer-rest-params -- o gtag.js exige o objeto Arguments
    window.dataLayer!.push(arguments);
  };
  const { pathname, search } = window.location;
  const contexto = { page_location: localMascarado(pathname, search), page_referrer: referenciaMascarada() };
  window.gtag('js', new Date());
  window.gtag('set', contexto);
  window.gtag('config', GA_ID, { send_page_view: false, ...contexto });
  carregarScript(GA_SRC);
}

/** Endereço (já mascarado) que acompanha cada evento do GA. */
export function contextoGa(): { page_location: string } {
  return { page_location: localMascarado(window.location.pathname, window.location.search) };
}

/** A cada troca de página, o GA passa a usar o endereço novo, já mascarado. */
function atualizarContextoGa() {
  window.gtag?.('config', GA_ID, { send_page_view: false, update: true, ...contextoGa() });
}

/** Visualização de página: só em rota pública, uma por endereço. */
function visualizar() {
  const { pathname, search, href } = window.location;
  if (href === ultimaVisualizacao) return;
  // A primeira visualização vai como no snippet oficial. Nas trocas de página o
  // pixel ignora um segundo track('PageView'); trackSingle é o que ele envia.
  if (!ultimaVisualizacao) window.fbq!('track', 'PageView');
  else window.fbq!('trackSingle', PIXEL_ID, 'PageView');
  ultimaVisualizacao = href;
  window.gtag!('event', 'page_view', {
    page_location: localMascarado(pathname, search),
    page_referrer: referenciaMascarada(),
    page_title: tituloDaRota(pathname),
  });
}

/**
 * Garante que pixel e GA estejam prontos na rota atual, se ela permitir.
 * Em rota pública também registra a visualização, antes de qualquer evento.
 */
export function garantirRastreamento(): PoliticaRastreamento {
  if (typeof window === 'undefined') return 'nenhum';
  const politica = politicaDaRota(window.location.pathname);
  if (politica === 'nenhum') return politica;
  instalar(politica);
  if (politica === 'completo') visualizar();
  return politica;
}

/**
 * Chamado por todo evento antes de disparar. Devolve false em rota sem
 * rastreamento; nas demais, deixa as filas prontas para receber o evento.
 */
export function prontoParaEvento(): boolean {
  const politica = garantirRastreamento();
  if (politica === 'nenhum') return false;
  ultimoEventoEm = Date.now();
  // Um evento nunca é barrado pela chave do GA numa rota que permite eventos.
  gaDesligado(false);
  if (politica === 'so_eventos') {
    // Depois que o evento saiu, o GA volta a ficar desligado no dashboard.
    window.setTimeout(() => {
      if (politicaDaRota(window.location.pathname) !== 'completo' && Date.now() - ultimoEventoEm >= 4000) gaDesligado(true);
    }, 4000);
  }
  return true;
}

/**
 * Chamado a cada troca de rota. Se os scripts estão na memória e a rota não
 * permite rastreamento, a página é recarregada para que eles deixem de existir.
 */
export function aoMudarDeRota(pathname: string, recarregar: () => void = () => window.location.reload()) {
  const politica = politicaDaRota(pathname);
  if (politica === 'nenhum') {
    if (!carregado) return;
    gaDesligado(true);
    // Dá tempo de um evento recém-disparado sair antes de recarregar.
    const espera = Math.max(0, 1500 - (Date.now() - ultimoEventoEm));
    window.setTimeout(() => {
      if (politicaDaRota(window.location.pathname) === 'nenhum') recarregar();
    }, espera);
    return;
  }
  if (politica === 'so_eventos') {
    if (carregado) atualizarContextoGa();
    return;
  }
  const jaCarregado = carregado;
  instalar(politica);
  gaDesligado(false);
  if (jaCarregado) atualizarContextoGa();
  visualizar();
}

export function rastreamentoCarregado(): boolean {
  return carregado;
}

/** Só para testes. */
export function __resetRastreamento() {
  if (historicoOriginal) {
    window.history.pushState = historicoOriginal.pushState;
    window.history.replaceState = historicoOriginal.replaceState;
    historicoOriginal = null;
  }
  if (aoVoltar) window.removeEventListener('popstate', aoVoltar, true);
  aoVoltar = null;
  carregado = false;
  ultimaVisualizacao = '';
  ultimoEventoEm = 0;
  document.querySelectorAll('script[data-mm-tracking]').forEach((s) => s.remove());
  delete window.fbq;
  delete window._fbq;
  delete window.gtag;
  delete window.dataLayer;
  delete (window as unknown as Record<string, unknown>)[GA_OFF];
}
