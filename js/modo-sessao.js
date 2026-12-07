const ForjaModoSessao = (() => {
    'use strict';

    const R = () => (typeof ForjaRegras !== 'undefined' ? ForjaRegras : globalThis.ForjaRegras);
    const F = () => (typeof ForjaCampanha !== 'undefined' ? ForjaCampanha : globalThis.ForjaCampanha);
    const O = () => (typeof ForjaOpcoes !== 'undefined' ? ForjaOpcoes : globalThis.ForjaOpcoes);
    const B = () => (typeof bancoDnD !== 'undefined' ? bancoDnD : globalThis.bancoDnD);
    const H = () => (typeof ForjaHistorico !== 'undefined' ? ForjaHistorico : globalThis.ForjaHistorico);
    const M = () => (typeof ForjaMagias !== 'undefined' ? ForjaMagias : globalThis.ForjaMagias);
    const AJ = () => (typeof ForjaAjuda !== 'undefined' ? ForjaAjuda : globalThis.ForjaAjuda);

    const TIPOS_DANO = ['sem tipo', 'cortante', 'perfurante', 'contundente', 'fogo', 'frio', 'elétrico', 'ácido', 'veneno', 'necrótico', 'radiante', 'psíquico', 'trovejante', 'força'];
    const PROPS_BOOL = new Set(['hidden', 'disabled', 'checked', 'open']);

    function aplicarAtributo(n, k, v) {
        if (k === 'class') n.className = v;
        else if (PROPS_BOOL.has(k)) n[k] = Boolean(v);
        else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
        else n.setAttribute(k, String(v));
    }

    function el(tag, attrs = {}, ...filhos) {
        const n = document.createElement(tag);
        for (const [k, v] of Object.entries(attrs)) aplicarAtributo(n, k, v);
        for (const f of filhos.flat(Infinity)) {
            if (f !== null && f !== undefined) n.append(typeof f === 'string' ? document.createTextNode(f) : f);
        }
        return n;
    }

    function btn(txt, fn, attrs = {}) {
        return el('button', { type: 'button', class: 'btn-secundario', ...attrs, onclick: e => { e.stopPropagation(); fn(); } }, txt);
    }

    function statusPV(pv, max, morte) {
        if (morte?.morto) return { texto: 'Morto', classe: 'critico' };
        if (pv === 0 && morte?.estavel) return { texto: 'Estável — 0 PV', classe: 'alerta' };
        if (pv === 0) return { texto: 'Caído — 0 PV', classe: 'critico' };
        if (max > 0 && pv * 4 <= max) return { texto: 'Crítico', classe: 'critico' };
        if (max > 0 && pv * 2 <= max) return { texto: 'Ferido', classe: 'alerta' };
        return { texto: 'Saudável', classe: 'saudavel' };
    }

    function fmtNum(n) {
        return String(n).replace('.', ',');
    }

    function blocoMorte(c, api) {
        const m = c.detalhes.sessao.morte;
        if (c.recursos.pvAtual > 0 && !m.morto) return null;
        const msg = m.morto ? 'Três falhas registradas — personagem morto.' : m.estavel ? 'Três sucessos registrados — personagem estável.' : 'Com 0 PV, role 1d20 no início de cada turno (10+ é sucesso).';
        const linha = (rot, key, val) => el('div', { class: 'forja-morte-linha' },
            el('strong', {}, rot),
            el('div', { class: 'forja-morte-pontos', role: 'group', 'aria-label': rot },
                ...[1, 2, 3].map(n => btn(String(n), () => api.definirMorte(key, n), {
                    class: 'forja-sessao-morte-ponto' + (val >= n ? ' marcado' : ''),
                    'aria-pressed': String(val >= n),
                    'aria-label': rot + ' ' + n,
                }))));
        return el('section', { class: 'forja-card forja-sessao-morte', 'aria-label': 'Testes contra a morte' },
            el('h3', {}, 'Testes contra a morte'),
            el('p', { class: 'forja-estado-morte' }, msg),
            linha('Sucessos', 'sucessos', m.sucessos),
            linha('Falhas', 'falhas', m.falhas),
            btn('Limpar marcações', () => api.limparMorte(), { disabled: !m.sucessos && !m.falhas }));
    }

    function blocoVida(c, api) {
        const max = F().pvMaximos(c, B());
        const st = statusPV(c.recursos.pvAtual, max, c.detalhes.sessao.morte);
        const inpQtd = el('input', { id: 'forja-sessao-qtd-pv', type: 'number', min: '1', max: '10000', value: '1', 'aria-label': 'Valor de dano ou cura' });
        const inpTemp = el('input', { id: 'forja-sessao-temp-pv', type: 'number', min: '0', max: '10000', value: String(c.recursos.pvTemporarios || 0), 'aria-label': 'PV temporários' });
        const lerQtd = () => Math.max(1, parseInt(inpQtd.value, 10) || 1);

        const selTipo = el('select', { id: 'forja-sessao-tipo-dano', 'aria-label': 'Tipo de dano' },
            TIPOS_DANO.map(t => el('option', { value: t }, t[0].toUpperCase() + t.slice(1))));
        const tipado = el('details', { class: 'forja-detalhes' },
            el('summary', {}, 'Dano tipado (resistência, imunidade e vulnerabilidade)'),
            el('div', { class: 'forja-sessao-tipado' },
                selTipo,
                btn('Aplicar dano tipado', () => api.aplicarDanoTipado(lerQtd(), selTipo.value), { class: 'btn-secundario forja-acao-principal' })));

        return el('section', { class: 'forja-card forja-sessao-vida' },
            el('div', { class: 'forja-sessao-card-topo' },
                el('h3', {}, 'Pontos de vida'),
                el('span', { class: 'forja-status-badge ' + st.classe }, st.texto)),
            el('div', { class: 'forja-sessao-pv-placares' },
                el('div', { class: 'forja-sessao-pv-principal' },
                    el('strong', {}, String(c.recursos.pvAtual)),
                    el('span', {}, '/ ' + max + ' PV')),
                el('div', { class: 'forja-sessao-pv-temp' },
                    el('small', {}, 'PV Temporários'),
                    el('div', { class: 'forja-sessao-temp-row' },
                        inpTemp,
                        btn('Definir', () => api.definirTemp(parseInt(inpTemp.value, 10) || 0))))),
            el('div', { class: 'forja-sessao-presets' },
                [-10, -5, -1, 1, 5, 10].map(v => btn(v > 0 ? '+' + v : '−' + Math.abs(v), () => (v < 0 ? api.aplicarDano(Math.abs(v)) : api.aplicarCura(v)), {
                    class: 'btn-secundario forja-preset-btn ' + (v < 0 ? 'dano' : 'cura'),
                }))),
            el('div', { class: 'forja-sessao-pv-manual' },
                inpQtd,
                btn('Aplicar dano', () => api.aplicarDano(lerQtd()), { class: 'btn-secundario forja-btn-perigo' }),
                btn('Aplicar cura', () => api.aplicarCura(lerQtd()), { class: 'btn-secundario forja-acao-principal' })),
            tipado);
    }

    function blocoStatusTurno(c, api) {
        const eq = api.equipamento();
        const def = F().defesa(c, B(), eq.armadura, eq.escudo, c.inventario);
        const modDes = R().atributos(c, B()).modificadores.des || 0;
        const init = modDes + F().ajuste(c, 'iniciativa');
        const desloc = F().movimento(c, B(), eq.armadura, eq.escudo);
        const turno = c.detalhes.sessao.turno || {};
        const conc = c.detalhes.magias.concentracao ? M().find(x => x.id === c.detalhes.magias.concentracao) : null;

        const metricas = el('div', { class: 'forja-sessao-metricas' },
            el('div', { class: 'forja-sessao-metrica' }, el('small', {}, 'CA'), el('strong', {}, String(def.valor))),
            el('div', { class: 'forja-sessao-metrica' }, el('small', {}, 'Iniciativa'), el('strong', {}, (init >= 0 ? '+' : '−') + Math.abs(init))),
            el('div', { class: 'forja-sessao-metrica' }, el('small', {}, 'Deslocamento'), el('strong', {}, fmtNum(desloc) + ' m')),
            btn(c.detalhes.inspiracao ? '★ Inspirado' : '☆ Inspiração', () => api.alternarInspiracao(), {
                class: 'btn-secundario forja-sessao-inspiracao' + (c.detalhes.inspiracao ? ' ativo' : ''),
                'aria-pressed': String(Boolean(c.detalhes.inspiracao)),
            }));

        const acoesTurno = [['acao', 'Ação'], ['bonus', 'Ação Bônus'], ['reacao', 'Reação'], ['movimento', 'Movimento']];
        const barraTurno = el('div', { class: 'forja-sessao-turno', role: 'group', 'aria-label': 'Economia de turno' },
            acoesTurno.map(([k, rot]) => btn((turno[k] ? '✓ ' : '') + rot, () => api.alternarAcaoTurno(k), {
                class: 'btn-secundario forja-turno-btn' + (turno[k] ? ' usada' : ''),
                'aria-pressed': String(Boolean(turno[k])),
            })),
            btn('Novo turno', () => api.novoTurno(), { class: 'btn-secundario forja-acao-principal' }));

        const barraConc = conc
            ? el('div', { class: 'forja-sessao-concentracao' },
                el('span', {}, 'Concentração ativa: ', el('strong', {}, conc.nome)),
                btn('Encerrar', () => api.encerrarConcentracao()))
            : null;
        const avisoArm = def.semProficiencia.length
            ? el('p', { class: 'forja-erro-inline', role: 'status' }, 'Sem proficiência em ' + def.semProficiencia.map(x => x.nome).join(', ') + ': desvantagem e bloqueio de magias.')
            : null;

        return el('section', { class: 'forja-card' },
            el('h3', {}, 'Combate e turno'),
            metricas,
            avisoArm,
            barraConc,
            barraTurno);
    }

    function statusArmaSessao(c, nomeArma) {
        if (nomeArma === 'Ataque Desarmado') return 'Sempre disponível';
        const item = c.inventario.find(x => x.nome === nomeArma);
        if (!item) return 'Item indisponível';
        const eq = c.detalhes.equipados || {};
        return (eq.mao1 === item.id || eq.mao2 === item.id) ? 'Empunhada' : 'Na mochila';
    }

    function blocoAtaques(c, api) {
        const lista = api.ataques();
        const box = el('section', { class: 'forja-card' },
            el('div', { class: 'forja-sessao-card-topo' },
                el('h3', {}, 'Ataques disponíveis'),
                btn('+ Ataque', () => api.abrirAtaque())));
        if (!lista.length) {
            box.append(el('p', { class: 'forja-nota' }, 'Nenhum ataque configurado. Empunhe uma arma no Inventário ou adicione um ataque.'));
            return box;
        }
        for (const a of lista) {
            const d = api.calcularAtaque(a);
            if (!d) continue;
            const bonus = (d.bonusAtaque >= 0 ? '+' : '') + d.bonusAtaque;
            const st = statusArmaSessao(c, a.nomeArma);
            box.append(el('article', { class: 'forja-sessao-item' },
                el('div', {},
                    el('strong', {}, a.nomeArma + (d.duasMaos ? ' (2 mãos)' : '')),
                    el('span', { class: 'forja-item-meta' }, st + (d.proficiente ? ' · Proficiente' : ' · Sem proficiência'))),
                el('div', { class: 'forja-sessao-ataque-valores' },
                    el('span', { class: 'forja-pill-ataque' }, bonus + ' acerto'),
                    el('span', { class: 'forja-pill-dano' }, d.dano))));
        }
        return box;
    }

    function blocoRecursos(c, api) {
        const lista = F().maxRecursos(c, B());
        const box = el('section', { class: 'forja-card' },
            el('div', { class: 'forja-sessao-card-topo' },
                el('h3', {}, 'Recursos e descansos'),
                el('div', { class: 'forja-item-acoes' },
                    btn('Descanso curto', () => api.abrirDescanso('curto')),
                    btn('Descanso longo', () => api.abrirDescanso('longo')))));

        if (!lista.length) box.append(el('p', { class: 'forja-nota' }, 'Nenhum recurso de uso limitado nesta etapa.'));
        for (const x of lista) {
            const maxTxt = x.max === 1000000 ? '∞' : x.max;
            const det = x.nota ? el('details', { class: 'forja-detalhes' }, el('summary', {}, 'Detalhes'), el('p', { class: 'forja-nota' }, x.nota)) : null;
            box.append(el('article', { class: 'forja-sessao-item' },
                el('div', {},
                    el('strong', {}, x.nome + ' (' + x.disponivel + '/' + maxTxt + ')'),
                    el('span', { class: 'forja-item-meta' }, 'Recupera em descanso ' + x.recupera),
                    det),
                el('div', { class: 'forja-item-acoes' },
                    btn('Usar', () => api.usarRecurso(x), { disabled: x.disponivel < 1, class: 'btn-secundario forja-acao-principal' }),
                    btn('Devolver', () => api.devolverRecurso(x), { disabled: !x.gasto }))));
        }
        if (F().nivelClasse(c, 'Bárbaro')) {
            box.append(btn(c.detalhes.sessao.furia ? 'Encerrar fúria' : 'Ativar fúria (1 uso)', () => api.alternarFuria(), {
                class: 'btn-secundario forja-furia-btn' + (c.detalhes.sessao.furia ? ' ativo' : ''),
            }));
        }
        return box;
    }

    function blocoMagiasEConsumiveis(c, api) {
        const box = el('section', { class: 'forja-card' }, el('h3', {}, 'Magias e consumíveis rápidos'));
        const espacos = F().espacos(c, B());
        if (espacos.length) {
            box.append(el('div', { class: 'forja-sessao-espacos' },
                espacos.map(e => el('span', { class: 'forja-origem-pill' }, (e.tipo === 'pacto' ? 'Pacto ' : e.circulo + 'º ') + e.disponiveis + '/' + e.max))));
        }
        const todas = [...c.detalhes.magias.selecoes, ...F().magiasFixas(c, M())];
        const prontas = todas.filter(s => {
            const m = M().find(x => x.id === s.id);
            return m && (m.nivel === 0 || s.preparada || s.sempre);
        }).slice(0, 8);
        if (prontas.length) {
            for (const s of prontas) {
                const m = M().find(x => x.id === s.id);
                box.append(el('div', { class: 'forja-sessao-item' },
                    el('div', {}, el('strong', {}, m.nome), el('span', { class: 'forja-item-meta' }, (m.nivel ? m.nivel + 'º círculo' : 'Truque') + ' · ' + m.tempo)),
                    btn('Conjurar', () => api.conjurar(s))));
            }
            if (todas.length > prontas.length) box.append(btn('Ver todas em Magias', () => api.irParaTab('pagina-3')));
        } else {
            box.append(el('p', { class: 'forja-nota' }, 'Nenhuma magia pronta no momento.'));
        }

        const consumiveis = c.inventario.filter(x => R().ehConsumivel(x));
        if (consumiveis.length) {
            box.append(el('h4', { class: 'forja-subtitulo-inv' }, 'Consumíveis'));
            for (const item of consumiveis) {
                box.append(el('div', { class: 'forja-sessao-item' },
                    el('div', {}, el('strong', {}, item.nome + ' × ' + item.quantidade), el('span', { class: 'forja-item-meta' }, item.descricao || 'Item consumível')),
                    btn('Usar 1', () => api.consumir(item.id))));
            }
        }
        return box;
    }

    function secaoHistorico(box, c, api) {
        const listaHist = (c.detalhes.escolhas?.historicoSessao || []).slice(0, 8);
        const pode = Boolean(H()?.podeDesfazer?.(c.detalhes));
        const prox = H()?.proximoResumo?.(c.detalhes) || '';
        const dicaDesfazer = !listaHist.length ? '' : (pode ? 'Próximo a desfazer: ' + prox : 'Última ação (' + prox + ') não pode ser desfeita automaticamente.');
        box.append(el('div', { class: 'forja-sessao-card-topo' },
            el('h4', { class: 'forja-subtitulo-inv' }, 'Histórico da sessão'),
            btn('Desfazer última ação', () => api.desfazer(), { disabled: !pode, title: dicaDesfazer })));
        if (!listaHist.length) {
            box.append(el('p', { class: 'forja-nota' }, 'As ações da partida aparecem aqui com opção de desfazer com segurança.'));
            return;
        }
        box.append(el('p', { class: 'forja-nota' }, dicaDesfazer), el('ul', { class: 'forja-historico-lista' },
            ...listaHist.map(h => el('li', {}, el('small', {}, h.hora), el('span', {}, h.resumo)))));
    }

    function blocoCondicoesEHistorico(c, api) {
        const op = O().condicoes, ativas = c.detalhes.sessao.condicoes || [];
        const box = el('section', { class: 'forja-card' }, el('h3', {}, 'Condições e histórico recente'));
        if (ativas.length || c.detalhes.sessao.exaustao) {
            box.append(el('ul', { class: 'forja-lista-impactos' },
                ...ativas.map(k => el('li', {}, k + ': ' + (op[k] || ''))),
                c.detalhes.sessao.exaustao ? el('li', {}, 'Exaustão nível ' + c.detalhes.sessao.exaustao) : null));
        }
        const checks = el('div', { class: 'forja-checks' }, Object.keys(op).map(nome => {
            const on = ativas.includes(nome);
            return el('label', { class: on ? 'selecionado' : '' },
                el('input', { type: 'checkbox', checked: on, onchange: () => api.alternarCondicao(nome) }),
                el('span', {}, nome));
        }));
        const selExaustao = el('select', { 'aria-label': 'Nível de exaustão', onchange: e => api.definirExaustao(Number(e.target.value)) },
            Array.from({ length: 7 }, (_, i) => el('option', { value: String(i) }, 'Exaustão ' + i)));
        selExaustao.value = String(c.detalhes.sessao.exaustao || 0);
        box.append(el('details', { class: 'forja-detalhes', open: ativas.length > 0 },
            el('summary', {}, 'Gerenciar condições (' + ativas.length + ') e exaustão'),
            checks, selExaustao));
        secaoHistorico(box, c, api);
        return box;
    }

    function resumoPreviaDescanso(c, tipo) {
        const max = F().pvMaximos(c, B());
        const recursos = F().maxRecursos(c, B()).filter(r => r.gasto > 0 && (tipo === 'longo' || r.recupera === 'curto'));
        const espacos = F().espacos(c, B()).filter(e => e.disponiveis < e.max && (tipo === 'longo' || e.tipo === 'pacto'));
        const itens = [];
        if (tipo === 'longo') {
            itens.push('PV restaurados até o máximo (' + max + ' PV)');
            itens.push('Recuperação de até metade dos Dados de Vida totais');
            if (c.detalhes.sessao.exaustao > 0) itens.push('Exaustão reduzida em 1 nível');
        } else {
            itens.push('Gaste Dados de Vida disponíveis para recuperar PV');
        }
        if (recursos.length) itens.push('Recursos recuperados: ' + recursos.map(r => r.nome).join(', '));
        if (espacos.length) itens.push('Espaços de magia recuperados: ' + espacos.map(e => (e.tipo === 'pacto' ? 'Pacto ' : e.circulo + 'º')).join(', '));
        return itens;
    }

    function cabecalhoSessao(c, api) {
        const ajudaBtn = AJ()?.botaoTermo?.('descansos', '?', api.abrirDialogo) || null;
        return el('header', { class: 'forja-sessao-topo' },
            el('div', {},
                el('h2', {}, c.nome || 'Modo Sessão'),
                el('p', { class: 'forja-nota' }, (c.classe || 'Personagem') + ' · Nível ' + F().nivelTotal(c)),
                ajudaBtn),
            el('div', { class: 'forja-item-acoes' },
                btn('Desfazer', () => api.desfazer(), { disabled: !(H()?.podeDesfazer?.(c.detalhes)), title: H()?.proximoResumo?.(c.detalhes) || '' }),
                btn('Novo turno', () => api.novoTurno(), { class: 'btn-secundario forja-acao-principal' })));
    }

    function renderizar(root, api) {
        if (!root) return;
        const c = api.contexto(), morte = blocoMorte(c, api);
        const grid = el('div', { class: 'forja-sessao-grid' },
            blocoVida(c, api), blocoStatusTurno(c, api), blocoAtaques(c, api),
            blocoRecursos(c, api), blocoMagiasEConsumiveis(c, api), blocoCondicoesEHistorico(c, api));
        root.replaceChildren(...[cabecalhoSessao(c, api), morte, grid].filter(Boolean));
    }

    return Object.freeze({ statusPV, resumoPreviaDescanso, renderizar });
})();
