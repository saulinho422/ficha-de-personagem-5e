const ForjaInventarioUX = (() => {
    'use strict';

    const R = () => (typeof ForjaRegras !== 'undefined' ? ForjaRegras : globalThis.ForjaRegras);
    const F = () => (typeof ForjaCampanha !== 'undefined' ? ForjaCampanha : globalThis.ForjaCampanha);
    const B = () => (typeof bancoDnD !== 'undefined' ? bancoDnD : globalThis.bancoDnD);

    const filtros = { busca: '', tipo: 'todos', ordem: 'nome' };
    const PROPS_BOOL = new Set(['hidden', 'disabled', 'checked', 'open', 'selected']);

    function attrEl(n, k, v) {
        if (k === 'class') n.className = v;
        else if (PROPS_BOOL.has(k)) n[k] = Boolean(v);
        else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
        else n.setAttribute(k, String(v));
    }

    function el(tag, attrs = {}, ...filhos) {
        const n = document.createElement(tag);
        for (const [k, v] of Object.entries(attrs)) attrEl(n, k, v);
        for (const f of filhos.flat(Infinity)) {
            if (f !== null && f !== undefined) n.append(typeof f === 'string' ? document.createTextNode(f) : f);
        }
        return n;
    }

    function btn(txt, fn, attrs = {}) {
        return el('button', { type: 'button', class: 'btn-secundario', ...attrs, onclick: fn }, txt);
    }

    function campoSelect({ rotulo, id, valor, opcoes, onChange }) {
        const sel = el('select', { id, onchange: e => onChange(e.target.value) },
            opcoes.map(([v, t]) => el('option', { value: v, selected: String(v) === String(valor) }, t)));
        sel.value = valor ?? '';
        return el('label', { class: 'forja-campo', for: id }, el('span', {}, rotulo), sel);
    }

    function armasBancoNomes() {
        const nomes = new Set();
        const grupos = B()?.equipamentos?.armas || {};
        for (const lista of Object.values(grupos)) {
            for (const a of lista) nomes.add(R().canonico(a.nome));
        }
        return nomes;
    }

    function classificarItem(item, c, api) {
        const armadura = api.localizarArmadura(item.nome);
        const arma = item.tipoPersonalizado === 'arma' || armasBancoNomes().has(R().canonico(item.nome));
        const consumivel = R().ehConsumivel(item);
        const eq = c.equipamento || {};
        const maos = c.detalhes.equipados || {};
        const vestido = eq.armadura === item.id || eq.escudo === item.id;
        const empunhado = maos.mao1 === item.id || maos.mao2 === item.id;
        return { armadura, arma, consumivel, vestido, empunhado, emUso: vestido || empunhado };
    }

    function filtrarEOrdenar(lista, c, api) {
        const termo = R().normalizar(filtros.busca);
        const filtrada = lista.filter(item => {
            const k = classificarItem(item, c, api);
            if (filtros.tipo === 'uso' && !k.emUso) return false;
            if (filtros.tipo === 'armas' && !k.arma) return false;
            if (filtros.tipo === 'armaduras' && !k.armadura) return false;
            if (filtros.tipo === 'consumiveis' && !k.consumivel) return false;
            if (filtros.tipo === 'guardados' && k.emUso) return false;
            if (!termo) return true;
            return R().normalizar([item.nome, item.descricao, item.origemKit].filter(Boolean).join(' ')).includes(termo);
        });
        return filtrada.sort((a, b) => {
            if (filtros.ordem === 'peso') return (b.peso * b.quantidade) - (a.peso * a.quantidade);
            if (filtros.ordem === 'quantidade') return b.quantidade - a.quantidade || a.nome.localeCompare(b.nome, 'pt-BR');
            return a.nome.localeCompare(b.nome, 'pt-BR');
        });
    }

    function painelFinancas(c, api, prefixo) {
        const p = F().peso(c, B());
        const totalOuro = R().formatarNumero(F().dinheiroEmCobre(c.detalhes.moedas) / 100, 1);
        const cons = c.inventario.filter(x => R().ehConsumivel(x)).length;
        const emUso = c.inventario.filter(x => classificarItem(x, c, api).emUso).length;

        const resumo = el('div', { class: 'forja-inventario-resumo-topo forja-inv-metricas-4' },
            el('div', { class: 'forja-inv-metrica' }, el('small', {}, 'Carteira'), el('strong', {}, totalOuro + ' PO')),
            el('div', { class: 'forja-inv-metrica' }, el('small', {}, 'Carga'), el('strong', {}, R().formatarNumero(p.total, 1) + ' / ' + R().formatarNumero(p.capacidade, 1) + ' kg')),
            el('div', { class: 'forja-inv-metrica' }, el('small', {}, 'Situação'), el('strong', {}, p.faixa)),
            el('div', { class: 'forja-inv-metrica' }, el('small', {}, 'Em uso / Consumíveis'), el('strong', {}, emUso + ' / ' + cons)));

        const carteira = el('div', { class: 'forja-carteira' });
        for (const tipo of Object.keys(F().moedas)) {
            const id = prefixo + '-moeda-' + tipo;
            const inp = el('input', {
                id,
                type: 'number',
                min: '0',
                max: '1000000000',
                value: String(c.detalhes.moedas[tipo] || 0),
                oninput: e => api.definirMoedaRascunho?.(tipo, e.target.value),
                onchange: e => api.alterarMoeda(tipo, Number(e.target.value)),
            });
            carteira.append(el('label', { class: 'forja-campo', for: id }, el('span', {}, tipo.toUpperCase()), inp));
        }

        const regras = el('details', { class: 'forja-detalhes' },
            el('summary', {}, 'Conversão de moedas e regras de carga'),
            el('p', { class: 'forja-nota' }, '1 PO = 10 PP = 100 PC • 1 PE = 5 PP • 1 PL = 10 PO'),
            el('p', { class: 'forja-nota' }, 'Moedas: ' + R().formatarNumero(p.moedas, 1) + ' kg • Empurrar/arrastar/erguer: ' + R().formatarNumero(p.empurrar, 1) + ' kg.'),
            campoSelect({
                rotulo: 'Sobrecarga variante',
                id: prefixo + '-sobrecarga',
                valor: c.detalhes.opcoes.sobrecarga ? 'sim' : 'nao',
                opcoes: [['nao', 'Capacidade padrão'], ['sim', 'Variante: FOR × 2,5 / 5 kg']],
                onChange: v => api.alterarSobrecarga(v === 'sim'),
            }));

        const box = el('section', { class: 'forja-card' },
            el('h3', {}, 'Dinheiro e capacidade de carga'),
            resumo,
            carteira,
            el('div', { class: 'forja-carteira-acoes' }, btn('Despesa ou receita', api.transacao)),
            regras);
        return box;
    }

    function acoesItemCard(item, k, c, api) {
        const acoes = el('div', { class: 'forja-item-acoes' });
        if (k.arma) {
            acoes.append(btn(k.empunhado ? 'Guardar arma' : 'Empunhar arma', () => api.alternarMao(item), {
                'aria-pressed': String(k.empunhado),
                class: 'btn-secundario' + (k.empunhado ? ' forja-acao-principal' : ''),
            }));
            if (!api.ataques().some(a => a.nomeArma === item.nome)) {
                acoes.append(btn('Configurar ataque', () => api.configurarAtaque(item.nome)));
            }
        }
        if (k.armadura) {
            const tipo = k.armadura.subtipo === 'escudo' ? 'escudo' : 'armadura';
            const rot = k.vestido ? (tipo === 'escudo' ? 'Guardar' : 'Tirar') : (tipo === 'escudo' ? 'Empunhar' : 'Vestir');
            acoes.append(btn(rot + ' ' + item.nome, () => api.alternarArmadura(item.id), {
                'aria-pressed': String(k.vestido),
                class: 'btn-secundario' + (k.vestido ? ' forja-acao-principal' : ''),
            }));
        }
        acoes.append(
            btn('Usar 1', () => api.consumir(item.id)),
            btn(item.armazenado ? 'Carregar' : 'Guardar fora da carga', () => api.alternarArmazenado(item.id)),
            btn('Editar', () => api.editarItem(item.id)),
            btn('Vender', () => api.vender(item.id)),
            btn('Remover', () => api.removerItem(item.id), { class: 'btn-secundario forja-btn-perigo', 'aria-label': 'Remover ' + item.nome })
        );
        return acoes;
    }

    function montarItemRow(item, c, api) {
        const k = classificarItem(item, c, api);
        const pesoItem = R().formatarNumero(item.peso * item.quantidade, 1);
        const tags = [];
        if (c.detalhes.equipados?.mao1 === item.id) tags.push('Mão principal');
        if (c.detalhes.equipados?.mao2 === item.id) tags.push('Outra mão');
        if (k.vestido) tags.push('Vestida');
        if (item.armazenado) tags.push('Fora da carga');

        const infoExtra = item.descricao || item.origemKit
            ? el('details', { class: 'forja-detalhes' }, el('summary', {}, 'Detalhes'), el('p', { class: 'forja-nota' }, item.descricao || ('Origem: ' + item.origemKit)))
            : null;

        return el('article', { class: 'forja-item-detalhe' + (k.emUso ? ' em-uso' : ''), 'data-item-id': item.id },
            el('div', { class: 'forja-item-cabecalho' },
                el('strong', {}, item.nome + ' × ' + item.quantidade),
                el('span', { class: 'forja-item-meta' }, pesoItem + ' kg' + (tags.length ? ' · ' + tags.join(' · ') : '')),
                infoExtra),
            acoesItemCard(item, k, c, api));
    }

    function painelMochila(c, api, prefixo) {
        const listas = [['', 'Nenhum'], ...c.inventario.map(x => [x.id, x.nome + ' (' + x.quantidade + ')'])];
        const maos = el('div', { class: 'forja-maos-grade' },
            [['mao1', 'Mão principal'], ['mao2', 'Outra mão'], ['foco', 'Foco / símbolo sagrado']].map(([k, nome]) =>
                campoSelect({ rotulo: nome, id: prefixo + '-eq-' + k, valor: c.detalhes.equipados[k] || '', opcoes: listas, onChange: v => api.definirEquipado(k, v) })));

        const listaEl = el('div', { class: 'forja-mochila-lista' });
        const contEl = el('p', { class: 'forja-nota', role: 'status' });
        const atualizar = () => {
            const vis = filtrarEOrdenar(c.inventario, c, api);
            listaEl.replaceChildren();
            contEl.textContent = vis.length + ' de ' + c.inventario.length + ' item(ns) exibidos';
            if (!c.inventario.length) listaEl.append(el('p', { class: 'forja-nota' }, 'Mochila vazia. Use o catálogo ou aplique o kit inicial.'));
            else if (!vis.length) listaEl.append(el('p', { class: 'forja-nota' }, 'Nenhum item encontrado para os filtros atuais.'));
            else vis.forEach(item => listaEl.append(montarItemRow(item, c, api)));
        };

        const busca = el('input', {
            type: 'search',
            class: 'input-elegante',
            value: filtros.busca,
            placeholder: 'Pesquisar item ou propriedade…',
            'aria-label': 'Pesquisar no inventário',
            oninput: e => { filtros.busca = e.target.value; atualizar(); },
        });
        const barraTipos = el('div', { class: 'forja-hub-filtros' },
            [['todos', 'Todos'], ['uso', 'Em uso'], ['armas', 'Armas'], ['armaduras', 'Armaduras'], ['consumiveis', 'Consumíveis'], ['guardados', 'Guardados']].map(([k, r]) =>
                btn(r, e => {
                    filtros.tipo = k;
                    barraTipos.querySelectorAll('button').forEach(b => b.classList.toggle('ativo', b === e.currentTarget));
                    atualizar();
                }, { class: 'btn-secundario forja-hub-filtro-btn' + (filtros.tipo === k ? ' ativo' : '') })));
        const selOrdem = el('select', { class: 'input-elegante', 'aria-label': 'Ordenar inventário', onchange: e => { filtros.ordem = e.target.value; atualizar(); } },
            [['nome', 'Nome (A–Z)'], ['peso', 'Maior peso'], ['quantidade', 'Quantidade']].map(([v, t]) => el('option', { value: v, selected: filtros.ordem === v }, t)));
        selOrdem.value = filtros.ordem;

        atualizar();
        return el('section', { class: 'forja-card' },
            el('h3', {}, 'Itens, empunhadura e transações'),
            maos,
            el('div', { class: 'forja-mochila-atalhos' },
                btn('Catálogo / comprar ou receber', api.catalogo, { class: 'btn-secundario forja-acao-principal' }),
                btn('Criar item personalizado', api.abrirPersonalizado),
                btn('Aplicar kit inicial', api.irKit)),
            el('div', { class: 'forja-inv-filtros-barra' }, busca, barraTipos, selOrdem),
            contEl,
            listaEl);
    }

    function renderizar(root, api, prefixo = 'forja') {
        if (!root) return;
        const c = api.contexto();
        root.replaceChildren(
            el('div', { class: 'forja-inventario-paineis' },
                painelFinancas(c, api, prefixo),
                painelMochila(c, api, prefixo)));
    }

    return Object.freeze({ renderizar, classificarItem });
})();
