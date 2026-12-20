# Modelos de documentação
- [x] Catálogo, modelos pessoais, preferência e regra por organização; nenhuma organização configurada.
- [x] Geração médica por modelo, sem inferência nos modelos documentais; auditoria por documento.
- [x] Seleção, construtor, revisão e formatação dos PDFs.
- [x] Remover assistente e arquivos/funções da frente retirada; farmacovigilância independente e preservada.
- [ ] Exclusão definitiva da estrutura antiga no banco: bloqueada pela permissão de migrações incompatíveis. Histórico SQL e tipos gerados mantêm referências; critério de zero ocorrências ainda não satisfeito.
- [x] Testes dos modelos e segurança; SOAP real, CRUD, revisão e PDF verificados; dados de teste removidos; geração CRP comparada byte a byte.
- [ ] Teste completo dos demais modelos, trava real de organização e timbrado/receituário: capacidade implementada, sem configuração de organizações; ainda não exercitados ponta a ponta.
- [x] Teste P1 de polling alinhado ao comportamento atual.
# Segurança — análise completa (35 itens)
- [x] Banco: funções administrativas, cota, fila de e-mail, contagem de membros, posse de clínica, vagas pagas, trial por metadado, pacientes de ex-membros
- [x] Funções: e-mail transacional, farmacovigilância, checkout/portal (origem e cliente), import-pdf/transcribe (links externos), lembretes de trial, agendamento, geração de laudo (assinatura), evolução (dono do paciente), convites
- [x] Remover dados pessoais dos registros internos (logs)
- [x] Marcar como resolvidos e rodar checagem (só resta o aviso do catálogo de especialidades, já ignorado de propósito)
# Teste geral antes dos anúncios
- [x] Páginas públicas, cadastro no celular, onboarding, rastreamento, planos
- [x] Erro de transcrição deixava a tela girando para sempre
- [x] Laudo por texto, vínculo de paciente, PDF, receita, páginas internas (computador e celular)
- [x] Consulta por áudio trocada para a IA do Lovable e testada; chave da OpenAI apagada
- [x] Apagar conta e dados de teste ao final
# Compra / Stripe
- [x] App confirma a assinatura direto no Stripe (volta do pagamento e antes de bloquear)
- [x] Aviso de pagamento do Stripe apontando para este app; código ajustado à versão atual do Stripe
- [x] Chave do destino novo confirmada com avisos reais (teste e cancelamento chegaram)
- [x] Teste de compra no celular até a página do Stripe e liberação do acesso
- [x] Aviso do plano Fundador corrigido (cobra na hora, sem teste grátis)
- [ ] Pagamento com cartão real: não feito para não cobrar; testado com assinatura de teste sem cartão
- [ ] Destino antigo "Lovable mind med" no Stripe aponta para o site: dono deve desativar
# Receituário, assinatura e responsabilidade (nov/2026)
- [x] Lista de remédios aparece ao clicar (CID vira prioridade, não filtro); dados conferidos com a base oficial da ANVISA; seleção preenche tudo e continua editável
- [x] Assinatura com certificado A1 (.pfx) no computador do médico em todo PDF baixado (laudo e receita); validação oficial no validar.iti.gov.br depende de um certificado ICP-Brasil real
- [x] Registro de cópias, downloads e assinaturas em nome do médico (trilha imutável)
- [x] Termo de adesão revisado: aceite assinado com nome completo, versão nova, registro com IP; página de Termos atualizada
# Laudo em PDF novo (nov/2026)
- [x] Layout novo com marca MindMed, cartão do paciente, sinais vitais, alergias, seções numeradas, assinatura e QR
- [x] PDF passa a trazer tudo que o laudo tem (antes faltavam exame físico, antecedentes, sinais vitais)
- [x] QR leva a uma página pública de verificação (antes dava página inexistente)
- [x] Abrir um laudo salvo não apaga mais os dados do paciente
# Roadmap
- [x] Fase 1: franquia de 5 consultas no total (servidor + 3 ajustes de tela)
- [ ] Pro Anual R$ 2.990 — aguardando fase que permita mexer no Stripe
# Programa de parceiros médicos (dez/2026)
- [x] Tabela de parceiros, franquia por conta, link /p/<slug>, painel /parceiro, aba Parceiros no admin, cortesia da conta do parceiro
- [x] Testado: 15 documentos reais antes do bloqueio, 5 na conta comum, SINDMEPA sem Completo, SBACV com Completo
- [ ] Assinatura real de uma conta indicada (para ver o painel contar): não feito para não criar nada no Stripe; números do painel testados com assinaturas simuladas
# Auditoria do commit 1a02817 (dez/2026)
- [x] Termo: versão anterior não bloqueia; aviso no dashboard; assinatura pedida ao finalizar/assinar documento
- [x] Frases sem lastro trocadas e título por página
- [x] Pixel do Meta e Google Analytics só nas páginas públicas (exceção: Lead no dashboard, sem visualização); trava por teste
- [ ] Conferir no Meta (Eventos de teste) e no GA (Tempo real) depois de publicar: depende do dono

# Rastreamento sem recarga e dependências (20/12/2026)
- [x] Recarga de página removida; scripts em memória silenciados nas telas clínicas; teste intercepta a rede
- [x] jspdf, dompurify, react-router 6.30.6, prosemirror-view/tiptap, node-forge, vitest, postcss e indiretas atualizados
- [ ] react-router 6 → 7 (correções restantes só existem na 7): aguardando decisão do dono
- [ ] vite 5 → 6.4.6 ou superior (falhas só do servidor de desenvolvimento): aguardando decisão do dono
- [ ] zod 3 → 4 e @lovable.dev/mcp-js 0.20 → 3.x (versões maiores): aguardando decisão do dono
- [ ] Remover @tiptap/react e @tiptap/starter-kit (decidido pelo dono): fazer na próxima mudança do package.json

# Endurecimento do banco e da página (20/12/2026)
- [x] CPF: encrypt_cpf virou HMAC-SHA256 com pepper só no corpo da função; colunas de busca recalculadas; anon sem EXECUTE
- [ ] Tirar EXECUTE de encrypt_cpf também de contas logadas: quebra o cadastro de paciente enquanto a coluna for gerada; aguardando decisão do dono (trocar coluna gerada por trigger)
- [x] Papel anon sem permissão em nenhuma tabela, exceto 4 colunas de parceiros; tabela nova não nasce aberta a anon
- [x] CSP sem 'unsafe-eval' e sem 'unsafe-inline' em script-src, com trava de teste
- [ ] frame-ancestors / X-Frame-Options: a hospedagem do Lovable não permite cabeçalho HTTP próprio; só com hospedagem própria ou proxy na frente do domínio
- [ ] .env fora do git: não feito, o Lovable Cloud precisa do arquivo versionado para montar a pré-visualização e a publicação
- [ ] connect-src da CSP bloqueia region1.google-analytics.com (endereço regional do GA): aguardando decisão do dono
