import { describe, it, expect } from 'vitest';
import { tituloDaRota, padraoDaRota, TITULO_PADRAO } from '@/lib/page-title';

describe('título por rota', () => {
  it('usa o padrão <Página> · MindMed', () => {
    expect(tituloDaRota('/dashboard')).toBe('Dashboard · MindMed');
    expect(tituloDaRota('/novo-laudo')).toBe('Novo laudo · MindMed');
    expect(tituloDaRota('/pacientes')).toBe('Pacientes · MindMed');
    expect(tituloDaRota('/receituarios')).toBe('Receituários · MindMed');
    expect(tituloDaRota('/agendamentos')).toBe('Agenda · MindMed');
    expect(tituloDaRota('/telemedicina')).toBe('Telemedicina · MindMed');
    expect(tituloDaRota('/precos')).toBe('Preços · MindMed');
    expect(tituloDaRota('/cadastro')).toBe('Criar conta · MindMed');
    expect(tituloDaRota('/p/dr-fulano')).toBe('Criar conta · MindMed');
    expect(tituloDaRota('/parceiro')).toBe('Painel do parceiro · MindMed');
    expect(tituloDaRota('/admin')).toBe('Admin · MindMed');
    expect(tituloDaRota('/')).toBe(TITULO_PADRAO);
  });

  it('nunca devolve o identificador do paciente', () => {
    const id = '3f2a9c1e-aaaa-bbbb-cccc-1234567890ab';
    expect(padraoDaRota(`/historico-paciente/${id}`)).toBe('/historico-paciente/:id');
    expect(padraoDaRota(`/evolucao/${id}`)).toBe('/evolucao/:id');
    expect(padraoDaRota(`/consulta/${id}`)).toBe('/consulta/:id');
    expect(tituloDaRota(`/historico-paciente/${id}`)).not.toContain(id);
  });
});
