/** Consultas gratuitas de uma conta sem parceiro, sem renovação. O total de cada conta
 *  fica em profiles.franquia_total (gravado pelo servidor na criação da conta). */
export const FRANQUIA_GRATUITA = 5;

/** Total da conta, com o padrão como rede de segurança. */
export function franquiaDaConta(franquiaTotal: unknown): number {
  return typeof franquiaTotal === 'number' && Number.isInteger(franquiaTotal) && franquiaTotal > 0
    ? franquiaTotal
    : FRANQUIA_GRATUITA;
}

export function mensagemFranquiaEsgotada(total: number): string {
  return `Suas ${total} consultas gratuitas foram utilizadas. Escolha um plano para continuar.`;
}
