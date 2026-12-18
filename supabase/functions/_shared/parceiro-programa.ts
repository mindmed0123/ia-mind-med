// Programa de parceiros (link /p/<slug>). Sem secrets e sem runtime Deno:
// usado pela interface, pela função de administração e pelos testes.
// O catálogo fica na tabela public.parceiros; aqui só as regras de formato.

/** Mesmo formato do CHECK parceiros_slug_formato. */
export const SLUG_PARCEIRO_REGEX = /^[a-z0-9-]{2,40}$/;

export function slugParceiroValido(slug: unknown): slug is string {
  return typeof slug === 'string' && SLUG_PARCEIRO_REGEX.test(slug);
}

/** Assinaturas ativas que dão acesso aos congressos. */
export const META_ASSINATURAS_PARCEIRO = 50;

export function linkParceiro(origem: string, slug: string): string {
  return `${origem.replace(/\/+$/, '')}/p/${slug}`;
}

export function formatarCentavos(centavos: number): string {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}
