// Restrição de modelos por parceiro, sem dependência de secrets ou do runtime Deno:
// usada pela resolução de modelo no servidor, pela interface e pelos testes.
// A restrição não pode depender de um cupom configurado — ela é condição contratual.
// A fonte da verdade é a tabela public.parceiros (coluna somente_documentacao), lida
// pela função SQL public.parceiro_somente_documentacao. O catálogo abaixo é só um
// cache de leitura: a semente cobre os testes e uma falha de leitura na interface.
import { modeloBase, type ModeloLaudo } from './modelos-laudo.ts';

export type InfoParceiro = { rotulo: string; slug: string; somenteDocumentacao: boolean };

export const CATALOGO_PARCEIROS: Record<string, InfoParceiro> = {
  sbacv: { rotulo: 'SBACV', slug: 'sbacv', somenteDocumentacao: false },
  sindmepa: { rotulo: 'SINDMEPA', slug: 'sindmepa', somenteDocumentacao: true },
};

/** Modelo de documentação usado quando uma conta restrita pede um modelo com inferência. */
export const MODELO_DOCUMENTACAO_PARCEIRO = 'soap';
export const AVISO_COMPLETO_INDISPONIVEL = 'Modelo Completo indisponível nas contas do convênio.';

/** Grava no cache o que a tabela respondeu para um parceiro. */
export function registrarParceiro(slug: string, somenteDocumentacao: boolean, rotulo?: string): void {
  if (typeof slug !== 'string' || !slug) return;
  const atual = Object.prototype.hasOwnProperty.call(CATALOGO_PARCEIROS, slug) ? CATALOGO_PARCEIROS[slug] : undefined;
  CATALOGO_PARCEIROS[slug] = { slug, rotulo: rotulo ?? atual?.rotulo ?? slug, somenteDocumentacao };
}

/**
 * Lê da tabela (pela função SQL) se a conta é de um parceiro restrito e atualiza o cache.
 * Lança erro se a leitura falhar: o servidor nunca resolve um modelo sem essa resposta.
 */
// deno-lint-ignore no-explicit-any
export async function carregarRestricaoParceiro(client: any, userId: string, slug?: string | null): Promise<void> {
  if (typeof slug !== 'string' || !slug) return;
  const { data, error } = await client.rpc('parceiro_somente_documentacao', { _user_id: userId });
  if (error) throw new Error('Não foi possível consultar o parceiro');
  registrarParceiro(slug, data === true);
}

export function infoParceiroPorSlug(slug?: string | null): InfoParceiro | undefined {
  if (typeof slug !== 'string' || !slug) return undefined;
  return Object.prototype.hasOwnProperty.call(CATALOGO_PARCEIROS, slug) ? CATALOGO_PARCEIROS[slug] : undefined;
}

export function somenteDocumentacao(slug?: string | null): boolean {
  return !!infoParceiroPorSlug(slug)?.somenteDocumentacao;
}

/** Última palavra na resolução: conta restrita nunca recebe modelo com inferência. */
export function aplicarRestricaoParceiro(modelo: ModeloLaudo, slug?: string | null): ModeloLaudo {
  if (!somenteDocumentacao(slug) || !modelo.inferencia) return modelo;
  if (modelo.id === 'padrao') return modeloBase(MODELO_DOCUMENTACAO_PARCEIRO);
  return { ...modelo, inferencia: false };
}
