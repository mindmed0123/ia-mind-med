// Convênios com link exclusivo. Sem secrets e sem runtime Deno: usado pela
// tela de cadastro, pelas edge functions e pelos testes.
// Mantenha a lista de slugs igual à função SQL public.handle_new_user e ao
// CHECK de profiles.convenio_origem.
import { CATALOGO_PARCEIROS } from './parceiro-restricoes.ts';

export type Convenio = {
  slug: string;
  rotulo: string;
  /** Versão do texto de consentimento exibida hoje. */
  consentimentoVersao: string;
  /** Dias de teste antes da primeira cobrança, só no canal do convênio. */
  trialDias: number;
};

/** Texto exibido em cada versão. Nunca edite uma versão publicada: crie outra
 *  e inclua a mesma linha em public.convenio_consentimento_textos. */
export const TEXTOS_CONSENTIMENTO: Record<string, string> = {
  'sindmepa-2026-12-v1':
    'Autorizo a MindMed a confirmar com o SINDMEPA, pelo meu CPF, que sou associado — apenas para aplicar o desconto do convênio.',
};

const CONVENIOS: Record<string, Convenio> = {
  sindmepa: { slug: 'sindmepa', rotulo: 'SINDMEPA', consentimentoVersao: 'sindmepa-2026-12-v1', trialDias: 7 },
};

/** Slug da querystring validado contra o catálogo de parceiros. Desconhecido = undefined. */
export function convenioPorSlug(slug?: unknown): Convenio | undefined {
  if (typeof slug !== 'string') return undefined;
  const s = slug.trim().toLowerCase();
  if (!s || s.length > 40 || !Object.prototype.hasOwnProperty.call(CATALOGO_PARCEIROS, s)) return undefined;
  return Object.prototype.hasOwnProperty.call(CONVENIOS, s) ? CONVENIOS[s] : undefined;
}

export function textoConsentimento(convenio: Convenio): string {
  return TEXTOS_CONSENTIMENTO[convenio.consentimentoVersao];
}

export function cpfDigitos(cpf: unknown): string {
  return typeof cpf === 'string' ? cpf.replace(/\D/g, '') : '';
}

/** Valida os dois dígitos verificadores. */
export function cpfValido(cpf: unknown): boolean {
  const c = cpfDigitos(cpf);
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  const dv = (n: number) => {
    let s = 0;
    for (let i = 0; i < n; i++) s += Number(c[i]) * (n + 1 - i);
    const d = 11 - (s % 11);
    return d >= 10 ? 0 : d;
  };
  return dv(9) === Number(c[9]) && dv(10) === Number(c[10]);
}

export type StatusElegibilidade = 'pendente' | 'confirmado' | 'negado';

/** Pendente = desconto provisório; confirmado mantém; negado e sem consentimento não recebem. */
export function condicaoConvenioAplicada(slug?: string | null, status?: string | null): boolean {
  return !!convenioPorSlug(slug) && (status === 'pendente' || status === 'confirmado');
}

/** O que a conta enxerga do convênio nas telas de planos. */
export type VisaoConvenio = 'nada' | 'pedir' | 'aplicada';

/**
 * Sem origem no link, a conta não vê nada do convênio (obrigação contratual:
 * a condição não é ofertada ao público geral). Negado volta a ver só a tabela.
 */
export function visaoConvenio(p: { origem?: string | null; parceiroSlug?: string | null; status?: string | null }): VisaoConvenio {
  if (p.status === 'negado') return 'nada';
  if (condicaoConvenioAplicada(p.parceiroSlug, p.status)) return 'aplicada';
  if (convenioPorSlug(p.origem) && !p.status) return 'pedir';
  return 'nada';
}

/**
 * Quem pode pedir a condição: a conta que nasceu pelo link deste convênio, ou
 * qualquer conta que chegue pela rota do convênio (o link é a credencial).
 */
export function podeRegistrarConsentimento(p: { origem?: string | null; slug: string; viaLink?: boolean }): boolean {
  if (p.origem) return p.origem === p.slug;
  return p.viaLink === true;
}

export type DecisaoCheckout =
  | { tipo: 'tabela' }
  | { tipo: 'convenio'; priceId: string; trialDias: number }
  | { tipo: 'indisponivel' };

const PLANOS_CONVENIO: Record<string, 'mensal' | 'anual'> = {
  mindmed_pro: 'mensal',
  mindmed_pro_anual: 'anual',
};

/**
 * Decide o preço do checkout. Conta com a condição do convênio nunca cai no
 * preço de tabela: sem o id do preço configurado, o resultado é "indisponível".
 * O teste gratuito vale só para a primeira assinatura da conta.
 */
export function decidirCheckout(input: {
  plan: string;
  parceiroSlug?: string | null;
  status?: string | null;
  precos: { mensal?: string | null; anual?: string | null };
  jaTeveAssinatura: boolean;
}): DecisaoCheckout {
  const convenio = convenioPorSlug(input.parceiroSlug);
  if (!convenio || !condicaoConvenioAplicada(input.parceiroSlug, input.status)) return { tipo: 'tabela' };
  const ciclo = PLANOS_CONVENIO[input.plan];
  if (!ciclo) return { tipo: 'tabela' };
  const priceId = input.precos[ciclo];
  if (!priceId) return { tipo: 'indisponivel' };
  return { tipo: 'convenio', priceId, trialDias: input.jaTeveAssinatura ? 0 : convenio.trialDias };
}

export const ERRO_CONVENIO_INDISPONIVEL = 'CONVENIO_INDISPONIVEL';
export const MENSAGEM_CONVENIO_INDISPONIVEL =
  'A condição do convênio está indisponível no momento. Nenhuma cobrança foi feita. Tente de novo mais tarde ou fale com o suporte no WhatsApp.';
