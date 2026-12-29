const ForjaCriacao = (() => {
    'use strict';
    function criar({ contexto, detalhes, el, campo: _campo, botao, aplicar, salvar }) {
        const Q = ForjaCriacaoRegras, R = ForjaRegras, F = ForjaCampanha;
        const siglas = Object.keys(R.ATRIBUTOS), nomes = ['Força', 'Destreza', 'Constituição', 'Inteligência', 'Sabedoria', 'Carisma'];
        const ANGULOS = { 1: [0, 0], 6: [0, 180], 2: [-90, 0], 5: [90, 0], 3: [0, -90], 4: [0, 90] };
        const DESCRICOES_METODO = {
            manual: 'Digite diretamente os valores base (1 a 20) definidos na sua mesa.',
            padrao: 'Distribua os seis valores fixos (15, 14, 13, 12, 10 e 8) entre os atributos.',
            pontos: 'Comece com todos em 8 e gaste até 27 pontos. Valores mais altos custam mais pontos.',
            rolagem: 'Role 4d6 seis vezes descartando o menor dado de cada série; depois distribua os totais.',
        };
        let selecionado = null, animarUltimaRolagem = false;

        function posicionarCubo(cubo, rx, ry, opcoes) {
            const final = 'rotateX(' + rx + 'deg) rotateY(' + ry + 'deg)';
            const reduzido = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
            if (!opcoes.animar || opcoes.nulo || reduzido) { cubo.style.transform = final; return; }
            const vx = rx + (2 + (opcoes.indice % 3)) * 360, vy = ry + (3 + (opcoes.indice % 2)) * 360;
            if (window.gsap) { window.gsap.fromTo(cubo, { rotateX: vx, rotateY: vy }, { rotateX: rx, rotateY: ry, duration: 0.85, ease: 'back.out(1.2)' }); return; }
            cubo.style.transform = 'rotateX(' + vx + 'deg) rotateY(' + vy + 'deg)';
            if (window.requestAnimationFrame) window.requestAnimationFrame(() => { cubo.style.transform = final; });
            else cubo.style.transform = final;
        }
        function textosDado(valor, descartado) {
            if (valor === null) return { front: '?', rotulo: '?', label: 'Dado preparado', cls: 'forja-dado-3d forja-dado' };
            const sufixo = descartado ? ' descartado' : '';
            return { front: '1', rotulo: descartado ? valor + ' (menor)' : String(valor), label: String(valor) + sufixo, cls: 'forja-dado-3d forja-dado' + sufixo };
        }
        function criarDado3D(valor, descartado = false, animar = false, indice = 0) {
            const [rx, ry] = ANGULOS[valor] || [0, 0], t = textosDado(valor, descartado);
            const faces = [['front', t.front], ['back', '6'], ['top', '2'], ['bottom', '5'], ['right', '3'], ['left', '4']];
            const cubo = el('div', { class: 'forja-cubo-3d' }, faces.map(([cls, txt]) => el('div', { class: 'forja-face ' + cls, 'aria-hidden': 'true' }, txt)));
            posicionarCubo(cubo, rx, ry, { animar, nulo: valor === null, indice });
            return el('div', { class: t.cls, 'aria-label': t.label }, cubo, el('small', { class: 'forja-dado-rotulo' }, t.rotulo));
        }
        function atualizar(foco = document.activeElement?.id) {
            aplicar(); salvar();
            const alvo = document.getElementById(foco);
            if (alvo && !alvo.disabled) alvo.focus();
            else document.getElementById('forja-valor-0')?.focus();
        }
        const origem = () => document.querySelector('.grid-atributos-base');
        const valores = () => detalhes().metodoAtributos === 'rolagem' ? detalhes().rolagens.map(x => x.total) : [15, 14, 13, 12, 10, 8];

        function guardarMapaAtual(chave) {
            const d = detalhes();
            d.escolhas.distribuicoes ??= {};
            if (['manual', 'pontos'].includes(chave)) {
                d.escolhas.distribuicoes[chave] = { ...contexto().atributos };
            }
        }
        function restaurarMapa(chave) {
            const salvo = detalhes().escolhas?.distribuicoes?.[chave];
            if (['manual', 'pontos'].includes(chave) && salvo) {
                siglas.forEach(s => { document.getElementById('attr-' + s).value = salvo[s] ?? (chave === 'pontos' ? 8 : 10); });
                return;
            }
            if (chave === 'pontos') { siglas.forEach(s => { document.getElementById('attr-' + s).value = 8; }); return; }
            if (['padrao', 'rolagem'].includes(chave) && salvo) {
                const vals = chave === 'rolagem' ? detalhes().rolagens.map(x => x.total) : [15, 14, 13, 12, 10, 8];
                Object.entries(salvo).forEach(([s, idx]) => { if (vals[idx] !== undefined) document.getElementById('attr-' + s).value = vals[idx]; });
            }
        }
        function mapa() {
            const d = detalhes(), chave = d.metodoAtributos;
            d.escolhas.distribuicoes ??= {};
            if (!d.escolhas.distribuicoes[chave]) {
                const livres = valores().map((_, i) => i), m = {};
                for (const s of siglas) { const i = livres.find(idx => valores()[idx] === contexto().atributos[s]); if (i !== undefined) { m[s] = i; livres.splice(livres.indexOf(i), 1); } }
                d.escolhas.distribuicoes[chave] = m;
            }
            return d.escolhas.distribuicoes[chave];
        }
        function atribuir(m) {
            detalhes().escolhas.distribuicoes[detalhes().metodoAtributos] = m;
            for (const [s, i] of Object.entries(m)) document.getElementById('attr-' + s).value = valores()[i];
            selecionado = null; atualizar();
        }
        function sugerir() {
            const ordem = ForjaOpcoes.prioridades[contexto().classe] || siglas;
            const indices = valores().map((_, i) => i).sort((a, b) => valores()[b] - valores()[a]);
            if (indices.length !== 6) throw Error('Conclua as seis rolagens antes de distribuir.');
            atribuir(Object.fromEntries(ordem.map((s, i) => [s, indices[i]])));
        }
        function badgeAtributo(s) {
            const c = contexto(), calc = R.atributos(c, bancoDnD);
            const base = calc.origens[s].find(p => p.origem === 'Base')?.valor ?? c.atributos[s];
            const finalVal = calc.valores[s], bonus = finalVal - base, mod = calc.modificadores[s];
            return { finalVal, bonus, modTxt: (mod >= 0 ? '+' : '−') + Math.abs(mod) };
        }
        function atualizarBadgesManuais() {
            const c = contexto(), manual = detalhes().metodoAtributos === 'manual';
            siglas.forEach(s => {
                const inp = document.getElementById('attr-' + s);
                if (!inp) return;
                let badge = inp.parentElement.querySelector('.forja-attr-inline-mod');
                if (!badge) {
                    badge = el('small', { class: 'forja-attr-inline-mod' });
                    inp.parentElement.append(badge);
                }
                badge.hidden = !manual;
                if (!manual) return;
                const info = badgeAtributo(s);
                badge.textContent = (info.bonus ? 'Final ' + info.finalVal + ' ' : '') + '(' + info.modTxt + ')';
            });
            const rec = document.getElementById('forja-rec-classe-inline');
            if (rec) rec.hidden = !c.classe;
        }
        function painelRecomendacao(destino) {
            const c = contexto();
            const ajuda = typeof ForjaAjuda !== 'undefined' ? ForjaAjuda : globalThis.ForjaAjuda;
            const guia = ajuda?.guiaClasse(c.classe);
            if (c.classe && guia) {
                destino.append(el('p', { id: 'forja-rec-classe-inline', class: 'forja-recomendacao-box' },
                    el('span', { class: 'forja-badge-rec' }, 'Recomendação'),
                    ' Prioridade sugerida para ' + c.classe + ': ' + guia.atributos.join(' › ') + '.'));
            }
        }
        function trocarMetodo(v, metodoAtual) {
            const d = detalhes();
            guardarMapaAtual(metodoAtual);
            d.metodoAtributos = v; selecionado = null;
            if (['padrao', 'rolagem'].includes(v)) { d.escolhas.distribuicoes ??= {}; d.escolhas.distribuicoes[v] ??= {}; }
            restaurarMapa(v);
            aplicar(); salvar();
            if (v !== metodoAtual) mostrarToast('Método alterado. Os valores do método anterior continuam preservados.', 'sucesso');
        }
        function renderMetodosCards(destino, metodo) {
            const opcoes = [['manual', 'Valores informados'], ['padrao', 'Conjunto padrão'], ['pontos', 'Compra de 27 pontos'], ['rolagem', '4d6, descartar o menor']];
            const sel = el('select', { id: 'forja-metodo-atributos', 'data-forja-sem-seletor': 'true', hidden: true, 'aria-hidden': 'true', tabIndex: -1 },
                opcoes.map(([v, t]) => el('option', { value: v, selected: v === metodo }, t)));
            sel.value = metodo;
            sel.addEventListener('change', () => trocarMetodo(sel.value, detalhes().metodoAtributos));
            const grupo = el('div', { class: 'forja-metodos-grid', role: 'radiogroup', 'aria-label': 'Método de atributos' },
                opcoes.map(([v, t]) => {
                    const ativo = v === metodo;
                    const radio = el('input', { type: 'radio', name: 'forja-metodo-radio', value: v, checked: ativo, onchange: () => trocarMetodo(v, metodo) });
                    return el('label', { class: 'forja-metodo-card' + (ativo ? ' ativo' : '') },
                        radio,
                        el('span', { class: 'forja-metodo-card-corpo' },
                            el('strong', {}, t),
                            el('small', {}, DESCRICOES_METODO[v] || '')));
                }));
            destino.append(sel, grupo);
        }
        function renderAtributos(destino) {
            const metodo = detalhes().metodoAtributos;
            origem().hidden = metodo !== 'manual';
            renderMetodosCards(destino, metodo);
            if (metodo === 'manual') {
                destino.append(el('p', { class: 'forja-nota forja-metodo-desc' }, 'Modo livre: qualquer valor inteiro de 1 a 20 é válido (10 em todos os atributos permite avançar).'));
            }
            if (metodo === 'pontos') renderPontos(destino);
            else if (metodo === 'rolagem') renderRolagens(destino);
            if (['padrao', 'rolagem'].includes(metodo) && valores().length === 6) renderDistribuicao(destino);
            painelRecomendacao(destino);
            atualizarBadgesManuais();
        }
        function renderDistribuicao(destino) {
            destino.append(el('p', { class: 'forja-nota' }, 'Toque em um valor disponível e depois no atributo que vai recebê-lo.'));
            const m = mapa(), banco = el('div', { class: 'forja-valores', role: 'group', 'aria-label': 'Valores para distribuir' });
            valores().forEach((v, i) => {
                const atribuido = siglas.find(s => m[s] === i);
                banco.append(botao(String(v) + (atribuido ? ' · ' + atribuido.toUpperCase() : ''), () => { selecionado = i; renderLocal(); }, {
                    id: 'forja-valor-' + i,
                    'aria-pressed': String(selecionado === i),
                    class: 'forja-valor' + (selecionado === i ? ' selecionado' : '') + (atribuido ? ' usado' : ''),
                }));
            });
            const grade = el('div', { class: 'forja-atributos-escolha' });
            siglas.forEach((s, i) => {
                const info = m[s] === undefined ? null : badgeAtributo(s);
                const rotulo = info
                    ? nomes[i] + ' · ' + valores()[m[s]] + ' (' + info.modTxt + ')' + (info.bonus ? ' → ' + info.finalVal : '')
                    : nomes[i] + ' · Escolher';
                grade.append(botao(rotulo, () => {
                    if (selecionado === null) throw Error('Escolha primeiro um dos valores disponíveis.');
                    atribuir(Q.distribuir(valores(), mapa(), selecionado, s));
                }, { id: 'forja-atribuir-' + s, class: 'forja-atributo-escolha' + (m[s] === undefined ? ' pendente' : ''), 'aria-label': 'Atribuir ' + nomes[i] }));
            });
            const faltam = siglas.filter(s => m[s] === undefined).length;
            const status = faltam ? el('p', { class: 'forja-erro-inline', role: 'status' }, 'Faltam ' + faltam + ' atributo(s) para concluir a distribuição.') : el('p', { class: 'forja-ok' }, '✓ Todos os seis valores foram atribuídos.');
            destino.append(banco, grade, status, botao('Sugerir distribuição pela classe', sugerir, { id: 'forja-sugerir-atributos' }));
        }
        function renderLocal() { const foco = document.activeElement?.id, n = document.getElementById('forja-metodos'); n.replaceChildren(); renderAtributos(n); ForjaSeletores.atualizar(); document.getElementById(foco)?.focus(); }
        function renderRolagens(destino) {
            const d = detalhes();
            if (!d.escolhas.rolagemConfirmada && !d.rolagens.length) {
                destino.append(el('p', { class: 'forja-nota' }, 'Você fará seis rolagens. Em cada uma, role quatro d6 e descarte o menor. A série concluída fica vinculada a esta personagem.'), botao('Confirmar método e preparar os dados', () => { d.escolhas.rolagemConfirmada = true; aplicar(); salvar(); })); return;
            }
            const ultima = d.rolagens.at(-1), dados = ultima?.dados || [null, null, null, null], animar = animarUltimaRolagem;
            animarUltimaRolagem = false;
            destino.append(el('div', { class: 'forja-dados-mesa', 'aria-label': 'Quatro dados de seis faces' }, dados.map((v, i) => criarDado3D(v, ultima?.descarte === i, animar, i))), el('p', { role: 'status', class: 'forja-nota' }, d.rolagens.length + '/6 resultados registrados' + (ultima ? ' · último total: ' + ultima.total : '')));
            if (d.rolagens.length < 6) destino.append(botao('Rolar ' + (d.rolagens.length + 1) + 'ª série de 4d6', () => {
                d.rolagens = Q.rolarAtributo(d.rolagens); animarUltimaRolagem = true; atualizar(); mostrarToast('Rolagem ' + d.rolagens.length + ' registrada: ' + d.rolagens.at(-1).total + '.', 'sucesso');
            }, { id: 'forja-rolar-atributo', class: 'forja-acao-principal' }));
            else destino.append(el('p', { class: 'forja-ok' }, 'Série concluída. Agora distribua seus seis resultados.'));
            if (d.rolagens.length) destino.append(el('div', { class: 'forja-resultados-rolagem' }, d.rolagens.map((r, i) => el('span', {}, (i + 1) + 'ª: ' + r.total))));
        }
        function renderPontos(destino) {
            const a = contexto().atributos, gasto = F.custoPontos(a), grade = el('div', { class: 'forja-atributos-escolha' });
            const restante = 27 - gasto;
            destino.append(el('div', { class: 'forja-pontos-disponiveis', role: 'status' }, el('strong', {}, String(restante)), el('span', {}, 'pontos disponíveis de 27')));
            siglas.forEach((s, i) => {
                const alterar = delta => { const novo = Q.alterarPonto(contexto().atributos, s, delta); document.getElementById('attr-' + s).value = novo[s]; guardarMapaAtual('pontos'); atualizar(); };
                let aumentar = true; try { Q.alterarPonto(a, s, 1); } catch (_) { aumentar = false; }
                const info = badgeAtributo(s);
                grade.append(el('div', { class: 'forja-ponto-atributo' }, el('strong', {}, nomes[i] + ' (' + info.modTxt + ')'), el('div', {}, botao('−', () => alterar(-1), { id: 'forja-ponto-' + s + '-menos', 'aria-label': 'Diminuir ' + nomes[i], disabled: a[s] <= 8 }), el('output', {}, String(a[s])), botao('+', () => alterar(1), { id: 'forja-ponto-' + s + '-mais', 'aria-label': 'Aumentar ' + nomes[i], disabled: !aumentar })), el('small', {}, 'Custo: ' + Q.custoPontos({ ...Object.fromEntries(siglas.map(x => [x, 8])), [s]: a[s] }) + (info.bonus ? ' · Final ' + info.finalVal : ''))));
            });
            destino.append(grade, el('p', { class: 'forja-nota' }, 'Valores de 8 a 15. Custos: 8→0, 9→1, 10→2, 11→3, 12→4, 13→5, 14→7, 15→9.'));
        }
        function validar() {
            const d = detalhes();
            if (!['padrao', 'rolagem'].includes(d.metodoAtributos)) return true;
            return Q.validarDistribuicao(valores(), mapa());
        }
        function preservarGanhos() {
            const d = detalhes(); for (const e of Q.ganhosPendentes(F.classes(contexto()), bancoDnD, d.ganhosPV)) if (!e.inicial && e.valor === null) d.ganhosPV[e.chave] = Q.ganhoPV(e.dado, 'media');
        }
        function renderPV(destino, c = contexto(), anteriores = 0, { ganhos = detalhes().ganhosPV, atualizar: apos = atualizar } = {}) {
            const mods = R.atributos(c, bancoDnD).modificadores;
            destino.append(el('h3', {}, 'Pontos de vida'), el('p', { class: 'forja-nota' }, 'No primeiro nível, use o dado máximo. Nos seguintes, escolha a média ou role o Dado de Vida. CON ' + (mods.con >= 0 ? '+' : '') + mods.con + ' entra em cada nível.'));
            let total = 0;
            for (const e of Q.ganhosPendentes(F.classes(c), bancoDnD, ganhos)) {
                total++;
                const valor = valorPV(e, total <= anteriores);
                const row = el('div', { class: 'forja-pv-escolha' }, el('div', {}, el('strong', {}, e.classe + ' · nível ' + e.nivel), el('small', {}, 'd' + e.dado + (e.inicial ? ' · máximo inicial' : ''))), el('output', {}, valor === null ? 'Escolha o ganho' : String(Math.max(1, valor + mods.con)) + ' PV'));
                if (!e.inicial && total > anteriores) row.append(botao('Usar média ' + Q.ganhoPV(e.dado, 'media'), () => { ganhos[e.chave] = Q.ganhoPV(e.dado, 'media'); apos(); }, { id: destino.id + '-' + e.chave + '-media', 'aria-pressed': String(valor === Q.ganhoPV(e.dado, 'media')) }), botao('Rolar d' + e.dado, () => { ganhos[e.chave] = Q.ganhoPV(e.dado, 'rolagem'); apos(); mostrarToast(e.classe + ' nível ' + e.nivel + ': dado ' + ganhos[e.chave] + ', antes de CON.', 'sucesso'); }, { id: destino.id + '-' + e.chave + '-rolagem' }));
                destino.append(row);
            }
            destino.append(el('p', { class: 'forja-nota' }, 'Anão da Colina, talentos e características de classe entram no total calculado. PV máximos: ' + F.pvMaximos({ ...c, detalhes: { ...c.detalhes, ganhosPV: ganhos } }, bancoDnD) + '.'));
        }
        function valorPV(e, anterior) { if (e.inicial) return e.dado; if (anterior && e.valor === null) return Q.ganhoPV(e.dado, 'media'); return e.valor; }
        function validarPV(c = contexto(), anteriores = 0, ganhos = detalhes().ganhosPV) { return Q.ganhosPendentes(F.classes(c), bancoDnD, ganhos).every((e, i) => e.inicial || i < anteriores || e.valor !== null); }
        function renderRiqueza(destino, regra, dados, { confirmar, aplicado }) {
            destino.append(el('p', { class: 'forja-nota' }, regra.riqueza[0] + 'd4 × ' + regra.riqueza[1] + ' PO. Rolar substitui o kit de classe e antecedente. Você pode comprar agora ou depois.'));
            if (dados.dadosRiqueza?.length || dados.riqueza) {
                destino.append(el('div', { class: 'forja-dados-mesa' }, (dados.dadosRiqueza || []).map(x => el('span', { class: 'forja-dado' }, String(x)))), el('p', { class: 'forja-riqueza-total' }, el('strong', {}, String(dados.riqueza)), ' PO'));
                if (!aplicado) destino.append(botao('Confirmar riqueza inicial', confirmar, { class: 'forja-acao-principal' }));
                return;
            }
            destino.append(el('div', { class: 'forja-dados-mesa' }, Array.from({ length: regra.riqueza[0] }, () => el('span', { class: 'forja-dado' }, '?'))), botao('Rolar riqueza inicial', () => {
                const r = Q.rolarRiqueza(regra.riqueza); dados.dadosRiqueza = r.dados; dados.riqueza = r.total; aplicar(); salvar(); mostrarToast('Riqueza rolada: ' + r.total + ' PO. Confirme para colocar na carteira.', 'sucesso');
            }, { class: 'forja-acao-principal' }));
        }
        return { renderAtributos, sugerir, validar, renderPV, validarPV, preservarGanhos, renderRiqueza };
    }
    return { criar };
})();
