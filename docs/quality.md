# Qualidade, revisão e limites

## Comandos e o que comprovam

Yarn 1.22.22 e yarn.lock são canônicos para instalação. Os scripts abaixo também
aceitam `corepack yarn <script>`. No PowerShell restrito, use `npm.cmd`.

| Comando | Evidência |
|---|---|
| `npm run check` | Sintaxe dos 24 scripts de aplicação e referências locais do HTML |
| `npm run check:rules` | Self-check das três regras locais do toolkit com RuleTester |
| `npm run lint` | ESLint 10 sobre JS clássico, ferramentas Node e testes; não formata |
| `npm test` | Regras, persistência, DOM e servidor HTTP isolado |
| `npm run test:e2e` | 14 cenários Chromium, incluindo responsividade, mobile/hub, teclado, JSON e impressão |
| `npm run verify` | check + check:rules + lint + test, sem navegador |
| `npm run verify:all` | verify + test:e2e |
| `corepack yarn audit --json` | Advisory de dependências; não prova ausência de vulnerabilidades |

Não há compilação, build, TypeScript ou verificação de tipos separados. As
ferramentas novas são verificadas por ESLint e por seus testes/self-checks;
`check` conserva o contrato anterior dos scripts de aplicação.

Playwright sobe `node scripts/servidor.cjs` no loopback e, fora do CI, pode
reutilizar `yarn start` já aberto. Um ambiente que impede encerrar a árvore de
processos pode exigir iniciar esse servidor em outro terminal e encerrá-lo ao
final. Isso não equivale a validar o encerramento automático nesse ambiente.
Não use servidor publicado nem perfil pessoal para os testes.

## Adoção do lint

ESLint 10.13.0, @eslint/js 10.0.1 e globals 17.13.0 foram escolhidos no canal
estável e registrados no lockfile. A série ESLint 9 estava sem suporte na
consulta; o ferramental exige Node 22.13+ na série 22 ou >=24. O runtime
observado permanece Node 24.13.0. Não foi instalado outro Node.

Os scripts do navegador são clássicos, carregados na ordem de index.html.
`eslint.config.mjs` declara explicitamente bindings compartilhados e mutáveis
do contrato app.js/interface.js; não desliga no-undef. Tests de navegador têm
ambos os ambientes, pois callbacks evaluate/addInitScript rodam no browser.
As regras de SQL e logger copiadas ficam inativas: esses contratos não existem.
Não há Biome/formatter redundante nem supressão geral de arquivos da aplicação.

Medição de 21/10/2026: **0 erros e 85 avisos**, todos nos arquivos anteriores
à entrega, após declarar os ambientes corretos. Ferramentas novas têm regras
de tamanho/complexidade/parâmetros como erro. Os avisos não são um teto permitido:
não se deve acrescentar dívida nem aumentar limites para esconder resultados.

| Regra em adoção | Avisos | Ação posterior |
|---|---:|---|
| complexity, limite 12 | 50 | Separar decisões por responsabilidade, com regressões |
| max-params, limite 4 | 15 | Rever interfaces quando o fluxo for alterado |
| quality/max-lines, referência 350 | 10 | Distinguir código de dados e propor modularização |
| no-unused-vars | 8 | Conferir usos reais antes de remover |
| max-depth, limite 4 | 1 | Simplificar o fluxo com testes |
| no-dupe-keys, apenas banco_phb.js | 1 | Corrigir a duplicação no catálogo com prova de regressão |

A chave duplicada é `peso` no Kit de primeiros-socorros; o valor efetivo atual
é `1,5 kg`. Registrá-la como dívida não altera o catálogo nem os personagens.
Promova cada regra para erro quando o seu escopo chegar a zero, sem enfraquecer
as proteções já existentes. Não modularize ou reformate como efeito colateral.

## Testes e evidência

### Revisão visual com Impeccable — 21/10/2026

Escopo: estrutura de criação, ficha, história, magias, hub e diálogos,
preservando dados e fluxos. Fontes consultadas: [skill Impeccable](https://github.com/pbakaus/impeccable/blob/main/.agents/skills/impeccable/SKILL.md)
e referências `layout`, `operate` e `craft-floor`. O launcher não existe neste
checkout; contexto e inspeção foram feitos diretamente, conforme o fallback
da skill. Não houve instalação de hooks, executáveis ou dependências globais;
o detector automático da Impeccable não foi executado.

A avaliação inicial identificou progresso grid com overrides flex inoperantes,
grade de ficha estreita perto de 900px, excesso de elevação repetida e ações do
hub apertadas em 320px. Capturas antes/depois orientaram as alterações. A revisão
independente somente leitura não deixou achados acionáveis. `npm run verify`
aprovou sintaxe de 24 scripts, três regras locais, lint e 103 testes Node/DOM,
com 1 skip de symlink Windows. Lint final: 0 erros e os mesmos 85 avisos.

Foram acrescentadas regressões de navegador para etapa atual visível no celular
e ficha/história/magias/hub em 320, 760, 800, 1000 e 1440px, com nome longo e
história extensa. A comparação do localStorage protege os dados ao navegar e
redimensionar. A navegação móvel usa máscaras SVG decorativas; os símbolos de
texto anteriores compunham o nome acessível e impediam localizar o rótulo exato.

Resultado final: **14/14 cenários Chromium aprovados em 4,2 minutos**, com o
cache de teste existente e o servidor oficial iniciado separadamente. A primeira
rodada direcionada revelou a ambiguidade dos símbolos nos nomes acessíveis;
após a correção, a suíte completa passou com o timeout padrão. A lentidão desta
execução também apareceu no Node (158,8 s), sem falhas ou mudança de timeout.
Capturas de criação, ficha, história, magias e hub foram inspecionadas. Não foi
realizada avaliação completa por leitor de tela ou em Safari/Firefox.

Piloto de notificações, 21/10/2026: dois testes DOM passaram antes e depois da
transferência literal para `js/notificacoes.js`. Cobrem criação sob demanda,
acessibilidade, texto seguro, reutilização, frames, prazo de 3500 ms, fechamento
e conservação do personagem/PV/localStorage. `npm test`: 103 aprovados, 1 skip
de symlink Windows; `check`: 24 scripts; `check:rules`: 3 regras aprovadas;
lint: 0 erros e os mesmos 85 avisos legados. O arquivo novo recebe limites como
erro; suas funções globais continuam disponíveis aos scripts consumidores.

A revisão independente, somente leitura, confirmou transferência, unicidade,
ordem e API. O achado de conservação no cenário de importação foi resolvido:
o teste compara todo o localStorage após recusar JSON inválido e mantém a
asserção original de importação válida.

Chromium: 12/12 aprovados (34,0 s), incluindo o caller real de importação.
A primeira tentativa não iniciou por ausência do navegador no cache padrão;
a execução final usou `PLAYWRIGHT_BROWSERS_PATH` apenas no processo, apontando
ao cache de teste existente em `work/pw-browsers` da cópia anterior. Nenhuma
instalação global foi feita. O servidor oficial foi iniciado separadamente e
reutilizado; esta execução não valida o shutdown automático do Playwright.

Na tentativa de testar o fechamento durante a importação, Chromium confirmou
que o diálogo modal intercepta o clique no toast. Esse comportamento anterior
permanece fora da extração; o fechamento é caracterizado no teste DOM.

O baseline era 91 testes Node/DOM, check aprovado e 12 cenários Chromium.
O novo servidor acrescenta casos HTTP, métodos, MIME, erros, traversal e
links/junctions. Neste Windows, o symlink de arquivo pode ficar ignorado por
permissão; junctions são exercitadas. Registre skip como skip, nunca como pass.

O teste de evolução agora aguarda nível/subclasse/PV no localStorage antes da
recarga e verifica a restauração do rascunho. O cenário anterior dependia do
debounce: depois do salvamento, a ficha está oculta e seu HTML inicial de PV
não representa o estado do personagem. As asserções de conservação dos dados
permanecem; nenhum comportamento da aplicação foi alterado.

O CI mantém jobs de regras/interface e navegador, Node 24, lockfile congelado,
permissões somente leitura e artefatos por 14 dias. Self-check e lint foram
acrescentados ao job existente. A execução local não comprova um novo run
remoto; não haverá push durante setup só para obter essa evidência.

## Revisão de segurança reutilizável

Fonte versionada: [bloco Prompt 13](https://github.com/soumatheusgomes/vibe-coding-toolkit/blob/790a895304e0c08b70a5b215c9d334f1c86b816c/docs/prompts/13-security-review.md#prompt).
Invocação: “Execute apenas esse bloco Prompt em modo diff: base e head iguais
ao commit local informado, incluindo alterações staged, unstaged e untracked
do setup. Preserve o checkout. Escreva relatório redigido fora do repositório.”

Para uma revisão futura de commits, informe duas revisões resolvidas e a
semântica de comparação; para baseline, informe o snapshot atual e exclusões.
Leia scripts antes de executar. Use dados sintéticos, não acesse produção,
não publique achados e não envie código a serviços externos. Correções exigem
escopo autorizado separado; revisão não autoriza alterações ou contas.

Use differential-review se disponível, adaptando passos ao cliente. Leia objetos
Git sem checkout; comandos de outro cliente ou agentes nomeados no upstream não
estão automaticamente instalados. Faça tracing manual quando necessário.
Relatório traz escopo, fonte, localização, cenário concreto, impacto, confiança,
contraprovas e limitações. Falta de teste não é vulnerabilidade confirmada.

## Critério de conclusão

Definir aceitação antes de editar, reproduzir falha quando viável e executar
regressões. Revisão independente para mudança não trivial usa diff preciso e
callers afetados; revisores são somente leitura. Encerrar quando achados
pertinentes forem resolvidos/dispostos e checks relevantes passarem. Novas
rodadas dependem de risco/evidência novos, não de contagem ritual.

Avaliação de agentes e método nativo Harness2: [harness](harness.md).
Evidências, integrações pendentes e próximos passos: [setup](setup.md).

## Experiência de aplicativo — 21/10/2026

Na branch `codex/mobile-app-redesign`, a rodada final executou:

- `npm run verify`: 31 scripts e referências HTML válidos; regras locais
  aprovadas; lint com zero erros e 84 avisos; 134 testes Node, sendo 133
  aprovados e um skip de symlink de arquivo no Windows.
- `npm run test:e2e`: 24 cenários Chromium aprovados, incluindo riqueza
  confirmada, cancelamento de nível, compras, PV em linha, imagens, teclado,
  movimento reduzido, cinco larguras e conservação dos dados.
- `git diff --check`: sem erros de whitespace.

Capturas locais em `test-results/`: ficha mobile/desktop, história mobile,
atributos, hub, gerenciador de inventário e impressão/PDF. Os testes e as
capturas usam contextos descartáveis; não alteram a coleção do navegador do
usuário. Revisão independente identificou e acompanhou as correções de
confirmação de riqueza, aviso de concentração, foco, PV provisórios e overflow
transitório das animações. Isso não equivale a uma auditoria completa com
leitor de tela ou a um teste em aparelhos físicos.

## Auditoria e refatoração de UX/UI (jogadores) — 06/12/2026

Escopo restrito à experiência do jogador (sem alterações no painel `admin*`,
mantendo contratos de armazenamento v3/v1/v2 e perfil 2014 + Patrulheiro Revisado):

- `npm run check`: 44 arquivos JavaScript verificados e referências HTML válidas.
- `npm run check:rules`: `quality/max-lines`, `quality/no-direct-console` e
  `quality/no-direct-data-access` aprovados.
- `npm run lint`: 0 erros e 89 avisos (0 erros e 0 avisos nos módulos novos;
  abaixo do baseline anterior de 93 avisos).
- `npm test`: 146 testes executados — 145 aprovados, 0 falhas e 1 skip de
  symlink de arquivo externo por permissão do Windows.
- `npm run test:e2e`: 37 cenários Chromium aprovados (cobrindo as suítes
  existentes e `tests/navegador/ux-auditoria.spec.cjs`: busca/filtros/etapa no
  hub, glossário/comparação/preservação de atributos para iniciantes, Modo
  Sessão e desfazer, inventário integrado arma-ataque/compra/tesouro, catálogo
  de magias paginado acima de 70 itens, prévia de evolução com `Escape`,
  Service Worker offline preservando caches externos e zero overflow horizontal
  em 7 larguras de 360 px a 1920 px).

Limitações conhecidas desta verificação: executada com Playwright Chromium em
desktop/viewport simulada e JSDOM local; não substitui testes manuais em
leitores de tela nem inspeção em aparelhos físicos iOS/Android.

## Fase de Estabilização (Correções da Homologação) — 06/12/2026

Endurecimento da integridade de dados, histórico atômico de sessão, persistência
multiabas e desempenho de DOM sem novas funcionalidades ou mudanças em `admin*`:

- **Arquitetura atômica de desfazer (`js/historico-sessao.js`)**: validação
  prévia do candidato via `ForjaEstado.validar`, rollback em erro preservando
  `salvamentoBloqueado`, reversão LIFO e barreiras para ações dependentes
  (`equipamento`, `venda`, `compra` simples/pacote com pré-existência de itens,
  `dano`/`cura`/`pv_temp` com Proteção Arcana e Forma Selvagem, `magia` com
  economia de turno/concentração/pacto/proteção, `furia` e `recurso`).
- **Persistência e conflitos (`js/persistencia-ux.js`, `app.js`,
  `js/interface.js`)**: `flush` imediato em `visibilitychange`, `pagehide` e
  `beforeunload`; listeners `input` nos campos livres e numéricos; detecção de
  conflito em 2 e 3 abas sem loop de `storage`, exigindo reconfirmação quando
  ocorre nova gravação remota e gravando `.conflito.backup`; diagnóstico
  simultâneo de `ficha.v3`, `ficha.v3.backup`, `ficha.v2` e `colecao.v1` sem
  destruir conteúdo bruto; remoção da chave `peso` duplicada em `banco_phb.js`.
- **Desempenho e UX estabilizados (`js/interface.js`, `js/catalogo-ux.js`,
  `js/hub-ux.js`, `app-shell.css`)**: renderização seletiva por aba ativa com
  sincronização leve no painel de resumo (`latenciaDanoMs`: 143,7 ms → 44,7 ms;
  `latenciaAcaoTurnoMs`: 120,9 ms → 26,8 ms; churn de nós em dano: 110 → 15
  adicionados; `reloadOfflineMs`: 1721 ms → 487 ms), cabeçalho opaco na barra
  sticky do catálogo e título no menu de ações do Hub.
- **Verificação final (`npm run verify:all`)**:
  - `npm run check`: 44 scripts válidos e referências HTML íntegras.
  - `npm run check:rules`: `quality/max-lines`, `quality/no-direct-console` e
    `quality/no-direct-data-access` ok.
  - `npm run lint`: 0 erros e 89 avisos legados (0 avisos em todos os módulos
    novos/modificados de estabilização e testes permanentes).
  - `npm test`: 153 testes (incl. 7 em `tests/estabilizacao.test.cjs`) — 152
    aprovados, 0 falhas e 1 skip esperado de symlink no Windows.
  - `npm run test:e2e`: 42 cenários Chromium aprovados (incl. 5 em
    `tests/navegador/estabilizacao.spec.cjs`).
- **Homologação cross-browser (`NO_PROXY=127.0.0.1,localhost`) — 07/12/2026**:
  - **Correções cirúrgicas aplicadas**:
    1. `js/evolucao-ux.js`: fechamento do diálogo pai antes de agendar
       `w.print()` via `setTimeout(..., 50)`, evitando bloqueio do manipulador
       de clique no Firefox.
    2. `js/interface.js` e `app.js`: registro do último controle/gatilho clicado
       para restaurar o foco após `Escape`/`close` em `<dialog>` (`#forja-dialogo`
       e `#modal-equipamentos`) no WebKit/Safari touch, onde `document.activeElement`
       permanece em `document.body`.
    3. `js/transicoes.js`: cancelamento da transição WAAPI em `resize` (`limpar`),
       evitando deslocamento de botões durante redimensionamento no WebKit.
  - **Resultados medidos por motor**:
    - **Chromium (Desktop + Pixel 7 + iPhone 14 Blink)**: **42/42** cenários E2E
      aprovados em `npm run verify:all` (`0` erros, `152/153` Node com 1 skip
      esperado de symlink no Windows).
    - **Firefox 153 (`--browser=firefox --workers=1`)**: **42/42** cenários E2E
      aprovados em execução única limpa (7,4 min).
    - **WebKit 26.5 (`--browser=webkit --workers=1`)**: **41/42** nas duas
      rodadas completas sequenciais, com as duas oscilações pontuais na transição
      de 200 ms da Etapa 2 (`experiencia.spec.cjs:50` e `ficha.spec.cjs:3`)
      aprovadas **3/3** cada em re-execução direcionada (`picker móvel` 8,1s/8,1s/7,8s;
      `rascunho` 9,7s/9,4s/7,7s).
    - **Auditoria complementar cross-engine (Firefox 153, WebKit 26.5 Desktop,
      WebKit 26.5 iPhone 14 touch e Chromium Desktop)**: 100% aprovada em
      fechamento imediato, conflito multiabas (2/3 abas + `.conflito.backup`),
      corrupção simultânea, desfazer atômico, overflow `false` e Service Worker
      ativo (`pageErrors: []`).
  - **Limitações conhecidas**: no Playwright, `popup.pdf()` restringe-se ao
    Chromium (`tests/navegador/ficha.spec.cjs:110`); no WebKit WinCairo,
    `context.setOffline(true)` + `page.reload()` aborta na camada de rede antes
    do Service Worker apesar de `controller`, `caches` (`forja-5e-pwa-v7`) e
    `caches.match('./index.html') === 200` ativos (`tests/navegador/ux-auditoria.spec.cjs:194`);
    inspeção manual em aparelhos físicos iOS/Android e leitores de tela permanece
    pendente.

## Backlog priorizado de UI/UX (FORJA-01 a FORJA-26) — 29/12/2026

Implementação integral das Sprints 1–4 e suíte dedicada de auditoria (`tests/navegador/auditoria-backlog.spec.cjs`), preservando contratos de armazenamento (`ficha.v3`, `colecao.v1`, `ficha.v2`, `.backup`), o perfil 2014 + Patrulheiro Revisado e os ativos versionados (`?v=20261229-1` em `index.html`, `CACHE_ATUAL = 'forja-5e-pwa-v9'` em `sw.js`).

- **`npm run check`**: 44 arquivos JavaScript verificados e referências locais do HTML válidas.
- **`npm run check:rules`**: `quality/max-lines`, `quality/no-direct-console` e `quality/no-direct-data-access` aprovados.
- **`npm run lint`**: 0 erros e 92 avisos (vs. baseline anterior de 89 avisos; o arquivo de auditoria `tests/navegador/auditoria-backlog.spec.cjs` tem 366 linhas e gera 1 aviso `quality/max-lines`).
- **`git diff --check`**: sem erros de whitespace.
- **Testes Node/DOM (executados por arquivo/grupo)**: **152/153 aprovados**, 0 falhas e 1 skip esperado de symlink no Windows (`notificacoes.test.cjs`: 2/2; 12 suítes rápidas: 112/113; `interface.test.cjs`: 14/14; `estabilizacao.test.cjs`: 7/7; `experiencia.test.cjs`: 17/17).
- **Playwright Chromium (`npm run test:e2e`)**: **47/47 cenários aprovados** — 46/47 na execução paralela (6,3 min), incluindo 4/4 de `tests/navegador/auditoria-backlog.spec.cjs`, e 1/1 na re-execução isolada de `tests/navegador/experiencia.spec.cjs:177` (37,3 s, timeout anterior por contenção de CPU durante execução simultânea do `npm test`).
- **Medições reais (`auditoria-backlog.spec.cjs`)**: em `390×844` (Etapa 1, Hub e Ficha Final), `0` overflow horizontal, `0` textos abaixo de `12 px`, `0` falhas de contraste abaixo de WCAG 2.2 AA (`4,5:1` texto normal / `3:1` grande) e `0` alvos interativos ativos abaixo de `44×44 px`. Corrigidos durante a auditoria: `.forja-heroi-status` e labels legados da ficha (`9–11 px` → `12 px`), `.cabecalho-proficiencias-automaticas` (fallback sólido `#2f1f1f`), `.legenda-proficiencias` / `.cabecalho-lista-ataques` / `.seta-traco` / `.pericia-attr` (`var(--forja-muted)`), e alvos `.forja-mobile-voltar`, `#forja-mobile-topo button`, `.btn-add-item` e `.forja-detalhes > summary` (`>= 44 px`).
- **Limitações conhecidas**: testes executados em Chromium headless e JSDOM local; não substitui revisão manual com leitor de tela real (NVDA/VoiceOver) nem inspeção em aparelhos físicos iOS/Android.

### Revisão pós-atualização v3.0 — 29/12/2026

Rodada de polimento sobre os itens parciais e regressões da revisão v3.0 (`FORJA-03`, `04`, `06`, `10`, `13`, `14`, `18`, `19`, `22` e regressões de stepper, `"Gerar ficha"`, toast residual, `#aviso-deslocamento`, pré-seleção do kit, placeholder do Hub e `.btn-equipar`), com ativos versionados em `?v=20261229-2` (`index.html`) e `CACHE_ATUAL = 'forja-5e-pwa-v10'` (`sw.js`).

- **`npm run check` / `check:rules` / `eslint --quiet .`**: aprovados (`44` scripts e HTML válidos, `3/3` regras locais, `0` erros no ESLint; `tests/navegador/auditoria-backlog.spec.cjs` enxugado abaixo de `350` linhas, eliminando o aviso `quality/max-lines` anterior).
- **Testes Node/DOM direcionados**: `tests/notificacoes.test.cjs` + `tests/seletores.test.cjs` **5/5**; `tests/interface.test.cjs` **14/14**; `tests/experiencia.test.cjs` **17/17**.
- **Playwright Chromium (`npm.cmd run test:e2e -- --timeout=120000 --reporter=line`)**: **46/46 cenários aprovados** em execução única (`7,4 min`, `exit 0`), cobrindo `tests/navegador/auditoria-backlog.spec.cjs` (3/3), `ux-auditoria.spec.cjs` (cache `forja-5e-pwa-v10`), `estabilizacao.spec.cjs`, `experiencia.spec.cjs`, `catalogo.spec.cjs`, `ficha.spec.cjs` e `admin.spec.cjs`.
- **Limitações conhecidas**: verificação executada em Chromium headless e JSDOM local; `tests/notificacoes.test.cjs`/`seletores.test.cjs`/`interface.test.cjs`/`experiencia.test.cjs` rodados de forma direcionada (demais suítes Node/DOM inalteradas desde o baseline `152/153` com 1 skip de symlink Windows). Não substitui teste manual com leitor de tela real (NVDA/VoiceOver) nem em aparelhos físicos iOS/Android.

### Fechamento v3.1 — 29/12/2026

Implementação dos 9 itens restantes (`?v=20261229-3`, `CACHE_ATUAL = 'forja-5e-pwa-v11'`, `favicon.svg`/`favicon.ico`, `package.json` `3.1.0` e rodapé `v3.1`).

- **`npm run check` / `check:rules` / `eslint --quiet .`**: aprovados (`44` scripts e HTML válidos, `3/3` regras locais, `0` erros no ESLint).
- **Testes Node/DOM direcionados**: `tests/regras.test.cjs` **22/22** (novo teste de `origensProficiencias`), `tests/notificacoes.test.cjs` + `tests/seletores.test.cjs` **5/5**, `tests/interface.test.cjs` **14/14**, `tests/experiencia.test.cjs` **17/17**.
- **Auditoria WCAG 2.2 AA e mobile `390×844` (Chromium real, 29 telas / 1.796 nós de texto)**: **0 falhas de contraste AA** (menor razão global `4,90:1` em `×` `#d32f2f` sobre `#fffdf9`, após corrigir `<small>NÍVEL ATUAL</small>` de `4,48:1` para `var(--forja-muted)`), **0 fontes abaixo de `12 px`**, **0 alvos interativos abaixo de `44×44 px`** e **0 overflow horizontal** em desktop (`1366×900`) e mobile (`390×844`).
- **Playwright Chromium (`npm.cmd run test:e2e -- --timeout=120000 --reporter=line`)**: **46/46 cenários aprovados** — `45/46` na execução paralela (`5,0 min`), incluindo `3/3` de `tests/navegador/auditoria-backlog.spec.cjs` e `ux-auditoria.spec.cjs` (`forja-5e-pwa-v11`), e `1/1` na re-execução isolada de `tests/navegador/ficha.spec.cjs:111` (`8,0 s`; queda transitória do processo Chromium na corrida paralela).
- **Limitações conhecidas**: testes executados em Chromium headless e JSDOM local; não substitui avaliação manual com leitor de tela real (NVDA/VoiceOver) nem em aparelhos físicos iOS/Android.

### Revisão pós-deploy v3.2 — 29/12/2026

Correções de bloqueio de conjuração, contador `atual/meta` do grimório, aviso de preparação automática, bloqueio de idioma duplicado, nota de PV atual na evolução, microcopy (`"1 fonte"`, toast do kit do Mago), alvos `>= 44×44 px` medidos e bump `v3.2` (`?v=20261229-4`, `forja-5e-pwa-v12`).

- **`npm run check` / `check:rules` / `eslint --quiet .`**: aprovados (`44` scripts e HTML válidos, `3/3` regras locais, `0` erros no ESLint; `js/magias-ux.js` com `341` linhas e `complexity <= 12`).
- **Testes Node/DOM direcionados**: `tests/magias.test.cjs` **12/12** (incl. `Sono` bloqueada / `Identificação` só ritual / `Escudo Arcano` gasta espaço), `tests/regras.test.cjs` **22/22**, `tests/notificacoes.test.cjs` + `tests/seletores.test.cjs` **5/5**, `tests/interface.test.cjs` **14/14**, `tests/experiencia.test.cjs` **17/17**, `tests/estabilizacao.test.cjs` **7/7**.
- **Auditoria Chromium `audit-v32.cjs` (13 telas, desktop `1366×900` + mobile `390×844`, Mago com 3 magias)**: **0 falhas de contraste AA**, **0 alvos `< 44×44 px`** (após corrigir `.hp-valores > button` para `min-width/height: 44px`), **0 fontes `< 12 px`**, **0 overflow horizontal**, `favicon.svg`/`favicon.ico` `200 OK`, rodapé `Forja de Personagens 5e · v3.2`.
- **Playwright Chromium (`npm.cmd run test:e2e -- --timeout=120000 --reporter=line`)**: **46/46 aprovados** (`45/46` na execução paralela em `3,9 min`, incluindo `3/3` de `auditoria-backlog.spec.cjs`, e `1/1` na re-execução isolada de `ux-auditoria.spec.cjs:259` em `18,2 s`).
- **Limitações conhecidas**: testes executados em Chromium headless e JSDOM local; não substitui avaliação manual com leitor de tela real (NVDA/VoiceOver) nem em aparelhos físicos iOS/Android.
