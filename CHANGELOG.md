# Changelog

## 2.22.0 — 2026-12-21

### Adicionado
- Análise de Sistemas › **Usar modelo**: botão **Adicionar modelo próprio**. O modelo vem de um **arquivo JSON**
  (com **Baixar arquivo de exemplo**, que explica cada campo) ou é uma **cópia deste projeto**; nome e descrição
  podem ser ajustados e os problemas apontados pela API aparecem no próprio formulário.
- Os modelos próprios aparecem na lista depois dos modelos do sistema, com o selo **Meu modelo** e botões para
  **baixar** (JSON, para editar e enviar de novo) e **excluir**.

## 2.21.0 — 2026-12-18

### Adicionado
- Diagnóstico de dados: **todas as tabelas** do inventário, do relatório e do plano ganham **Importar CSV**,
  **Exportar CSV** e **Baixar modelo CSV**, montados a partir das colunas da própria tabela. O modelo traz os
  cabeçalhos da tela; a importação aceita rótulos ou chaves nas listas, datas 31/01/2026 ou 2026-01-31 e números
  com vírgula, mostra a prévia e os ajustes feitos, e acrescenta ou substitui as linhas (gravadas ao salvar).
- Relatório › **6. Avaliação da qualidade dos dados**: **Exportar CSV**.
- CRISP-DM: **objetivos**, **dicionário de dados** de cada dataset, **passos de preparação**, **modelos** e
  **métricas** ganham **Importar CSV**, **Exportar CSV** e **Baixar modelo CSV**. A importação cria um registro por
  linha; as linhas recusadas aparecem com o motivo e podem ser reenviadas sem duplicar as que já entraram.

## 2.20.0 — 2026-12-18

### Adicionado
- CRISP-DM › dataset: botão **Editar** na página de cada dataset, com o mesmo formulário da lista; os dados
  aparecem atualizados sem sair da página.
- CRISP-DM › Datasets: **Exportar CSV** baixa a lista de datasets com as mesmas colunas da importação (o arquivo
  pode ser importado de volta), no idioma da tela.
- Diagnóstico de dados › relatório › **5. Mapeamento dos fluxos de dados**: **Exportar CSV** baixa os fluxos da
  tabela (inclusive os ainda não salvos), com os rótulos do idioma e no formato que a importação aceita.

## 2.19.0 — 2026-12-17

### Adicionado
- Gestão de projetos › tarefa: seção **O que esta tarefa desenvolve**, para escolher a história de usuário e/ou o
  requisito do projeto ligado, com a prévia do item (Como/Quero/Para, critérios de aceite ou descrição) e o número de
  tarefas que já o desenvolvem. Título, descrição e estimativa vazios são preenchidos a partir do item escolhido.
- **Trazer do projeto**: além de importar em lote, cada história/requisito tem **Adicionar tarefa**, que abre uma
  tarefa nova já ligada a ele.
- Cartões mostram os códigos (ex.: US1, RF1) e o quadro ganha o filtro **História ou requisito**.

## 2.18.0 — 2026-12-17

### Adicionado
- **Versões dos diagramas** (análise e dados): enviar PNG ou JPG (até 10 MB) com rótulo e o que mudou, galeria com
  miniaturas, ampliação navegável pelo teclado, download, edição e exclusão. A versão atual aparece na prévia e no
  relatório. Projetos de dados ganham a aba **Diagramas** com tipos próprios.
- **Gestão de projetos** (`/pm`, planos pagos): quadros Kanban ligados a projetos (tarefas do Kanban entram sozinhas),
  colunas próprias, arrastar e soltar, filtros, soma de pontos, importação de histórias/requisitos/itens do Scrum,
  prioridade, estimativa, prazos, anexos com limite em MB e compartilhamento (editor ou leitor; contas Free só como
  convidadas).
- **Scrum Poker** com cartas novas (`PokerCard`), baseadas no modelo do Figma: cores por faixa com contraste AA,
  verso com a marca, animação de virar (respeita a preferência por menos movimento) e rótulos para leitor de tela.

## 2.17.0 — 2026-12-04

### Adicionado
- Diagnóstico de dados › Relatório › **6. Avaliação da qualidade dos dados**: botões **Importar CSV** e **Baixar modelo
  CSV**. Uma linha por fonte avaliada (fonte, as seis dimensões com nota de 1 a 5 e evidência), cabeçalhos em
  português, inglês ou espanhol, prévia, opção de acrescentar ou substituir e **limite de 500 fontes**. A fonte casa
  com o código ou o nome do inventário (seção 4); notas fora de 1 a 5 ficam em branco, com aviso.

### Alterado
- A importação CSV dos fluxos (seção 5) e a da qualidade usam o mesmo componente (`TableCsvImport`); o diálogo
  passa a mostrar o limite de linhas.

## 2.16.0 — 2026-11-30

### Adicionado
- **Painéis em acordeão** (`CollapsibleCard`): o cabeçalho ganha um botão de seta (e o título também é clicável) para
  abrir e fechar o painel. Usado em todas as seções do Diagnóstico de dados, nos painéis do BPM (SIPOC, processo,
  métricas, diagrama), das Ontologias (análise, dados), nas configurações do Scrum e no cartão de arquivo. O conteúdo
  fechado continua montado (nada digitado se perde), entra na exportação PDF/DOCX/CSV e aparece aberto na impressão.
  Cada painel lembra se ficou aberto ou fechado e abre sozinho quando um link do índice aponta para ele.

### Alterado
- Diagnóstico de dados › **5. Mapeamento dos fluxos de dados**: removido o diagrama que aparecia antes da tabela;
  limite de 300 para **500 fluxos** (também na importação CSV).

## 2.15.1 — 2026-11-30

### Alterado
- **Sessão por inatividade de 7 minutos para 24 horas**; o aviso com contagem regressiva aparece 5 minutos antes do
  fim. Textos do aviso em horas (pt-BR, en, es).

## 2.15.0 — 2026-11-27

### Adicionado
- Diagnóstico de dados › Relatório › **5. Mapeamento dos fluxos de dados**: botões **Importar CSV** e **Baixar modelo
  CSV** no cabeçalho da seção. O modelo traz o cabeçalho com as colunas da tabela no idioma do app e os fluxos de
  exemplo. A importação lê o arquivo no navegador (separador `;`, `,` ou tabulação), aceita cabeçalhos em português,
  inglês ou espanhol e, em "Método de integração" e "Monitorado?", a chave ou o rótulo em qualquer idioma (ex.:
  `ETL / ELT`, `Upload manual`, `Sim`). Mostra a prévia e os ajustes (opção desconhecida fica em branco; texto acima do
  limite da API é cortado), permite manter e acrescentar ou substituir as linhas existentes e respeita o máximo de
  300 fluxos. As linhas entram na tabela e são gravadas ao salvar o documento (sem mudança na API).
- **Sessão encerrada por inatividade**: sem interação (clique, tecla, toque, roda ou movimento do mouse) por
  **7 minutos**, o app encerra a sessão (revoga o refresh token na API) e volta ao login, que retorna à mesma página.
  Aos **6 minutos** aparece um aviso com a contagem regressiva; qualquer interação antes dos 7 minutos fecha o aviso e
  zera o contador. A última interação é compartilhada entre as abas e vale também ao reabrir o navegador: depois do
  prazo a sessão não é restaurada.

### Alterado
- O download de CSV (`downloadCsv`) passou para `src/lib/csv.js` e é usado pelos dois modelos (datasets e fluxos).

## 2.14.0 — 2026-11-13

### Adicionado
- **Tutorial do usuário em PDF** (`public/docs/tutorial-konektron.pdf`, 18 páginas com capturas do sistema): conta,
  menu e acessibilidade, projetos, Análise de Sistemas e modelos prontos, IA, Kanban, compartilhamento, relatório,
  planos e assinatura. Baixado pela nova seção **"Aprenda a usar o KoneKtron"** da página inicial e pelo FAQ.
  O roteiro para regenerá-lo (capturas e build com o Chrome) está em `scripts/tutorial/`.
- **Perguntas frequentes** (`/faq`, também no menu em "Ajuda e informações"): 20 perguntas em 5 grupos (primeiros
  passos, projetos e seções, planos e pagamento, IA, conta e segurança), em português, inglês e espanhol, com busca
  que ignora acentos. As regras do Free (limite de projetos e meses sem uso) vêm das mesmas constantes do app.

### Alterado
- ESLint passa a verificar também arquivos `.mjs`.

## 2.13.0 — 2026-11-12

### Alterado
- CRISP-DM › Fases: as 6 etapas viram um acordeão (Bootstrap). "1. Entendimento do negócio" vem aberta; ao clicar
  noutra etapa, a aberta fecha e a clicada abre (clicar na aberta fecha). O link de uma etapa na visão geral
  (`/phases#data_understanding`) abre e rola até ela. O formulário fechado continua montado, então o que foi digitado
  não se perde, e o cabeçalho mostra um lápis quando há alterações não salvas.

## 2.12.0 — 2026-11-12

### Adicionado
- CRISP-DM › Datasets (requer a API 5.7.0): botão **Importar CSV** para cadastrar de uma vez a lista de datasets do
  projeto, uma linha por dataset. O arquivo é lido no navegador (separador `;`, `,` ou tabulação, aspas e BOM do
  Excel), com cabeçalhos aceitos em português, inglês ou espanhol, números como `48.000` e datas `31/01/2026`. Mostra a
  prévia e as colunas ignoradas, oferece um modelo CSV para baixar e, se a API recusar alguma linha, aponta a linha do
  arquivo com o erro. `ResourceManager` ganhou a prop `actions` para botões extras ao lado de "Novo".

## 2.11.0 — 2026-11-12

### Adicionado
- Análise de Sistemas (requer a API 5.6.0): botão **Usar modelo** na visão geral e na aba Análise, que abre a escolha
  do modelo e aplica ao projeto o conteúdo pronto da ERS "Cadastro, Autenticação e Perfil de Usuário" — textos da
  análise, 50 requisitos, 10 casos de uso e 14 diagramas. Nada é apagado nem duplicado; o formulário da análise
  recarrega com os textos aplicados. Traduções em pt-BR, en e es.

## 2.10.0 — 2026-11-12

### Alterado
- Planos (requer a API 5.5.0): Standard R$ 49,90/mês e Master R$ 79,90/mês; CRISP-DM passa a ser exclusivo do
  Master (sai do Free e do Standard). Termos de Uso e README atualizados.

## 2.9.0 — 2026-11-12

### Adicionado
- Administração › Usuários: chave "Master vitalício (sem cobrança)", que fixa o plano em Master, e selo "Vitalício" na
  lista. O recurso não é divulgado fora da administração.

### Alterado
- Conta isenta de cobrança vê "Sua conta já tem acesso total, sem cobrança" em Assinatura e no checkout.

## 2.8.0 — 2026-11-11

### Adicionado
- **Planos e assinatura pelo Asaas** (requer a API 5.3.0): página `/plans` e faixa de planos na home (Free, Standard
  R$ 79,90/mês e Master R$ 179,00/mês, todos com IA); `/checkout/:plan` com CPF/CNPJ, aceite e a fatura do Asaas (Pix,
  boleto ou cartão) e a conferência do pagamento; aba Perfil › Assinatura com situação, faturas, troca e cancelamento
  (arrependimento em 7 dias). Item "Planos" no menu.
- **Limites do Free**: "Novo projeto" desabilitado depois de 3 projetos criados (excluir não libera a vaga), com
  convite para assinar; cada projeto mostra a data de exclusão por 3 meses sem uso.
- **Seções por plano**: abas fora do plano com cadeado e explicação (plano próprio, plano do dono ou acesso só ao
  Kanban); Engenharia mostra o que está no plano.
- **Compartilhamento de projetos**: o dono convida pelo e-mail (projeto inteiro ou só o Kanban), muda o acesso ou
  remove; o participante vê o projeto em "Compartilhados comigo", pode sair e não altera nem exclui o projeto.
- Termos de Uso com planos, cobrança pelo Asaas, compartilhamento e cancelamento.

## 2.7.0 — 2026-11-11

### Adicionado
- **IA nos cadastros dos projetos** (requer a API 5.2.0): botão "IA" em todo campo de texto longo (inclusive as
  planilhas do CommonKADS e as tarefas do CRISP-DM) para gerar, melhorar, resumir ou traduzir o texto com a conta do
  próprio usuário — Claude (SDK oficial `@anthropic-ai/sdk`, com fallback no servidor quando o modelo recusa), GPT,
  Gemini, OpenRouter (conexão OAuth sem copiar a chave) ou Ollama local. Com a conta conectada, um clique gera o
  texto dentro do sistema, sem abrir o site da IA ("Gerar novamente" refaz com outra ação ou pedido). Só sem chave
  o botão copia o pedido e abre ChatGPT, Claude, Copilot ou Gemini na web. O pedido leva o contexto do projeto e do documento; o resultado é editável antes de
  entrar no campo. Perfil › IA guarda a chave só no navegador (sessão, ou lembrada se o usuário pedir).
- **Acessibilidade (WCAG 2.2 / WAI-ARIA)**: botão fixo (Alt+Shift+A) com tamanho do texto (90% a 200%), zoom da página
  (até 200%), alto contraste, tons de cinza, fonte mais legível, espaçamento do texto, links sublinhados, foco
  reforçado, cursor grande, guia de leitura e pausa das animações, salvos no navegador e aplicados antes de abrir a
  página. Link "Opções de acessibilidade" junto do "Pular para o conteúdo"; VLibras (Libras) em português. Foco visível
  em todos os controles, alvos mínimos de 24 px e modo de alto contraste do Windows.
- **Diagnóstico de dados** (nova aba em qualquer projeto): Inventário preliminar das bases e sistemas, Relatório de
  diagnóstico das fontes e fluxos de dados e Plano de trabalho para implantação de sistema, seguindo os modelos, com
  linhas de exemplo opcionais, índice, impressão/PDF, diagrama dos fluxos (manuais tracejados) e cronograma.
  No relatório, a **avaliação de maturidade** tem um combobox de nível (1 Inicial a 5 Otimizado) por dimensão com a
  rubrica do nível escolhido, nível-alvo, peso, sugestão pelos indicadores objetivos, radar, nota consolidada
  (média ponderada) e as lacunas levadas ao plano de ação.

- **Exportação dos relatórios em PDF, Word (DOCX) e CSV**: Análise de Sistemas, CRISP-DM, CommonKADS e os três
  documentos do Diagnóstico de dados. O relatório da tela vira o arquivo (títulos, campos, tabelas, checklists e
  listas), no navegador; tabelas largas saem em paisagem e o CSV abre no Excel com acentos (`;` em PT/ES, `,` em EN).
  `pdfmake` e `docx` são carregados só no clique.

### Alterado
- Modais num portal no `<body>`, em pilha (Esc fecha só o de cima) e com o foco preso no diálogo.
- Abas do Perfil no padrão WAI-ARIA (setas, Home e End; painel ligado à aba).
- Tamanhos de fonte em `px` passaram a `rem`, acompanhando o tamanho do texto escolhido.

## 2.6.0 — 2026-10-18

### Adicionado
- **Login com Google** (requer a API 5.1.0): botão oficial do Google Identity Services nas telas de entrada e
  de cadastro. Conta nova pede o aceite dos Termos de Uso num modal (no cadastro, a caixa de termos já marcada
  dispensa a pergunta). O ID do cliente vem de `VITE_GOOGLE_CLIENT_ID`, lido quando o container sobe pelo
  `/config.js`; sem ele, o botão não aparece.
- Perfil › Segurança mostra se a conta está vinculada ao Google. Conta só Google define a primeira senha sem a
  senha atual e confirma a exclusão da conta digitando o e-mail.

### Alterado
- A configuração de execução (`/config.js`) fica em `src/lib/config.js`, com a URL da API e o ID do Google.

## 2.5.0 — 2026-10-16

### Adicionado
- **Responder mensagens de contato pela plataforma**: em Administração › Mensagens, o campo de resposta envia o
  e-mail ao remetente pelo servidor do KonekTron (antes era um link `mailto:` que dependia do programa de e-mail
  do computador). A resposta fica registrada na mensagem, e uma falha de envio aparece na tela com o motivo.

### Removido
- **Assinaturas e anúncios de planos** (requer a API 5.0.0): páginas `/plans`, `/checkout/:plan` e
  `/billing/return`, item Planos do menu, cartões de planos na página inicial e aba Assinatura do perfil.
- Bloqueios por plano: cadeados nas abas do projeto, avisos "fora do seu plano" e a restrição a projetos de
  análise de dados no Free.

### Alterado
- Site exibido no rodapé e em Contatos: **www.orkneytech-lab.com**.
- **Todas as seções liberadas para todos**, inclusive no plano Free.
- **Administração só para administrador com plano Master**: o menu, a rota `/admin` e o selo de administrador
  seguem a mesma regra da API.
- Painel **Administração › Usuários**: o modal de edição mostra se o perfil escolhido (papel + plano) dá acesso à
  administração e explica que todo cadastro novo começa Free; o administrador não edita o próprio perfil. A
  lista marca quem tem acesso à administração.
- **Termos de Uso** sem cobrança: "Planos e Perfis" (serviço gratuito, perfis atribuídos pela administração) e
  "Encerramento da Conta" no lugar de cobrança, cancelamento e arrependimento; PagBank removido da LGPD.

## 2.4.0 — 2026-10-16

### Adicionado
- **Assinatura dos planos pelo PagBank** (requer a API 4.3.0): os cartões de plano mostram a mensalidade e o
  botão **Assinar**. O visitante cria a conta e segue direto para o checkout (`/signup?next=/checkout/:plan`).
- Página `/checkout/:plan`: resumo do plano, preço e como funciona a cobrança; **Ir para o pagamento**
  redireciona para a página segura do PagBank (cartão de crédito, cobrança mensal automática).
- Página `/billing/return`: na volta do PagBank, confere o pagamento, renova a sessão e libera o plano na hora;
  sem confirmação, oferece continuar o pagamento.
- Página pública `/plans` (também no menu) e aba **Assinatura** no perfil: situação, próxima cobrança,
  histórico, mudar de plano e cancelar.
- Textos em português, inglês e espanhol e testes das telas.
- Checkout com aceite obrigatório dos Termos e da cobrança mensal; avisos de arrependimento (estorno integral
  em até 7 dias) e de cancelamento com acesso até o fim do período pago.

### Alterado
- **Termos de Uso**: cobrança em reais pelo PagBank (antes dizia "em dólar"), renovação mensal automática,
  falha de cobrança, cancelamento e arrependimento (CDC art. 49), processamento do cartão pelo PagBank (LGPD),
  aviso prévio de 30 dias para reajustes e métodos citados como marcas de terceiros.
- E-mail de contato: konektron@orkneytech-lab.com (rodapé, Contatos e Termos).

## 2.3.0 — 2026-10-16

### Alterado
- **Menu sanduíche redesenhado**: painel claro e legível (o laranja com texto branco não tinha contraste
  suficiente), com cabeçalho no estilo da marca mostrando quem está logado (avatar, e-mail, plano e papel, com
  link para o perfil) ou, para visitantes, os botões Entrar e Cadastrar.
- Itens alinhados à esquerda, com ícone e indicação clara da página atual, em grupos: Navegar (Início, Meus
  projetos, Engenharia), Sua conta (Perfil, Administração, Sair) e Ajuda e informações (Sobre, Contatos,
  Termos, Documentação da API, que abre em nova aba).
- Preferências no rodapé do menu: tema claro/escuro (antes só na Home) e idioma.
- Acessibilidade: o menu é um diálogo, o Tab fica dentro dele, Esc fecha e devolve o foco ao botão, e a página
  atrás não rola enquanto ele está aberto.
- Cabeçalho: botão "Menu" com rótulo (só o ícone no celular) e o usuário com avatar, levando ao perfil.

### Removido
- Aviso "Rascunho — sujeito a revisão jurídica" da página de Termos de Uso.

## 2.2.0 — 2026-10-16

Requer a API 4.2.0.

### Adicionado
- Sprint: botão **Publicar no Kanban** no quadro de tasks (publica as tasks ainda fora do Kanban; itens do
  Sprint Backlog sem tasks ganham uma), atalho **Abrir o Kanban** e o ícone do Kanban nas tasks publicadas.
- Seção **Incremento entregue** na sprint: itens e tasks concluídos (no Scrum ou movendo o cartão no Kanban),
  com data de conclusão e pontos entregues; os Artefatos listam os itens entregues de cada sprint.
- Kanban: cartões de tasks do Scrum mostram a sprint e o item (link para a sprint) e um aviso no formulário;
  colunas ganham o campo "Situação das tasks do Scrum", exibido abaixo do nome. As colunas padrão já vêm
  marcadas (A fazer, Em andamento, Concluído).

## 2.1.0 — 2026-10-15

Requer a API 4.1.0.

### Adicionado
- **Formulário de contato** na página Contatos (nome, e-mail, assunto e mensagem, com aviso antes de sair com a
  mensagem não enviada) e a aba **Mensagens** na administração: filtro por situação, leitura (abrir marca como
  lida), responder por e-mail, mudar a situação e excluir.
- Aba **Pontos de Função** (projetos de software, plano Master): contagens com o total de PF e a página da contagem
  no formato das planilhas — tipo de contagem, determinação do escopo (ALI/AIE), tabela de complexidade (TD/TR) e
  tabela de contribuição IFPUG — com o cadastro das funções (complexidade e PF calculados), estimativa de esforço e
  custo e as tabelas de referência do IFPUG.
- Aba **Scrum** (qualquer tipo de projeto, planos Standard e Master): visão geral com a sprint atual, burndown e
  velocidade; projeto e papéis (Product Owner, Scrum Master, Developers); Product Backlog ordenável; sprints com
  Sprint Backlog, quadro de tasks e eventos; eventos (planning, daily, review, retrospectiva, refinamento); e
  artefatos com os seus compromissos (Meta do Produto, Meta da Sprint, Definição de Pronto) e os incrementos.
- Gráficos de burndown e velocidade em SVG, com legenda, tooltip, foco pelo teclado e os dados em tabela.

## 2.0.0 — 2026-10-14

Requer a API 4.0.0.

### Removido
- Aba **Visão de Sistema** (casos de uso, diagrama UML, BDD): a Análise de Sistemas continua como está e já
  cobre requisitos, histórias de usuário e diagramas.

### Adicionado
- Aba **Ontologias** (plano Master, qualquer tipo de projeto): catálogo com resumo (totais, métricas, uso de
  vocabulários e princípios) e página da ontologia com todos os dados — formato, IRI, versão, situação, contagens
  de classes, relacionamentos, propriedades e objetos, vocabulários (Schema.org, RDFS, RDFa, SKOS, Dublin Core...),
  princípios (FAIR, CARE...), URL de publicação, questões de competência — e o envio do arquivo (OWL, RDF, Turtle,
  JSON-LD, OBO...), com a leitura do arquivo ao lado das métricas cadastradas e o botão para usar as do arquivo.
- Aba **BPM** (planos Standard e Master): arquitetura de processos em árvore, processos com SIPOC, indicadores,
  problemas e melhorias, e diagramas AS IS / TO BE com upload de BPMN 2.0 (contagem de tarefas, eventos, gateways,
  pools e raias, nomes das tarefas), imagem com pré-visualização ou PDF.
- Aba **CommonKADS** (plano Master): visão geral com progresso, lacunas entre os modelos e a situação das 17
  planilhas; planilhas OM-1, OM-2, OM-5, OTA-1, KM-1 e DM-1 a DM-4 no formato dos modelos (Nº, item, orientação,
  preenchimento); cadastros OM-3/TM-1 (tarefas), OM-4/TM-2 (conhecimento, com natureza, forma, disponibilidade e
  gargalos), AM-1/MAS (agentes) e CM-1/CM-2 (transações, com itens de informação e mensagens); documento completo
  para imprimir/PDF. Textos das planilhas em PT, EN e ES.
- Abas fora do plano aparecem com cadeado e explicam em que plano a seção está.
- Envio de arquivos (arrastar e soltar ou escolher), download e remoção.

- Usabilidade em todas as telas:
  - botão **Voltar** à direita da barra de navegação, sempre para o nível acima (Tarefa → Tarefas → CommonKADS → Projeto →
    Projetos → Início), funcionando também quando a página é aberta por link direto;
  - aviso antes de sair de um formulário com **alterações não salvas** (links, Voltar, fechar ou recarregar a aba) e
    o indicador "Alterações não salvas" ao lado do botão Salvar;
  - **Ctrl+S / ⌘S** salva o formulário em foco;
  - título da aba do navegador com a página atual (ex.: "Tarefas · CommonKADS · KoneKtron");
  - botão flutuante "voltar ao topo" nas páginas longas;
  - o foco vai para o conteúdo a cada navegação (teclado e leitores de tela).

### Alterado
- Página **Seções de engenharia** colorida: cada seção com a sua cor, cabeçalho no estilo do hero da Home
  (gradiente, grade técnica, ícone em destaque), selos de situação, plano e tipo de projeto, botão na cor da seção,
  resumo "no seu plano / em breve" e seções futuras com cartão tracejado.
- **Meus projetos** com cartões no mesmo estilo, na cor do tipo de projeto (Software em azul, Análise de dados em
  verde), título em até duas linhas, data de atualização e resumo no topo.
- Cartões de métricas de todas as visões gerais (Análise de Sistemas, CRISP-DM, Ontologias, BPM, CommonKADS e
  Administração) tingidos na cor de cada um, com ícone em destaque; tabelas de contagem da Análise de Sistemas e da
  Administração em painéis com cabeçalho colorido; fases do CRISP-DM coloridas pela situação.
- Temas claro e escuro das telas internas com a linguagem visual da página inicial: fundo azul-gelo (ou
  azul-noite), cabeçalhos com o gradiente e a grade técnica do hero e borda laranja, cabeçalho do app com faixa
  laranja, cartões de métricas com barras de cores alternadas, abas em faixa azul-gelo, pílulas de sub-navegação,
  tabelas com cabeçalho azulado, modais com cabeçalho da marca e telas de entrada com cabeçalho laranja.

## 1.4.0 — 2026-10-13

### Adicionado
- Botão **"Importar da Análise de Sistemas"** na Visão de Sistema: escolha o projeto de origem (este ou
  outro projeto de software), marque o que trazer, veja a prévia (novos × já existentes, casos de uso e
  stakeholders gerados) e importe. Projetos vazios sugerem a importação na visão geral.

## 1.3.0 — 2026-10-13

### Adicionado
- Aba **Visão de Sistema** nos projetos de software (planos Standard e Master), com Visão geral,
  Especificação, Casos de uso, BDD e Documento:
  - casos de uso no formato de Guedes, com editor de cenários (ações do ator e do sistema);
  - diagrama de casos de uso UML desenhado a partir dos dados (atores, fronteira do sistema,
    `«include»`, `«extend»` e generalização), exportável em PlantUML, ao lado dos diagramas de
    caso de uso já cadastrados;
  - cenários BDD e arquivos `.feature` para baixar, em PT, EN ou ES;
  - documento de especificação para imprimir/PDF, com matriz de rastreabilidade requisito × caso de uso.
- Requisitos de domínio (RD) na Análise de Sistemas.
- Campo de múltipla escolha nos formulários (vínculo de requisitos).

## 1.2.0 — 2026-10-12

### Adicionado
- Versão em espanhol (interface, Termos de Uso e tarefas do CRISP-DM).
- Botão de idioma no cabeçalho (PT · EN · ES), em todas as páginas; o menu lateral e o perfil
  também oferecem os três idiomas.

### Alterado
- Português (Brasil) é o idioma padrão, inclusive em navegadores configurados em outro idioma.
  A escolha do usuário fica salva no navegador.

## 1.1.0 — 2026-10-12

### Adicionado
- Aba **Kanban** em todos os projetos: colunas e cartões com arrastar e soltar, setas para
  mover pelo teclado, limite WIP, prioridade, prazo e responsável; colunas padrão em um clique.
- Tema escuro: botão na Home alterna claro/escuro para o app inteiro; a escolha fica salva e,
  sem escolha, segue o sistema. Relatórios impressos saem sempre claros.

### Alterado
- Home redesenhada em faixas coloridas: hero com números, "Como funciona", cartões de seções
  e planos comparativos (Kanban em todos), chamada final.
- Engenharia e Home usam o mesmo catálogo de seções, planos e ícones.

## 1.0.0 — 2026-10-12

Primeira versão do app web, alinhada à API 3.4 e à Especificação de Requisitos 3.3.

### Adicionado
- Design System KonekTron 1.0.0 sobre Bootstrap 5.3 (cores, tipografia, ícones Bootstrap Icons).
- Telas do protótipo adaptadas à API: Entrar, Cadastrar, Recuperar senha, Termos, Sobre,
  Contatos, menu lateral, avisos e carregamento.
- Novas telas: Nova senha, Confirmar e-mail, Projetos, Engenharia, Perfil (dados, redes sociais,
  endereços, segurança), Análise de Sistemas, CRISP-DM, relatórios para PDF e Administração.
- Inglês e português (RNF5), com o idioma do perfil aplicado à interface.
- Sessão com renovação automática e serializada entre abas.
- Testes com Vitest; ESLint 9.
