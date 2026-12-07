# PRD — Gestão Devoto Construtor

## Origem
Projeto carregado do repositório público https://github.com/psjttatuape-design/devoto-construtor (Abril/2026).
Sistema de gestão de dízimos da Paróquia São Judas Tadeu (Tatuapé - SP).

## Stack
- Backend: FastAPI + MongoDB (motor) + JWT (pyjwt) + bcrypt (passlib) + openpyxl
- Frontend: React 19 + Tailwind + Radix UI + React Router 7 + Recharts + Axios + Sonner

## Credenciais padrão
- admin / admin123 (criado automaticamente no startup do backend)

## Funcionalidades existentes
- Autenticação JWT com permissões granulares
- CRUD de Dizimistas, Contribuições, Valores Mensais, Usuários
- Importação/Exportação Excel de dizimistas (template, import, export com filtros)
- Relatórios com filtros (período, status, nota)
- Dashboard com resumos e filtros (status/nota/mês de contribuição)
- Sincronização contribuições -> valores mensais

## O que foi feito nesta sessão (Abril/2026)
- Repositório público carregado em /app preservando .git, .emergent e .env protegidos
- Dependências instaladas (pip + yarn)
- Serviços backend e frontend reiniciados e funcionando
- Login admin/admin123 validado via API (/api/auth/login)

## Junho/2026
- Devotos: removidas colunas Aniversário e Comunicação da tabela e o filtro de Aniversário; adicionada coluna Valor (R$, campo valor_dizimo)
- Exportação Excel de Devotos: sem Aniversário/Comunicação, com coluna Valor formatada em R$
- Total dos carnês: linha TOTAL no rodapé da tabela de Devotos + card "Total dos Carnês" no Painel Geral (ambos respeitam filtros)
- Excel de Devotos: linha TOTAL no final somando a coluna Valor
- Painel Geral: card "Previsto x Recebido" (Previsto = soma valor_dizimo, valor por parcela = previsto/10, Recebido = soma das contribuições dos devotos filtrados, Falta receber, barra de progresso)
- Versão V 1.0.2
- Devotos: colunas Pago (soma contribuições) e Falta (Valor − Pago) na tabela, rodapé e Excel (backend `attach_pagamentos` adiciona total_pago/total_falta em GET /api/dizimistas)
- Devotos: filtro Pagamento (Todos / Com pendência / Quitados) — param `pendencia=pendentes|quitados` em GET /api/dizimistas e no export Excel
- Painel Geral: removido card "Total Arrecadado" e o item "Valor por parcela" do quadro Previsto x Recebido
- Painel Geral: removido filtro "Mês Contribuição" (ficam Status e Nota)
- Painel Geral: filtro Pagamento (Todos / Com pendência / Quitados) aplicado aos cards e ao Previsto x Recebido
- Devotos: coluna "Nº Carnê" (carne_numero) na tabela, ao lado do Nome
- Excel de Devotos: coluna "Nº Carnê" (col B); busca por nome também encontra pelo nº do carnê (param `nome` faz $or nome/carne_numero, regex escapado)
- Ficha do Devoto (componente DevotoFicha/ParcelaCard): clique no nome abre dados, resumo Valor/Pago/Falta e grade de 10 parcelas (Paga com data/valor/meio ou Em aberto com previsto = Valor÷10)
- Export Excel agora respeita a busca (param `nome`) e ordena por nome
- Nova Contribuição: busca de devoto por nome ou nº do carnê (lista mostra "Carnê N")
- Versão V 1.0.3
- V 1.4: subtítulo Painel Geral "Visão Geral do Sistema do Devoto Construtor"; Contribuições sem filtro Mês (topo e lista detalhada); Lista Detalhada com Nº Carnê, Valor Total (carnê) e Valor Pago (acumulado do devoto); Devotos sem coluna Tel. Residencial
- Lista Detalhada: coluna "Valor Parcela" (valor do pagamento + nº parcela) ao lado de "Total Pago" (acumulado)
- Lista Detalhada: busca por nome ou nº do carnê (filtro no cliente, data-testid lista-detalhada-busca)
- Painel Geral: relógio com data e hora (componente DataHoraAtual, atualiza a cada segundo)
- Parcela 1 exibida como "1 / Única" (helper parcelaLabel: select da Nova Contribuição, ficha e lista detalhada)
- V 1.5: Pagamento único — se Parcela 1 / Única ≥ valor do carnê, ficha marca parcelas 2–10 como "Quitada (Única)"; tabela de Devotos mostra selo "Quitado" na coluna Falta quando falta = 0
- Status automático (backend `calcular_status`/`update_all_dizimistas_status`, roda em GET /dizimistas, export e /relatorios/resumo): Inativo = valor 0; Pendente = não quitado e >60 dias sem contribuição (ou >60 dias do cadastro sem nenhuma); Ativo = demais (Total − Pendentes − Inativos). Status salvo no devoto.
- Ficha do Devoto: clicar na parcela abre formulário (data, valor, meio) para incluir, alterar ou excluir contribuição; tabela atualiza após salvar
- Versão Vrs 1.6
- Regra de status revisada: Inativo = nenhuma parcela paga (inclusive recém-cadastrado) OU valor do carnê ≤ R$ 0,01; Pendente = já pagou algo, não quitado, >60 dias desde a última contribuição; Ativo = demais
- Vrs 1.7: card Inativos mostra "Valor total" (soma valor_dizimo dos inativos, campo `valor_inativos` em /relatorios/resumo)
- Card Pendentes mostra "Ainda devem" (soma total_falta dos pendentes, `valor_pendentes`); clicar nos cards Pendentes/Inativos abre Devotos já filtrado pelo status (navigate state)
- Cards Total e Ativos também clicáveis (abrem Devotos com Todos Status / Ativo)
- Deploy readiness (dez/2026): .gitignore limpo (sem .env), rota raiz /health, bulk_write no status, resumo com fetch único/projeção, insert_many (import Excel, quinzenas), bulk upsert valores mensais, JWT_SECRET obrigatório no .env, jwt.PyJWTError, re.escape no nome duplicado, índice contribuicoes.dizimista_id
- Alterar senha: POST /api/auth/change-password + aba Configurações > Minha Senha (preview admin = psjt1234; produção: admin troca após republicar)
- Painel Geral: removido quadro "Filtros de Devotos"; card Ativos mostra "Valor total" (total_valor_dizimo dos ativos)
- Formulário Editar/Novo Devoto: campo Nota (Novo / Atualizar / OK)
- Auditoria de segurança: PENDENTE (produção ainda admin123 até o admin trocar), limitar tentativas de login, sanitizar fórmulas no Excel exportado, limite de tamanho no import
- Lint backend corrigido (import `status` não usado, `except` sem tipo)

## Backlog (herdado do PRD original)
- P1: Recibo/comprovante PDF
- P1: Gráficos avançados (evolução mensal, ranking)
- P2: Notificações/lembretes WhatsApp (Twilio)
- P2: Mensagens de aniversário
- P2: PIX QR Code
- P2: Backup JSON
