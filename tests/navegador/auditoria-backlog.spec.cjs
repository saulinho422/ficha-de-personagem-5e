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
        document.querySelectorAll('h1,h2,h3,h4,p,span,small,strong,label,button,a,li').forEach(el => {
            if (!visivel(el) || el.closest('dialog:not([open])') || el.matches('button:disabled,[disabled]')) return;
            const txt = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join('');
            if (!txt) return;
            const cs = getComputedStyle(el), fg = parseRgba(cs.color), bg = fundoEfetivo(el), fs = parseFloat(cs.fontSize);
            if (fg && bg) {
                const l1 = lum(blend(fg, bg)), l2 = lum(bg), ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
                const min = (fs >= 24 || (fs >= 18.66 && parseInt(cs.fontWeight, 10) >= 700)) ? 3.0 : 4.5;
                if (ratio < min) falhasContraste.push({ tag: el.tagName, cls: el.className, texto: txt.slice(0, 30), ratio: Number(ratio.toFixed(2)), fs });
            }
            if (fs < 11.9) falhasFonte.push({ tag: el.tagName, cls: el.className, texto: txt.slice(0, 30), fs });
        });
        document.querySelectorAll('button:not(:disabled),a[href],summary').forEach(el => {
            if (!visivel(el) || el.closest('dialog:not([open])') || el.closest('.forja-origem-controles-nativos') || el.classList.contains('forja-seletor-original')) return;
            const r = el.getBoundingClientRect();
            if (r.height < 43.5 || r.width < 43.5) falhasAlvo.push({ tag: el.tagName, cls: el.className, texto: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 25), w: Math.round(r.width), h: Math.round(r.height) });
        });
        return { falhasContraste: falhasContraste.slice(0, 12), falhasFonte: falhasFonte.slice(0, 12), falhasAlvo: falhasAlvo.slice(0, 12) };
    });
}

test('Sprint 1-4: Guerreiro nível 1 e regressões da revisão v3.0', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 900 });
    await page.goto('/');

    // FORJA-15 & FORJA-04
    await expect(page.getByRole('button', { name: 'Adicionar retrato (opcional)', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Editar retrato', exact: true })).toBeHidden();
    await expect(page.locator('#forja-barra-editar')).toBeHidden();
    await expect(page.locator('#forja-barra-exportar')).toBeDisabled();
    await expect(page.locator('#forja-barra-imprimir')).toBeDisabled();

    // FORJA-03: toast some e texto sai da árvore ao corrigir
    await page.locator('[data-etapa="1"]').getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(page.locator('#erro-etapa-1')).toBeVisible();
    await expect(page.locator('#toast-notificacao')).toHaveClass(/visivel/);
    await page.getByPlaceholder('Digite o nome').fill('Valtor Silva');
    await expect(page.locator('#erro-etapa-1')).toBeHidden();
    await expect(page.locator('#toast-notificacao')).toBeHidden();
    await expect(page.locator('#toast-notificacao .toast-mensagem')).toHaveText('');

    await page.locator('[data-etapa="1"]').getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(page.locator('[data-etapa="2"].ativa')).toBeVisible();

    // FORJA-04: apenas 1 primário na Etapa 2 (Continuar)
    await expect(page.locator('.etapa-criacao.ativa .btn-primario, .etapa-criacao.ativa .forja-acao-principal')).toHaveCount(1);

    // FORJA-05: cards compactos cabem na viewport desktop
    const cardsBox = await page.locator('.forja-origem-escolha-card.compacto').evaluateAll(els =>
        els.map(e => ({ h: Math.round(e.getBoundingClientRect().height), bottom: Math.round(e.getBoundingClientRect().bottom), vh: window.innerHeight }))
    );
    expect(cardsBox).toHaveLength(2);
    cardsBox.forEach(c => { expect(c.h).toBeLessThanOrEqual(250); expect(c.bottom).toBeLessThanOrEqual(c.vh); });

    // FORJA-06, FORJA-14 ("7,5 m") e FORJA-20
    await page.locator('#forja-btn-origem-raca').click();
    const dlg = page.locator('#forja-dialogo');
    await expect(dlg.locator('.forja-origem-pill', { hasText: 'Desloc.' }).first()).toBeVisible();
    await expect(dlg.locator('.forja-origem-pill', { hasText: 'Desloc. 7,5 m' }).first()).toBeVisible();
    await expect(dlg.locator('.forja-origem-card-tag', { hasText: /^Raça$/ })).toHaveCount(0);
    const txtCat = await dlg.textContent();
    expect(txtCat).not.toMatch(/\b1 traços\b/);
    expect(txtCat).not.toMatch(/\b7\.5\s*m/);
    await dlg.locator('.forja-origem-catalogo-card', { has: page.locator('h3', { hasText: /^Humano$/ }) }).locator('h3').click();

    await expect(dlg.locator('#forja-dialogo-titulo')).toHaveText('Escolha a versão de Humano');
    expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe('BUTTON');
    await dlg.locator('input[type="radio"][value="padrao"]').check();
    await dlg.getByRole('button', { name: 'Confirmar escolha', exact: true }).click();

    await page.locator('#forja-btn-origem-classe').click();
    await dlg.locator('.forja-origem-catalogo-card', { has: page.locator('h3', { hasText: /^Guerreiro$/ }) }).locator('h3').click();
    await page.locator('#btn-continuar-etapa-2').click();

    // FORJA-07: métodos em rádio inline
    await expect(page.getByRole('radiogroup', { name: 'Método de atributos' })).toBeVisible();
    await page.getByRole('radio', { name: /Conjunto padrão/ }).check();
    await page.getByRole('button', { name: 'Sugerir distribuição pela classe', exact: true }).click();
    await page.locator('[data-etapa="3"]').getByRole('button', { name: 'Continuar', exact: true }).click();

    // FORJA-13: perícias exibem atributo e "+2 se escolher" -> "(proficiente)"
    await expect(page.locator('#lista-pericias-criacao')).toContainText('se escolher');
    await page.locator('#lista-pericias-criacao').getByLabel('Atletismo', { exact: true }).check();
    await expect(page.locator('#lista-pericias-criacao .opcao-pericia', { hasText: 'Atletismo' })).toContainText('(proficiente)');
    await page.locator('#lista-pericias-criacao').getByLabel('Percepção', { exact: true }).check();
    await page.locator('[data-etapa="4"]').getByRole('button', { name: 'Continuar', exact: true }).click();

    // FORJA-07 & FORJA-11
    const btnAlin = page.getByRole('button', { name: /^Escolher Alinhamento:/ });
    await btnAlin.click();
    await expect(page.locator('.forja-seletor-dialogo')).toContainText('Busca equilíbrio');
    await page.locator('.forja-seletor-dialogo').getByRole('option', { name: 'Neutro', exact: true }).click();
    await expect(btnAlin).toHaveText('Neutro');
    await expect(page.locator('#resumo-alinhamento')).toContainText('Busca equilíbrio');

    await page.getByRole('button', { name: /^Escolher Antecedente:/ }).click();
    await expect(page.locator('.forja-seletor-dialogo')).toContainText('Atletismo, Intimidação');
    await page.locator('.forja-seletor-dialogo').getByRole('option', { name: 'Soldado', exact: true }).click();
    await page.locator('[data-etapa="5"]').getByRole('button', { name: 'Continuar', exact: true }).click();

    // FORJA-10: Etapa 1..5 válidas (✓), Etapa 6 atual, Etapa 8 N/A
    await expect(page.locator('.passo-indicador[data-passo="1"]')).toHaveClass(/concluida/);
    await expect(page.locator('.passo-indicador[data-passo="8"]')).toHaveClass(/nao-aplicavel/);

    // Avançar sem completar Etapa 6 para validar "!" (.incompleta) e botão Gerar ficha desabilitado
    await page.locator('[data-etapa="6"]').getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(page.locator('.passo-indicador[data-passo="6"]')).toHaveClass(/incompleta/);
    await expect(page.locator('.passo-indicador[data-passo="6"] span')).toHaveText('!');

    // FORJA-02: Etapa 7 vazia até clicar "Usar kit inicial", default Espada Longa com nota de revisão
    await expect(page.locator('#forja-btn-usar-kit')).toBeVisible();
    await expect(page.locator('#forja-criacao-kit select:not(#forja-kit-modo)')).toHaveCount(0);
    await page.locator('#forja-btn-usar-kit').click();
    await expect(page.locator('#forja-criacao-kit')).toContainText('Pré-selecionada');
    await expect(page.locator('#forja-kit-item-1-0')).toHaveValue('Espada Longa');

    // FORJA-08 + Gerar ficha desabilitado enquanto houver pendência
    await page.locator('[data-etapa="7"]').getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(page.locator('[data-etapa="9"].ativa')).toBeVisible();
    await expect(page.locator('#forja-btn-gerar-ficha')).toBeDisabled();
    await expect(page.locator('#forja-motivo-gerar')).toContainText('pendência');

    // Voltar para Etapa 6 via stepper clicável e resolver pendências
    await page.locator('.passo-indicador[data-passo="6"]').click();
    const fs6 = page.locator('#forja-criacao-escolhas fieldset.forja-escolha');
    await fs6.filter({ hasText: 'Ferramentas — Soldado' }).locator('input[type="checkbox"]').first().check();
    await fs6.filter({ hasText: 'Substituir perícias duplicadas' }).locator('input[type="checkbox"]').first().check();
    await fs6.filter({ hasText: 'Idiomas — Humano' }).locator('input[type="checkbox"]').first().check();
    await fs6.filter({ hasText: 'Estilo de Luta' }).locator('input[type="checkbox"]').first().check();
    await page.locator('.passo-indicador[data-passo="9"]').click();
    await expect(page.locator('.passo-indicador[data-passo="6"]')).toHaveClass(/concluida/);
    await expect(page.locator('#forja-btn-gerar-ficha')).toBeEnabled();
    await expect(page.locator('#forja-motivo-gerar')).toBeHidden();

    // FORJA-09: F5 restaura Etapa 9
    expect(page.url()).toContain('#/criacao/etapa-9');
    await page.reload();
    await expect(page.locator('[data-etapa="9"].ativa')).toBeVisible();

    // FORJA-01, FORJA-14, FORJA-16, FORJA-18 (Georgia, não Cinzel all-caps)
    await page.locator('#forja-btn-gerar-ficha').click();
    await expect(page.locator('#ficha-completa')).toBeVisible();
    await expect(page.locator('#display-nome')).toHaveText('Valtor Silva');
    const fontNome = await page.locator('#display-nome').evaluate(e => getComputedStyle(e).fontFamily);
    expect(fontNome).toMatch(/Georgia/i);
    expect(fontNome).not.toMatch(/Cinzel/i);
    expect(Number(await page.locator('#display-ca').textContent())).toBeGreaterThanOrEqual(16);
    await expect(page.locator('#lista-ataques')).not.toContainText('Nenhum ataque adicionado');
    expect(await page.locator('#peso-total').textContent()).not.toMatch(/\d+\.\d+/);
    expect(await page.locator('#lista-tracos .item-traco').first().locator('button').count()).toBe(1);
    expect(page.url()).toMatch(/#\/personagem\/.+\/ficha$/);
    await page.reload();
    await expect(page.locator('#ficha-completa')).toBeVisible();
});

test('FORJA-23 e FORJA-24: mobile ~390px, contraste AA, fontes >=12px, alvos >=44px e aviso de deslocamento', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const aud1 = await medirContrasteEAlvos(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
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
    await expect(page.locator('#forja-hub')).toBeVisible();
    await expect(page.locator('.forja-hub-rodape')).toBeVisible();
    const ordemMarca = await page.evaluate(() => document.querySelector('.forja-hub-marca').getBoundingClientRect().top < document.querySelector('.forja-hub-cabecalho h1').getBoundingClientRect().top);
    expect(ordemMarca).toBe(true);
    const audHub = await medirContrasteEAlvos(page);
    expect(audHub.falhasFonte).toEqual([]);
    expect(audHub.falhasContraste).toEqual([]);
    expect(audHub.falhasAlvo).toEqual([]);

    // Ficha final: explica DESLOC. 6m (Cota de malha exige Força 13)
    await page.getByRole('button', { name: 'Abrir ficha', exact: true }).click();
    await expect(page.locator('#ficha-completa')).toBeVisible();
    await expect(page.locator('#display-deslocamento')).toHaveText('6');
    await expect(page.locator('#aviso-deslocamento')).toBeVisible();
    await expect(page.locator('#aviso-deslocamento')).toContainText('exige Força 13');
    const audFicha = await medirContrasteEAlvos(page);
    expect(audFicha.falhasFonte).toEqual([]);
    expect(audFicha.falhasContraste).toEqual([]);
    expect(audFicha.falhasAlvo).toEqual([]);
});

test('FORJA-25 e FORJA-26: teclado, estado vazio do Hub, favicon, conjurador, retrato e edição', async ({ page, request }) => {
    expect((await request.get('/icon.svg')).status()).toBe(200);
    await page.goto('/#/herois');
    await expect(page.getByText('Uma nova história espera por você')).toBeVisible();
    await page.getByRole('button', { name: 'Criar personagem', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#criacao-rapida')).toBeVisible();

    const png = await page.evaluate(() => {
        const c = document.createElement('canvas'); c.width = 32; c.height = 40;
        const x = c.getContext('2d'); x.fillStyle = '#7f1d2d'; x.fillRect(0, 0, 32, 40);
        return c.toDataURL('image/png').split(',')[1];
    });
    await page.locator('#forja-arquivo-retrato-criacao').setInputFiles({ name: 'r.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
    await page.getByRole('button', { name: 'Salvar retrato', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Editar retrato', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Remover Retrato', exact: true })).toBeVisible();

    // Conjurador Mago nível 1: Etapa 8 ativa e kit mostra Grimório
    await page.getByPlaceholder('Digite o nome').fill('Merlin');
    await page.locator('[data-etapa="1"]').getByRole('button', { name: 'Continuar', exact: true }).click();
    expect(await page.locator('.forja-origem-controles-nativos select').evaluateAll(els => els.filter(e => e.getBoundingClientRect().width > 0).length)).toBe(0);
    await page.locator('#forja-btn-origem-raca').click();
    const dlg = page.locator('#forja-dialogo');
    await dlg.locator('.forja-origem-catalogo-card', { has: page.locator('h3', { hasText: /^Elfo$/ }) }).locator('h3').click();
    await page.locator('#forja-btn-origem-classe').click();
    await dlg.locator('.forja-origem-catalogo-card', { has: page.locator('h3', { hasText: /^Mago$/ }) }).locator('h3').click();
    await page.locator('#btn-continuar-etapa-2').click();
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
});
