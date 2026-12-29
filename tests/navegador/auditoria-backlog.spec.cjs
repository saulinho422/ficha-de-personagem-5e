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

test('v3.2: Guerreiro nível 1, selos do kit, proficiências R/A/C/T/M, Revisão, stepper e nível', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 900 });
    await page.goto('/');

    await page.locator('[data-etapa="1"]').getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(page.locator('#erro-etapa-1')).toBeVisible();
    await page.getByPlaceholder('Digite o nome').fill('Valtor Silva');
    await expect(page.locator('#toast-notificacao')).toBeHidden();
    await page.locator('[data-etapa="1"]').getByRole('button', { name: 'Continuar', exact: true }).click();

    await expect(page.locator('.etapa-criacao.ativa .btn-primario, .etapa-criacao.ativa .forja-acao-principal')).toHaveCount(1);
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
    await page.getByRole('radio', { name: /Conjunto padrão/ }).check();
    await page.getByRole('button', { name: 'Sugerir distribuição pela classe', exact: true }).click();
    await page.locator('[data-etapa="3"]').getByRole('button', { name: 'Continuar', exact: true }).click();

    await expect(page.locator('#lista-pericias-criacao')).toContainText('se escolher');
    await page.locator('#lista-pericias-criacao').getByLabel('Atletismo', { exact: true }).check();
    await page.locator('#lista-pericias-criacao').getByLabel('Percepção', { exact: true }).check();
    await page.locator('[data-etapa="4"]').getByRole('button', { name: 'Continuar', exact: true }).click();

    await page.getByRole('button', { name: /^Escolher Alinhamento:/ }).click();
    await page.locator('.forja-seletor-dialogo').getByRole('option', { name: 'Neutro', exact: true }).click();
    await page.getByRole('button', { name: /^Escolher Antecedente:/ }).click();
    await page.locator('.forja-seletor-dialogo').getByRole('option', { name: 'Soldado', exact: true }).click();
    await page.locator('[data-etapa="5"]').getByRole('button', { name: 'Continuar', exact: true }).click();

    await page.locator('[data-etapa="6"]').getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(page.locator('.passo-indicador[data-passo="6"]')).toHaveClass(/incompleta/);
    await page.locator('#forja-btn-usar-kit').click();
    const wrapGrupo0 = page.locator('#forja-kit-0').locator('..');
    await expect(wrapGrupo0).toHaveClass(/forja-kit-preselecionado/);
    await page.locator('#forja-kit-0').selectOption('1');
    await expect(wrapGrupo0).not.toHaveClass(/forja-kit-preselecionado/);
    await page.locator('#forja-kit-0').selectOption('0');

    await page.locator('[data-etapa="7"]').getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(page.locator('#forja-btn-gerar-ficha')).toBeDisabled();
    await expect(page.locator('#forja-btn-gerar-ficha')).toHaveText('Resolver pendências');

    await page.locator('.passo-indicador[data-passo="6"]').click();
    const fs6 = page.locator('#forja-criacao-escolhas fieldset.forja-escolha');
    await fs6.filter({ hasText: 'Ferramentas — Soldado' }).locator('input[type="checkbox"]').first().check();
    await fs6.filter({ hasText: 'Substituir perícias duplicadas' }).locator('input[type="checkbox"]').first().check();
    await fs6.filter({ hasText: 'Idiomas — Humano' }).locator('input[type="checkbox"]').first().check();
    await fs6.filter({ hasText: 'Estilo de Luta' }).locator('input[type="checkbox"]').first().check();
    await page.locator('.passo-indicador[data-passo="9"]').click();
    await expect(page.locator('.forja-revisao-atributos')).toContainText('16 (+3)');
    await page.locator('.passo-indicador[data-passo="6"]').click();
    await expect(page.locator('.passo-indicador[data-passo="9"]')).toHaveClass(/pronta/);
    await page.locator('.passo-indicador[data-passo="9"]').click();
    await page.locator('#forja-btn-gerar-ficha').click();

    await expect(page.locator('#ficha-completa')).toBeVisible();
    await expect(page.locator('#display-nome')).toHaveText('Valtor Silva');
    expect(await page.locator('#display-nome').evaluate(e => getComputedStyle(e).fontFamily)).toMatch(/Georgia/i);
    expect(Number(await page.locator('#display-ca').textContent())).toBeGreaterThanOrEqual(16);
    const siglas = await page.locator('#lista-proficiencias-automaticas .prof-origem-sigla').allTextContents();
    expect(siglas).toEqual(expect.arrayContaining(['R', 'A', 'C']));
    const navAlvos = await page.locator('#forja-barra nav button:visible').evaluateAll(els =>
        els.map(e => ({ txt: e.textContent.trim(), w: Math.round(e.getBoundingClientRect().width), h: Math.round(e.getBoundingClientRect().height) }))
    );
    navAlvos.forEach(b => { expect(b.w, b.txt).toBeGreaterThanOrEqual(43.5); expect(b.h, b.txt).toBeGreaterThanOrEqual(43.5); });

    // Item 14: prévia de nível comunica PV atual não restaurado
    await page.locator('.btn-gerenciar-nivel').click();
    await page.locator('#novo-nivel-personagem').fill('2');
    await expect(page.locator('#forja-previa-evolucao')).toContainText('não é restaurado ao subir de nível');
});

test('v3.2: Item 10 (Sono bloqueada, Identificação só ritual, Escudo Arcano gasta espaço), 11, 12, 13 e 14', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 900 });
    const heroMago = ficha({
        nome: 'Merlin Auditoria',
        raca: 'Humano',
        subraca: '',
        classe: 'Mago',
        nivel: 1,
        atributos: { for: 8, des: 14, con: 14, int: 16, sab: 12, car: 10 },
        periciasClasse: ['Arcanismo', 'Investigação'],
        antecedente: 'Sábio',
        alinhamento: 'Neutro e Bom',
        inventario: [{ id: 'grim-1', nome: 'Grimório', peso: 1.5, quantidade: 1 }],
        equipamento: { armadura: null, escudo: null },
    });
    heroMago.detalhes.magias.selecoes = [
        { id: 'magia-sono', fonte: 'classe:Mago', preparada: false },
        { id: 'magia-identificacao', fonte: 'classe:Mago', preparada: false },
        { id: 'magia-escudo-arcano', fonte: 'classe:Mago', preparada: true },
    ];
    await page.goto('/');
    await page.evaluate(e => {
        localStorage.setItem('forjaPersonagens.ficha.v3', JSON.stringify(e));
        localStorage.setItem('forjaPersonagens.colecao.v1', JSON.stringify({ schemaVersion: 1, personagens: [e], lixeira: [] }));
        sessionStorage.setItem('forjaPersonagens.abrirDireto', '1');
    }, heroMago);
    await page.reload();
    await expect(page.locator('#ficha-completa')).toBeVisible();
    await page.getByRole('tab', { name: 'Magias', exact: true }).click();

    // Item 11: contador do grimório mostra atual/meta (3/6)
    await expect(page.locator('#pagina-3')).toContainText('Grimório 3/6');
    await expect(page.locator('#pagina-3')).toContainText('Preparadas 1/4');

    // Abrir 1º círculo
    await page.locator('#pagina-3 summary').filter({ hasText: '1º círculo' }).click();

    // Sono não preparada -> Conjurar DESABILITADO + motivo
    const cardSono = page.locator('#pagina-3 .forja-magia', { has: page.locator('h4', { hasText: /^Sono$/ }) });
    await expect(cardSono).toContainText('Prepare esta magia para conjurar');
    await expect(cardSono.getByRole('button', { name: 'Conjurar', exact: true })).toBeDisabled();

    // Identificação não preparada -> somente "Conjurar como ritual (+10 min)", sem seletor de espaço
    const cardId = page.locator('#pagina-3 .forja-magia', { has: page.locator('h4', { hasText: /^Identificação$/ }) });
    await cardId.getByRole('button', { name: 'Conjurar como ritual (+10 min)', exact: true }).click();
    const dlg = page.locator('#forja-dialogo');
    await expect(dlg.locator('#forja-conjurar-espaco')).toHaveCount(0);
    await expect(dlg).toContainText('sem gastar espaço');
    await dlg.locator('#forja-conjurar-material').selectOption('sim');
    await dlg.getByRole('button', { name: 'Conjurar como ritual (+10 min)', exact: true }).click();
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('forjaPersonagens.ficha.v3')).detalhes.magias.gastos)).toEqual({});

    // Escudo Arcano preparada -> conjura e gasta espaço normal:1
    const cardEsc = page.locator('#pagina-3 .forja-magia', { has: page.locator('h4', { hasText: /^Escudo Arcano$/ }) });
    await cardEsc.getByRole('button', { name: 'Conjurar', exact: true }).click();
    await expect(dlg.locator('#forja-conjurar-espaco')).toBeVisible();
    await dlg.getByRole('button', { name: 'Confirmar lançamento', exact: true }).click();
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('forjaPersonagens.ficha.v3')).detalhes.magias.gastos['normal:1'])).toBe(1);

    // Item 12: catálogo mostra Grimório atual/meta e prepara automaticamente com aviso
    await page.getByRole('button', { name: 'Escolher magias — Mago', exact: true }).click();
    await expect(dlg).toContainText('Grimório 3/6');
    await dlg.getByLabel('Buscar magia').fill('Mísseis Mágicos');
    await dlg.locator('.forja-item-detalhe', { hasText: 'Mísseis Mágicos' }).getByRole('button', { name: 'Aprender / registrar', exact: true }).click();
    await expect(dlg).toContainText('Grimório 4/6');
    await expect(page.locator('#toast-notificacao')).toContainText('preparada automaticamente');
});

test('v3.2: idioma duplicado, 1 fonte, toast kit Mago, mobile 390px, favicon e rodapé v3.2', async ({ page, request }) => {
    expect((await request.get('/favicon.svg')).status()).toBe(200);
    expect((await request.get('/favicon.ico')).status()).toBe(200);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/herois');
    await expect(page.locator('.forja-hub-rodape')).toContainText('v3.2');
    await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
    await page.getByPlaceholder('Digite o nome').fill('Merlin');
    await page.locator('[data-etapa="1"]').getByRole('button', { name: 'Continuar', exact: true }).click();
    await page.locator('#forja-btn-origem-raca').click();
    const dlg = page.locator('#forja-dialogo');
    await dlg.locator('.forja-origem-catalogo-card', { has: page.locator('h3', { hasText: /^Humano$/ }) }).locator('h3').click();
    await dlg.locator('input[type="radio"][value="padrao"]').check();
    await dlg.getByRole('button', { name: 'Confirmar escolha', exact: true }).click();
    await page.locator('#forja-btn-origem-classe').click();
    await dlg.locator('.forja-origem-catalogo-card', { has: page.locator('h3', { hasText: /^Mago$/ }) }).locator('h3').click();
    await page.locator('#btn-continuar-etapa-2').click();
    await page.getByRole('radio', { name: /Conjunto padrão/ }).check();
    await page.getByRole('button', { name: 'Sugerir distribuição pela classe', exact: true }).click();
    await page.locator('[data-etapa="3"]').getByRole('button', { name: 'Continuar', exact: true }).click();
    await page.locator('#lista-pericias-criacao').getByLabel('Arcanismo', { exact: true }).check();
    await page.locator('#lista-pericias-criacao').getByLabel('Investigação', { exact: true }).check();
    await page.locator('[data-etapa="4"]').getByRole('button', { name: 'Continuar', exact: true }).click();
    await page.getByRole('button', { name: /^Escolher Alinhamento:/ }).click();
    await page.locator('.forja-seletor-dialogo').getByRole('option', { name: 'Neutro e Bom', exact: true }).click();
    await page.getByRole('button', { name: /^Escolher Antecedente:/ }).click();
    await page.locator('.forja-seletor-dialogo').getByRole('option', { name: 'Sábio', exact: true }).click();
    await page.locator('[data-etapa="5"]').getByRole('button', { name: 'Continuar', exact: true }).click();

    // Item 14: escolher Élfico em Idiomas — Humano bloqueia Élfico em Idiomas — Sábio
    const fsHum = page.locator('#forja-criacao-escolhas fieldset.forja-escolha', { hasText: 'Idiomas — Humano' });
    const fsSab = page.locator('#forja-criacao-escolhas fieldset.forja-escolha', { hasText: 'Idiomas — Sábio' });
    await fsHum.getByLabel('Élfico', { exact: true }).check();
    await expect(fsSab.locator('label', { hasText: 'Élfico' }).locator('input')).toBeDisabled();
    await expect(fsSab.locator('label', { hasText: 'Élfico' })).toContainText('Já escolhido em Idiomas — Humano');

    // Item 13: toast do kit do Mago não menciona armadura equipada
    await page.locator('[data-etapa="6"]').getByRole('button', { name: 'Continuar', exact: true }).click();
    await page.locator('#forja-btn-usar-kit').click();
    await expect(page.locator('#toast-notificacao')).not.toContainText('armadura equipada');

    // Item 13: Revisão mostra "1 fonte" (não "1 fontes")
    await page.locator('[data-etapa="7"]').getByRole('button', { name: 'Continuar', exact: true }).click();
    await page.locator('[data-etapa="8"]').getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(page.locator('#forja-criacao-revisao')).toContainText('1 fonte');
    await expect(page.locator('#forja-criacao-revisao')).not.toContainText('1 fontes');

    const aud = await medirContrasteEAlvos(page);
    expect(aud.falhasContraste).toEqual([]);
    expect(aud.falhasAlvo).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
