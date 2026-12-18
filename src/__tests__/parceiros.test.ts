import { describe, it, expect } from 'vitest';
import { slugParceiroValido, linkParceiro } from '../../supabase/functions/_shared/parceiro-programa';
import { franquiaDaConta, mensagemFranquiaEsgotada } from '../../supabase/functions/_shared/franquia';
import { aplicarRestricaoParceiro, registrarParceiro, somenteDocumentacao } from '../../supabase/functions/_shared/parceiro-restricoes';
import { modeloBase } from '../../supabase/functions/_shared/modelos-laudo';
import { convenioPorSlug } from '../../supabase/functions/_shared/convenio';

describe('endereço do link de parceiro', () => {
  it('aceita só minúsculas, números e hífen, de 2 a 40', () => {
    expect(slugParceiroValido('dr-fulano')).toBe(true);
    expect(slugParceiroValido('ab')).toBe(true);
    expect(slugParceiroValido('a')).toBe(false);
    expect(slugParceiroValido('Dr-Fulano')).toBe(false);
    expect(slugParceiroValido('dr fulano')).toBe(false);
    expect(slugParceiroValido('a'.repeat(41))).toBe(false);
    expect(slugParceiroValido(undefined)).toBe(false);
  });
  it('monta o link /p/<slug>', () => {
    expect(linkParceiro('https://acesso.mindmed.online/', 'dr-fulano')).toBe('https://acesso.mindmed.online/p/dr-fulano');
  });
});

describe('franquia por conta', () => {
  it('sem parceiro são 5 consultas', () => {
    expect(franquiaDaConta(undefined)).toBe(5);
    expect(franquiaDaConta(null)).toBe(5);
  });
  it('conta de parceiro médico usa o total gravado nela', () => {
    expect(franquiaDaConta(15)).toBe(15);
  });
  it('a mensagem do bloqueio diz o número da conta', () => {
    expect(mensagemFranquiaEsgotada(15)).toBe('Suas 15 consultas gratuitas foram utilizadas. Escolha um plano para continuar.');
    expect(mensagemFranquiaEsgotada(5)).toContain('Suas 5 consultas');
  });
});

describe('restrição de modelos lida da tabela', () => {
  it('parceiro médico mantém o modelo Completo', () => {
    registrarParceiro('dr-teste', false);
    expect(somenteDocumentacao('dr-teste')).toBe(false);
    expect(aplicarRestricaoParceiro(modeloBase('padrao'), 'dr-teste').id).toBe('padrao');
  });
  it('sindmepa continua sem o Completo e sbacv com ele', () => {
    registrarParceiro('sindmepa', true);
    registrarParceiro('sbacv', false);
    expect(aplicarRestricaoParceiro(modeloBase('padrao'), 'sindmepa').id).toBe('soap');
    expect(aplicarRestricaoParceiro(modeloBase('padrao'), 'sbacv').id).toBe('padrao');
  });
  it('parceiro médico nunca vira convênio', () => {
    expect(convenioPorSlug('dr-teste')).toBeUndefined();
    expect(convenioPorSlug('sindmepa')?.slug).toBe('sindmepa');
  });
});
