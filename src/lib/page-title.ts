/**
 * Título da aba por rota, num lugar só. O padrão da rota (com :id, nunca o
 * valor) também serve para qualquer registro que não possa levar o
 * identificador de um paciente.
 */
import { matchPath } from 'react-router-dom';

export const TITULO_PADRAO = 'MindMed — documentação clínica assistida por IA';

/** [padrão da rota, nome da página]. Sem nome = título padrão. */
const ROTAS: [string, string | null][] = [
  ['/', null],
  ['/cadastro', 'Criar conta'],
  ['/medicos/teste-gratis', 'Criar conta'],
  ['/p/:slug', 'Criar conta'],
  ['/medicos/assinatura-expirada', 'Assinatura'],
  ['/convite/trial-vip-2024', 'Convite'],
  ['/unsubscribe', 'Preferências de e-mail'],
  ['/precos', 'Preços'],
  ['/termos', 'Termos de Uso'],
  ['/privacidade', 'Política de Privacidade'],
  ['/verificar/:id', 'Verificar laudo'],
  ['/agendar', 'Agendar consulta'],
  ['/aceitar-convite', 'Aceitar convite'],
  ['/sala/:id', 'Teleconsulta'],
  ['/dashboard', 'Dashboard'],
  ['/novo-laudo', 'Novo laudo'],
  ['/perfil', 'Perfil'],
  ['/receituarios', 'Receituários'],
  ['/pacientes', 'Pacientes'],
  ['/historico-paciente/:id', 'Histórico do paciente'],
  ['/evolucao/:id', 'Evolução clínica'],
  ['/parceiro', 'Painel do parceiro'],
  ['/admin', 'Admin'],
  ['/agendamentos', 'Agenda'],
  ['/telemedicina', 'Telemedicina'],
  ['/consulta/:id', 'Consulta'],
  ['/farmacovigilancia/novo', 'Farmacovigilância'],
];

/** Padrão da rota para um caminho, sem nenhum identificador. */
export function padraoDaRota(pathname: string): string | null {
  const achada = ROTAS.find(([padrao]) => matchPath({ path: padrao, end: true }, pathname));
  return achada ? achada[0] : null;
}

export function tituloDaRota(pathname: string): string {
  const achada = ROTAS.find(([padrao]) => matchPath({ path: padrao, end: true }, pathname));
  if (!achada) return 'Página não encontrada · MindMed';
  return achada[1] ? `${achada[1]} · MindMed` : TITULO_PADRAO;
}
