const ForjaHistorico = (() => {
    'use strict';

    const camp = () => (typeof ForjaCampanha !== 'undefined' ? ForjaCampanha : globalThis.ForjaCampanha);
    const banco = () => (typeof bancoDnD !== 'undefined' ? bancoDnD : globalThis.bancoDnD);
    const estadoLib = () => (typeof ForjaEstado !== 'undefined' ? ForjaEstado : globalThis.ForjaEstado);
    const sessaoLib = () => (typeof ForjaSessao !== 'undefined' ? ForjaSessao : globalThis.ForjaSessao);
    const clone = v => JSON.parse(JSON.stringify(v));

    const LIMITE_HISTORICO = 40;
    const LIMITE_REVERSIVEL = 10;

    function lista(detalhes) {
        detalhes.escolhas ??= {};
        if (!Array.isArray(detalhes.escolhas.historicoSessao)) detalhes.escolhas.historicoSessao = [];
        return detalhes.escolhas.historicoSessao;
    }

    function registrar(detalhes, { tipo, resumo, reversivel = false, payload = null }) {
        const arr = lista(detalhes);
        arr.unshift({
            id: 'hist-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
            hora: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
            tipo: String(tipo || 'acao'),
            resumo: String(resumo || ''),
            reversivel: Boolean(reversivel && payload),
            payload: reversivel && payload ? clone(payload) : null,
        });
        if (arr.length > LIMITE_HISTORICO) arr.length = LIMITE_HISTORICO;
        arr.forEach((item, idx) => {
            if (idx >= LIMITE_REVERSIVEL) {
                item.reversivel = false;
                item.payload = null;
            }
        });
        return arr[0];
    }

    function capturarVida(detalhes, recursos) {
        return {
            pvAntes: recursos.pvAtual,
            tempAntes: recursos.pvTemporarios,
            sessaoAntes: clone(detalhes.sessao),
            concAntes: detalhes.magias.concentracao,
        };
    }

    function reverterVida(entrada, cand) {
        const p = entrada.payload;
        cand.recursos = { pvAtual: p.pvAntes, pvTemporarios: p.tempAntes };
        if (p.sessaoAntes) cand.detalhes.sessao = clone(p.sessaoAntes);
        else if (p.morteAntes) cand.detalhes.sessao.morte = { ...p.morteAntes };
        if (p.concAntes !== undefined) cand.detalhes.magias.concentracao = p.concAntes;
    }

    function restaurarSlotsSeVazios(cand, id, eqAntes, maosAntes) {
        if (eqAntes?.armadura === id && !cand.equipamento.armadura) cand.equipamento.armadura = id;
        if (eqAntes?.escudo === id && !cand.equipamento.escudo) cand.equipamento.escudo = id;
        const m = cand.detalhes.equipados || (cand.detalhes.equipados = { mao1: null, mao2: null, foco: null });
        ['mao1', 'mao2', 'foco'].forEach(k => { if (maosAntes?.[k] === id && !m[k]) m[k] = id; });
    }

    function reverterConsumivel(entrada, cand) {
        const p = entrada.payload;
        const atual = cand.inventario.find(x => x.id === p.id);
        if (atual) atual.quantidade += 1;
        else cand.inventario.push({ ...clone(p.item), quantidade: 1 });
        restaurarSlotsSeVazios(cand, p.id, p.equipamentoAntes, p.equipadosAntes);
    }

    function reverterEquipamento(entrada, cand) {
        const p = entrada.payload;
        const ids = new Set(cand.inventario.map(x => x.id));
        const eq = p.equipamentoAntes || {};
        const m = p.equipadosAntes || {};
        if ((eq.armadura && !ids.has(eq.armadura)) || (eq.escudo && !ids.has(eq.escudo))
            || Object.values(m).some(id => id && !ids.has(id))) {
            throw Error('Não é possível restaurar o equipamento: item não está mais no inventário.');
        }
        cand.equipamento = clone(eq);
        cand.detalhes.equipados = clone(m);
    }

    function reverterFuria(entrada, cand) {
        const p = entrada.payload;
        cand.detalhes.sessao.furia = Boolean(p.furiaAntes);
        if (p.gastosAntes) cand.detalhes.gastos = clone(p.gastosAntes);
    }

    function reverterRecurso(entrada, cand) {
        const p = entrada.payload;
        if (p.gastosAntes) cand.detalhes.gastos = clone(p.gastosAntes);
        else cand.detalhes.gastos[p.id] = Math.max(0, (cand.detalhes.gastos[p.id] || 0) - (p.delta || 0));
    }

    function reverterTurnosEHistoricoMagia(d, p) {
        if (p.turnoAntes) d.magias.turno = clone(p.turnoAntes);
        if (p.sessaoTurnoAntes) d.sessao.turno = clone(p.sessaoTurnoAntes);
        if (p.protecaoAntes !== undefined) d.sessao.protecaoArcana = p.protecaoAntes;
        if (!p.lancamentoData || !Array.isArray(d.magias.historico)) return;
        const idx = d.magias.historico.findIndex(x => x.data === p.lancamentoData);
        if (idx >= 0) d.magias.historico.splice(idx, 1);
    }

    function reverterMagia(entrada, cand) {
        const p = entrada.payload, d = cand.detalhes;
        if (p.magiasGastosAntes) d.magias.gastos = clone(p.magiasGastosAntes);
        else if (p.reserva && d.magias.gastos[p.reserva] > 0) d.magias.gastos[p.reserva] -= 1;
        if (p.gastosAntes) d.gastos = clone(p.gastosAntes);
        else if (p.gastoChave && d.gastos[p.gastoChave] > 0) d.gastos[p.gastoChave] -= 1;
        if (p.concAntes !== undefined) d.magias.concentracao = p.concAntes;
        else if (p.concentracaoAntes !== undefined) d.magias.concentracao = p.concentracaoAntes;
        reverterTurnosEHistoricoMagia(d, p);
    }

    function itemEmUso(cand, item, qtdRemover) {
        if (cand.equipamento.armadura === item.id || cand.equipamento.escudo === item.id) return true;
        if (Object.values(cand.detalhes.equipados || {}).includes(item.id)) return true;
        if (item.quantidade > qtdRemover) return false;
        const outrasCopias = cand.inventario.some(x => x.id !== item.id && x.nome === item.nome);
        return !outrasCopias && (cand.ataques || []).some(a => a.nomeArma === item.nome);
    }

    function resolverAlvosCompra(cand, p) {
        if (Array.isArray(p.itensAdicionados) && p.itensAdicionados.length) {
            return p.itensAdicionados.map(entry => ({
                item: cand.inventario.find(x => x.id === entry.id),
                nome: entry.nome,
                qtd: entry.quantidadeAdicionada,
            }));
        }
        return [{ item: cand.inventario.find(x => x.nome === p.nome && !x.origemKit), nome: p.nome, qtd: p.quantidade }];
    }

    function reverterCompra(entrada, cand) {
        const p = entrada.payload, F = camp();
        const alvos = resolverAlvosCompra(cand, p);
        for (const a of alvos) {
            if (!a.item || a.item.quantidade < a.qtd) throw Error('Não é possível desfazer a compra: "' + a.nome + '" já foi usado ou alterado.');
            if (itemEmUso(cand, a.item, a.qtd)) throw Error('Não é possível desfazer a compra: "' + a.nome + '" está equipado ou vinculado a ataque.');
        }
        for (const a of alvos) {
            if (a.item.quantidade === a.qtd) cand.inventario = cand.inventario.filter(x => x.id !== a.item.id);
            else a.item.quantidade -= a.qtd;
        }
        cand.detalhes.moedas = F.movimentarCarteira(cand.detalhes.moedas, p.cobreTotal);
        if (p.transacaoData && Array.isArray(cand.detalhes.transacoes)) {
            const idx = cand.detalhes.transacoes.findIndex(t => t.tipo === 'compra' && t.data === p.transacaoData);
            if (idx >= 0) cand.detalhes.transacoes.splice(idx, 1);
        }
    }

    function reverterVenda(entrada, cand) {
        const p = entrada.payload, F = camp();
        if (F.dinheiroEmCobre(cand.detalhes.moedas) < p.cobreTotal) {
            throw Error('Moedas insuficientes para desfazer a venda.');
        }
        cand.detalhes.moedas = F.movimentarCarteira(cand.detalhes.moedas, -p.cobreTotal);
        const atual = cand.inventario.find(x => x.id === p.id);
        if (atual) atual.quantidade += p.quantidade;
        else cand.inventario.push({ ...clone(p.item), quantidade: p.quantidade });
        restaurarSlotsSeVazios(cand, p.id, p.equipamentoAntes, p.equipadosAntes);
        if (p.transacaoData && Array.isArray(cand.detalhes.transacoes)) {
            const idx = cand.detalhes.transacoes.findIndex(t => t.tipo === 'venda' && t.data === p.transacaoData);
            if (idx >= 0) cand.detalhes.transacoes.splice(idx, 1);
        }
    }

    const REVERSORES = {
        dano: reverterVida,
        cura: reverterVida,
        pv_temp: reverterVida,
        consumivel: reverterConsumivel,
        equipamento: reverterEquipamento,
        furia: reverterFuria,
        recurso: reverterRecurso,
        magia: reverterMagia,
        espaco: reverterMagia,
        compra: reverterCompra,
        venda: reverterVenda,
    };

    function podeDesfazer(detalhes) {
        const primeiro = lista(detalhes)[0];
        return Boolean(primeiro && primeiro.reversivel && primeiro.payload && REVERSORES[primeiro.tipo]);
    }

    function proximoResumo(detalhes) {
        const primeiro = lista(detalhes)[0];
        return primeiro ? primeiro.resumo : '';
    }

    function restaurarRollback(api, rb) {
        api.setDetalhes(rb.detalhes);
        api.setRecursos(rb.recursos);
        api.setInventario?.(rb.inventario);
        api.setEquipamento?.(rb.equipamento);
    }

    function snapshotHost(api) {
        return {
            detalhes: api.detalhes(),
            recursos: api.recursos?.() || {},
            inventario: api.inventario(),
            equipamento: api.equipamentoEstado?.() || api.equipamento?.() || {},
        };
    }

    function desfazerUltimo(api) {
        const rb = snapshotHost(api), entrada = lista(rb.detalhes)[0];
        if (!entrada) throw Error('Nenhuma operação registrada no histórico.');
        if (!podeDesfazer(rb.detalhes)) throw Error('A última operação (' + entrada.resumo + ') não pode ser desfeita automaticamente.');
        const cand = { ...clone(rb), ataques: api.ataques?.() || [] };
        REVERSORES[entrada.tipo](entrada, cand);
        lista(cand.detalhes).shift();
        if (api.montarEstado) estadoLib().validar(api.montarEstado(cand));
        else camp().validarDetalhes(cand.detalhes);
        try {
            restaurarRollback(api, cand);
            api.salvarAgora?.();
            return entrada;
        } catch (err) {
            restaurarRollback(api, rb);
            throw err;
        }
    }

    function criarAcoesSessao(host) {
        const executar = fn => { try { fn(); } catch (e) { host.toast(e.message, 'aviso'); } };
        const regVida = (tipo, res, antes) => registrar(host.detalhes(), { tipo, resumo: res, reversivel: true, payload: antes });
        const aplicarTipado = (qtd, tipo) => {
            const antes = capturarVida(host.detalhes(), host.recursos());
            const out = sessaoLib().sofrerDano(host.contexto(), banco(), host.recursos(), Math.max(1, qtd), tipo);
            host.setDetalhes(out.detalhes);
            host.setRecursos(out.recursos);
            regVida('dano', 'Dano ' + tipo + ' (−' + out.danoAplicado + ' PV)', antes);
            host.aposPV(); host.atualizarDisplayPV(); host.salvarAgora();
            const msg = out.danoAplicado === 0 ? 'Imunidade/proteção absorveu todo o dano (' + tipo + ').' : 'Dano ' + tipo + ' aplicado: ' + out.danoAplicado + ' PV.';
            host.toast(msg, 'sucesso');
        };
        const usarRec = (x, delta) => {
            const gastosAntes = clone(host.detalhes().gastos);
            host.setDetalhes(camp().gastar(host.contexto(), banco(), x.id, delta));
            if (delta > 0) registrar(host.detalhes(), { tipo: 'recurso', resumo: 'Usou ' + x.nome, reversivel: true, payload: { id: x.id, delta, gastosAntes } });
            else registrar(host.detalhes(), { tipo: 'recurso_devolucao', resumo: 'Devolveu uso de ' + x.nome, reversivel: false });
            host.aplicar(); host.salvarAgora();
            host.toast(x.nome + (delta > 0 ? ': uso registrado.' : ': uso devolvido.'), 'sucesso');
        };
        const alternarAcao = tipo => {
            const d = host.detalhes();
            if (d.sessao.turno?.[tipo]) { d.sessao.turno[tipo] = false; host.aplicar(); return; }
            host.setDetalhes(sessaoLib().usarAcao(host.contexto(), tipo));
            host.aplicar();
        };
        const toggleFuria = () => {
            const d = host.detalhes(), furiaAntes = Boolean(d.sessao.furia), gastosAntes = clone(d.gastos);
            if (!furiaAntes) host.setDetalhes(camp().gastar(host.contexto(), banco(), 'furia'));
            host.detalhes().sessao.furia = !furiaAntes;
            registrar(host.detalhes(), { tipo: 'furia', resumo: !furiaAntes ? 'Ativou Fúria' : 'Encerrou Fúria', reversivel: true, payload: { furiaAntes, gastosAntes } });
            host.aplicar(); host.salvarAgora();
        };
        const desfazer = () => {
            const entrada = desfazerUltimo({
                contexto: host.contexto, detalhes: host.detalhes, setDetalhes: host.setDetalhes,
                recursos: host.recursos, setRecursos: host.setRecursos, inventario: host.inventario,
                setInventario: host.setInventario, equipamentoEstado: host.equipamentoEstado,
                setEquipamento: host.setEquipamento, ataques: host.ataques,
                montarEstado: host.montarEstado, salvarAgora: host.salvarAgora,
            });
            host.atualizarDisplayPV(); host.aplicar(); host.salvarAgora();
            host.toast('Desfeito: ' + entrada.resumo, 'sucesso');
        };
        return {
            contexto: host.contexto, equipamento: host.equipamento, ataques: host.ataques, calcularAtaque: host.calcularAtaque,
            definirMorte: (k, v) => executar(() => host.definirMorte(k, v)), limparMorte: () => executar(host.limparMorte),
            aplicarDano: q => executar(() => host.confirmarPV('pvAtual', 'dano', -Math.abs(q))),
            aplicarCura: q => executar(() => host.confirmarPV('pvAtual', 'cura', Math.abs(q))),
            definirTemp: v => executar(() => host.confirmarPV('pvTemporarios', 'valor', Math.max(0, Math.min(1000000, v)))),
            aplicarDanoTipado: (q, t) => executar(() => aplicarTipado(q, t)),
            alternarInspiracao: () => { host.detalhes().inspiracao = !host.detalhes().inspiracao; host.aplicar(); },
            alternarAcaoTurno: t => executar(() => alternarAcao(t)),
            novoTurno: () => { host.setDetalhes(sessaoLib().novoTurno(host.contexto())); registrar(host.detalhes(), { tipo: 'turno', resumo: 'Novo turno iniciado', reversivel: false }); host.aplicar(); host.toast('Novo turno iniciado.', 'sucesso'); },
            encerrarConcentracao: () => { host.detalhes().magias.concentracao = null; registrar(host.detalhes(), { tipo: 'concentracao', resumo: 'Concentração encerrada', reversivel: false }); host.aplicar(); },
            abrirAtaque: host.abrirAtaque, abrirDescanso: host.abrirDescanso, abrirDialogo: host.abrirDialogo,
            usarRecurso: x => executar(() => usarRec(x, 1)), devolverRecurso: x => executar(() => usarRec(x, -1)),
            alternarFuria: () => executar(toggleFuria),
            conjurar: host.conjurar, irParaTab: host.irParaTab, consumir: id => executar(() => host.consumir(id)),
            alternarCondicao: nome => { const d = host.detalhes(), l = d.sessao.condicoes, i = l.indexOf(nome); if (i >= 0) l.splice(i, 1); else l.push(nome); if (['Incapacitado', 'Atordoado', 'Paralisado', 'Inconsciente', 'Petrificado'].includes(nome) && l.includes(nome)) d.magias.concentracao = null; registrar(d, { tipo: 'condicao', resumo: 'Condições alteradas (' + nome + ')', reversivel: false }); host.aplicar(); },
            definirExaustao: n => { host.detalhes().sessao.exaustao = Math.max(0, Math.min(6, n)); registrar(host.detalhes(), { tipo: 'exaustao', resumo: 'Exaustão nível ' + host.detalhes().sessao.exaustao, reversivel: false }); host.aplicar(); },
            desfazer: () => executar(desfazer),
        };
    }

    function registrarPV(detalhes, { chave, tipo, valor, antes }) {
        const mapa = { pvTemporarios: ['pv_temp', 'PV temp.: ' + valor], dano: ['dano', 'Dano (−' + Math.abs(valor) + ' PV)'], cura: ['cura', 'Cura (+' + Math.abs(valor) + ' PV)'] };
        const [kind, desc] = mapa[chave === 'pvTemporarios' ? 'pvTemporarios' : tipo] || ['cura', 'PV: ' + valor];
        return registrar(detalhes, { tipo: kind, resumo: desc, reversivel: true, payload: antes });
    }

    return Object.freeze({ lista, registrar, registrarPV, capturarVida, podeDesfazer, proximoResumo, desfazerUltimo, criarAcoesSessao, LIMITE_HISTORICO, LIMITE_REVERSIVEL });
})();
