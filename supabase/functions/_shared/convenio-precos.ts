// Ids de preço do convênio vêm só de secrets, criados no painel do Stripe por uma pessoa.
const SECRETS: Record<string, { mensal: string; anual: string }> = {
  sindmepa: { mensal: 'STRIPE_PRICE_SINDMEPA_MENSAL', anual: 'STRIPE_PRICE_SINDMEPA_ANUAL' },
};

const ler = (nome: string): string | undefined => {
  const v = Deno.env.get(nome)?.trim();
  return v && v.startsWith('price_') ? v : undefined;
};

export function precosConvenio(slug: string): { mensal?: string; anual?: string } {
  const s = SECRETS[slug];
  if (!s) return {};
  return { mensal: ler(s.mensal), anual: ler(s.anual) };
}

/** Secrets ausentes: registra no log e devolve false. */
export function convenioDisponivel(slug: string, origem: string): boolean {
  const s = SECRETS[slug];
  const p = precosConvenio(slug);
  if (s && p.mensal && p.anual) return true;
  const faltando = s ? [!p.mensal && s.mensal, !p.anual && s.anual].filter(Boolean) : ['convênio sem preços'];
  console.error(`[CONVENIO] ${origem}: condição de "${slug}" indisponível, secret ausente ou inválido: ${faltando.join(', ')}`);
  return false;
}

export function todosPrecosConvenio(): string[] {
  return Object.keys(SECRETS).flatMap((slug) => {
    const p = precosConvenio(slug);
    return [p.mensal, p.anual].filter((v): v is string => !!v);
  });
}
