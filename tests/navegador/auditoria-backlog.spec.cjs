const { test, expect } = require('@playwright/test');
const { ficha } = require('../apoio.cjs');

async function medirContrasteEAlvos(page) {
    return page.evaluate(() => {
        const parseRgba = s => {
            const m = String(s || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
            return m ? [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])] : null;
        };
        const lum = ([r, g, b]) => {
            const c = [r, g, b].map(v => { const n = v / 255; return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4); });
            return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
        };
        const blend = (t, b) => [0, 1, 2].map(i => Math.round(t[i] * t[3] + b[i] * (1 - t[3]))).concat(1);
        const fundoEfetivo = el => {
            const pilha = [];
            for (let cur = el; cur && cur.nodeType === 1; cur = cur.parentElement) {
                const bg = parseRgba(getComputedStyle(cur).backgroundColor);
                if (bg && bg[3] > 0) pilha.push(bg);
                if (bg && bg[3] >= 1) break;
            }
            let base = [255, 255, 255, 1];
            for (let i = pilha.length - 1; i >= 0; i--) base = blend(pilha[i], base);
            return base;
        };
        const visivel = el => {
            const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
            return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0;
        };
        const falhasContraste = [], falhasFonte = [], falhasAlvo = [];
        document.querySelectorAll('h1,h2,h3,h4,p,span,small,strong,label,button,a,li,b').forEach(el => {
            if (!visivel(el) || el.closest('dialog:not([open])') || el.matches('button:disabled,[disabled]') || el.closest('button:disabled')) return;
            const txt = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join('');
            if (!txt) return;
            const cs = getComputedStyle(el), fg = parseRgba(cs.color), bg = fundoEfetivo(el), fs = parseFloat(cs.fontSize);
            if (fg && bg) {
                const l1 = lum(blend(fg, bg)), l2 = lum(bg), ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
                const min = (fs >= 24 || (fs >= 18.66 && parseInt(cs.fontWeight, 10) >= 700)) ? 3.0 : 4.5;
                if (ratio < min) falhasContraste.push({ tag: el.tagName, cls: String(el.className || ''), texto: txt.slice(0, 30), ratio: Number(ratio.toFixed(2)), fs });
            }
            if (fs < 11.9) falhasFonte.push({ tag: el.tagName, cls: String(el.className || ''), texto: txt.slice(0, 30), fs });
        });
        document.querySelectorAll('button:not(:disabled),a[href],summary').forEach(el => {
            if (!visivel(el) || el.closest('dialog:not([open])') || el.closest('.forja-origem-controles-nativos') || el.classList.contains('forja-seletor-original')) return;
            const r = el.getBoundingClientRect();
            if (r.height < 43.5 || r.width < 43.5) falhasAlvo.push({ tag: el.tagName, cls: String(el.className || ''), texto: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 25), w: Math.round(r.width), h: Math.round(r.height) });
        });
        return { falhasContraste: falhasContraste.slice(0, 12), falhasFonte: falhasFonte.slice(0, 12), falhasAlvo: falhasAlvo.slice(0, 12) };
    });
}

test('v3.1: Guerreiro nível 1, selos do kit, proficiências R/A/C/T/M, Revisão e stepper pronto', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 900 });
    await page.goto('/');

    // Toast fecha e sai da árvore ao corrigir
    await page.locator('[data-etapa="1"]').getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(page.locator('#erro-etapa-1')).toBeVisible();
    await page.getByPlaceholder('Digite o nome').fill('Valtor Silva');
    await expect(page.locator('#toast-notificacao')).toBeHidden();
    await expect(page.locator('#toast-notificacao .toast-mensagem')).toHaveText('');
    await page.locator('[data-etapa="1"]').getByRole('button', { name: 'Continuar', exact: true }).click();

    // Etapa 2: único primário e cards compactos
    await expect(page.locator('.etapa-criacao.ativa .btn-primario, .etapa-criacao.ativa .forja-acao-principal')).toHaveCount(1);
    const cardsBox = await page.locator('.forja-origem-escolha-card.compacto').evaluateAll(els =>
        els.map(e => ({ h: Math.round(e.getBoundingClientRect().height), bottom: Math.round(e.getBoundingClientRect().bottom), vh: window.innerHeight }))
    );
    expect(cardsBox).toHaveLength(2);
    cardsBox.forEach(c => { expect(c.h).toBeLessThanOrEqual(250); expect(c.bottom).toBeLessThanOrEqual(c.vh); });

    // Catálogo: Comparar >= 44x44px e pt-BR "7,5 m"
    await page.locator('#forja-btn-origem-raca').click();
    const dlg = page.locator('#forja-dialogo');
    await expect(dlg.locator('.forja-origem-pill', { hasText: 'Desloc. 7,5 m' }).first()).toBeVisible();
    const compBox = await dlg.locator('.forja-btn-comparar').first().boundingBox();
    expect(compBox.width).toBeGreaterThanOrEqual(43.5);
    expect(compBox.height).toBeGreaterThanOrEqual(43.5);
    await dlg.locator('.forja-origem-catalogo-card', { has: page.locator('h3', { hasText: /^Humano$/ }) }).locator('h3').click();
    await dlg.locator('input[type="radio"][value="padrao"]').check();
    await dlg.getByRole('button', { name: 'Confirmar escolha', exact: true }).click();

    await page.locator('#forja-btn-origem-classe').click();
    await dlg.locator('.forja-origem-catalogo-card', { has: page.locator('h3', { hasText: /^Guerreiro$/ }) }).locator('h3').click();
    await page.locator('#btn-continuar-etapa-2').click();

    // Etapa 3: Conjunto padrão
    await page.getByRole('radio', { name: /Conjunto padrão/ }).check();
    await page.getByRole('button', { name: 'Sugerir distribuição pela classe', exact: true }).click();
    await page.locator('[data-etapa="3"]').getByRole('button', { name: 'Continuar', exact: true }).click();

    // Etapa 4: atributo e bônus futuro
    await expect(page.locator('#lista-pericias-criacao')).toContainText('se escolher');
    await page.locator('#lista-pericias-criacao').getByLabel('Atletismo', { exact: true }).check();
    await expect(page.locator('#lista-pericias-criacao .opcao-pericia', { hasText: 'Atletismo' })).toContainText('(proficiente)');
    await page.locator('#lista-pericias-criacao').getByLabel('Percepção', { exact: true }).check();
    await page.locator('[data-etapa="4"]').getByRole('button', { name: 'Continuar', exact: true }).click();

    // Etapa 5
    await page.getByRole('button', { name: /^Escolher Alinhamento:/ }).click();
    await page.locator('.forja-seletor-dialogo').getByRole('option', { name: 'Neutro', exact: true }).click();
    await page.getByRole('button', { name: /^Escolher Antecedente:/ }).click();
    await page.locator('.forja-seletor-dialogo').getByRole('option', { name: 'Soldado', exact: true }).click();
    await page.locator('[data-etapa="5"]').getByRole('button', { name: 'Continuar', exact: true }).click();

    // Avança sem Etapa 6 para validar "!" e Etapa 7 selos em TODOS os grupos pré-marcados
    await page.locator('[data-etapa="6"]').getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(page.locator('.passo-indicador[data-passo="6"]')).toHaveClass(/incompleta/);
    await page.locator('#forja-btn-usar-kit').click();
    const wrapGrupo0 = page.locator('#forja-kit-0').locator('..');
    const wrapItem10 = page.locator('#forja-kit-item-1-0').locator('..');
    await expect(wrapGrupo0).toHaveClass(/forja-kit-preselecionado/);
    await expect(wrapItem10).toHaveClass(/forja-kit-preselecionado/);
    await page.locator('#forja-kit-0').selectOption('1');
    await expect(wrapGrupo0).not.toHaveClass(/forja-kit-preselecionado/);
    await page.locator('#forja-kit-0').selectOption('0');
    await expect(wrapGrupo0).not.toHaveClass(/forja-kit-preselecionado/);
    await expect(page.locator('#forja-kit-item-1-0')).toHaveValue('Espada Longa');
    await page.locator('#forja-kit-item-1-0').selectOption('Machado de Batalha');
    await expect(wrapItem10).not.toHaveClass(/forja-kit-preselecionado/);

    // Etapa 9 com pendência: botão "Resolver pendências" desabilitado
    await page.locator('[data-etapa="7"]').getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(page.locator('[data-etapa="9"].ativa')).toBeVisible();
    await expect(page.locator('#forja-btn-gerar-ficha')).toBeDisabled();
    await expect(page.locator('#forja-btn-gerar-ficha')).toHaveText('Resolver pendências');
    await expect(page.locator('#forja-motivo-gerar')).toContainText('pendência');

    // Resolver Etapa 6 e conferir modificadores na Revisão + estado "pronta" (•) no stepper antes de gerar
    await page.locator('.passo-indicador[data-passo="6"]').click();
    const fs6 = page.locator('#forja-criacao-escolhas fieldset.forja-escolha');
    await fs6.filter({ hasText: 'Ferramentas — Soldado' }).locator('input[type="checkbox"]').first().check();
    await fs6.filter({ hasText: 'Substituir perícias duplicadas' }).locator('input[type="checkbox"]').first().check();
    await fs6.filter({ hasText: 'Idiomas — Humano' }).locator('input[type="checkbox"]').first().check();
    await fs6.filter({ hasText: 'Estilo de Luta' }).locator('input[type="checkbox"]').first().check();
    await page.locator('.passo-indicador[data-passo="9"]').click();
    await expect(page.locator('.forja-revisao-atributos')).toContainText('16 (+3)');
    await expect(page.locator('#forja-btn-gerar-ficha')).toBeEnabled();
    await expect(page.locator('#forja-btn-gerar-ficha')).toHaveText('Gerar ficha');
    await page.locator('.passo-indicador[data-passo="6"]').click();
    await expect(page.locator('.passo-indicador[data-passo="9"]')).toHaveClass(/pronta/);
    await expect(page.locator('.passo-indicador[data-passo="9"]')).not.toHaveClass(/concluida/);
    await expect(page.locator('.passo-indicador[data-passo="9"] span')).toHaveText('•');

    // Gerar ficha e verificar: nome em Georgia, proficiências com letra R/A/C, topo >= 44px, e ✓ após gerada
    await page.locator('.passo-indicador[data-passo="9"]').click();
    await page.locator('#forja-btn-gerar-ficha').click();
    await expect(page.locator('#ficha-completa')).toBeVisible();
    await expect(page.locator('#display-nome')).toHaveText('Valtor Silva');
    expect(await page.locator('#display-nome').evaluate(e => getComputedStyle(e).fontFamily)).toMatch(/Georgia/i);
    expect(Number(await page.locator('#display-ca').textContent())).toBeGreaterThanOrEqual(16);
    await expect(page.locator('#lista-ataques')).not.toContainText('Nenhum ataque adicionado');
    const siglas = await page.locator('#lista-proficiencias-automaticas .prof-origem-sigla').allTextContents();
    expect(siglas).toEqual(expect.arrayContaining(['R', 'A', 'C']));
    const navAlvos = await page.locator('#forja-barra nav button:visible').evaluateAll(els =>
        els.map(e => ({ txt: e.textContent.trim(), w: Math.round(e.getBoundingClientRect().width), h: Math.round(e.getBoundingClientRect().height) }))
    );
    navAlvos.forEach(b => { expect(b.w, b.txt).toBeGreaterThanOrEqual(43.5); expect(b.h, b.txt).toBeGreaterThanOrEqual(43.5); });
    const audFicha = await medirContrasteEAlvos(page);
    expect(audFicha.falhasContraste).toEqual([]);
    expect(audFicha.falhasAlvo).toEqual([]);
    await page.locator('#forja-barra-editar').click();
    await expect(page.locator('.passo-indicador[data-passo="9"]')).toHaveClass(/concluida/);
    await expect(page.locator('.passo-indicador[data-passo="9"] span')).toHaveText('✓');
});

test('v3.1: mobile 390px completo, contraste AA, alvos >=44px e deslocamento explicado', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const aud1 = await medirContrasteEAlvos(page);
    expect(aud1.falhasFonte).toEqual([]);
    expect(aud1.falhasContraste).toEqual([]);
    expect(aud1.falhasAlvo).toEqual([]);

    const hero = ficha({
        nome: 'Aria Teste',
        raca: 'Humano',
        subraca: '',
        classe: 'Guerreiro',
        nivel: 1,
        atributos: { for: 10, des: 12, con: 14, int: 10, sab: 10, car: 10 },
        periciasClasse: ['Atletismo', 'Percepção'],
        inventario: [{ id: 'cota-1', nome: 'Cota de malha', peso: 27.5, quantidade: 1 }],
        equipamento: { armadura: 'cota-1', escudo: null },
    });
    await page.evaluate(e => {
        localStorage.setItem('forjaPersonagens.ficha.v3', JSON.stringify(e));
        localStorage.setItem('forjaPersonagens.colecao.v1', JSON.stringify({ schemaVersion: 1, personagens: [e], lixeira: [] }));
        location.hash = '#/herois';
    }, hero);
    await page.reload();
    await expect(page.locator('.forja-hub-rodape')).toContainText('v3.1');
    await expect(page.locator('.forja-hub-rodape')).not.toContainText('v3.0');
    const audHub = await medirContrasteEAlvos(page);
    expect(audHub.falhasFonte).toEqual([]);
    expect(audHub.falhasContraste).toEqual([]);
    expect(audHub.falhasAlvo).toEqual([]);

    await page.getByRole('button', { name: 'Abrir ficha', exact: true }).click();
    await expect(page.locator('#ficha-completa')).toBeVisible();
    await expect(page.locator('#display-deslocamento')).toHaveText('6');
    await expect(page.locator('#aviso-deslocamento')).toContainText('exige Força 13');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const audMobFicha = await medirContrasteEAlvos(page);
    expect(audMobFicha.falhasFonte).toEqual([]);
    expect(audMobFicha.falhasContraste).toEqual([]);
    expect(audMobFicha.falhasAlvo).toEqual([]);
    for (const aba of ['Combate', 'Magias', 'Inventário', 'História']) {
        await page.locator('.forja-mobile-nav').getByRole('button', { name: aba, exact: true }).click();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), aba).toBe(true);
    }
});

test('v3.1: favicon, conjurador Mago, Etapa 3 em 390px e teclado', async ({ page, request }) => {
    expect((await request.get('/favicon.svg')).status()).toBe(200);
    expect((await request.get('/favicon.ico')).status()).toBe(200);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/herois');
    await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
    await page.getByPlaceholder('Digite o nome').fill('Merlin');
    await page.locator('[data-etapa="1"]').getByRole('button', { name: 'Continuar', exact: true }).click();
    await page.locator('#forja-btn-origem-raca').click();
    const dlg = page.locator('#forja-dialogo');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await dlg.locator('.forja-origem-catalogo-card', { has: page.locator('h3', { hasText: /^Elfo$/ }) }).locator('h3').click();
    await page.locator('#forja-btn-origem-classe').click();
    await dlg.locator('.forja-origem-catalogo-card', { has: page.locator('h3', { hasText: /^Mago$/ }) }).locator('h3').click();
    await page.locator('#btn-continuar-etapa-2').click();
    // Etapa 3 em 390px: grade de 2 colunas
    const colsAttr = await page.locator('.grid-atributos-base').evaluate(e => getComputedStyle(e).gridTemplateColumns.split(' ').length);
    expect(colsAttr).toBe(2);
    await page.getByRole('radio', { name: /Conjunto padrão/ }).check();
    await page.getByRole('button', { name: 'Sugerir distribuição pela classe', exact: true }).click();
    await page.locator('[data-etapa="3"]').getByRole('button', { name: 'Continuar', exact: true }).click();
    await page.locator('#lista-pericias-criacao').getByLabel('Arcanismo', { exact: true }).check();
    await page.locator('#lista-pericias-criacao').getByLabel('História', { exact: true }).check();
    await page.locator('[data-etapa="4"]').getByRole('button', { name: 'Continuar', exact: true }).click();
    await page.getByRole('button', { name: /^Escolher Alinhamento:/ }).click();
    await page.locator('.forja-seletor-dialogo').getByRole('option', { name: 'Neutro e Bom', exact: true }).click();
    await page.getByRole('button', { name: /^Escolher Antecedente:/ }).click();
    await page.locator('.forja-seletor-dialogo').getByRole('option', { name: 'Sábio', exact: true }).click();
    await page.locator('[data-etapa="5"]').getByRole('button', { name: 'Continuar', exact: true }).click();
    await page.locator('[data-etapa="6"]').getByRole('button', { name: 'Continuar', exact: true }).click();
    await page.locator('#forja-btn-usar-kit').click();
    await expect(page.locator('#forja-criacao-kit')).toContainText('Grimório');
    await page.locator('[data-etapa="7"]').getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(page.locator('[data-etapa="8"].ativa')).toBeVisible();
    await expect(page.locator('.passo-indicador[data-passo="8"]')).not.toHaveClass(/nao-aplicavel/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
