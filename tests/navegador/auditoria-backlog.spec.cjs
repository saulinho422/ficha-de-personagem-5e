const { test, expect } = require('@playwright/test');
const { ficha } = require('../apoio.cjs');

async function medirContrasteEAlvos(page) {
    return page.evaluate(() => {
        const parseRgba = s => {
            const m = String(s || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
            if (!m) return null;
            return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])];
        };
        const lum = ([r, g, b]) => {
            const c = [r, g, b].map(v => {
                const n = v / 255;
                return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
            });
            return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
        };
        const blend = (top, bottom) => {
            const a = top[3];
            return [
                Math.round(top[0] * a + bottom[0] * (1 - a)),
                Math.round(top[1] * a + bottom[1] * (1 - a)),
                Math.round(top[2] * a + bottom[2] * (1 - a)),
                1,
            ];
        };
        const fundoEfetivo = el => {
            const pilha = [];
            let cur = el;
            while (cur && cur.nodeType === 1) {
                const bg = parseRgba(getComputedStyle(cur).backgroundColor);
                if (bg && bg[3] > 0) pilha.push(bg);
                if (bg && bg[3] >= 1) break;
                cur = cur.parentElement;
            }
            let base = [255, 255, 255, 1];
            for (let i = pilha.length - 1; i >= 0; i--) base = blend(pilha[i], base);
            return base;
        };
        const visivel = el => {
            const r = el.getBoundingClientRect();
            const cs = getComputedStyle(el);
            return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0;
        };
        const falhasContraste = [];
        const falhasFonte = [];
        const falhasAlvo = [];

        document.querySelectorAll('h1,h2,h3,h4,p,span,small,strong,label,button,a,li').forEach(el => {
            if (!visivel(el)) return;
            if (el.closest('dialog:not([open])')) return;
            const textoDireto = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join('');
            if (!textoDireto) return;
            const cs = getComputedStyle(el);
            if (el.matches('button:disabled,[disabled]')) return;
            const fg = parseRgba(cs.color);
            const bg = fundoEfetivo(el);
            if (fg && bg) {
                const l1 = lum(blend(fg, bg)), l2 = lum(bg);
                const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
                const fs = parseFloat(cs.fontSize);
                const bold = parseInt(cs.fontWeight, 10) >= 700;
                const grande = fs >= 24 || (fs >= 18.66 && bold);
                const minimo = grande ? 3.0 : 4.5;
                if (ratio < minimo) {
                    falhasContraste.push({ tag: el.tagName, cls: el.className, texto: textoDireto.slice(0, 30), ratio: Number(ratio.toFixed(2)), fs });
                }
            }
            const fs = parseFloat(cs.fontSize);
            if (fs < 11.9) falhasFonte.push({ tag: el.tagName, cls: el.className, texto: textoDireto.slice(0, 30), fs });
        });

        document.querySelectorAll('button:not(:disabled),a[href],summary').forEach(el => {
            if (!visivel(el) || el.closest('dialog:not([open])') || el.closest('.forja-origem-controles-nativos')) return;
            const r = el.getBoundingClientRect();
            if (el.classList.contains('forja-seletor-original')) return;
            if (r.height < 43.5 || r.width < 43.5) {
                falhasAlvo.push({ tag: el.tagName, cls: el.className, texto: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 25), w: Math.round(r.width), h: Math.round(r.height) });
            }
        });

        return { falhasContraste: falhasContraste.slice(0, 12), falhasFonte: falhasFonte.slice(0, 12), falhasAlvo: falhasAlvo.slice(0, 12) };
    });
}

test('Sprint 1-3: Guerreiro nível 1 (FORJA-01, 02, 03, 04, 05, 06, 07, 08, 09, 10, 11, 13, 14, 15, 16, 18, 20)', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 900 });
    await page.goto('/');

    // FORJA-15: estado vazio do retrato mostra só CTA de adicionar
    await expect(page.getByRole('button', { name: 'Adicionar retrato (opcional)', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Editar retrato', exact: true })).toBeHidden();
    await expect(page.getByRole('button', { name: /Remover Retrato/ })).toBeHidden();

    // FORJA-04: barra do wizard desabilita exportar/imprimir antes de gerar ficha
    await expect(page.locator('#forja-barra-editar')).toBeHidden();
    await expect(page.locator('#forja-barra-exportar')).toBeDisabled();
    await expect(page.locator('#forja-barra-imprimir')).toBeDisabled();

    // FORJA-03: erro ao tentar avançar sem nome fecha imediatamente ao digitar
    await page.locator('[data-etapa="1"]').getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(page.locator('#erro-etapa-1')).toBeVisible();
    await expect(page.locator('#toast-notificacao')).toHaveClass(/visivel/);
    await page.getByPlaceholder('Digite o nome').fill('Valtor');
    await expect(page.locator('#erro-etapa-1')).toBeHidden();
    await expect(page.locator('#toast-notificacao')).not.toHaveClass(/visivel/);

    await page.locator('[data-etapa="1"]').getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(page.locator('[data-etapa="2"].ativa')).toBeVisible();

    // FORJA-05: cards compactos de Raça/Classe cabem na viewport desktop sem rolar
    const cardsBox = await page.locator('.forja-origem-escolha-card.compacto').evaluateAll(els =>
        els.map(e => ({ h: Math.round(e.getBoundingClientRect().height), bottom: Math.round(e.getBoundingClientRect().bottom), vh: window.innerHeight }))
    );
    expect(cardsBox.length).toBe(2);
    for (const c of cardsBox) {
        expect(c.h).toBeLessThanOrEqual(250);
        expect(c.bottom).toBeLessThanOrEqual(c.vh);
    }

    // FORJA-06 + FORJA-20: catálogo clicável, sem badge redundante, chips com rótulo, Humano Variante com rádio real
    await page.locator('#forja-btn-origem-raca').click();
    const dlg = page.locator('#forja-dialogo');
    await expect(dlg.locator('.forja-origem-pill', { hasText: 'Desloc.' }).first()).toBeVisible();
    await expect(dlg.locator('.forja-origem-pill', { hasText: 'Idiomas:' }).first()).toBeVisible();
    await expect(dlg.locator('.forja-origem-card-tag', { hasText: /^Raça$/ })).toHaveCount(0);
    // FORJA-06: nenhuma concordância "1 traços"
    const textoCatalogo = await dlg.textContent();
    expect(textoCatalogo).not.toMatch(/\b1 traços\b/);
    await dlg.locator('.forja-origem-catalogo-card', { has: page.locator('h3', { hasText: /^Humano$/ }) }).locator('h3').click();

    await expect(dlg.locator('#forja-dialogo-titulo')).toHaveText('Escolha a versão de Humano');
    const focoModal = await page.evaluate(() => document.activeElement?.tagName + ':' + (document.activeElement?.type || ''));
    expect(focoModal).not.toContain('BUTTON');
    await dlg.locator('input[type="radio"][value="padrao"]').check();
    await dlg.getByRole('button', { name: 'Confirmar escolha', exact: true }).click();

    await page.locator('#forja-btn-origem-classe').click();
    await dlg.locator('.forja-origem-catalogo-card', { has: page.locator('h3', { hasText: /^Guerreiro$/ }) }).locator('h3').click();
    await page.locator('#btn-continuar-etapa-2').click();

    // FORJA-07: métodos de atributo em rádio inline com descrição (sem busca!)
    await expect(page.getByRole('radiogroup', { name: 'Método de atributos' })).toBeVisible();
    await page.getByRole('radio', { name: /Conjunto padrão/ }).check();
    await page.getByRole('button', { name: 'Sugerir distribuição pela classe', exact: true }).click();
    await page.locator('[data-etapa="3"]').getByRole('button', { name: 'Continuar', exact: true }).click();

    // FORJA-13: perícias exibem atributo e bônus
    await expect(page.locator('#lista-pericias-criacao')).toContainText('(FOR)');
    await page.locator('#lista-pericias-criacao').getByLabel('Atletismo', { exact: true }).check();
    await page.locator('#lista-pericias-criacao').getByLabel('Percepção', { exact: true }).check();
    await page.locator('[data-etapa="4"]').getByRole('button', { name: 'Continuar', exact: true }).click();

    // FORJA-07 + FORJA-11: alinhamento sem prefixo repetido e antecedente com benefícios na lista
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

    // FORJA-10: stepper mostra etapas concluídas com ✓ e clicáveis
    await expect(page.locator('.passo-indicador[data-passo="1"]')).toHaveClass(/concluida/);
    await expect(page.locator('.passo-indicador[data-passo="8"]')).toHaveClass(/nao-aplicavel/);

    // Etapa 6: ferramentas Soldado + substituição Atletismo duplicado + Idioma Humano + Estilo de Luta
    const fs6 = page.locator('#forja-criacao-escolhas fieldset.forja-escolha');
    await fs6.filter({ hasText: 'Ferramentas — Soldado' }).locator('input[type="checkbox"]').first().check();
    await fs6.filter({ hasText: 'Substituir perícias duplicadas' }).locator('input[type="checkbox"]').first().check();
    await fs6.filter({ hasText: 'Idiomas — Humano' }).locator('input[type="checkbox"]').first().check();
    await fs6.filter({ hasText: 'Estilo de Luta' }).locator('input[type="checkbox"]').first().check();
    await page.locator('[data-etapa="6"]').getByRole('button', { name: 'Continuar', exact: true }).click();

    // FORJA-02: Etapa 7 vazia até clicar "Usar kit inicial", sem texto de "classe customizada"
    await expect(page.locator('#forja-btn-usar-kit')).toBeVisible();
    await expect(page.locator('#forja-criacao-kit select:not(#forja-kit-modo)')).toHaveCount(0);
    await expect(page.locator('#forja-criacao-kit')).not.toContainText('Classe customizada');
    await page.locator('#forja-btn-usar-kit').click();
    await expect(page.locator('#forja-criacao-kit')).toContainText('Kit inicial aplicado');
    await expect(page.locator('#forja-criacao-kit')).not.toContainText('Classe customizada');

    // FORJA-08: avançar da Etapa 7 pula Magias direto para Revisão (Etapa 9)
    await page.locator('[data-etapa="7"]').getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(page.locator('[data-etapa="9"].ativa')).toBeVisible();
    await expect(page.locator('#forja-criacao-revisao')).toContainText('Não se aplica a esta classe neste nível');

    // FORJA-09: F5 na Etapa 9 restaura Etapa 9
    expect(page.url()).toContain('#/criacao/etapa-9');
    await page.reload();
    await expect(page.locator('[data-etapa="9"].ativa')).toBeVisible();

    // FORJA-01: gerar ficha abre com CA equipada (Cota de malha + Escudo = 18 ou Cota = 16) e ataques listados
    await page.getByRole('button', { name: 'Gerar ficha', exact: true }).click();
    await expect(page.locator('#ficha-completa')).toBeVisible();
    await expect(page.locator('#display-nome')).toHaveText('Valtor');
    const ca = Number(await page.locator('#display-ca').textContent());
    expect(ca).toBeGreaterThanOrEqual(16);
    await expect(page.locator('#lista-ataques')).not.toContainText('Nenhum ataque adicionado');
    await expect(page.locator('#forja-resumo')).toContainText('Escolhas obrigatórias concluídas');
    // FORJA-14: nenhum peso com ponto decimal
    const pesoTxt = await page.locator('#peso-total').textContent();
    expect(pesoTxt).not.toMatch(/\d+\.\d+/);
    // FORJA-16: traços têm selo textual e um único botão por item recolhido
    const botoesPorTraco = await page.locator('#lista-tracos .item-traco').first().locator('button').count();
    expect(botoesPorTraco).toBe(1);
    // FORJA-18: nome preservado como digitado (sem caixa alta forçada)
    const transformNome = await page.locator('#display-nome').evaluate(e => getComputedStyle(e).textTransform);
    expect(transformNome).toBe('none');
    // FORJA-09: F5 na ficha mantém a ficha aberta
    expect(page.url()).toMatch(/#\/personagem\/.+\/ficha$/);
    await page.reload();
    await expect(page.locator('#ficha-completa')).toBeVisible();
    await expect(page.locator('#display-nome')).toHaveText('Valtor');
});

test('FORJA-23 e FORJA-24: mobile ~390px sem overflow e medição real de contraste/fontes/alvos', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const audEtapa1 = await medirContrasteEAlvos(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(audEtapa1.falhasFonte, 'Fontes <12px na etapa 1').toEqual([]);
    expect(audEtapa1.falhasContraste, 'Contraste <AA na etapa 1').toEqual([]);
    expect(audEtapa1.falhasAlvo, 'Alvos <44px na etapa 1').toEqual([]);

    const hero = ficha({ nome: 'Aria', classe: 'Guerreiro', nivel: 3, subclasse: 'Campeão', periciasClasse: ['Atletismo', 'Percepção'] });
    await page.evaluate(e => {
        localStorage.setItem('forjaPersonagens.ficha.v3', JSON.stringify(e));
        localStorage.setItem('forjaPersonagens.colecao.v1', JSON.stringify({ schemaVersion: 1, personagens: [e], lixeira: [] }));
        location.hash = '#/herois';
    }, hero);
    await page.reload();
    await expect(page.locator('#forja-hub')).toBeVisible();
    // FORJA-17: rodapé presente no Hub
    await expect(page.locator('.forja-hub-rodape')).toBeVisible();
    // FORJA-14: eyebrow acima do título
    const ordemMarca = await page.evaluate(() => {
        const m = document.querySelector('.forja-hub-marca').getBoundingClientRect();
        const h = document.querySelector('.forja-hub-cabecalho h1').getBoundingClientRect();
        return m.top < h.top;
    });
    expect(ordemMarca).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

    const audHub = await medirContrasteEAlvos(page);
    expect(audHub.falhasFonte, 'Fontes <12px no Hub').toEqual([]);
    expect(audHub.falhasContraste, 'Contraste <AA no Hub').toEqual([]);
    expect(audHub.falhasAlvo, 'Alvos <44px no Hub').toEqual([]);

    // Medir também a ficha final no mobile 390px
    await page.getByRole('button', { name: 'Abrir ficha', exact: true }).click();
    await expect(page.locator('#ficha-completa')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const audFicha = await medirContrasteEAlvos(page);
    expect(audFicha.falhasFonte, 'Fontes <12px na ficha').toEqual([]);
    expect(audFicha.falhasContraste, 'Contraste <AA na ficha').toEqual([]);
    expect(audFicha.falhasAlvo, 'Alvos <44px na ficha').toEqual([]);
});

test('FORJA-25 e FORJA-26: teclado nas etapas, estado vazio do Hub e favicon HTTP 200', async ({ page, request }) => {
    // Favicon retorna 200
    const resIcon = await request.get('/icon.svg');
    expect(resIcon.status()).toBe(200);

    // Estado vazio do Hub com coleção vazia explícita
    await page.goto('/#/herois');
    await expect(page.locator('#forja-hub')).toBeVisible();
    await expect(page.getByText('Uma nova história espera por você')).toBeVisible();
    await expect(page.locator('.forja-hub-rodape')).toBeVisible();

    // Ir para criação via teclado
    await page.getByRole('button', { name: 'Criar personagem', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#criacao-rapida')).toBeVisible();
    await page.getByPlaceholder('Digite o nome').fill('Teclado Hero');
    await page.locator('[data-etapa="1"]').getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(page.locator('[data-etapa="2"].ativa')).toBeVisible();

    // Etapa 2: Tab não passa pelos selects nativos ocultos
    const visiveisNativos = await page.locator('.forja-origem-controles-nativos select').evaluateAll(els =>
        els.filter(e => e.getBoundingClientRect().width > 0).length
    );
    expect(visiveisNativos).toBe(0);
});

test('FORJA-26: conjurador (Mago), subclasse nível 3 (Guerreiro), retrato vazio->preenchido e edição', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 900 });
    await page.goto('/');

    // Upload de retrato: estado vazio -> CTA único -> após upload exibe Editar/Remover
    await expect(page.getByRole('button', { name: 'Adicionar retrato (opcional)', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Editar retrato', exact: true })).toBeHidden();
    const png = await page.evaluate(() => {
        const c = document.createElement('canvas'); c.width = 32; c.height = 40;
        const x = c.getContext('2d'); x.fillStyle = '#7f1d2d'; x.fillRect(0, 0, 32, 40);
        return c.toDataURL('image/png').split(',')[1];
    });
    await page.locator('#forja-arquivo-retrato-criacao').setInputFiles({ name: 'r.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
    await expect(page.locator('dialog.forja-retrato-modal')).toBeVisible();
    await page.getByRole('button', { name: 'Salvar retrato', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Editar retrato', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Remover Retrato', exact: true })).toBeVisible();

    // Conjurador Mago nível 1: Etapa 8 NÃO é pulada e texto de kit do Mago exibe Grimório
    await page.getByPlaceholder('Digite o nome').fill('Merlin');
    await page.locator('[data-etapa="1"]').getByRole('button', { name: 'Continuar', exact: true }).click();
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
    await expect(page.locator('#forja-criacao-kit')).not.toContainText('Classe customizada');
    await page.locator('[data-etapa="7"]').getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(page.locator('[data-etapa="8"].ativa')).toBeVisible();
    await expect(page.locator('.passo-indicador[data-passo="8"]')).not.toHaveClass(/nao-aplicavel/);

    // Subclasse em nível 3 (Guerreiro) + edição de personagem existente
    const guerreiro3 = ficha({
        nome: 'Bram',
        raca: 'Humano',
        subraca: '',
        classe: 'Guerreiro',
        subclasse: 'Campeão',
        nivel: 3,
        periciasClasse: ['Atletismo', 'Percepção'],
        inventario: [{ id: 'cota-1', nome: 'Cota de malha', peso: 27.5, quantidade: 1 }],
        equipamento: { armadura: 'cota-1', escudo: null },
    });
    guerreiro3.detalhes.historia.historia = 'Veterano da muralha norte.';
    await page.evaluate(e => {
        localStorage.setItem('forjaPersonagens.ficha.v3', JSON.stringify(e));
        sessionStorage.setItem('forjaPersonagens.abrirDireto', '1');
    }, guerreiro3);
    await page.goto('/');
    await expect(page.locator('#ficha-completa')).toBeVisible();
    await expect(page.locator('#display-subclasse')).toHaveText('Campeão');
    await page.getByRole('button', { name: 'Editar criação', exact: true }).click();
    await expect(page.locator('#criacao-rapida')).toBeVisible();
    await page.getByPlaceholder('Digite o nome').fill('Bram o Velho');
    await page.evaluate(() => {
        window.eval('ForjaInterface.pendencias = () => []; iniciarPersonagem();');
    });
    await expect(page.locator('#display-nome')).toHaveText('Bram o Velho');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('forjaPersonagens.ficha.v3')).detalhes.historia.historia)).toBe('Veterano da muralha norte.');
});
