import { describe, it, expect } from 'vitest';
import {
  convenioPorSlug,
  cpfValido,
  condicaoConvenioAplicada,
  decidirCheckout,
  textoConsentimento,
  TEXTOS_CONSENTIMENTO,
} from '../../supabase/functions/_shared/convenio';
import { CATALOGO_PARCEIROS } from '../../supabase/functions/_shared/parceiro-restricoes';
import { isValidCpf } from '@/lib/cpf';

const precos = { mensal: 'price_mensal', anual: 'price_anual' };

describe('link exclusivo do convênio', () => {
  it('reconhece o slug sindmepa, em qualquer caixa', () => {
    expect(convenioPorSlug('sindmepa')?.rotulo).toBe('SINDMEPA');
    expect(convenioPorSlug(' SINDMEPA ')?.slug).toBe('sindmepa');
  });

  it('slug desconhecido cai no cadastro comum', () => {
    for (const s of ['outro', '', null, undefined, 'sbacv', '__proto__', 'constructor', 42]) {
      expect(convenioPorSlug(s)).toBeUndefined();
    }
  });

  it('não altera a restrição contratual do catálogo', () => {
    expect(CATALOGO_PARCEIROS.sindmepa.somenteDocumentacao).toBe(true);
  });
});

describe('consentimento', () => {
  it('texto exibido é exatamente o da versão atual', () => {
    const c = convenioPorSlug('sindmepa')!;
    expect(c.consentimentoVersao).toBe('sindmepa-2026-12-v1');
    expect(textoConsentimento(c)).toBe(
      'Autorizo a MindMed a confirmar com o SINDMEPA, pelo meu CPF, que sou associado — apenas para aplicar o desconto do convênio.',
    );
    expect(TEXTOS_CONSENTIMENTO[c.consentimentoVersao]).toBe(textoConsentimento(c));
  });
});

describe('CPF', () => {
  it('aceita dígito verificador correto, com ou sem máscara', () => {
    expect(cpfValido('529.982.247-25')).toBe(true);
    expect(cpfValido('52998224725')).toBe(true);
  });
  it('recusa dígito errado, repetidos e tamanho errado', () => {
    for (const c of ['529.982.247-24', '111.111.111-11', '123', '', null, '5299822472']) {
      expect(cpfValido(c)).toBe(false);
    }
  });
  it('cliente e servidor concordam', () => {
    for (const c of ['529.982.247-25', '529.982.247-24', '000.000.000-00', '168.995.350-09']) {
      expect(isValidCpf(c)).toBe(cpfValido(c));
    }
  });
});

describe('estados da elegibilidade', () => {
  it('pendente e confirmado recebem a condição; negado e sem consentimento não', () => {
    expect(condicaoConvenioAplicada('sindmepa', 'pendente')).toBe(true);
    expect(condicaoConvenioAplicada('sindmepa', 'confirmado')).toBe(true);
    expect(condicaoConvenioAplicada('sindmepa', 'negado')).toBe(false);
    expect(condicaoConvenioAplicada('sindmepa', null)).toBe(false);
    expect(condicaoConvenioAplicada(null, 'pendente')).toBe(false);
    expect(condicaoConvenioAplicada('sbacv', 'pendente')).toBe(false);
  });
});

describe('checkout do convênio', () => {
  const base = { parceiroSlug: 'sindmepa', status: 'pendente', precos, jaTeveAssinatura: false };

  it('usa o preço do convênio com 7 dias de teste', () => {
    expect(decidirCheckout({ ...base, plan: 'mindmed_pro' })).toEqual({ tipo: 'convenio', priceId: 'price_mensal', trialDias: 7 });
    expect(decidirCheckout({ ...base, plan: 'mindmed_pro_anual', status: 'confirmado' })).toEqual({ tipo: 'convenio', priceId: 'price_anual', trialDias: 7 });
  });

  it('secret ausente nunca cai no preço de tabela', () => {
    expect(decidirCheckout({ ...base, plan: 'mindmed_pro', precos: {} })).toEqual({ tipo: 'indisponivel' });
    expect(decidirCheckout({ ...base, plan: 'mindmed_pro_anual', precos: { mensal: 'price_mensal' } })).toEqual({ tipo: 'indisponivel' });
  });

  it('negado, sem consentimento e contas comuns pagam tabela, sem teste', () => {
    expect(decidirCheckout({ ...base, plan: 'mindmed_pro', status: 'negado' })).toEqual({ tipo: 'tabela' });
    expect(decidirCheckout({ ...base, plan: 'mindmed_pro', status: null })).toEqual({ tipo: 'tabela' });
    expect(decidirCheckout({ ...base, plan: 'mindmed_pro', parceiroSlug: null })).toEqual({ tipo: 'tabela' });
  });

  it('o teste vale só para a primeira assinatura', () => {
    expect(decidirCheckout({ ...base, plan: 'mindmed_pro', jaTeveAssinatura: true })).toEqual({ tipo: 'convenio', priceId: 'price_mensal', trialDias: 0 });
  });
});

import { podeRegistrarConsentimento, visaoConvenio } from '../../supabase/functions/_shared/convenio';
import { formatarValorConvenio } from '@/lib/convenio';

describe('quem enxerga o convênio nas telas de planos', () => {
  it('conta que não veio pelo link não vê nada', () => {
    expect(visaoConvenio({ origem: null, parceiroSlug: null, status: null })).toBe('nada');
    expect(visaoConvenio({ origem: 'naoexiste', parceiroSlug: null, status: null })).toBe('nada');
    expect(visaoConvenio({ origem: null, parceiroSlug: 'sbacv', status: null })).toBe('nada');
  });
  it('veio pelo link e ainda não consentiu: pode pedir', () => {
    expect(visaoConvenio({ origem: 'sindmepa', parceiroSlug: null, status: null })).toBe('pedir');
  });
  it('pendente e confirmado veem a condição aplicada', () => {
    expect(visaoConvenio({ origem: 'sindmepa', parceiroSlug: 'sindmepa', status: 'pendente' })).toBe('aplicada');
    expect(visaoConvenio({ origem: 'sindmepa', parceiroSlug: 'sindmepa', status: 'confirmado' })).toBe('aplicada');
  });
  it('negado volta a ver só a tabela', () => {
    expect(visaoConvenio({ origem: 'sindmepa', parceiroSlug: 'sindmepa', status: 'negado' })).toBe('nada');
  });
});

describe('quem pode pedir a condição', () => {
  it('conta criada pelo link do convênio', () => {
    expect(podeRegistrarConsentimento({ origem: 'sindmepa', slug: 'sindmepa' })).toBe(true);
  });
  it('conta sem origem só pela rota do convênio', () => {
    expect(podeRegistrarConsentimento({ origem: null, slug: 'sindmepa', viaLink: true })).toBe(true);
    expect(podeRegistrarConsentimento({ origem: null, slug: 'sindmepa' })).toBe(false);
    expect(podeRegistrarConsentimento({ origem: null, slug: 'sindmepa', viaLink: false })).toBe(false);
  });
  it('origem de outro convênio é recusada mesmo pela rota', () => {
    expect(podeRegistrarConsentimento({ origem: 'outro', slug: 'sindmepa', viaLink: true })).toBe(false);
  });
});

describe('valor do convênio vindo do servidor', () => {
  it('formata centavos e ciclo', () => {
    expect(formatarValorConvenio({ centavos: 149000, intervalo: 'year' })).toBe('R$ 1.490/ano');
    expect(formatarValorConvenio({ centavos: 14950, intervalo: 'month' })).toBe('R$ 149,50/mês');
  });
});
