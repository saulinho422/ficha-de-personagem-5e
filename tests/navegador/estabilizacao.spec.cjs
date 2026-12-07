const { test, expect } = require('@playwright/test');
const { ficha } = require('../apoio.cjs');

async function abrirDireto(page, estado = ficha()) {
    await page.addInitScript(e => {
        if (!localStorage.getItem('forjaPersonagens.ficha.v3')) {
            localStorage.setItem('forjaPersonagens.ficha.v3', JSON.stringify(e));
        }
        sessionStorage.setItem('forjaPersonagens.abrirDireto', '1');
    }, estado);
    await page.goto('/');
    await expect(page.locator('#ficha-completa')).toBeVisible();
}

async function irAba(page, nome) {
    await page.locator('.menu-abas').getByRole('tab', { name: nome, exact: true }).click();
}

test('fechamento imediato após edição persiste alterações pendentes', async ({ browser }) => {
    const ctxRascunho = await browser.newContext();
    const rascunho = await ctxRascunho.newPage();
    await rascunho.goto('/');
    await expect(rascunho.locator('#criacao-rapida')).toBeVisible();
    await rascunho.locator('#nome-personagem').fill('Kaelen Rápido');
    await rascunho.close({ runBeforeUnload: true });

    const rascunho2 = await ctxRascunho.newPage();
    await rascunho2.goto('/');
    await expect(rascunho2.locator('#nome-personagem')).toHaveValue('Kaelen Rápido');
    await ctxRascunho.close();

    const ctxFicha = await browser.newContext();
    const fichaPg = await ctxFicha.newPage();
    await abrirDireto(fichaPg, ficha({ nome: 'Original' }));
    await irAba(fichaPg, 'Histórico e Traços');
    await fichaPg.locator('#forja-historia-historia').fill('Nasceu na fronteira norte.');
    await fichaPg.close({ runBeforeUnload: true });

    const fichaPg2 = await ctxFicha.newPage();
    await fichaPg2.addInitScript(() => sessionStorage.setItem('forjaPersonagens.abrirDireto', '1'));
    await fichaPg2.goto('/');
    await irAba(fichaPg2, 'Histórico e Traços');
    await expect(fichaPg2.locator('#forja-historia-historia')).toHaveValue('Nasceu na fronteira norte.');
    await ctxFicha.close();
});

test('conflito em 2 e 3 abas exige nova confirmação e salva backup sem loop', async ({ context }) => {
    const inicial = ficha({ nome: 'Grupo', recursos: { pvAtual: 10, pvTemporarios: 0 } });
    const pageA = await context.newPage();
    await abrirDireto(pageA, inicial);
    const pageB = await context.newPage();
    await abrirDireto(pageB, inicial);
    const pageC = await context.newPage();
    await abrirDireto(pageC, inicial);

    await irAba(pageA, 'Histórico e Traços');
    await pageA.locator('#forja-historia-historia').fill('Versão Aba A');

    await irAba(pageB, 'Histórico e Traços');
    await pageB.locator('#forja-historia-historia').fill('Versão Aba B');
    await pageB.evaluate(() => window.ForjaPersistencia?.flush?.());
    await expect(pageA.locator('#forja-conflito-aba')).toBeVisible();

    await irAba(pageC, 'Histórico e Traços');
    await pageC.locator('#forja-historia-historia').fill('Versão Aba C');
    await pageC.evaluate(() => window.ForjaPersistencia?.flush?.());

    await pageA.getByRole('button', { name: 'Manter alterações desta aba' }).click();
    await expect(pageA.locator('#forja-conflito-aba')).toBeVisible();
    await expect(pageA.locator('#toast-notificacao')).toContainText('Nova alteração concorrente detectada');

    await pageA.getByRole('button', { name: 'Manter alterações desta aba' }).click();
    await expect(pageA.locator('#forja-conflito-aba')).toHaveCount(0);
    await pageA.waitForTimeout(120);
    await expect(pageA.locator('#forja-conflito-aba')).toHaveCount(0);

    const backup = await pageA.evaluate(() => localStorage.getItem('forjaPersonagens.ficha.v3.conflito.backup'));
    const atual = await pageA.evaluate(() => JSON.parse(localStorage.getItem('forjaPersonagens.ficha.v3')).detalhes.historia.historia);
    expect(backup).toContain('Versão Aba C');
    expect(atual).toBe('Versão Aba A');
});

test('corrupção simultânea em ficha.v3 e colecao.v1 preserva brutos e lista tudo no alerta', async ({ page }) => {
    const bkp = ficha({ nome: 'Backup Válido' });
    await page.addInitScript(b => {
        localStorage.setItem('forjaPersonagens.ficha.v3', '{QUEBRADO_FICHA');
        localStorage.setItem('forjaPersonagens.ficha.v3.backup', JSON.stringify(b));
        localStorage.setItem('forjaPersonagens.colecao.v1', '{QUEBRADO_COLECAO');
        sessionStorage.setItem('forjaPersonagens.abrirDireto', '1');
    }, bkp);
    await page.goto('/');
    const alerta = page.locator('#alerta-salvamento');
    await expect(alerta).toBeVisible();
    await expect(alerta).toContainText('Ficha ativa (v3)');
    await expect(alerta).toContainText('Coleção de personagens (v1)');
    await expect(alerta).toContainText('Backup automático da ficha (v3)');
    const colRaw = await page.evaluate(() => localStorage.getItem('forjaPersonagens.colecao.v1'));
    expect(colRaw).toBe('{QUEBRADO_COLECAO');
});

test('desfazer atômico E2E para compra+vestir, pacote pré-existente e venda após recarga', async ({ page }) => {
    const guerreiro = ficha({
        nome: 'Bram',
        classe: 'Guerreiro',
        nivel: 2,
        periciasClasse: ['Atletismo', 'Percepção'],
        inventario: [
            { id: 'prev-moch', nome: 'Mochila', peso: 2.5, quantidade: 1 },
            { id: 'prev-toch', nome: 'Tocha', peso: 0.5, quantidade: 3 },
        ],
    });
    guerreiro.detalhes.moedas.po = 100;
    await abrirDireto(page, guerreiro);

    await page.getByRole('button', { name: 'Comprar equipamento', exact: true }).click();
    await page.getByRole('searchbox', { name: 'Buscar no catálogo' }).fill('Couro');
    await page.getByRole('button', { name: 'Comprar Couro', exact: true }).click();
    await page.getByRole('button', { name: 'Fechar catálogo' }).click();

    await irAba(page, 'Inventário');
    await page.getByRole('button', { name: 'Vestir Couro', exact: true }).click();
    await irAba(page, 'Modo Sessão');
    await page.getByRole('button', { name: 'Desfazer última ação', exact: true }).click();
    expect(await page.evaluate(() => window.eval('equipamentoPersonagem.armadura'))).toBeNull();
    await page.getByRole('button', { name: 'Desfazer última ação', exact: true }).click();
    expect(await page.evaluate(() => window.eval("inventarioPersonagem.some(x=>x.nome==='Couro')"))).toBe(false);
    expect(await page.evaluate(() => window.eval('salvamentoBloqueado'))).toBe(false);

    await irAba(page, 'Inventário');
    await page.getByRole('button', { name: 'Catálogo / comprar ou receber', exact: true }).click();
    await page.getByRole('searchbox', { name: 'Buscar no catálogo' }).fill('Pacote de Explorador');
    await page.getByRole('button', { name: 'Comprar Pacote de Explorador', exact: true }).click();
    await page.getByRole('button', { name: 'Fechar catálogo' }).click();

    await page.evaluate(() => sessionStorage.setItem('forjaPersonagens.abrirDireto', '1'));
    await page.reload();
    await irAba(page, 'Modo Sessão');
    await page.getByRole('button', { name: 'Desfazer última ação', exact: true }).click();
    const estado = await page.evaluate(() => JSON.parse(localStorage.getItem('forjaPersonagens.ficha.v3')));
    expect(estado.inventario.find(x => x.id === 'prev-moch').quantidade).toBe(1);
    expect(estado.inventario.find(x => x.id === 'prev-toch').quantidade).toBe(3);
    expect(estado.inventario.some(x => x.nome === 'Saco de dormir')).toBe(false);
    expect(estado.detalhes.transacoes.some(x => x.nome === 'Pacote de Explorador')).toBe(false);

    await irAba(page, 'Inventário');
    await page.locator('[data-item-id="prev-toch"]').getByRole('button', { name: 'Vender' }).click();
    await page.locator('#forja-venda-valor').fill('25');
    await page.getByRole('button', { name: 'Registrar venda', exact: true }).click();
    await irAba(page, 'Modo Sessão');
    await page.getByRole('button', { name: 'Desfazer última ação', exact: true }).click();
    const posVenda = await page.evaluate(() => JSON.parse(localStorage.getItem('forjaPersonagens.ficha.v3')));
    expect(posVenda.inventario.find(x => x.id === 'prev-toch').quantidade).toBe(3);
    expect(posVenda.detalhes.transacoes).toHaveLength(0);
});

test('desfazer dano com Proteção Arcana e estabilidade visual no catálogo e hub', async ({ page }) => {
    const abj = ficha({
        nome: 'Zed',
        classe: 'Mago',
        subclasse: 'Escola de Abjuração',
        nivel: 5,
        atributos: { for: 8, des: 14, con: 14, int: 16, sab: 10, car: 12 },
        recursos: { pvAtual: 30, pvTemporarios: 4 },
    });
    abj.detalhes.sessao.protecaoArcana = 10;
    await abrirDireto(page, abj);

    await irAba(page, 'Modo Sessão');
    await page.locator('.forja-detalhes summary', { hasText: 'Dano tipado' }).click();
    await page.locator('#forja-sessao-qtd-pv').fill('16');
    await page.getByRole('button', { name: 'Aplicar dano tipado', exact: true }).click();
    await page.getByRole('button', { name: 'Desfazer última ação', exact: true }).click();
    const depois = await page.evaluate(() => JSON.parse(localStorage.getItem('forjaPersonagens.ficha.v3')));
    expect(depois.detalhes.sessao.protecaoArcana).toBe(10);
    expect(depois.recursos.pvTemporarios).toBe(4);
    expect(depois.recursos.pvAtual).toBe(30);

    await page.getByRole('button', { name: 'Editar criação', exact: true }).click();
    await page.evaluate(() => window.mostrarEtapa(2));
    await page.locator('#forja-btn-origem-classe').click();
    const bgSticky = await page.locator('.forja-catalogo-barra-sticky').evaluate(el => getComputedStyle(el).backgroundColor);
    expect(bgSticky).not.toBe('rgba(0, 0, 0, 0)');
    expect(bgSticky).not.toBe('transparent');
    await page.getByRole('button', { name: 'Fechar diálogo', exact: true }).click();

    await page.getByRole('button', { name: 'Personagens', exact: true }).click();
    await page.locator('.forja-card-menu-btn').first().click();
    const menu = page.locator('.forja-card-menu').first();
    const tituloMenu = menu.locator('.forja-card-menu-titulo');
    await expect(tituloMenu).toBeVisible();
    await expect(tituloMenu).toHaveText('Zed');
    const dentroViewport = await menu.evaluate(el => {
        const r = el.getBoundingClientRect();
        return r.top >= 0 && r.bottom <= window.innerHeight;
    });
    expect(dentroViewport).toBe(true);
});
