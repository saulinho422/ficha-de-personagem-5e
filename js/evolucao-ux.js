const ForjaEvolucaoUX = (() => {
    'use strict';

    const R = () => (typeof ForjaRegras !== 'undefined' ? ForjaRegras : globalThis.ForjaRegras);
    const F = () => (typeof ForjaCampanha !== 'undefined' ? ForjaCampanha : globalThis.ForjaCampanha);
    const B = () => (typeof bancoDnD !== 'undefined' ? bancoDnD : globalThis.bancoDnD);
    const M = () => (typeof ForjaMagias !== 'undefined' ? ForjaMagias : globalThis.ForjaMagias);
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

    function resumirEspacos(ctx) {
        const esp = F().espacos(ctx, B());
        if (!esp.length) return 'Sem espaços';
        return esp.map(e => (e.tipo === 'pacto' ? 'P' : e.circulo + 'º') + ':' + e.max).join(' · ');
    }

    function novasCaracteristicas(ctxAtual, ctxNovo) {
        const atuais = new Set(F().caracteristicas(ctxAtual, B()).map(x => x.id || x.nome));
        return F().caracteristicas(ctxNovo, B()).filter(x => !atuais.has(x.id || x.nome)).map(x => x.nome);
    }

    function novosRecursos(ctxAtual, ctxNovo) {
        const ant = new Map(F().maxRecursos(ctxAtual, B()).map(r => [r.id, r.max]));
        return F().maxRecursos(ctxNovo, B())
            .filter(r => ant.get(r.id) !== r.max)
            .map(r => r.nome + ' (' + (ant.get(r.id) || 0) + ' → ' + (r.max === 1000000 ? '∞' : r.max) + ')');
    }

    function pendenciasNivel(ctxNovo, subclasseVal, validarPV) {
        const res = [];
        const temSub = (B().classes?.[ctxNovo.classe]?.subclasses || []).length > 0;
        if (ctxNovo.nivel >= R().nivelSubclasse(ctxNovo.classe) && temSub && !subclasseVal) res.push('Escolher subclasse');
        if (!validarPV) res.push('Definir PV dos novos níveis');
        return res;
    }

    function renderPreviaNivel(root, { ctxAtual, ctxNovo, subclasseVal = '', validarPV = true }) {
        if (!root) return;
        root.replaceChildren();
        const nAnt = F().nivelTotal(ctxAtual);
        const nNov = R().nivel(ctxNovo.nivel);
        const pvAnt = F().pvMaximos(ctxAtual, B());
        const pvNov = F().pvMaximos(ctxNovo, B());
        const profAnt = '+' + R().bonusProficiencia(nAnt);
        const profNov = '+' + R().bonusProficiencia(nNov);
        const feats = novasCaracteristicas(ctxAtual, ctxNovo);
        const recs = novosRecursos(ctxAtual, ctxNovo);
        const pends = pendenciasNivel(ctxNovo, subclasseVal, validarPV);

        const grid = el('div', { class: 'forja-previa-grid' },
            el('div', { class: 'forja-previa-item' }, el('small', {}, 'Nível'), el('strong', {}, nAnt + ' → ' + nNov)),
            el('div', { class: 'forja-previa-item' }, el('small', {}, 'Proficiência'), el('strong', {}, profAnt + ' → ' + profNov)),
            el('div', { class: 'forja-previa-item' }, el('small', {}, 'PV máximos'), el('strong', {}, pvAnt + ' → ' + pvNov)),
            el('div', { class: 'forja-previa-item' }, el('small', {}, 'Espaços'), el('strong', {}, resumirEspacos(ctxAtual) + ' → ' + resumirEspacos(ctxNovo))));

        const pvAtual = ctxAtual.recursos?.pvAtual ?? pvAnt;
        const card = el('section', { class: 'forja-previa-evolucao', 'aria-label': 'Prévia de evolução' },
            el('h4', {}, 'Prévia antes / depois'),
            grid,
            el('p', { class: 'forja-nota forja-previa-pv-nota' }, 'PV atual (' + pvAtual + '): não é restaurado ao subir de nível — o dano sofrido é preservado até descansar ou receber cura.'));
        if (feats.length) card.append(el('p', { class: 'forja-nota' }, el('strong', {}, 'Novas características: '), feats.join(', ')));
        if (recs.length) card.append(el('p', { class: 'forja-nota' }, el('strong', {}, 'Recursos alterados: '), recs.join(', ')));
        if (pends.length) card.append(el('p', { class: 'forja-erro-inline' }, 'Pendente: ' + pends.join(' · ')));
        root.append(card);
    }

    function tabela(linhas) {
        return el('table', {}, el('tbody', {}, linhas.map(l => el('tr', {}, l.map(x => el('td', {}, String(x)))))));
    }

    function formatarMorteTexto(morte) {
        const estado = morte.morto ? 'Morto' : morte.estavel ? 'Estável' : 'Em andamento';
        return 'Sucessos: ' + morte.sucessos + '/3 · Falhas: ' + morte.falhas + '/3 · ' + estado;
    }

    function paginaPrincipalPrint(api, op) {
        const { c, d, rec, inv, eq, ataques, tracos, calcAtaque, fmtBonus, camposHistoria, getVal } = api;
        const origem = c.subraca ? c.raca + ' (' + c.subraca + ')' : c.raca;
        const classesTxt = F().classes(c).map(e => e.classe + ' ' + e.nivel + (e.subclasse ? ' — ' + e.subclasse : '')).join(' / ');
        return el('section', { class: 'pagina' },
            el('h1', {}, c.nome),
            el('p', {}, origem + ' • ' + classesTxt),
            el('p', {}, 'Jogador: ' + (d.jogador || '—') + ' • ' + c.antecedente + ' • ' + c.alinhamento + ' • ' + (d.inspiracao ? 'Inspiração marcada' : 'Sem inspiração')),
            el('p', {}, 'Perfil: Livro do Jogador 2014 + Patrulheiro Revisado'),
            tabela(Object.entries(R().atributos(c, B()).valores).map(([s, v]) => [s.toUpperCase(), v, fmtBonus(R().modificador(v))])),
            tabela([['CA', getVal('display-ca'), 'Iniciativa', getVal('display-iniciativa'), 'Deslocamento', getVal('display-deslocamento') + ' m'], ['PV atuais', rec.pvAtual, 'PV máximos', F().pvMaximos(c, B()), 'Temporários', rec.pvTemporarios]]),
            el('p', {}, getVal('calculo-ca')),
            tabela(Object.keys(B().pericias).map(x => [x, getVal('valor-' + x), R().fontesPericias(c, B())[x].join(', ')])),
            el('p', {}, 'Percepção passiva ' + getVal('display-percepcao-passiva')),
            el('h3', {}, 'Salvaguardas'),
            tabela(Object.keys(R().ATRIBUTOS).map(s => [s.toUpperCase(), getVal('valor-salva-' + s)])),
            el('h3', {}, 'Ataques'),
            tabela(ataques.map(a => { const v = calcAtaque(a); return [a.nomeArma, v?.bonusAtaque !== undefined ? fmtBonus(v.bonusAtaque) : '—', v?.dano || '—']; })),
            el('h3', {}, 'Equipamento e moedas'),
            tabela(inv.map(x => [x.nome, x.quantidade, x.peso + ' kg', eq.armadura === x.id || eq.escudo === x.id ? 'Em uso' : 'Guardado'])),
            el('p', {}, Object.entries(d.moedas).map(([m, v]) => v + ' ' + m.toUpperCase()).join(' • ') + ' • Carga ' + F().peso(c, B()).total + ' kg'),
            el('h3', {}, 'Proficiências e idiomas'),
            ...Object.entries(R().proficiencias(c, B())).map(([tipo, v]) => el('p', {}, tipo + ': ' + v.join(', '))),
            el('h3', {}, 'Recursos e estado'),
            tabela(F().maxRecursos(c, B()).map(x => [x.nome, x.disponivel + '/' + x.max, x.recupera])),
            el('p', {}, 'Condições: ' + (d.sessao.condicoes.join(', ') || 'nenhuma') + ' • Exaustão ' + d.sessao.exaustao),
            el('p', {}, 'Testes contra a morte: ' + formatarMorteTexto(d.sessao.morte)),
            ...['tracos', 'ideais', 'vinculos', 'defeitos'].map(k => el('p', {}, camposHistoria[k] + ': ' + (d.historia[k] || '—'))),
            el('h3', {}, 'Características'),
            ...F().caracteristicas(c, B()).map(x => el('article', {}, el('strong', {}, x.nome + ' — ' + x.fonte + ' ' + x.nivel), op.efeitos ? el('p', {}, x.descricao) : null)),
            ...tracos.map(t => el('article', {}, el('strong', {}, t.nome), el('p', {}, t.descricao))));
    }

    function paginaHistoriaPrint(api) {
        const { d, camposHistoria } = api;
        const p = el('section', { class: 'pagina' }, el('h2', {}, 'História e apresentação'));
        const excluidos = new Set(['tesouro', 'adicionais', 'divindade', 'planos', 'estiloVida']);
        for (const [k, t] of Object.entries(camposHistoria)) {
            if (!excluidos.has(k)) p.append(el('h3', {}, t), el('p', {}, d.historia[k] || '—'));
        }
        for (const k of ['retrato', 'simbolo']) if (d.historia[k]) p.append(el('img', { src: d.historia[k], alt: k }));
        for (const cr of d.criaturas) p.append(el('h3', {}, cr.nome + ' — ' + cr.papel), el('p', {}, cr.pvAtual + '/' + cr.pv + ' PV\n' + cr.descricao));
        return p;
    }

    function paginaMagiasPrint(api, op) {
        const { c, d, fmtBonus } = api;
        const conc = M().find(x => x.id === d.magias.concentracao);
        const p = el('section', { class: 'pagina' }, el('h2', {}, 'Conjuração'), el('p', {}, 'Concentração atual: ' + (conc?.nome || 'nenhuma')), tabela(F().espacos(c, B()).map(e => [e.tipo, e.circulo, e.disponiveis + '/' + e.max])));
        for (const f of F().fontesConjuracao(c, B())) {
            p.append(el('h3', {}, f.nome + ' • ' + f.atributo.toUpperCase() + ' • CD ' + f.cd + ' • ataque ' + fmtBonus(f.ataque)));
            const todas = [...d.magias.selecoes, ...F().magiasFixas(c, M())].filter(x => x.fonte === f.id).sort((a, b) => M().find(m => m.id === a.id).nivel - M().find(m => m.id === b.id).nivel);
            for (const s of todas) {
                const m = M().find(x => x.id === s.id);
                p.append(el('article', {}, el('strong', {}, (s.preparada ? '● ' : '○ ') + m.nome + ' • ' + m.nivel + 'º'), el('p', {}, m.tempo + ' • ' + m.alcance + ' • ' + m.duracao + '\nComponentes: ' + m.componentes), op.efeitos ? el('p', {}, m.descricao) : null));
            }
        }
        return p;
    }

    function gerarDocumentoPrint(api, op) {
        const w = window.open('', '_blank');
        if (!w) throw Error('O navegador bloqueou a janela de impressão. Autorize pop-ups para este site e tente novamente.');
        w.opener = null;
        w.document.title = 'Ficha — ' + api.c.nome;
        const style = w.document.createElement('style');
        style.textContent = 'body{font:11.5pt Georgia,serif;line-height:1.45;color:#171717;margin:1cm}h1{font-size:24pt;margin:0 0 8pt}h2{border-bottom:2px solid #333;padding-bottom:3pt}h3{break-after:avoid;margin-top:14pt}section.pagina{break-before:page}section.pagina:first-child{break-before:auto}table{border-collapse:collapse;width:100%;margin:.6em 0}td,th{border:1px solid #aaa;padding:5px;text-align:left}tr,article{break-inside:avoid}p{white-space:pre-wrap;overflow-wrap:anywhere}img{max-width:5cm;max-height:7cm}small{font-size:9pt}article{margin:.8em 0}@page{size:A4;margin:1.2cm}@media print{.acoes{display:none}}';
        w.document.head.append(style);
        const add = node => w.document.body.append(w.document.importNode(node, true));
        if (op.principal) add(paginaPrincipalPrint(api, op));
        if (op.historia) add(paginaHistoriaPrint(api));
        if (op.magias) add(paginaMagiasPrint(api, op));
        add(el('p', { class: 'acoes' }, 'Use Imprimir e escolha “Salvar como PDF” para exportar.'));
        api.fecharDialogo();
        setTimeout(() => {
            try { w.focus(); w.print(); } catch (_) { /* janela já fechada */ }
        }, 50);
    }

    function abrirDialogoImpressao(api) {
        const op = { principal: true, historia: true, magias: true, efeitos: false };
        const erro = el('p', { class: 'forja-erro-inline', role: 'alert', hidden: true }, 'Selecione pelo menos uma página para gerar a versão de impressão.');
        const btnPrint = el('button', { type: 'button', class: 'btn-secundario forja-acao-principal', onclick: () => api.tentar(() => gerarDocumentoPrint(api.dados(), op)) }, 'Abrir versão de impressão');
        const validar = () => {
            const ok = op.principal || op.historia || op.magias;
            btnPrint.disabled = !ok;
            erro.hidden = ok;
        };
        const itens = [['principal', 'Página principal'], ['historia', 'História e apresentação'], ['magias', 'Conjuração'], ['efeitos', 'Incluir descrições completas das magias e características']];
        const lista = el('div', { class: 'forja-print-opcoes' }, itens.map(([k, rot]) =>
            el('label', { class: 'forja-print-check', for: 'forja-print-' + k },
                el('input', { id: 'forja-print-' + k, type: 'checkbox', checked: op[k], onchange: e => { op[k] = e.target.checked; validar(); } }),
                el('span', {}, rot))));
        const wrap = el('div', { class: 'forja-print-modal' }, lista, erro, btnPrint);
        validar();
        api.abrirDialogo('Conteúdo da impressão', wrap, 'impressao');
    }

    return Object.freeze({ renderPreviaNivel, abrirDialogoImpressao });
})();
