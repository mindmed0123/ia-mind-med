import { describe, it, expect } from 'vitest';
import { caminhoInternoSeguro } from '@/lib/safe-next';

describe('retorno depois do login (?next=)', () => {
  it.each(['/dashboard', '/aceitar-convite?token=abc', '/novo-laudo?id=1#topo', '/.lovable/oauth/consent?authorization_id=x'])('aceita caminho do próprio app: %s', (c) => {
    expect(caminhoInternoSeguro(c)).toBe(c);
  });

  it.each([
    null, '', 'https://evil.example', '//evil.example', '/\\evil.example', '/\\/evil.example', '\\\\evil.example',
    '/\tevil.example', '/\t/evil.example', '/\n/evil.example', 'javascript:alert(1)', 'dashboard',
  ])('recusa %j e manda para o dashboard', (c) => {
    expect(caminhoInternoSeguro(c)).toBe('/dashboard');
  });
});
