/**
 * Caminho de retorno depois do login (?next=). Só aceita caminho do próprio app:
 * barra invertida, caracteres de controle (tab, quebra de linha) e "//" fazem o
 * navegador ler o valor como outro site, então caem no destino padrão.
 */
export function caminhoInternoSeguro(raw: string | null | undefined, padrao = '/dashboard'): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return padrao;
  // eslint-disable-next-line no-control-regex
  if (/[\\\u0000-\u001f\u007f]/.test(raw)) return padrao;
  try {
    if (new URL(raw, window.location.origin).origin !== window.location.origin) return padrao;
  } catch {
    return padrao;
  }
  return raw;
}
