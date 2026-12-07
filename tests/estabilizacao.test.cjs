const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { interfaceFicha, ficha, R, E, banco, magias, Storage, raiz } = require('./apoio.cjs');

const clicar = (app, texto, raizEl = app.w.document) => {
    const b = [...raizEl.querySelectorAll('button')].find(x => x.textContent === texto || x.getAttribute('aria-label') === texto);
    assert(b, 'Botão ausente: ' + texto);
    b.click();
};
const acionarDesfazer = app => {
    app.eval("mudarAba('pagina-sessao')");
    clicar(app, 'Desfazer última ação', app.w.document.getElementById('pagina-sessao'));
};

test('banco_phb.js: Kit de primeiros-socorros sem chave peso duplicada e valor correto', () => {
    const raw = fs.readFileSync(path.join(raiz, 'banco_phb.js'), 'utf8');
    const linha = raw.split(/\r?\n/).find(l => l.includes('Kit de primeiros-socorros'));
    assert.equal((linha.match(/"peso"/g) || []).length, 1);
    const kit = banco.equipamentos.equipamento_aventura.find(x => x.item === 'Kit de primeiros-socorros');
    assert.equal(kit.custo, '5 po');
    assert.equal(kit.peso, '1,5 kg');
});

test('ForjaRegras.ehConsumivel centraliza reconhecimento de consumíveis', () => {
    assert.equal(typeof R.ehConsumivel, 'function');
    assert.equal(R.ehConsumivel({ nome: 'Poção de Cura' }), true);
    assert.equal(R.ehConsumivel({ nome: 'Item Estranho', tipoPersonalizado: 'pocao' }), true);
    assert.equal(R.ehConsumivel({ nome: 'Couro' }), false);
});

test('desfazer compra de equipamento vestido, escudo e arma empunhada mantém estado válido', async t => {
    const e = ficha({ nome: 'Tank', classe: 'Guerreiro', nivel: 2, periciasClasse: ['Atletismo', 'Percepção'] });
    e.detalhes.moedas.po = 80;
    const app = await interfaceFicha(e); t.after(app.fechar);
    const comprou = nome => { app.eval('ForjaInterface.catalogo()'); clicar(app, 'Comprar ' + nome); app.eval('fecharModalEquipamentos()'); };

    comprou('Couro');
    app.eval("mudarAba('pagina-inventario')");
    clicar(app, 'Vestir Couro', app.w.document.getElementById('pagina-inventario'));
    acionarDesfazer(app);
    assert.doesNotThrow(() => app.eval('ForjaEstado.validar(capturarEstado())'));
    assert.equal(app.eval('salvamentoBloqueado'), false);
    if (app.eval("ForjaHistorico.proximoResumo(detalhesFicha)?.includes('Couro')")) {
        try { acionarDesfazer(app); } catch (_) { /* erro controlado aceito se bloqueado */ }
        assert.doesNotThrow(() => app.eval('ForjaEstado.validar(capturarEstado())'));
        assert.equal(app.eval('salvamentoBloqueado'), false);
    }

    comprou('Escudo');
    app.eval("mudarAba('pagina-inventario')");
    clicar(app, 'Empunhar Escudo', app.w.document.getElementById('pagina-inventario'));
    acionarDesfazer(app);
    assert.doesNotThrow(() => app.eval('ForjaEstado.validar(capturarEstado())'));
    assert.equal(app.eval('salvamentoBloqueado'), false);

    comprou('Adaga');
    app.eval("mudarAba('pagina-inventario')");
    clicar(app, 'Empunhar arma', app.w.document.getElementById('pagina-inventario'));
    acionarDesfazer(app);
    assert.doesNotThrow(() => app.eval('ForjaEstado.validar(capturarEstado())'));
    assert.equal(app.eval('salvamentoBloqueado'), false);
});

test('desfazer compra empilhada e pacote com itens pré-existentes preserva estoque anterior', async t => {
    const e = ficha({
        nome: 'Mochileiro',
        classe: 'Guerreiro',
        nivel: 2,
        periciasClasse: ['Atletismo', 'Percepção'],
        inventario: [
            { id: 'prev-moch', nome: 'Mochila', peso: 2.5, quantidade: 1 },
            { id: 'prev-toch', nome: 'Tocha', peso: 0.5, quantidade: 3 },
        ],
    });
    e.detalhes.moedas.po = 50;
    const app = await interfaceFicha(e); t.after(app.fechar);
    app.eval('ForjaInterface.catalogo()');
    clicar(app, 'Comprar Tocha');
    assert.equal(app.eval("inventarioPersonagem.find(x=>x.id==='prev-toch').quantidade"), 4);
    acionarDesfazer(app);
    assert.equal(app.eval("inventarioPersonagem.find(x=>x.id==='prev-toch').quantidade"), 3);
    assert.equal(app.eval('ForjaCampanha.dinheiroEmCobre(detalhesFicha.moedas)'), 5000);

    app.eval('ForjaInterface.catalogo()');
    clicar(app, 'Comprar Pacote de Explorador');
    assert.equal(app.eval('ForjaCampanha.dinheiroEmCobre(detalhesFicha.moedas)'), 4000);
    acionarDesfazer(app);
    assert.equal(app.eval('ForjaCampanha.dinheiroEmCobre(detalhesFicha.moedas)'), 5000);
    assert.equal(app.eval("inventarioPersonagem.find(x=>x.id==='prev-moch').quantidade"), 1);
    assert.equal(app.eval("inventarioPersonagem.find(x=>x.id==='prev-toch').quantidade"), 3);
    assert.equal(app.eval("inventarioPersonagem.some(x=>x.nome==='Saco de dormir')"), false);
    assert.equal(app.eval('detalhesFicha.transacoes.some(x=>x.nome==="Pacote de Explorador")'), false);
});

test('desfazer dano restaura Proteção Arcana e Forma Selvagem em absorção total, parcial e excedente', async t => {
    const abj = ficha({ nome: 'Abj', classe: 'Mago', subclasse: 'Escola de Abjuração', nivel: 5, atributos: { for: 8, des: 14, con: 14, int: 16, sab: 10, car: 12 }, recursos: { pvAtual: 30, pvTemporarios: 4 } });
    abj.detalhes.sessao.protecaoArcana = 10;
    const app = await interfaceFicha(abj); t.after(app.fechar);
    const aplicarTipado = q => {
        app.eval("mudarAba('pagina-sessao')");
        app.w.document.getElementById('forja-sessao-qtd-pv').value = String(q);
        clicar(app, 'Aplicar dano tipado', app.w.document.getElementById('pagina-sessao'));
    };
    aplicarTipado(6);
    assert.equal(app.eval('detalhesFicha.sessao.protecaoArcana'), 4);
    acionarDesfazer(app);
    assert.equal(app.eval('detalhesFicha.sessao.protecaoArcana'), 10);
    aplicarTipado(16);
    assert.equal(app.eval('detalhesFicha.sessao.protecaoArcana'), 0);
    assert.equal(app.eval('recursosPersonagem.pvTemporarios'), 0);
    assert.equal(app.eval('recursosPersonagem.pvAtual'), 28);
    acionarDesfazer(app);
    assert.equal(app.eval('detalhesFicha.sessao.protecaoArcana'), 10);
    assert.equal(app.eval('recursosPersonagem.pvTemporarios'), 4);
    assert.equal(app.eval('recursosPersonagem.pvAtual'), 30);

    const dru = ficha({ nome: 'Dru', classe: 'Druida', subclasse: 'Círculo da Lua', nivel: 4, periciasClasse: ['Natureza', 'Percepção'], recursos: { pvAtual: 24, pvTemporarios: 0 } });
    dru.detalhes.sessao.forma = { nome: 'Urso Pardo', pv: 34, pvAtual: 10, pvMax: 34, ca: 11 };
    const appD = await interfaceFicha(dru); t.after(appD.fechar);
    appD.eval("mudarAba('pagina-sessao')");
    appD.w.document.getElementById('forja-sessao-qtd-pv').value = '15';
    clicar(appD, 'Aplicar dano tipado', appD.w.document.getElementById('pagina-sessao'));
    assert.equal(appD.eval('detalhesFicha.sessao.forma'), null);
    assert.equal(appD.eval('recursosPersonagem.pvAtual'), 19);
    acionarDesfazer(appD);
    assert.equal(appD.eval('detalhesFicha.sessao.forma.pvAtual'), 10);
    assert.equal(appD.eval('recursosPersonagem.pvAtual'), 24);
});

test('venda, conjuração com economia de turno/concentração/truque/pacto, fúria e barreiras no histórico', async t => {
    const e = ficha({
        nome: 'Arcano',
        classe: 'Bruxo',
        subclasse: 'O Corruptor',
        nivel: 5,
        periciasClasse: ['Arcanismo', 'Enganação'],
        inventario: [{ id: 'ad-1', nome: 'Adaga', peso: 0.5, quantidade: 2 }],
    });
    e.detalhes.opcoes.multiclasse = true;
    e.detalhes.niveis = [{ classe: 'Bruxo', nivel: 3, subclasse: 'O Corruptor' }, { classe: 'Bárbaro', nivel: 2, subclasse: '' }];
    e.detalhes.magias.selecoes = [
        { id: magias.find(m => m.nome === 'Hex' || m.nome === 'Marca do Caçador' || m.nome === 'Bruxaria')?.id || 'magia-luz', fonte: 'classe:Bruxo', preparada: true },
        { id: 'magia-luz', fonte: 'classe:Bruxo', preparada: true },
    ];
    const mConc = magias.find(m => m.concentracao && m.nivel === 1 && m.classes.includes('Bruxo'));
    const mNConc = magias.find(m => m.concentracao && m.nivel === 0);
    if (mConc) e.detalhes.magias.selecoes.push({ id: mConc.id, fonte: 'classe:Bruxo', preparada: true });
    if (mNConc) e.detalhes.magias.selecoes.push({ id: mNConc.id, fonte: 'racial:test', preparada: true, sempre: true });

    const app = await interfaceFicha(e); t.after(app.fechar);
    app.eval("mudarAba('pagina-inventario')");
    clicar(app, 'Vender', app.w.document.getElementById('pagina-inventario'));
    const inpVenda = app.w.document.getElementById('forja-venda-valor');
    inpVenda.value = '100';
    inpVenda.dispatchEvent(new app.w.Event('input', { bubbles: true }));
    inpVenda.dispatchEvent(new app.w.Event('change', { bubbles: true }));
    clicar(app, 'Registrar venda');
    assert.equal(app.eval('ForjaCampanha.dinheiroEmCobre(detalhesFicha.moedas)'), 100);
    assert.equal(app.eval('inventarioPersonagem[0].quantidade'), 1);
    acionarDesfazer(app);
    assert.equal(app.eval('ForjaCampanha.dinheiroEmCobre(detalhesFicha.moedas)'), 0);
    assert.equal(app.eval('inventarioPersonagem[0].id'), 'ad-1');
    assert.equal(app.eval('inventarioPersonagem[0].quantidade'), 2);
    assert.equal(app.eval('detalhesFicha.transacoes.length'), 0);

    // Conjuração com espaço, turno, concentração e material
    app.eval("mudarAba('pagina-sessao')");
    if (mConc) {
        const lenAntes = app.eval('detalhesFicha.magias.historico.length');
        const chaveTurno = /bônus|bonus/i.test(mConc.tempo) ? 'bonusNivel' : 'outraNivel';
        const btnConj = [...app.w.document.querySelectorAll('#pagina-sessao button')].find(b => b.textContent === 'Conjurar' && b.closest('.forja-sessao-item')?.textContent.includes(mConc.nome));
        assert(btnConj, 'Botão Conjurar ausente para ' + mConc.nome);
        btnConj.click();
        const mat = app.w.document.getElementById('forja-conjurar-material');
        if (mat) { mat.value = 'sim'; mat.dispatchEvent(new app.w.Event('change')); }
        clicar(app, 'Confirmar lançamento');
        assert.equal(app.eval('detalhesFicha.magias.concentracao'), mConc.id);
        assert.equal(app.eval('detalhesFicha.magias.turno.' + chaveTurno), true);
        acionarDesfazer(app);
        assert.equal(app.eval('detalhesFicha.magias.concentracao'), null);
        assert.equal(app.eval('detalhesFicha.magias.turno.' + chaveTurno), false);
        assert.equal(app.eval('detalhesFicha.magias.historico.length'), lenAntes);
    }

    // Fúria registrada e barreira de descanso impede desfazer anterior
    clicar(app, 'Ativar fúria (1 uso)', app.w.document.getElementById('pagina-sessao'));
    assert.equal(app.eval('detalhesFicha.sessao.furia'), true);
    acionarDesfazer(app);
    assert.equal(app.eval('detalhesFicha.sessao.furia'), false);
    assert.equal(app.eval('detalhesFicha.gastos.furia || 0'), 0);

    clicar(app, 'Usar', app.w.document.getElementById('pagina-sessao'));
    clicar(app, 'Descanso curto', app.w.document.getElementById('pagina-sessao'));
    clicar(app, 'Concluir descanso curto');
    assert.equal(app.eval('ForjaHistorico.podeDesfazer(detalhesFicha)'), false);
});

test('diagnosticarStorage detecta corrupção simultânea sem sobrescrever e mantém compatibilidade antiga', () => {
    const ant = ficha({ nome: 'Antigo' });
    delete ant.detalhes.escolhas.etapaAtual;
    delete ant.detalhes.escolhas.historicoSessao;
    assert.doesNotThrow(() => E.validar(ant));

    const s = new Storage({
        'forjaPersonagens.ficha.v3': '{QUEBRADO',
        'forjaPersonagens.ficha.v3.backup': JSON.stringify(ant),
        'forjaPersonagens.colecao.v1': '{TAMBEM_QUEBRADO',
    });
    globalThis.ForjaEstado = E;
    globalThis.ForjaColecao = require('../js/colecao.js');
    const Persistencia = require('../js/persistencia-ux.js');
    assert.equal(typeof Persistencia.diagnosticarStorage, 'function');
    const diag = Persistencia.diagnosticarStorage(s, banco);
    assert.equal(diag.corrompidos.length, 2);
    assert.equal(diag.recuperaveis.length, 1);
    assert.equal(s.getItem('forjaPersonagens.ficha.v3'), '{QUEBRADO');
    assert.equal(s.getItem('forjaPersonagens.colecao.v1'), '{TAMBEM_QUEBRADO');
});
