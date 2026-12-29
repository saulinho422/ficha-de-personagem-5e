const ForjaMagiasUX = (() => {
    'use strict';

    const R = () => (typeof ForjaRegras !== 'undefined' ? ForjaRegras : globalThis.ForjaRegras);
    const F = () => (typeof ForjaCampanha !== 'undefined' ? ForjaCampanha : globalThis.ForjaCampanha);
    const B = () => (typeof bancoDnD !== 'undefined' ? bancoDnD : globalThis.bancoDnD);
    const M = () => (typeof ForjaMagias !== 'undefined' ? ForjaMagias : globalThis.ForjaMagias);

    const estadoPagina = { busca: '', circulo: 'todas', fonte: 'todas', apenasProntas: false, apenasConc: false, apenasRitual: false };
    const REGIMES = {
        grimorio: 'Grimório (Mago): aprende por nível ou copiando e prepara diariamente entre as registradas.',
        preparadas: 'Preparadas: escolhe diariamente entre toda a lista da classe.',
        conhecidas: 'Conhecidas: conjunto fixo aprendido; conjura livremente com seus espaços.',
        terco: 'Conjurador parcial (1/3): lista conhecida com restrições de escola.',
        pacto: 'Magia de Pacto: espaços no máximo do pacto recuperados em descanso curto.',
        fixa: 'Concedida automaticamente pela origem ou classe.',
        racial: 'Conjurada pela herança racial (recuperação própria).',
        truque: 'Truque à vontade sem gastar espaços.',
        iniciado: 'Talento Iniciado em Magia.',
        ritual: 'Conjurador de Rituais: apenas magias com descritor ritual.',
        arcano: 'Arcano Místico: 1 vez por descanso longo sem gastar espaço.',
        segredos: 'Segredos Mágicos.',
    };
    const CONDICOES_BLOQ = new Set(['Incapacitado', 'Atordoado', 'Inconsciente', 'Paralisado', 'Petrificado']);
    const MODOS_LIVRES = new Set(['conhecidas', 'terco', 'racial', 'truque', 'iniciado']);
    const PROPS_BOOL = new Set(['hidden', 'disabled', 'checked', 'open', 'selected']);

    function el(tag, attrs = {}, ...filhos) {
        const n = document.createElement(tag);
        for (const [k, v] of Object.entries(attrs)) {
            if (k === 'class') n.className = v;
            else if (PROPS_BOOL.has(k)) n[k] = Boolean(v);
            else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
            else n.setAttribute(k, String(v));
        }
        for (const f of filhos.flat(Infinity)) {
            if (f !== null && f !== undefined) n.append(typeof f === 'string' ? document.createTextNode(f) : f);
        }
        return n;
    }

    function btn(txt, fn, attrs = {}) {
        return el('button', { type: 'button', class: 'btn-secundario', ...attrs, onclick: fn }, txt);
    }

    function metaGrimorio(f) {
        return 6 + 2 * Math.max(0, (f.nivel || 1) - 1);
    }

    function resumoFonte(f, proprias, truques) {
        const prep = proprias.filter(x => x.preparada && M().find(m => m.id === x.id)?.nivel > 0).length;
        if (f.modo === 'grimorio') return 'Truques ' + truques + '/' + f.truques + ' · Grimório ' + (proprias.length - truques) + '/' + metaGrimorio(f) + ' · Preparadas ' + prep + '/' + f.conhecidas;
        if (f.modo === 'preparadas') return 'Truques ' + truques + '/' + f.truques + ' · Preparadas ' + prep + '/' + f.conhecidas;
        if (f.conhecidas !== null) return 'Truques ' + truques + '/' + f.truques + ' · Conhecidas ' + (proprias.length - truques) + '/' + f.conhecidas;
        return 'Truques ' + truques + '/' + f.truques;
    }

    function motivoBloqueioBase({ c, f, m, s, semArmadura }) {
        if (semArmadura) return { pode: false, somenteRitual: false, texto: 'Bloqueada: armadura/escudo sem proficiência' };
        if (c.detalhes.sessao.condicoes.some(x => CONDICOES_BLOQ.has(x))) return { pode: false, somenteRitual: false, texto: 'Bloqueada: condição incapacitante' };
        const prep = s.sempre || s.preparada || m.nivel === 0 || MODOS_LIVRES.has(f.modo);
        if (prep) return null;
        return m.ritual && f.modo === 'grimorio'
            ? { pode: true, somenteRitual: true, motivoRitual: 'nao-preparada', texto: 'Não preparada · apenas como ritual (+10 min)' }
            : { pode: false, somenteRitual: false, texto: 'Prepare esta magia para conjurar' };
    }

    function motivoReserva({ c, f, m, s, espacos }) {
        if (s.uso && c.detalhes.magias.gastos[s.uso]) return { pode: false, somenteRitual: false, texto: 'Uso próprio já gasto' };
        if (f.modo === 'arcano' && (c.detalhes.gastos['arcano-' + m.nivel] || 0) > 0) return { pode: false, somenteRitual: false, texto: 'Arcano Místico já gasto' };
        const precisaSlot = m.nivel > 0 && !s.uso && f.modo !== 'arcano';
        if (precisaSlot && !espacos.some(e => e.circulo >= m.nivel && e.disponiveis > 0)) {
            return m.ritual && podeRitualNaFonte(f, s, m)
                ? { pode: true, somenteRitual: true, motivoRitual: 'sem-espaco', texto: 'Sem espaço · apenas como ritual (+10 min)' }
                : { pode: false, somenteRitual: false, texto: 'Sem espaço de magia disponível' };
        }
        return null;
    }

    function motivoDisponibilidade(ctx) {
        const bloq = motivoBloqueioBase(ctx) || motivoReserva(ctx);
        if (bloq) return bloq;
        return { pode: true, texto: ctx.m.nivel === 0 ? 'Disponível (à vontade)' : 'Pronta para conjurar' };
    }

    function blocoEspacos(c, api) {
        const esp = F().espacos(c, B());
        const slots = el('section', { class: 'forja-card' }, el('h3', {}, 'Espaços de magia e concentração'));
        if (!esp.length) slots.append(el('p', { class: 'forja-nota' }, 'Fontes raciais e de talentos usam suas próprias reservas.'));
        for (const e of esp) {
            slots.append(el('div', { class: 'forja-recurso' },
                el('strong', {}, (e.tipo === 'pacto' ? 'Pacto ' : 'Círculo ') + e.circulo),
                el('span', {}, e.disponiveis + '/' + e.max + ' · recupera em descanso ' + e.recupera),
                btn('Devolver espaço', () => api.devolverEspaco(e.id), { disabled: !e.gastos })));
        }
        const conc = M().find(x => x.id === c.detalhes.magias.concentracao);
        slots.append(el('div', { class: 'forja-sessao-concentracao' },
            el('span', {}, 'Concentração atual: ', el('strong', {}, conc?.nome || 'Nenhuma')),
            btn('Encerrar concentração', api.encerrarConcentracao, { disabled: !conc })));
        return slots;
    }

    function barraFiltrosPagina(fontes, onUpdate) {
        const busca = el('input', { type: 'search', class: 'input-elegante', value: estadoPagina.busca, placeholder: 'Pesquisar nas magias registradas…', 'aria-label': 'Pesquisar magias registradas', oninput: e => { estadoPagina.busca = e.target.value; onUpdate(); } });
        const selCirc = el('select', { class: 'input-elegante', 'aria-label': 'Filtrar por círculo', onchange: e => { estadoPagina.circulo = e.target.value; onUpdate(); } },
            [['todas', 'Todos os círculos'], ...Array.from({ length: 10 }, (_, i) => [String(i), i === 0 ? 'Truques' : i + 'º círculo'])].map(([v, t]) => el('option', { value: v, selected: estadoPagina.circulo === v }, t)));
        selCirc.value = estadoPagina.circulo;
        const selFonte = el('select', { class: 'input-elegante', 'aria-label': 'Filtrar por fonte', onchange: e => { estadoPagina.fonte = e.target.value; onUpdate(); } },
            [['todas', 'Todas as fontes'], ...fontes.map(f => [f.id, f.nome])].map(([v, t]) => el('option', { value: v, selected: estadoPagina.fonte === v }, t)));
        selFonte.value = estadoPagina.fonte;
        const tgl = (key, rot) => btn(rot, e => { estadoPagina[key] = !estadoPagina[key]; e.currentTarget.classList.toggle('ativo', estadoPagina[key]); onUpdate(); }, { class: 'btn-secundario forja-hub-filtro-btn' + (estadoPagina[key] ? ' ativo' : '') });
        return el('div', { class: 'forja-magias-filtros' }, busca, selCirc, selFonte, el('div', { class: 'forja-hub-filtros' }, tgl('apenasProntas', 'Utilizáveis agora'), tgl('apenasConc', 'Concentração'), tgl('apenasRitual', 'Ritual')));
    }

    function linhaInfoMagia(m) {
        return [m.escola, m.tempo, m.alcance, m.duracao, m.ritual ? 'ritual' : '', m.concentracao ? 'concentração' : ''].filter(Boolean).join(' · ');
    }

    function botaoConjurarCard(disp, s, api) {
        if (!disp.pode) return btn('Conjurar', () => {}, { class: 'btn-secundario', disabled: true, title: disp.texto });
        const rot = disp.somenteRitual ? 'Conjurar como ritual (+10 min)' : 'Conjurar';
        return btn(rot, () => api.conjurar(s), { class: 'btn-secundario forja-acao-principal' });
    }

    function cardMagia({ c, f, s, m, criacao, proprias, disp, api }) {
        const escala = F().escalonamentoMagia(m, F().nivelTotal(c));
        const sufixoEscala = escala.dados ? ' · dados no nível atual: ' + escala.dados : '';
        const titulo = m.nome + (s.sempre ? ' · sempre disponível' : '');
        const selo = criacao ? null : el('span', { class: 'forja-status-badge ' + (disp.pode ? 'saudavel' : 'alerta') }, disp.texto);

        const row = el('article', { class: 'forja-magia' },
            el('div', { class: 'forja-sessao-card-topo' }, el('h4', {}, titulo), selo),
            el('p', { class: 'forja-nota' }, linhaInfoMagia(m)),
            el('p', {}, 'Componentes: ' + m.componentes),
            el('details', { class: 'forja-detalhes' },
                el('summary', {}, 'Efeito e escalonamento'),
                el('p', { class: 'forja-texto' }, m.descricao),
                escala.nota ? el('p', {}, escala.nota + sufixoEscala) : null,
                el('small', {}, 'Livro do Jogador (2014), p. ' + m.referencia.pagina)));
        if (['grimorio', 'preparadas'].includes(f.modo) && m.nivel > 0 && !s.sempre) {
            row.append(btn(s.preparada ? 'Retirar da preparação' : 'Preparar', () => api.alternarPreparacao(f, s, proprias)));
        }
        if (!s.sempre) row.append(btn('Remover da lista', () => api.removerSelecao(s)));
        if (!criacao) row.append(botaoConjurarCard(disp, s, api));
        return row;
    }

    function passaFiltroPagina(m, disp) {
        const termo = R().normalizar(estadoPagina.busca);
        if (termo && !R().normalizar(m.nome + ' ' + m.descricao).includes(termo)) return false;
        if (estadoPagina.circulo !== 'todas' && m.nivel !== Number(estadoPagina.circulo)) return false;
        if (estadoPagina.apenasProntas && !disp.pode) return false;
        if (estadoPagina.apenasConc && !m.concentracao) return false;
        if (estadoPagina.apenasRitual && !m.ritual) return false;
        return true;
    }

    function cardFonte({ f, c, criacao, todasSel, espacos, semArmadura, api }) {
        const p = el('section', { class: 'forja-card' }, el('h3', {}, f.nome));
        const sel = todasSel.filter(x => x.fonte === f.id);
        const proprias = sel.filter(x => !x.sempre);
        const truques = proprias.filter(x => M().find(m => m.id === x.id)?.nivel === 0).length;
        const regime = REGIMES[f.classe === 'Bruxo' ? 'pacto' : f.modo] || '';
        p.append(
            el('div', { class: 'forja-conjuracao-status' },
                el('div', {}, el('small', {}, 'Atributo'), el('strong', {}, f.atributo.toUpperCase())),
                el('div', {}, el('small', {}, 'CD'), el('strong', {}, String(f.cd))),
                el('div', {}, el('small', {}, 'Ataque'), el('strong', {}, (f.ataque >= 0 ? '+' : '') + f.ataque))),
            el('p', { class: 'forja-nota' }, regime),
            el('p', {}, resumoFonte(f, proprias, truques)),
            f.modo === 'grimorio' ? el('p', { class: 'forja-nota' }, 'As primeiras ' + f.conhecidas + ' magias de 1º+ círculo adicionadas são preparadas automaticamente — revise ou troque abaixo.') : null);
        if (f.modo !== 'fixa') p.append(btn('Escolher magias — ' + f.nome, () => api.abrirCatalogo(f.id), { class: 'btn-secundario forja-acao-principal' }));

        let total = 0;
        for (let circulo = 0; circulo <= 9; circulo++) {
            const itens = sel
                .map(s => ({ s, m: M().find(x => x.id === s.id) }))
                .filter(x => x.m?.nivel === circulo)
                .map(x => ({ ...x, disp: motivoDisponibilidade({ c, f, m: x.m, s: x.s, espacos, semArmadura }) }))
                .filter(x => criacao || passaFiltroPagina(x.m, x.disp));
            if (!itens.length) continue;
            total += itens.length;
            p.append(el('details', { class: 'forja-detalhes' },
                el('summary', {}, (circulo === 0 ? 'Truques' : circulo + 'º círculo') + ' (' + itens.length + ')'),
                ...itens.map(x => cardMagia({ c, f, s: x.s, m: x.m, criacao, proprias, disp: x.disp, api }))));
        }
        return { card: p, total };
    }

    function renderPagina(root, criacao, api) {
        const c = api.contexto();
        const fontes = F().fontesConjuracao(c, B());
        if (!fontes.length) { root.append(el('p', {}, 'Este personagem ainda não tem uma fonte de conjuração.')); return; }
        const todasSel = [...c.detalhes.magias.selecoes, ...F().magiasFixas(c, M())];
        const espacos = F().espacos(c, B());
        const semArmadura = R().classeArmadura(c, B(), api.equipamento().armadura, api.equipamento().escudo).semProficiencia.length > 0;
        const areaFontes = el('div', { class: 'forja-magias-fontes' });

        const montarLista = () => {
            areaFontes.replaceChildren();
            let exibidas = 0;
            for (const f of fontes) {
                if (!criacao && estadoPagina.fonte !== 'todas' && estadoPagina.fonte !== f.id) continue;
                const { card, total } = cardFonte({ f, c, criacao, todasSel, espacos, semArmadura, api });
                exibidas += total;
                areaFontes.append(card);
            }
            if (!criacao && !exibidas && todasSel.length) {
                areaFontes.append(el('p', { class: 'forja-nota' }, 'Nenhuma magia registrada corresponde aos filtros atuais.'));
            }
        };

        if (!criacao) root.append(blocoEspacos(c, api), barraFiltrosPagina(fontes, montarLista));
        montarLista();
        root.append(areaFontes);
    }

    function filtraCatalogo(lista, ui, termo) {
        return lista.filter(m =>
            (ui.circulo === 'todos' || m.nivel === Number(ui.circulo)) &&
            (ui.escola === 'todas' || m.escola === ui.escola) &&
            (!ui.ritual || m.ritual) &&
            (!ui.conc || m.concentracao) &&
            (!termo || R().normalizar(m.nome + ' ' + m.descricao).includes(termo)));
    }

    function criarCatalogo({ fonte, api }) {
        const c = api.contexto(), f = F().fontesConjuracao(c, B()).find(x => x.id === fonte);
        if (!f) throw Error('Fonte indisponível.');
        const ui = { circulo: 'todos', escola: 'todas', ritual: false, conc: false, limite: 40 };
        const n = el('div', { class: 'forja-catalogo-magias' });
        const busca = el('input', { type: 'search', class: 'input-elegante', 'aria-label': 'Buscar magia', placeholder: 'Buscar pelo nome ou efeito…' });
        const selCirc = el('select', { class: 'input-elegante', 'aria-label': 'Círculo da magia' }, [['todos', 'Todos os círculos'], ...Array.from({ length: 10 }, (_, i) => [String(i), i === 0 ? 'Truques' : i + 'º círculo'])].map(([v, t]) => el('option', { value: v }, t)));
        const escolas = [...new Set(M().map(m => m.escola))].sort();
        const selEsc = el('select', { class: 'input-elegante', 'aria-label': 'Escola de magia' }, [['todas', 'Todas as escolas'], ...escolas.map(e => [e, e])].map(([v, t]) => el('option', { value: v }, t)));
        const status = el('p', { class: 'forja-nota', role: 'status' });
        const progresso = el('p', { class: 'forja-nota' });
        const lista = el('div', { class: 'forja-catalogo-magias-lista' });
        const rodape = el('div', { class: 'forja-catalogo-paginacao' });

        const validasBase = M().filter(m => { try { F().validarEscolhaMagia(c, B(), M(), fonte, m.id); return true; } catch (_) { return false; } });
        const montar = () => {
            lista.replaceChildren(); rodape.replaceChildren();
            const selecionadas = api.contexto().detalhes.magias.selecoes.filter(x => x.fonte === fonte);
            const truquesSel = selecionadas.filter(x => M().find(m => m.id === x.id)?.nivel === 0).length;
            progresso.textContent = resumoFonte(f, selecionadas, truquesSel);
            const filtradas = filtraCatalogo(validasBase, ui, R().normalizar(busca.value));
            const visiveis = filtradas.slice(0, ui.limite);
            status.textContent = 'Exibindo ' + visiveis.length + ' de ' + filtradas.length + ' magias válidas (total da fonte: ' + validasBase.length + ')';
            for (const m of visiveis) {
                const tem = selecionadas.some(x => x.id === m.id);
                lista.append(el('article', { class: 'forja-item-detalhe' }, el('div', {}, el('strong', {}, m.nome), el('small', {}, (m.nivel ? m.nivel + 'º círculo' : 'Truque') + ' · ' + m.escola + ' · ' + m.tempo + ' · ' + m.alcance)), btn(tem ? 'Na ficha' : 'Aprender / registrar', () => { api.adicionar(fonte, m.id); montar(); }, { disabled: tem }), el('details', { class: 'forja-detalhes' }, el('summary', {}, 'Ver efeito'), el('p', { class: 'forja-texto' }, m.descricao))));
            }
            if (!filtradas.length) lista.append(el('div', { class: 'forja-estado-vazio' }, el('p', {}, 'Nenhuma magia encontrada para essa busca.'), btn('Limpar pesquisa e filtros', () => { busca.value = ''; ui.circulo = 'todos'; ui.escola = 'todas'; ui.ritual = false; ui.conc = false; selCirc.value = 'todos'; selEsc.value = 'todas'; montar(); })));
            if (filtradas.length > visiveis.length) rodape.append(btn('Mostrar mais 40 (' + (filtradas.length - visiveis.length) + ' restantes)', () => { ui.limite += 40; montar(); }), btn('Mostrar todas (' + filtradas.length + ')', () => { ui.limite = filtradas.length; montar(); }));
        };

        busca.addEventListener('input', () => { ui.limite = 40; montar(); });
        selCirc.addEventListener('change', () => { ui.circulo = selCirc.value; ui.limite = 40; montar(); });
        selEsc.addEventListener('change', () => { ui.escola = selEsc.value; ui.limite = 40; montar(); });
        n.append(el('div', { class: 'forja-magias-filtros' }, busca, selCirc, selEsc, el('div', { class: 'forja-hub-filtros' }, btn('Ritual', e => { ui.ritual = !ui.ritual; e.currentTarget.classList.toggle('ativo', ui.ritual); montar(); }, { class: 'btn-secundario forja-hub-filtro-btn' }), btn('Concentração', e => { ui.conc = !ui.conc; e.currentTarget.classList.toggle('ativo', ui.conc); montar(); }, { class: 'btn-secundario forja-hub-filtro-btn' }))), el('p', { class: 'forja-nota' }, f.modo === 'grimorio' ? 'O grimório começa com 6 magias e ganha 2 por nível. Copiar outras custa 50 PO e 2h por círculo.' : 'Listando apenas magias válidas para essa fonte.'), progresso, status, lista, rodape);
        montar();
        return { titulo: 'Magias — ' + f.nome, conteudo: n };
    }

    function podeRitualNaFonte(f, s, m) {
        if (!m.ritual) return false;
        const prep = s.sempre || s.preparada || MODOS_LIVRES.has(f.modo);
        return ['grimorio', 'ritual'].includes(f.modo) || (['Bardo', 'Clérigo', 'Druida'].includes(f.classe) && prep);
    }

    function contextoConjurar(c, selecao, m, f) {
        const espacos = F().espacos(c, B()).filter(x => x.circulo >= m.nivel);
        const especial = F().magiaEspecial(c, M(), selecao);
        const modoFixo = f.modo === 'arcano' || (f.modo === 'iniciado' && m.nivel > 0);
        const precisaSlot = m.nivel > 0 && !selecao.uso && !modoFixo && !especial;
        const precisaMaterial = Boolean(m.componentes.includes('M') || m.materialCusto || m.materialConsumido);
        const atualConc = c.detalhes.magias.concentracao;
        return {
            espacos,
            precisaSlot,
            precisaMaterial,
            podeRitual: podeRitualNaFonte(f, selecao, m),
            concDiferente: Boolean(m.concentracao && atualConc && atualConc !== m.id),
        };
    }

    function seletorSimNao(id, rotulo, textos, onChange) {
        return el('label', { class: 'forja-campo', for: id },
            el('span', {}, rotulo),
            el('select', { id, onchange: e => onChange(e.target.value === 'sim') },
                el('option', { value: 'nao', selected: true }, textos[0]),
                el('option', { value: 'sim' }, textos[1])));
    }

    function seletorEspacoConjurar(info, st) {
        const opts = [['', info.podeRitual ? 'Sem espaço (apenas ritual)' : 'Uso próprio / sem espaço'], ...info.espacos.map(x => [x.id, x.tipo + ' ' + x.circulo + ' (' + x.disponiveis + ' disponíveis)'])];
        const sEl = el('select', { id: 'forja-conjurar-espaco', onchange: e => { st.reserva = e.target.value; } }, opts.map(([v, t]) => el('option', { value: v, selected: v === st.reserva }, t)));
        sEl.value = st.reserva;
        return el('label', { class: 'forja-campo', for: 'forja-conjurar-espaco' }, el('span', {}, 'Espaço a consumir'), sEl);
    }

    function anexarExtrasConjurar(n, { c, m, info, st }) {
        if (info.precisaMaterial) {
            const notaMat = m.materialCusto || m.materialConsumido ? 'Material com custo ou consumido não pode ser substituído por foco ou bolsa.' : 'Use foco permitido pela fonte ou bolsa de componentes.';
            n.append(el('p', { class: 'forja-nota' }, notaMat), seletorSimNao('forja-conjurar-material', 'Material necessário disponível', ['Confirmar componentes', 'Sim'], v => { st.materialConfirmado = v; }));
        }
        if (info.concDiferente) {
            const ant = M().find(x => x.id === c.detalhes.magias.concentracao)?.nome || 'outra magia';
            n.append(seletorSimNao('forja-conjurar-concentracao', 'Encerrar concentração em ' + ant, ['Manter anterior', 'Trocar para ' + m.nome], v => { st.trocarConcentracao = v; }));
        }
    }

    function criarDialogoConjurar({ selecao, api }) {
        const c = api.contexto(), m = M().find(x => x.id === selecao.id), f = F().fontesConjuracao(c, B()).find(x => x.id === selecao.fonte);
        const eq = api.equipamento ? api.equipamento() : { armadura: null, escudo: null };
        const semArmadura = R().classeArmadura(c, B(), eq.armadura, eq.escudo).semProficiencia.length > 0;
        const disp = motivoDisponibilidade({ c, f, m, s: selecao, espacos: F().espacos(c, B()), semArmadura });
        const info = contextoConjurar(c, selecao, m, f);
        const cab = (m.nivel ? m.nivel + 'º círculo' : 'Truque') + ' · ' + m.tempo + ' · ' + m.componentes;
        const n = el('div', { class: 'forja-conjurar-modal' }, el('h3', {}, m.nome), el('p', { class: 'forja-nota' }, cab));
        if (!disp.pode) {
            n.append(el('p', { class: 'forja-erro-inline', role: 'alert' }, disp.texto), btn('Confirmar lançamento', () => {}, { class: 'btn-secundario', disabled: true }));
            return n;
        }
        const st = { reserva: disp.somenteRitual ? '' : (info.espacos.find(x => x.disponiveis > 0)?.id || ''), ritual: Boolean(disp.somenteRitual), materialConfirmado: !info.precisaMaterial, trocarConcentracao: false };
        if (disp.somenteRitual) {
            const msgRit = disp.motivoRitual === 'nao-preparada' ? 'Magia não preparada: disponível apenas como ritual (+10 minutos, sem gastar espaço).' : 'Sem espaço disponível: disponível apenas como ritual (+10 minutos, sem gastar espaço).';
            n.append(el('p', { class: 'forja-nota' }, msgRit));
        } else {
            if (info.precisaSlot) n.append(seletorEspacoConjurar(info, st));
            if (info.podeRitual) n.append(seletorSimNao('forja-conjurar-ritual', 'Conjurar como ritual (+10 minutos)', ['Não', 'Sim'], v => { st.ritual = v; }));
        }
        anexarExtrasConjurar(n, { c, m, info, st });
        const rotBtn = disp.somenteRitual ? 'Conjurar como ritual (+10 min)' : 'Confirmar lançamento';
        n.append(btn(rotBtn, () => api.confirmar(m, st), { class: 'btn-secundario forja-acao-principal' }));
        return n;
    }

    return Object.freeze({ renderPagina, criarCatalogo, criarDialogoConjurar });
})();
