import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, renderHook, screen, waitFor, fireEvent, act } from '@testing-library/react';

// Estado do banco falso, trocado por teste.
const db = vi.hoisted(() => ({
  profile: null as null | { lgpd_consent_given: boolean | null; lgpd_consent_version: string | null },
  updates: [] as { table: string; values: any }[],
}));

vi.mock('@/integrations/supabase/client', () => {
  const resposta = (table: string, op: string) => {
    if (table === 'profiles') return { data: db.profile, error: null };
    if (table === 'laudos' && op === 'select') return { data: { sections: {} }, count: 1, error: null };
    if (table === 'onboarding_progress') return { data: { completed: true }, error: null };
    return { data: null, error: null };
  };
  const from = (table: string) => {
    let op = 'select';
    const q: any = {
      select: () => q,
      eq: () => q,
      neq: () => q,
      not: () => q,
      single: () => q,
      insert: () => { op = 'insert'; return q; },
      update: (values: any) => { op = 'update'; db.updates.push({ table, values }); return q; },
      then: (ok: any, ko: any) => Promise.resolve(resposta(table, op)).then(ok, ko),
    };
    return q;
  };
  return {
    supabase: {
      from,
      auth: { getSession: async () => ({ data: { session: { user: { id: 'u1' } } } }) },
      functions: { invoke: vi.fn() },
      rpc: vi.fn(),
    },
  };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1', email: 'a@b.c' } }) }));

import { TERMO_VERSAO, situacaoTermo } from '@/lib/termo-adesao';
import { exigirTermoAtual, registrarAbridorTermo, __resetTermoGate } from '@/lib/termo-gate';
import { useOnboarding } from '@/hooks/useOnboarding';
import { ModeloDocumentEditor } from '@/components/laudos/ModeloDocumentEditor';

const estadoDoTermo = async () => {
  const { result } = renderHook(() => useOnboarding());
  await waitFor(() => expect(result.current.lgpdConsentLoading).toBe(false));
  await waitFor(() => expect(result.current.loading).toBe(false));
  return result;
};

beforeEach(() => {
  db.profile = null;
  db.updates = [];
  __resetTermoGate();
});

describe('termo de adesão: quem bloqueia e quem não', () => {
  it('conta sem consentimento → bloqueia', async () => {
    db.profile = { lgpd_consent_given: false, lgpd_consent_version: null };
    const r = await estadoDoTermo();
    expect(r.current.needsLgpdConsent).toBe(true);
    expect(r.current.termoDesatualizado).toBe(false);
    expect(situacaoTermo({ lgpd_consent_given: null, lgpd_consent_version: '1.0' })).toBe('nunca_assinou');
  });

  it("conta com versão '1.0' → não bloqueia e termoDesatualizado é verdadeiro", async () => {
    db.profile = { lgpd_consent_given: true, lgpd_consent_version: '1.0' };
    const r = await estadoDoTermo();
    expect(r.current.needsLgpdConsent).toBe(false);
    expect(r.current.termoDesatualizado).toBe(true);
  });

  it('conta com a versão atual → não vê nada', async () => {
    db.profile = { lgpd_consent_given: true, lgpd_consent_version: TERMO_VERSAO };
    const r = await estadoDoTermo();
    expect(r.current.needsLgpdConsent).toBe(false);
    expect(r.current.termoDesatualizado).toBe(false);

    const abrir = vi.fn(async () => true);
    registrarAbridorTermo(abrir);
    expect(await exigirTermoAtual()).toBe(true);
    expect(abrir).not.toHaveBeenCalled();
  });
});

describe('finalizar documento com termo de versão anterior', () => {
  const dados = {
    sections: {
      modelo_nome: 'Atestado',
      modelo_campos: { texto: 'Repouso por 2 dias.' },
      modelo_secoes_def: [{ chave: 'texto', rotulo: 'Texto' }],
    },
  };
  const concluiu = () => db.updates.some((u) => u.table === 'laudos' && u.values.status === 'completed');

  it("versão '1.0' → pede a assinatura antes de concluir, e conclui depois de assinar", async () => {
    db.profile = { lgpd_consent_given: true, lgpd_consent_version: '1.0' };
    let assinar: (ok: boolean) => void = () => undefined;
    const abrir = vi.fn(() => new Promise<boolean>((res) => { assinar = res; }));
    registrarAbridorTermo(abrir);
    const onStatus = vi.fn();
    render(<ModeloDocumentEditor laudoId="l1" initialData={dados} onStatusChange={onStatus} />);

    fireEvent.click(screen.getByRole('button', { name: /Concluir documento/ }));
    await waitFor(() => expect(abrir).toHaveBeenCalledTimes(1));
    expect(concluiu()).toBe(false);
    expect(onStatus).not.toHaveBeenCalled();

    await act(async () => { assinar(true); });
    await waitFor(() => expect(onStatus).toHaveBeenCalledWith('completed'));
    expect(concluiu()).toBe(true);
  });

  it("versão '1.0' e o médico fecha o termo → o documento não é concluído", async () => {
    db.profile = { lgpd_consent_given: true, lgpd_consent_version: '1.0' };
    const abrir = vi.fn(async () => false);
    registrarAbridorTermo(abrir);
    const onStatus = vi.fn();
    render(<ModeloDocumentEditor laudoId="l1" initialData={dados} onStatusChange={onStatus} />);

    fireEvent.click(screen.getByRole('button', { name: /Concluir documento/ }));
    await waitFor(() => expect(abrir).toHaveBeenCalledTimes(1));
    await act(async () => { await Promise.resolve(); });
    expect(concluiu()).toBe(false);
    expect(onStatus).not.toHaveBeenCalled();
  });

  it('versão atual → conclui sem pedir nada', async () => {
    db.profile = { lgpd_consent_given: true, lgpd_consent_version: TERMO_VERSAO };
    const abrir = vi.fn(async () => true);
    registrarAbridorTermo(abrir);
    const onStatus = vi.fn();
    render(<ModeloDocumentEditor laudoId="l1" initialData={dados} onStatusChange={onStatus} />);

    fireEvent.click(screen.getByRole('button', { name: /Concluir documento/ }));
    await waitFor(() => expect(onStatus).toHaveBeenCalledWith('completed'));
    expect(abrir).not.toHaveBeenCalled();
  });
});
