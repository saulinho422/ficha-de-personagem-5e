const { test, expect } = require('@playwright/test');
const { ficha } = require('../apoio.cjs');

async function abrirFichaDireta(page, estado) {
    await page.addInitScript(e => {
        if (!localStorage.getItem('forjaPersonagens.ficha.v3')) {
            localStorage.setItem('forjaPersonagens.ficha.v3', JSON.stringify(e));
        }
        sessionStorage.setItem('forjaPersonagens.abrirDireto', '1');
    }, estado);
    await page.goto('/');
    await expect(page.locator('#ficha-completa')).toBeVisible();
}

test('hub pesquisa, filtra concluídos/rascunhos, ordena e restaura etapa do rascunho', async ({ page }) => {
    const pronto = ficha({ nome: 'Elara Luz', nivel: 5, classe: 'Mago', subclasse: 'Escola de Evocação', raca: 'Elfo', subraca: 'Elfo da Floresta' });
    pronto.detalhes.id = 'hero-pronto';
    pronto.detalhes.escolhas.ultimoAcesso = '2026-12-06T10:00:00.000Z';
    const rascunho = ficha({ nome: 'Braum Ferro', nivel: 2, classe: 'Guerreiro', subclasse: '', raca: 'Anão', subraca: 'Anão da Montanha', periciasClasse: ['Atletismo', 'Percepção'], fichaGerada: false });
    rascunho.detalhes.id = 'hero-rascunho';
    rascunho.detalhes.escolhas.etapaAtual = 4;
    rascunho.detalhes.escolhas.ultimoAcesso = '2026-12-06T12:00:00.000Z';

    await page.addInitScript(({ p, r }) => {
        if (!localStorage.getItem('forjaPersonagens.colecao.v1')) {
            localStorage.setItem('forjaPersonagens.ficha.v3', JSON.stringify(p));
            localStorage.setItem('forjaPersonagens.colecao.v1', JSON.stringify({ schemaVersion: 1, personagens: [p, r], lixeira: [] }));
        }
    }, { p: pronto, r: rascunho });

    await page.goto('/');
    await expect(page.locator('.forja-heroi-card')).toHaveCount(2);
    await expect(page.locator('.forja-heroi-card').first()).toContainText('Último utilizado');
    await expect(page.locator('.forja-heroi-card', { hasText: 'Braum Ferro' })).toContainText('Etapa 4 de 9');

    await page.getByRole('button', { name: /Rascunhos/ }).click();
    await expect(page.locator('.forja-heroi-card')).toHaveCount(1);
    await expect(page.locator('.forja-heroi-card')).toContainText('Braum Ferro');

    await page.getByRole('button', { name: /Todos/ }).click();
    await page.getByRole('searchbox', { name: /Pesquisar personagens/ }).fill('Mago');
    await expect(page.locator('.forja-heroi-card')).toHaveCount(1);
    await page.getByRole('searchbox', { name: /Pesquisar personagens/ }).fill('');

    await page.locator('#forja-hub-ordem').selectOption('nome');
    await expect(page.locator('.forja-heroi-card').first()).toContainText('Braum Ferro');
    await page.getByRole('button', { name: 'Continuar criação', exact: true }).click();
    await expect(page.locator('#criacao-rapida')).toBeVisible();
    await expect(page.locator('[aria-current="step"]')).toHaveAttribute('data-passo', '4');

    await page.reload();
    await expect(page.locator('#forja-hub')).toBeVisible();
    await expect(page.locator('.forja-heroi-card', { hasText: 'Braum Ferro' })).toContainText('Etapa 4 de 9');
    await page.getByRole('button', { name: 'Continuar criação', exact: true }).click();
    await expect(page.locator('[aria-current="step"]')).toHaveAttribute('data-passo', '4');
});

test('iniciante: glossário, comparação de classes, avisos de impacto e preservação de atributos', async ({ page }) => {
    await page.goto('/');
    await page.getByPlaceholder('Digite o nome').fill('Alden');
    await page.getByRole('button', { name: 'Continuar', exact: true }).click();

    await page.getByRole('button', { name: /^Escolher Classe:/ }).click();
    const dialogo = page.locator('#forja-dialogo');
    await dialogo.getByRole('button', { name: 'Complexidade: Baixa' }).click();
    await dialogo.getByRole('button', { name: 'Comparar' }).nth(0).click();
    await dialogo.getByRole('button', { name: 'Comparar' }).nth(1).click();
    await expect(dialogo.locator('.forja-comparacao-tabela')).toBeVisible();
    await dialogo.getByRole('option', { name: 'Guerreiro' }).click();

    await page.getByRole('button', { name: /^Escolher Raça:/ }).click();
    await dialogo.getByRole('option', { name: 'Anão' }).click();
    await page.getByRole('button', { name: /^Escolher Escolha a sub-raça:/ }).click();
    await dialogo.getByRole('option', { name: 'Anão da Montanha' }).click();
    await page.locator('.etapa-criacao.ativa').getByRole('button', { name: 'Continuar', exact: true }).click();

    await page.getByRole('button', { name: /Explicar: Modificador/ }).click();
    await expect(dialogo).toContainText('Modificador de Atributo');
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: /^Escolher Método de atributos:/ }).click();
    await page.locator('.forja-seletor-dialogo').getByRole('option', { name: 'Conjunto padrão', exact: true }).click();
    await page.getByRole('button', { name: 'Sugerir distribuição pela classe' }).click();
    await expect(page.locator('#attr-for')).toHaveValue('15');
    await page.locator('.etapa-criacao.ativa').getByRole('button', { name: 'Continuar', exact: true }).click();
    await page.locator('#lista-pericias-criacao input[type="checkbox"]').nth(0).check();
    await page.locator('#lista-pericias-criacao input[type="checkbox"]').nth(1).check();
    await page.locator('.etapa-criacao.ativa').getByRole('button', { name: 'Continuar', exact: true }).click();

    await page.getByRole('button', { name: /^Escolher Antecedente:/ }).click();
    await page.locator('.forja-seletor-dialogo').getByRole('option', { name: 'Soldado', exact: true }).click();
    await expect(page.locator('#resumo-antecedente')).toBeVisible();
});

test('Modo Sessão: dano rápido, dano tipado com resistência, 0 PV, economia de turno, descanso e desfazer', async ({ page }) => {
    const hero = ficha({ nome: 'Thrak', raca: 'Anão', subraca: 'Anão da Montanha', classe: 'Guerreiro', subclasse: 'Campeão', nivel: 3, periciasClasse: ['Atletismo', 'Percepção'], recursos: { pvAtual: 24, pvTemporarios: 0 } });
    await abrirFichaDireta(page, hero);

    await page.getByRole('tab', { name: 'Modo Sessão', exact: true }).click();
    await expect(page.locator('#pagina-sessao')).toContainText('Saudável');
    await expect(page.locator('#pagina-sessao .forja-sessao-metrica', { hasText: 'Iniciativa' }).locator('strong')).toHaveText(/^[+−]\d+$/);

    await page.locator('#pagina-sessao').getByRole('button', { name: '−5', exact: true }).click();
    await expect(page.locator('#pagina-sessao .forja-sessao-pv-principal')).toContainText('19');

    await page.locator('#pagina-sessao').getByRole('button', { name: 'Desfazer última ação', exact: true }).click();
    await expect(page.locator('#pagina-sessao .forja-sessao-pv-principal')).toContainText('24');

    await page.locator('#pagina-sessao summary', { hasText: 'Dano tipado' }).click();
    await page.locator('#forja-sessao-qtd-pv').fill('10');
    await page.locator('#forja-sessao-tipo-dano').selectOption('veneno');
    await page.getByRole('button', { name: 'Aplicar dano tipado', exact: true }).click();
    await expect(page.locator('#pagina-sessao .forja-sessao-pv-principal')).toContainText('19');

    await page.locator('#forja-sessao-qtd-pv').fill('25');
    await page.locator('#pagina-sessao').getByRole('button', { name: 'Aplicar dano', exact: true }).click();
    await expect(page.locator('#pagina-sessao')).toContainText('Caído — 0 PV');
    await expect(page.locator('.forja-sessao-morte')).toBeVisible();
    await page.locator('.forja-sessao-morte-ponto').nth(0).click();
    await expect(page.locator('.forja-sessao-morte-ponto').nth(0)).toHaveClass(/marcado/);

    await page.locator('#pagina-sessao').getByRole('button', { name: 'Ação', exact: true }).click();
    await expect(page.locator('.forja-turno-btn.usada')).toHaveCount(1);
    await page.locator('#pagina-sessao').getByLabel('Economia de turno').getByRole('button', { name: 'Novo turno', exact: true }).click();
    await expect(page.locator('.forja-turno-btn.usada')).toHaveCount(0);

    await page.locator('#pagina-sessao').getByRole('button', { name: 'Descanso longo', exact: true }).click();
    await expect(page.locator('#forja-dialogo')).toContainText('PV restaurados');
    await page.getByRole('button', { name: 'Concluir descanso longo', exact: true }).click();
    await expect(page.locator('#pagina-sessao')).toContainText('Saudável');
});

test('inventário integrado: busca, filtro, empunhar arma -> ataque, compra quantidade×total e tesouro', async ({ page }) => {
    const hero = ficha({ nome: 'Kaelen', classe: 'Guerreiro', nivel: 2, periciasClasse: ['Atletismo', 'Percepção'], inventario: [{ id: 'espada-1', nome: 'Espada Longa', peso: 1.5, quantidade: 1 }, { id: 'tocha-1', nome: 'Tocha', peso: 0.5, quantidade: 3 }] });
    hero.detalhes.moedas.po = 30;
    await abrirFichaDireta(page, hero);

    await page.getByRole('tab', { name: 'Inventário', exact: true }).click();
    await page.locator('#pagina-inventario').getByRole('searchbox', { name: 'Pesquisar no inventário' }).fill('Espada');
    await expect(page.locator('#pagina-inventario .forja-item-detalhe')).toHaveCount(1);
    await page.getByRole('button', { name: 'Empunhar arma', exact: true }).click();
    await expect(page.locator('#forja-dialogo')).toContainText('configurar o ataque');
    await page.locator('#forja-dialogo').getByRole('button', { name: 'Configurar ataque', exact: true }).click();
    await expect(page.locator('#modal-ataque')).toBeVisible();
    await expect(page.locator('#ataque-arma')).toHaveValue('Espada Longa');
    await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
    await expect(page.locator('#lista-ataques')).toContainText('Empunhada');

    await page.getByRole('button', { name: /Catálogo \/ comprar ou receber/ }).click();
    await page.getByRole('searchbox', { name: 'Buscar no catálogo' }).fill('Adaga');
    const rowAdaga = page.locator('.item-catalogo', { hasText: 'Adaga' }).first();
    await rowAdaga.getByRole('spinbutton', { name: /Quantidade de Adaga/ }).fill('3');
    await expect(rowAdaga).toContainText('Total: 6 PO');
    await rowAdaga.getByRole('button', { name: 'Comprar Adaga', exact: true }).click();
    await expect(page.locator('#catalogo-saldo')).toHaveText('24 PO');
    await rowAdaga.getByRole('button', { name: /Receber Adaga sem custo/ }).click();
    await expect(page.locator('#catalogo-saldo')).toHaveText('24 PO');
});

test('catálogo de magias >70 resultados paginado, filtros, evolução com Escape e impressão', async ({ page }) => {
    const hero = ficha({ nome: 'Lyra Arcana', classe: 'Mago', subclasse: 'Escola de Evocação', nivel: 5 });
    hero.detalhes.magias.selecoes = [
        { id: 'magia-luz', fonte: 'classe:Mago', preparada: true },
        { id: 'magia-bola-de-fogo', fonte: 'classe:Mago', preparada: true },
    ];
    await abrirFichaDireta(page, hero);

    await page.getByRole('tab', { name: 'Magias', exact: true }).click();
    await page.getByRole('button', { name: /Escolher magias — Mago/ }).click();
    const status = page.locator('#forja-dialogo [role="status"]');
    await expect(status).toContainText('Exibindo 40 de');
    await page.getByRole('button', { name: /Mostrar todas/ }).click();
    const cards = await page.locator('#forja-dialogo .forja-item-detalhe').count();
    expect(cards).toBeGreaterThan(70);
    await page.keyboard.press('Escape');

    await page.getByRole('tab', { name: 'Status Principais', exact: true }).click();
    await page.getByRole('button', { name: 'Gerenciar nível', exact: true }).click();
    await page.locator('#novo-nivel-personagem').fill('6');
    await page.locator('#novo-nivel-personagem').dispatchEvent('change');
    await expect(page.locator('#forja-previa-evolucao')).toContainText('5 → 6');
    await page.getByRole('button', { name: 'Usar média 4', exact: true }).click();
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('forjaPersonagens.ficha.v3')).detalhes.ganhosPV['Mago-6'])).toBeUndefined();

    await page.getByRole('button', { name: 'Imprimir / PDF', exact: true }).click();
    for (const id of ['#forja-print-principal', '#forja-print-historia', '#forja-print-magias']) {
        await page.locator(id).uncheck();
    }
    await expect(page.getByRole('button', { name: 'Abrir versão de impressão', exact: true })).toBeDisabled();
    await expect(page.locator('#forja-dialogo [role="alert"]')).toContainText('pelo menos uma página');
});

test('service worker carrega offline, preserva caches externos e 7 viewports ficam sem overflow', async ({ browser, browserName }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    try {
        const hero = fichaMulticlasse20();
        await page.addInitScript(e => {
            localStorage.setItem('forjaPersonagens.ficha.v3', JSON.stringify(e));
            sessionStorage.setItem('forjaPersonagens.abrirDireto', '1');
        }, hero);

        const t0 = Date.now();
        await page.goto('/');
        await expect(page.locator('#ficha-completa')).toBeVisible();
        const renderMs = Date.now() - t0;
        expect(renderMs).toBeLessThan(8000);

        const diagSW = await page.evaluate(async () => {
            await caches.open('cache-externo-teste').then(c => c.put('/teste-externo', new Response('ok')));
            const reg = await navigator.serviceWorker.ready;
            const chaves = await caches.keys();
            const cachedIndex = await caches.match('./index.html');
            return { ativo: Boolean(reg.active), chaves, indexStatus: cachedIndex ? cachedIndex.status : 0 };
        });
        expect(diagSW.ativo).toBe(true);

        if (browserName === 'webkit') {
            // Limitação do WebKit WinCairo no Playwright: setOffline(true) aborta page.reload antes do intercept de SW.
            expect(diagSW.chaves).toContain('forja-5e-pwa-v8');
            expect(diagSW.indexStatus).toBe(200);
            expect(await page.evaluate(() => caches.has('cache-externo-teste'))).toBe(true);
        } else {
            await context.setOffline(true);
            await page.reload();
            await expect(page.locator('#display-nome')).toHaveText('Arquimago Multiclasse');
            expect(await page.evaluate(() => caches.has('cache-externo-teste'))).toBe(true);
            await context.setOffline(false);
        }

        const viewports = [[360, 800], [390, 844], [412, 915], [768, 1024], [1024, 768], [1366, 768], [1920, 1080]];
        for (const [width, height] of viewports) {
            await page.setViewportSize({ width, height });
            const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
            expect(overflow, 'Overflow em ' + width + 'x' + height).toBe(false);
        }
    } finally {
        await context.close();
    }
});

function fichaMulticlasse20() {
    const base = ficha({ nome: 'Arquimago Multiclasse', classe: 'Mago', subclasse: 'Escola de Evocação', nivel: 20 });
    base.detalhes.opcoes.multiclasse = true;
    base.detalhes.niveis = [
        { classe: 'Mago', nivel: 15, subclasse: 'Escola de Evocação' },
        { classe: 'Guerreiro', nivel: 5, subclasse: 'Campeão' },
    ];
    base.detalhes.magias.selecoes = [
        { id: 'magia-luz', fonte: 'classe:Mago', preparada: true },
        { id: 'magia-bola-de-fogo', fonte: 'classe:Mago', preparada: true },
    ];
    return base;
}

test('regressão: celular com ficha incompatível não fica em branco, stepper desktop alinha, XP/scroll e modal de magias', async ({ browser }) => {
    const ctxMob = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    try {
        const mobPage = await ctxMob.newPage();
        await mobPage.addInitScript(() => {
            const invalida = { schemaVersion: 3, perfilRegras: 'invalido', nome: 'Antigo', nivel: 1, raca: 'Humano', classe: 'Guerreiro', alinhamento: 'Neutro', antecedente: 'Soldado', atributos: { for: 10, des: 10, con: 10, int: 10, sab: 10, car: 10 }, fichaGerada: true, detalhes: { id: 'inv-1' } };
            localStorage.setItem('forjaPersonagens.ficha.v3', JSON.stringify(invalida));
            localStorage.setItem('forjaPersonagens.colecao.v1', JSON.stringify({ schemaVersion: 1, personagens: [invalida], lixeira: [] }));
        });
        await mobPage.goto('/');
        await expect(mobPage.locator('html')).not.toHaveClass(/forja-ocultar-criacao/);
        await expect(mobPage.locator('#alerta-salvamento')).toBeVisible();
        await expect(mobPage.locator('#criacao-rapida')).toBeVisible();
    } finally {
        await ctxMob.close();
    }

    const ctxDesk = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    try {
        const page = await ctxDesk.newPage();
        await page.goto('/');
        await expect(page.locator('#criacao-rapida')).toBeVisible();

        const rects = await page.evaluate(() => {
            const p = document.querySelector('.progresso-criacao').getBoundingClientRect();
            const e = document.querySelector('.etapa-criacao.ativa').getBoundingClientRect();
            return { progTop: p.top, etapaTop: e.top, progLeft: p.left, etapaLeft: e.left };
        });
        expect(Math.abs(rects.progTop - rects.etapaTop)).toBeLessThan(40);
        expect(rects.progLeft).toBeLessThan(rects.etapaLeft);

        await expect(page.locator('#forja-xp')).toBeHidden();
        await page.getByRole('button', { name: /^Escolher Evolução:/ }).click();
        await page.locator('.forja-seletor-dialogo').getByRole('option', { name: 'Experiência (XP)', exact: true }).click();
        await expect(page.locator('#forja-xp')).toBeVisible();

        await page.getByPlaceholder('Digite o nome').fill('Selene');
        await page.evaluate(() => window.scrollTo(0, 400));
        await page.locator('[data-etapa="1"]').getByRole('button', { name: 'Continuar', exact: true }).click();
        await expect(page.locator('[data-etapa="2"].ativa')).toBeVisible();
        const scrollAposAvanco = await page.evaluate(() => window.scrollY);
        expect(scrollAposAvanco).toBeLessThan(20);

        await page.click('#forja-btn-origem-raca');
        await page.locator('.forja-origem-catalogo-card button[aria-label="Elfo"]').click();
        await page.click('#forja-btn-origem-classe');
        await page.locator('.forja-origem-catalogo-card button[aria-label="Mago"]').click();
        await page.click('#btn-continuar-etapa-2');

        await page.getByRole('button', { name: /^Escolher Método de atributos:/ }).click();
        await page.locator('.forja-seletor-dialogo').getByRole('option', { name: 'Conjunto padrão', exact: true }).click();
        await page.click('#forja-sugerir-atributos');
        await page.locator('[data-etapa="3"]').getByRole('button', { name: 'Continuar', exact: true }).click();

        await page.locator('#lista-pericias-criacao input[type="checkbox"]').nth(0).check();
        await page.locator('#lista-pericias-criacao input[type="checkbox"]').nth(1).check();
        await page.locator('[data-etapa="4"]').getByRole('button', { name: 'Continuar', exact: true }).click();

        await page.getByRole('button', { name: /^Escolher Alinhamento:/ }).click();
        await page.locator('.forja-seletor-dialogo').getByRole('option', { name: 'Neutro e Bom', exact: true }).click();
        await page.getByRole('button', { name: /^Escolher Antecedente:/ }).click();
        await page.locator('.forja-seletor-dialogo').getByRole('option', { name: 'Sábio', exact: true }).click();
        await page.locator('[data-etapa="5"]').getByRole('button', { name: 'Continuar', exact: true }).click();

        await page.locator('[data-etapa="6"]').getByRole('button', { name: 'Continuar', exact: true }).click();
        await page.locator('[data-etapa="7"]').getByRole('button', { name: 'Continuar', exact: true }).click();

        await expect(page.locator('[data-etapa="8"].ativa')).toBeVisible();
        await page.locator('#forja-criacao-magias button', { hasText: 'Escolher magias' }).first().click();
        await expect(page.locator('#forja-dialogo')).toBeVisible();
        await page.waitForTimeout(100);
        const modalScrollTop = await page.evaluate(() => document.getElementById('forja-dialogo-corpo').scrollTop);
        expect(modalScrollTop).toBe(0);
    } finally {
        await ctxDesk.close();
    }
});
