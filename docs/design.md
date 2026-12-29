# Design existente

Este documento registra a estrutura visual da aplicação. O CSS base está em
`style.css`; `app-shell.css` aplica os tokens, a hierarquia e a navegação de
celular. A revisão de 21/10/2026 usa as orientações de layout e interface
operacional da [Impeccable](https://github.com/pbakaus/impeccable), preservando
papel, vinho, dados, fluxos e o perfil de regras existente.

## Linguagem visual

Papel claro, vinho e detalhes dourados associam a ficha ao tema de fantasia. Cinzel com fallback serifado aparece em títulos; Roboto com fallback sem serifa compõe o texto base. A disponibilidade das fontes deve ser considerada ao conferir a renderização.

Tokens definidos em `:root` de `app-shell.css`:

| Token | Valor | Papel atual |
| --- | --- | --- |
| `--forja-vinho` | `#7f1d2d` | Marca, bordas e estados selecionados |
| `--forja-vinho-escuro` | `#4f101d` | Títulos e superfícies de navegação |
| `--forja-vinho-claro` | `#a73d4e` | Gradientes e foco de campos |
| `--forja-ouro` | `#c7943e` | Acentos decorativos |
| `--forja-tinta` | `#241f1d` | Texto principal |
| `--forja-muted` | `#554b44` | Texto secundário e placeholders (ajustado para contraste AA) |
| `--forja-papel` | `#fffdf9` | Cartões |
| `--forja-fundo` | `#f4efe8` | Fundo |
| `--forja-linha` | `#e5dbcf` | Separadores e bordas |
| `--forja-sombra` | `0 8px 24px rgba(62, 36, 28, .06)` | Elevação discreta |
| `--forja-raio` | `12px` | Arredondamento compartilhado |
| `--forja-espaco-campo` / `grupo` / `secao` | `8px` / `16px` / `32px` | Escala de espaçamento |
| `--forja-largura` | `1320px` | Limite da ficha e barra desktop |

Há valores específicos fora dos tokens: cartões, diálogos, campos e navegação usam raios e espaçamentos próprios. A tabela descreve o contrato atual, sem pressupor que todo estilo já esteja centralizado.

## Estrutura responsiva

| Largura | Composição da ficha |
| --- | --- |
| Acima de 1100px | Painel com máximo de 1320px e grade principal de três colunas. |
| De 761px até 1100px | Grade de duas colunas; a coluna direita ocupa a linha seguinte em duas colunas. |
| Até 760px | Fluxo vertical: coluna do meio, esquerda e direita; cabeçalho fixo ao rolar e navegação inferior. |

No desktop, a ficha organiza o conteúdo em cinco abas (`Status Principais`, `Modo Sessão`, `Inventário`, `Magias` e `Histórico e Traços`), com indicadores de status de salvamento (`ForjaPersistencia`) e suporte a aviso de conflito entre abas. No celular, `Combate`, `Ficha`, `Magias`, `Inventário` e `História` formam a navegação inferior, enquanto o topo móvel exibe o botão `‹ Voltar aos personagens` (evitando duplicação de `Heróis` na barra inferior) e o indicador de salvamento. A barra desktop e as abas ficam ocultas; o hub tem apresentação própria e não exibe essas barras. `safe-area-inset-*` reserva espaço para as áreas seguras do dispositivo. Diálogos aparecem junto à borda inferior e os atalhos de PV/combate permanecem acessíveis sem exigir atalhos ocultos.

O hub reúne busca normalizada por nome, raça e classe, filtros de situação (`Todos`, `Concluídos`, `Rascunhos`), ordenação (`Última utilização`, `Nome`, `Maior nível`), selo no último personagem utilizado, indicação visual da etapa em rascunhos (`Etapa X de 9`) com retomada direta em `abrirFicha()` e menu secundário `Ações ▾` (duplicar, renomear, exportar e enviar para a lixeira). A criação inicia diretamente sem confirmação redundante, preservando rascunhos e etapa atual automaticamente; a impressão oferece diálogo com seleção das três páginas (Principal, História e Magias) e regras A4 em [COBERTURA.md](COBERTURA.md).

## Hierarquia e criação guiada

A criação tem largura máxima de 1100px. Acima de 900px, as nove etapas ficam
em uma coluna lateral e a tarefa atual ocupa a área principal. Nas larguras
menores, a sequência vira uma faixa horizontal rolável; ao avançar, a etapa
atual recebe `aria-current="step"` e permanece visível nessa faixa. Etapas
anteriores mantêm o estado visual de progresso.

A barra desktop e as abas usam separadores, sem superfícies elevadas repetidas.
Acentos vinho distinguem ações, seleção e PV; atributos e combate usam
superfícies neutras. Traços ficam em uma lista com separadores. História,
magias, inventário e diálogos compartilham campos, foco e espaçamento.
Títulos temáticos mantêm Cinzel; controles e valores de consulta usam Roboto.

O seletor de situação da percepção fica oculto; o valor salvo é conservado.
No hub móvel, ações ficam abaixo dos dados, com alvos de pelo menos 44px e
quebra de nomes longos. A lixeira fica no cabeçalho. Novo personagem e backup
explicam a ação antes de confirmar.

Seletores abrem uma lista pesquisável em diálogo, com teclado e retorno do
foco; o catálogo de raças, classes e subclasses exibe cards padronizados com
complexidade editorial, filtros e comparação lado a lado (até 3 opções), com
confirmação explícita antes de limpar escolhas dependentes. PV têm edição
em linha na ficha e controles operacionais diretos no **Modo Sessão** (presets
`−10` a `+10`, dano tipado com resistência/imunidade/vulnerabilidade, PV
temporários, testes contra a morte destacados a 0 PV, economia de turno,
descansos com prévia e histórico com desfazer seguro). O **Inventário** integra
empunhadura de armas com configuração de ataques, compra com cálculo
quantidade × valor total e recebimento gratuito de tesouros; **Magias** usa
catálogo paginado progressivamente (40 itens iniciais sem corte silencioso),
filtros combinados e restrições explícitas por classe; e o modal de evolução
exibe prévia comparativa antes/depois descartando provisórios em `Escape`.
História agrupa aparência e retrato, personalidade, narrativa e aliados com
símbolo da organização.

As transições usam animações locais de 200 ms, canceláveis, com respeito a
`prefers-reduced-motion`. O usuário escolheu essa abordagem após avaliar o
Swup: não há navegação HTML, recarga ou substituição dos controles. O slide
fica contido na superfície da ficha, criação ou hub, sem gerar rolagem lateral.

## Acessibilidade: evidência e verificação

Implementado no código:

- Abas com `tablist`, `tab`, `tabpanel`, seleção e navegação por setas, Home e End.
- Diálogo nativo com título associado e restauração do foco; modais existentes recebem semântica de diálogo e foco inicial.
- Nomes acessíveis em navegação e vários botões de ícone; estados `aria-pressed` em marcadores de morte e equipamento.
- Mensagens com região de status e `aria-live="polite"`; alerta de salvamento com `role="alert"`.
- Foco visual em campos, estados desabilitados e redução de animações conforme `prefers-reduced-motion`.
- Controles móveis com alturas explícitas, variando conforme o componente; isso não garante um tamanho mínimo único para toda a aplicação.

Critérios que exigem verificação, sem alegação de conformidade integral: percorrer todos os fluxos por teclado, conferir nomes dos campos e leitura por leitor de tela, medir contraste das combinações efetivamente renderizadas, ampliar texto/zoom e conferir sobreposição das barras móveis. A presença de ARIA ou CSS não substitui esses testes.

A referência inicial inclui cenários de teclado, foco, abas, diálogos e navegação móvel; a execução e seus limites pertencem à [documentação de qualidade](quality.md). Alterações visuais devem ser conferidas nos dois pontos de quebra, no desktop e na impressão.

## Revisão do backlog UI/UX — 29/12/2026 (FORJA-01 a FORJA-26)

Principais contratos visuais e de interação consolidados sem quebrar a identidade papel/vinho/dourado nem os formatos de persistência (`ficha.v3`, `colecao.v1`, `ficha.v2`):

- **Tokens e superfícies**: adicionado `--forja-ouro-texto: #7a520c` (contraste AA >= 4,5:1 para texto pequeno), `--forja-papel-claro`, `--forja-superficie-suave: #f7f1e8`, `--forja-raio-input: 8px` e `--forja-espaco-md: 24px`. Fundo creme liso uniforme (`--forja-fundo`) nas telas de criação e ficha, com barra de ações sticky (`.acoes-etapa`) no rodapé do assistente no desktop.
- **Um botão primário por tela**: `"Novo personagem"` é o único primário sólido no Hub; `Importar ficha`, `Exportar coleção (Backup)` e `Lixeira` ficam agrupados na barra utilitária discreta (`.forja-hub-utilitarios`). No assistente, `Exportar JSON` e `Imprimir / PDF` permanecem desabilitados até a ficha existir (com explicação em tooltip), e `Editar criação` fica oculto enquanto o usuário já está criando.
- **Confiança e estado**: kit inicial aplica armadura/escudo e gera ataques das armas automaticamente ao confirmar na Etapa 7 e ao gerar a ficha (`FORJA-01`); Etapa 7 permanece vazia até clicar em `"Usar kit inicial"` e sincroniza alterações seguintes sem pendência fantasma (`FORJA-02`); toasts fecham ao corrigir campo ou trocar de etapa e expiram em 5,5 s (`FORJA-03`).
- **Decisão mais fácil e fluxo**: cards compactos (176–240 px no desktop) com ícones SVG distintos e benefícios-chave na Etapa 2 (`FORJA-05`); catálogos com card inteiro clicável, sem badges redundantes, micro-rótulos (`Desloc.`, `Idiomas:`) e pluralização correta (`FORJA-06`); descrições inline nos 9 alinhamentos, perícias/ferramentas visíveis antes de escolher o antecedente e 4 rádios inline explicando métodos de atributo (`FORJA-07`); Etapa 8 (Magias) pulada automaticamente para não-conjuradores (`FORJA-08`); rotas por hash (`#/herois`, `#/criacao/etapa-X`, `#/personagem/:id/ficha`) restaurando posição no F5 (`FORJA-09`).
- **Acabamento e acessibilidade**: stepper clicável de `<button>` com estados distintos (`atual`, `concluida` com `✓`, `futura`, `nao-aplicavel`) (`FORJA-10`); seletores sem prefixo duplicado e nativos ocultos removidos da tabulação (`FORJA-11`); modificadores inline na Etapa 3 (`FORJA-12`); sigla do atributo e bônus nas perícias da Etapa 4 (`FORJA-13`); vírgula decimal pt-BR com até 1 casa (`FORJA-14`); estado vazio de retrato com CTA único (`FORJA-15`); traços com um único `<button>` e selo textual de origem sem depender só de cor (`FORJA-16`); rodapé intencional no Hub com versão, créditos e atalho de backup (`FORJA-17`); nomes próprios sem caixa alta forçada e textos >= 12 px (`FORJA-18`); alvos mínimos de 44×44 px (`FORJA-19`); foco inicial de modais fora do `×` e Humano Variante com rádios reais (`FORJA-20`).

### Revisão pós-atualização v3.0 — 29/12/2026

Refinamentos aplicados com ativos `?v=20261229-2` em `index.html` e `CACHE_ATUAL = 'forja-5e-pwa-v10'` em `sw.js`:

- **Validade no stepper e geração segura (`FORJA-10`)**: `✓` (`concluida`) exige etapa visitada **sem** pendências; etapa visitada com pendência exibe `!` âmbar (`incompleta`, clicável). Na Etapa 9, `"Gerar ficha"` fica desabilitado enquanto houver pendências, com motivo visível em `#forja-motivo-gerar`.
- **Feedback e explicação de regras (`FORJA-03`, regressões médias)**: `fecharToast()` oculta e limpa `.toast-mensagem` para remover texto antigo da árvore de acessibilidade. Na ficha, `#aviso-deslocamento` explica reduções/bônus de movimento (ex.: `Cota de malha exige Força 13 (−3 m)`). No kit inicial, `@marcial` prefere `'Espada Longa'` como pré-seleção e marca escolhas `@...` com aviso para revisar/trocar.
- **Hierarquia, catálogos e busca (`FORJA-04`, `FORJA-06`, `FORJA-22`)**: Etapa 2 mantém `"Continuar"` como único botão primário (ações de origem usam estilo secundário); `#forja-barra nav button` usa visual discreto; cards de catálogo são inteiramente clicáveis com `Comparar` sutil (`.forja-btn-comparar-sutil`); placeholder de busca do Hub ajustado para `'Buscar herói, raça ou classe'` sem truncar.
- **Tipografia, pt-BR, perícias e alvos (`FORJA-13`, `FORJA-14`, `FORJA-18`, `FORJA-19`)**: nomes próprios exibidos como digitados usando `Georgia, 'Times New Roman', serif` (em vez de `Cinzel`, que renderiza minúsculas em small caps); deslocamentos formatados com vírgula decimal (`7,5 m`); perícias na Etapa 4 mostram `(SIGLA) +X → +Y se escolher` e `(SIGLA) +Y (proficiente)`; `.btn-equipar` e demais controles interativos reforçados para `>= 44×44 px` e `>= 12 px`.

### Versão v3.1 — 29/12/2026

Fechamento dos 9 itens restantes com ativos `?v=20261229-3` (`index.html`), `CACHE_ATUAL = 'forja-5e-pwa-v11'` (`sw.js`), `package.json` `3.1.0` e rodapé `Forja de Personagens 5e · v3.1`:

- **Kit inicial**: selo `"Pré-selecionada — revise ou troque se preferir."` (`.forja-kit-preselecionado`) aplicado a **todos** os grupos com mais de 1 opção e a todos os subitens `@...`; trocar uma escolha marca `dados.revisados` e remove o selo apenas daquele grupo/subitem.
- **Proficiências com letra de origem**: `ForjaRegras.origensProficiencias()` identifica origem (`R` Raça, `A` Antecedente, `C` Classe, `T` Talento, `E` Escolhida, `M` Manual); legenda e chips exibem letra textual com borda/fundo de alto contraste, sem depender de cor.
- **Alvos ≥ 44×44 px**: reforço em `.forja-btn-comparar-sutil`, `#forja-barra nav button`, `.acao-chip-proficiencia`, `.forja-ponto-atributo button`, `.forja-morte-ponto`, `.forja-pendencias-revisao button`, `.forja-chip-ajuda`, `.menu-filtro-tracos button`, `.forja-card-menu button` e `.forja-hub-util`.
- **Revisão e stepper**: `Atributos finais` da Etapa 9 exibe valor + modificador (`16 (+3)`); botão `#forja-btn-gerar-ficha` alterna entre `"Resolver pendências"` (desabilitado) e `"Gerar ficha"`; Etapa 9 no stepper exibe `•` (`.pronta`, `"Pronto para gerar a ficha"`) antes de gerar e `✓` (`.concluida`) apenas após gerar (`detalhes.escolhas.jaGerada`).
- **Contraste AA, mobile 390 px e favicon**: `--forja-ouro-texto: #6e4909`, `.btn-gerenciar-nivel small` e `.grid-atributos-base label small` em `var(--forja-muted)` (`4,48:1` → `>= 6,5:1`), `.forja-mobile-topo small` legível (`12 px`); grades de atributos e revisão em 2 colunas em `<= 480 px`, barra `.acoes-etapa` sticky no mobile, stepper horizontal sem espremer e carteira em 3 colunas em `<= 420 px`; adicionados `favicon.svg` e `favicon.ico` (32×32) servidos localmente e cacheados no Service Worker.

### Versão v3.2 — 29/12/2026

Correções pós-deploy da v3.1 (`?v=20261229-4`, `CACHE_ATUAL = 'forja-5e-pwa-v12'`, `package.json` `3.2.0` e rodapé `Forja de Personagens 5e · v3.2`):

- **Bloqueio real de magias não preparadas (`js/magias-ux.js`, `js/interface.js`)**: magia comum não preparada exibe botão `Conjurar` desabilitado com motivo (`"Prepare esta magia para conjurar"`), e `criarDialogoConjurar()` bloqueia lançamento direto caso acionado; magia ritual não preparada (`grimorio`) exibe exclusivamente `"Conjurar como ritual (+10 min)"` sem seletor de espaço e sem gastar espaço.
- **Grimório `atual/meta` e preparação automática**: `resumoFonte()` e o catálogo exibem `Grimório X/meta` (`6 + 2×(nível−1)`) junto a `Truques` e `Preparadas`; as primeiras `f.conhecidas` magias de 1º+ círculo adicionadas são preparadas automaticamente com aviso explícito na lista e no toast.
- **Idiomas/ferramentas duplicados e PV na evolução**: `grupos()` bloqueia opções já escolhidas em outro grupo de mesmo tipo (`"Já escolhido em ..."`, ou destaca duplicatas legadas com pendência na Etapa 6); `ForjaEvolucaoUX.renderPreviaNivel()` informa que o PV atual não é restaurado ao subir de nível.
- **Microcopy e alvos `>= 44×44 px`**: Revisão pluraliza `"1 fonte"` / `"N fontes"` e `"1 magia"` / `"N magias"`; toast do kit inicial adapta a mensagem quando não há armadura/ataques; `.hp-valores > button`, `.forja-btn-comparar-sutil` e `#forja-barra nav button` reforçados com `box-sizing: border-box` e `min-width/height: 44px`.
