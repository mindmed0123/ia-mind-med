import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Trava da política de segurança de conteúdo do index.html.
const html = readFileSync(resolve(__dirname, '../../index.html'), 'utf8');
const csp = html.match(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/)?.[1] ?? '';
const diretiva = (nome: string) =>
  csp.split(';').map((d) => d.trim()).find((d) => d.startsWith(`${nome} `)) ?? '';

describe('CSP do index.html', () => {
  it('existe e declara script-src', () => {
    expect(diretiva('script-src')).not.toBe('');
  });

  it("script-src não permite 'unsafe-eval' nem 'unsafe-inline'", () => {
    const scriptSrc = diretiva('script-src');
    expect(scriptSrc).not.toContain("'unsafe-eval'");
    expect(scriptSrc).not.toContain("'unsafe-inline'");
  });

  it('o index.html não tem script inline nem atributo de evento', () => {
    const scripts = html.match(/<script\b[^>]*>/g) ?? [];
    expect(scripts.length).toBeGreaterThan(0);
    for (const tag of scripts) expect(tag).toMatch(/\ssrc=/);
    expect(html).not.toMatch(/\son[a-z]+\s*=\s*["']/i);
  });

  it('mantém object-src, base-uri e form-action fechados', () => {
    expect(diretiva('object-src')).toBe("object-src 'none'");
    expect(diretiva('base-uri')).toBe("base-uri 'self'");
    expect(diretiva('form-action')).toBe("form-action 'self'");
  });
});
