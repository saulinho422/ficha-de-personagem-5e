const ForjaCatalogoUX = (() => {
    'use strict';

    const R = () => (typeof ForjaRegras !== 'undefined' ? ForjaRegras : globalThis.ForjaRegras);
    const A = () => (typeof ForjaAjuda !== 'undefined' ? ForjaAjuda : globalThis.ForjaAjuda);
    const B = () => (typeof bancoDnD !== 'undefined' ? bancoDnD : globalThis.bancoDnD);
    const OP = () => (typeof ForjaOpcoes !== 'undefined' ? ForjaOpcoes : globalThis.ForjaOpcoes) || {};
    const TR = () => (typeof ForjaTransicoes !== 'undefined' ? ForjaTransicoes : globalThis.ForjaTransicoes);
    const NOMES = { forca: 'Força', destreza: 'Destreza', constituicao: 'Constituição', inteligencia: 'Inteligência', sabedoria: 'Sabedoria', carisma: 'Carisma', for: 'FOR', des: 'DES', con: 'CON', int: 'INT', sab: 'SAB', car: 'CAR' };

    function el(tag, attrs = {}, ...filhos) {
        const n = document.createElement(tag);
        for (const [k, v] of Object.entries(attrs)) {
            if (k === 'class') n.className = v;
            else if (k === 'hidden' || k === 'disabled') n[k] = !!v;
            else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
            else n.setAttribute(k, String(v));
        }
        for (const f of filhos.flat(Infinity)) {
            if (f !== null && f !== undefined) n.append(typeof f === 'string' ? document.createTextNode(f) : f);
        }
        return n;
    }

    function quadroArte(categoria, nome, subtitulo, quadroFn) {
        const url = OP().imagensOrigem?.[categoria]?.[nome] || '';
        if (url && typeof quadroFn === 'function') return quadroFn(categoria, nome, subtitulo);
        const letra = (nome || '✦').trim().slice(0, 1).toUpperCase();
        const wrap = el('div', { class: 'forja-origem-card-midia forja-origem-emblema-fundo' },
            el('div', { class: 'forja-origem-card-placeholder', 'aria-hidden': 'true' },
                el('span', { class: 'forja-origem-emblema-sigla' }, letra)));
        if (subtitulo) wrap.append(el('span', { class: 'forja-origem-card-tag' }, subtitulo));
        return wrap;
    }

    function formatarBonusRaca(nome, dado) {
        if (nome === 'Humano') return ['+1 em todos os atributos', 'Permite Humano Variante (+1 em 2 + Talento)'];
        if (nome === 'Humano Variante') return ['+1 em 2 atributos à escolha', '1 Perícia', '1 Talento (1º nível)'];
        const res = Object.entries(dado?.bonusAtributos || {}).map(([k, v]) => '+' + v + ' ' + (NOMES[k] || k));
        if (nome === 'Meio-Elfo') res.push('+1 em outros 2 atributos');
        return res;
    }

    function pillsRaca(nome, dado) {
        const pills = el('div', { class: 'forja-origem-pills' },
            ...formatarBonusRaca(nome, dado).map(b => el('span', { class: 'forja-origem-pill destaque' }, b)));
        if (dado.deslocamento) pills.append(el('span', { class: 'forja-origem-pill' }, 'Desloc. ' + R().formatarNumero(dado.deslocamento, 1) + ' m'));
        if (dado.idiomas?.length) pills.append(el('span', { class: 'forja-origem-pill' }, 'Idiomas: ' + dado.idiomas.join(', ')));
        return pills;
    }

    function detalhesRaca(dado) {
        const tracos = (dado.caracteristicas || []).map(t =>
            el('div', { class: 'forja-origem-traco-item' }, el('strong', {}, t), el('span', {}, dado.descricoesCaracteristicas?.[t] || '')));
        if (!tracos.length) return null;
        return el('details', { class: 'forja-detalhes forja-catalogo-detalhes' },
            el('summary', {}, 'Ver ' + tracos.length + (tracos.length === 1 ? ' traço racial' : ' traços raciais')),
            el('div', { class: 'forja-origem-tracos-lista' }, ...tracos));
    }

    function btnComparar({ ativo, rotulo, onClick }) {
        return el('button', {
            type: 'button',
            class: 'btn-secundario forja-btn-comparar forja-btn-comparar-sutil' + (ativo ? ' ativo' : ''),
            'aria-pressed': String(ativo),
            onclick: onClick,
        }, rotulo);
    }

    function cliqueCard(e, fn) {
        if (!e.target?.closest?.('button, details, summary, a, input, select')) fn();
    }

    function cardRaca({ nome, dado, atual, ehSubraca, comparando, onComparar, onSelecionar, quadroFn }) {
        const desc = ehSubraca ? (OP().descricoesSubracas?.[nome] || dado.descricao) : dado.descricao;
        const selecionado = atual === nome;
        const btnComp = ehSubraca ? null : btnComparar({ ativo: comparando, rotulo: comparando ? '✓ Comparando' : 'Comparar', onClick: () => onComparar(nome) });
        const btnTxt = selecionado ? '✓ Selecionado' : 'Escolher';

        return el('article', { class: 'forja-origem-catalogo-card clicavel' + (selecionado ? ' selecionado' : ''), 'data-opcao': nome, title: 'Clique para escolher ' + nome, onclick: e => cliqueCard(e, () => onSelecionar(nome)) },
            quadroArte(ehSubraca ? 'subracas' : 'racas', nome, '', quadroFn),
            el('div', { class: 'forja-origem-card-corpo' },
                el('h3', {}, nome),
                el('p', { class: 'forja-origem-card-desc' }, desc || ''),
                pillsRaca(nome, dado),
                detalhesRaca(dado),
                el('div', { class: 'forja-catalogo-card-acoes' },
                    el('button', { type: 'button', class: 'btn-secundario forja-origem-card-btn' + (selecionado ? ' selecionado' : ''), role: 'option', 'aria-label': nome, 'aria-selected': String(selecionado), onclick: () => onSelecionar(nome) }, btnTxt),
                    btnComp)));
    }

    function detalhesClasse(guia, dado) {
        const salvas = (dado.proficienciasSalvaguarda || []).map(s => NOMES[s] || s).join(' e ') || 'Conforme classe';
        return el('details', { class: 'forja-detalhes forja-catalogo-detalhes' },
            el('summary', {}, 'Mais detalhes da classe'),
            el('p', { class: 'forja-nota' }, 'Estilo de jogo: ' + guia.estilo),
            el('p', { class: 'forja-nota' }, 'Salvaguardas: ' + salvas),
            el('p', { class: 'forja-nota' }, 'Orientação editorial de complexidade: ' + guia.complexidade + ' (não restringe regras).'));
    }

    function cardClasse({ nome, dado, atual, comparando, onComparar, onSelecionar, quadroFn }) {
        const guia = A()?.guiaClasse(nome) || { papel: 'Classe', complexidade: 'Média', estilo: '', atributos: [] };
        const selecionado = atual === nome;
        const desc = OP().descricoesClasses?.[nome] || guia.estilo;
        const attrsTxt = guia.atributos.slice(0, 2).join(', ') || 'Livre';
        const btnEsc = selecionado ? '✓ Selecionado' : 'Escolher';

        return el('article', { class: 'forja-origem-catalogo-card clicavel' + (selecionado ? ' selecionado' : ''), 'data-opcao': nome, title: 'Clique para escolher ' + nome, onclick: e => cliqueCard(e, () => onSelecionar(nome)) },
            quadroArte('classes', nome, 'd' + dado.dadoVida, quadroFn),
            el('div', { class: 'forja-origem-card-corpo' },
                el('div', { class: 'forja-origem-pills' },
                    el('span', { class: 'forja-origem-pill destaque' }, guia.papel),
                    el('span', { class: 'forja-origem-pill' }, 'Complexidade: ' + guia.complexidade)),
                el('h3', {}, nome),
                el('p', { class: 'forja-origem-card-desc' }, desc),
                el('div', { class: 'forja-classe-metricas' },
                    el('div', { class: 'forja-classe-metrica' }, el('small', {}, 'Dado de Vida'), el('strong', {}, 'd' + dado.dadoVida)),
                    el('div', { class: 'forja-classe-metrica' }, el('small', {}, 'Atributos recomendados'), el('strong', {}, attrsTxt))),
                detalhesClasse(guia, dado),
                el('div', { class: 'forja-catalogo-card-acoes' },
                    el('button', { type: 'button', class: 'btn-secundario forja-origem-card-btn' + (selecionado ? ' selecionado' : ''), role: 'option', 'aria-label': nome, 'aria-selected': String(selecionado), onclick: () => onSelecionar(nome) }, btnEsc),
                    btnComparar({ ativo: comparando, rotulo: comparando ? '✓ Comparando' : 'Comparar', onClick: () => onComparar(nome) }))));
    }

    function cardSubclasse({ nome, classeAtual, atual, onSelecionar, quadroFn }) {
        const nv = R().nivelSubclasse(classeAtual);
        const desc = OP().descricoesSubclasses?.[nome] || ('Especialização de ' + classeAtual + '.');
        return el('article', { class: 'forja-origem-catalogo-card clicavel' + (atual === nome ? ' selecionado' : ''), 'data-opcao': nome, title: 'Clique para escolher ' + nome, onclick: e => cliqueCard(e, () => onSelecionar(nome)) },
            quadroArte('subclasses', nome, classeAtual + ' · Nv ' + nv, quadroFn),
            el('div', { class: 'forja-origem-card-corpo' },
                el('h3', {}, nome),
                el('p', { class: 'forja-origem-card-desc' }, desc),
                el('button', { type: 'button', class: 'btn-secundario forja-origem-card-btn' + (atual === nome ? ' selecionado' : ''), role: 'option', 'aria-label': nome, 'aria-selected': String(atual === nome), onclick: () => onSelecionar(nome) }, atual === nome ? '✓ Selecionado' : 'Escolher')));
    }

    function tabelaComparacao(tipo, selecionados, banco) {
        if (selecionados.length < 2) return null;
        const linhas = tipo === 'classe'
            ? [
                ['Dado de Vida', n => 'd' + banco.classes[n].dadoVida],
                ['Atributos recomendados', n => A()?.guiaClasse(n).atributos.join(', ') || '—'],
                ['Salvaguardas', n => (banco.classes[n].proficienciasSalvaguarda || []).map(s => NOMES[s] || s).join(', ')],
                ['Complexidade (editorial)', n => A()?.guiaClasse(n).complexidade || '—'],
                ['Estilo de jogo', n => A()?.guiaClasse(n).estilo || '—'],
            ]
            : [
                ['Bônus de atributo', n => formatarBonusRaca(n, banco.racas[n]).join('; ')],
                ['Deslocamento', n => R().formatarNumero(banco.racas[n].deslocamento || 9, 1) + ' m'],
                ['Traços raciais', n => (banco.racas[n].caracteristicas || []).join(', ') || '—'],
                ['Sub-raças', n => Object.keys(banco.racas[n].subracas || {}).length || 'Nenhuma'],
            ];
        return el('section', { class: 'forja-comparacao-tabela', 'aria-label': 'Comparação lado a lado' },
            el('h4', {}, 'Comparação (' + selecionados.length + ' opções)'),
            el('div', { class: 'forja-tabela-scroll' },
                el('table', {},
                    el('thead', {}, el('tr', {}, el('th', {}, 'Critério'), ...selecionados.map(n => el('th', {}, n)))),
                    el('tbody', {}, ...linhas.map(([rotulo, fn]) => el('tr', {}, el('th', { scope: 'row' }, rotulo), ...selecionados.map(n => el('td', {}, String(fn(n))))))))));
    }

    function criarBarraFiltros(tipo, onFiltrar) {
        const barra = el('div', { class: 'forja-catalogo-filtros-extra' });
        const opcoes = tipo === 'classe'
            ? [['todos', 'Todas'], ['Baixa', 'Complexidade: Baixa'], ['Média', 'Complexidade: Média'], ['Alta', 'Complexidade: Alta']]
            : tipo === 'raca'
                ? [['todos', 'Todas'], ['forca', '+FOR'], ['destreza', '+DES'], ['constituicao', '+CON'], ['inteligencia', '+INT'], ['sabedoria', '+SAB'], ['carisma', '+CAR']]
                : [];
        for (const [val, txt] of opcoes) {
            barra.append(el('button', {
                type: 'button',
                class: 'btn-secundario forja-hub-filtro-btn' + (val === 'todos' ? ' ativo' : ''),
                onclick: e => {
                    barra.querySelectorAll('button').forEach(b => b.classList.toggle('ativo', b === e.currentTarget));
                    onFiltrar(val);
                },
            }, txt));
        }
        return barra;
    }

    function coletarEntradas({ tipo, banco, racaBase, classeAtual, filtroSec }) {
        if (tipo === 'raca') return Object.entries(banco.racas).filter(([n, d]) => n !== 'Humano Variante' && (filtroSec === 'todos' || d.bonusAtributos?.[filtroSec] || n === 'Humano'));
        if (tipo === 'classe') return Object.entries(banco.classes).filter(([n]) => filtroSec === 'todos' || A()?.guiaClasse(n).complexidade === filtroSec);
        if (tipo === 'subraca') return Object.entries(banco.racas[racaBase]?.subracas || {});
        return (banco.classes[classeAtual]?.subclasses || []).map(n => [n, {}]);
    }

    function textoBuscaItem(nome, dado) {
        const op = OP();
        return R().normalizar([
            nome, dado.descricao, ...(dado.caracteristicas || []),
            op.descricoesClasses?.[nome], op.descricoesSubracas?.[nome], op.descricoesSubclasses?.[nome],
        ].filter(Boolean).join(' '));
    }

    function criarCardCatalogo({ tipo, nome, dado, atual, classeAtual, comparados, alternarComp, onSelecionar, quadroFn }) {
        if (tipo === 'classe') return cardClasse({ nome, dado, atual, comparando: comparados.includes(nome), onComparar: alternarComp, onSelecionar, quadroFn });
        if (tipo === 'subclasse') return cardSubclasse({ nome, classeAtual, atual, onSelecionar, quadroFn });
        return cardRaca({ nome, dado, atual, ehSubraca: tipo === 'subraca', comparando: comparados.includes(nome), onComparar: alternarComp, onSelecionar, quadroFn });
    }

    function construirModalCatalogo({ tipo, atual, racaBase, classeAtual, onSelecionar, onToast, quadroFn }) {
        const banco = B();
        const wrap = el('div', { class: 'forja-catalogo-origem-modal' });
        const busca = el('input', { type: 'search', class: 'forja-seletor-busca', 'aria-label': 'Buscar opções', placeholder: 'Pesquisar por nome, traço ou estilo…' });
        let filtroSec = 'todos';
        const comparados = [];

        const painelComp = el('div', { class: 'forja-comparacao-wrap', hidden: true });
        const contagem = el('p', { class: 'forja-nota', role: 'status' });
        const grade = el('div', { class: 'forja-catalogo-origem-grade', role: 'listbox', 'aria-label': 'Opções disponíveis' });

        const render = () => {
            grade.replaceChildren();
            const termo = R().normalizar(busca.value);
            const entries = coletarEntradas({ tipo, banco, racaBase, classeAtual, filtroSec });
            const alternarComp = nome => {
                const i = comparados.indexOf(nome);
                if (i >= 0) comparados.splice(i, 1);
                else if (comparados.length < 3) comparados.push(nome);
                else onToast?.('Selecione até 3 opções para comparar.');
                render();
            };

            for (const [nome, dado] of entries) {
                if (termo && !textoBuscaItem(nome, dado).includes(termo)) continue;
                grade.append(criarCardCatalogo({ tipo, nome, dado, atual, classeAtual, comparados, alternarComp, onSelecionar, quadroFn }));
            }

            const total = grade.children.length;
            contagem.textContent = total + (total === 1 ? ' opção exibida' : ' opções exibidas') + (comparados.length === 1 ? ' · Escolha mais 1 para comparar' : '');
            const tabela = tabelaComparacao(tipo, comparados, banco);
            painelComp.hidden = !tabela;
            painelComp.replaceChildren(...(tabela ? [tabela, el('button', { type: 'button', class: 'btn-secundario', onclick: () => { comparados.length = 0; render(); } }, 'Limpar comparação')] : []));
            if (!total) grade.append(el('p', { class: 'forja-nota' }, 'Nenhuma opção encontrada para a pesquisa ou filtro atual.'));
            TR()?.staggerCards?.(grade);
        };

        const barraFiltros = criarBarraFiltros(tipo, val => { filtroSec = val; render(); });
        busca.addEventListener('input', render);
        const barraSticky = el('div', { class: 'forja-catalogo-barra-sticky' }, busca);
        if (barraFiltros.children.length) barraSticky.append(barraFiltros);
        wrap.append(barraSticky);
        if (tipo === 'subraca') {
            wrap.append(el('div', { class: 'forja-catalogo-subraca-topo' },
                el('span', { class: 'forja-nota' }, 'A sub-raça é opcional. Você pode escolher uma linhagem abaixo ou seguir apenas com a raça base.'),
                el('button', { type: 'button', class: 'btn-secundario', onclick: () => onSelecionar('') }, 'Manter sem sub-raça')));
        }
        wrap.append(contagem, painelComp, grade);
        return { wrap, busca, render };
    }

    function impactosRaca(ctx, e, tracos, novoValor) {
        const res = [];
        if (ctx.subraca) res.push('Sub-raça atual (' + ctx.subraca + ')');
        if ((e.atributosRaciais || []).length || (e.periciasRaciais || []).length) res.push('Bônus e perícias raciais escolhidas');
        if (tracos.some(t => t.progressaoRaca) && novoValor !== ctx.raca) res.push('Talento de Humano Variante');
        return res;
    }

    function impactosClasse(ctx, detalhes, periciasSelecionadas) {
        const res = [];
        if (ctx.subclasse) res.push('Subclasse atual (' + ctx.subclasse + ')');
        if (periciasSelecionadas.length) res.push(periciasSelecionadas.length + ' perícia(s) selecionada(s) da classe');
        if (detalhes?.kitAplicado?.classe === ctx.classe) res.push('Kit inicial / riqueza aplicada');
        if ((detalhes?.magias?.selecoes || []).some(m => m.fonte === 'classe:' + ctx.classe)) res.push('Magias escolhidas da classe ' + ctx.classe);
        return res;
    }

    function impactosNivel(ctx, detalhes, novoValor) {
        const res = [];
        if (ctx.subclasse && Number(novoValor) < R().nivelSubclasse(ctx.classe)) res.push('Subclasse atual (' + ctx.subclasse + ') exigirá nível maior');
        if ((detalhes?.magias?.selecoes || []).length) res.push('Magias de círculos acima do novo nível');
        return res;
    }

    function impactosAntecedente(ctx, detalhes, e) {
        const res = [];
        if ((e.substituicoesAntecedente || []).length) res.push('Substituições de perícias duplicadas do antecedente');
        if (detalhes?.kitAplicado?.antecedente === ctx.antecedente) res.push('Equipamentos do antecedente no kit inicial');
        return res;
    }

    function impactosMudanca({ contexto, detalhes, periciasSelecionadas, tracos, campo, novoValor }) {
        const e = detalhes?.escolhas || {};
        const mudancas = {
            raca: () => contexto.raca && contexto.raca !== novoValor ? impactosRaca(contexto, e, tracos, novoValor) : [],
            classe: () => contexto.classe && contexto.classe !== novoValor ? impactosClasse(contexto, detalhes, periciasSelecionadas) : [],
            nivel: () => Number(novoValor) < contexto.nivel ? impactosNivel(contexto, detalhes, novoValor) : [],
            antecedente: () => contexto.antecedente && contexto.antecedente !== novoValor ? impactosAntecedente(contexto, detalhes, e) : [],
        };
        return mudancas[campo] ? mudancas[campo]() : [];
    }

    function confirmarImpactoSelect({ elSelect, campo, contexto, detalhes, periciasSelecionadas, tracos, onConfirmar, onAbrirDialogo, onFecharDialogo }) {
        const anterior = elSelect.dataset.anterior ?? String(contexto[campo] ?? '');
        const novoValor = elSelect.value;
        if (novoValor === anterior) return false;
        const impactos = impactosMudanca({ contexto, detalhes, periciasSelecionadas, tracos, campo, novoValor });
        if (!impactos.length) {
            elSelect.dataset.anterior = novoValor;
            return false;
        }
        const rotulo = campo === 'nivel' ? 'nível' : 'antecedente';
        const corpo = el('div', { class: 'forja-confirmacao' },
            el('p', { class: 'forja-dialogo-descricao' }, 'Esta alteração pode afetar as seguintes escolhas já registradas:'),
            el('ul', { class: 'forja-lista-impactos' }, ...impactos.map(i => el('li', {}, i))),
            el('div', { class: 'forja-dialogo-acoes' },
                el('button', {
                    type: 'button',
                    class: 'btn-secundario',
                    onclick: () => { elSelect.value = anterior; onFecharDialogo(); onConfirmar(true); },
                }, 'Cancelar'),
                el('button', {
                    type: 'button',
                    class: 'btn-secundario forja-acao-principal',
                    onclick: () => { elSelect.dataset.anterior = novoValor; onFecharDialogo(); onConfirmar(false); },
                }, 'Confirmar alteração')
            ));
        onAbrirDialogo('Alterar ' + rotulo + '?', corpo, 'confirmacao');
        return true;
    }

    return Object.freeze({ construirModalCatalogo, impactosMudanca, confirmarImpactoSelect });
})();
