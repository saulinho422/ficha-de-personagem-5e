const ForjaHub = (() => {
    'use strict';

    const R = () => (typeof ForjaRegras !== 'undefined' ? ForjaRegras : globalThis.ForjaRegras);
    const F = () => (typeof ForjaCampanha !== 'undefined' ? ForjaCampanha : globalThis.ForjaCampanha);
    const B = () => (typeof bancoDnD !== 'undefined' ? bancoDnD : globalThis.bancoDnD);
    const PE = () => (typeof ForjaPersistencia !== 'undefined' ? ForjaPersistencia : globalThis.ForjaPersistencia);
    const TR = () => (typeof ForjaTransicoes !== 'undefined' ? ForjaTransicoes : globalThis.ForjaTransicoes);

    const estadoUI = {
        busca: '',
        filtro: 'todos',
        ordem: 'ultimo',
    };

    function el(tag, attrs = {}, ...filhos) {
        const n = document.createElement(tag);
        for (const [k, v] of Object.entries(attrs)) {
            if (k === 'class') n.className = v;
            else if (k === 'hidden' || k === 'disabled') n[k] = !!v;
            else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
            else n.setAttribute(k, String(v));
        }
        for (const f of filhos.flat(Infinity)) {
            if (f !== null && f !== undefined) n.append(typeof f === 'string' ? document.createTextNode(f) : f);
        }
        return n;
    }

    function ultimoAcessoMs(p) {
        const iso = p?.detalhes?.escolhas?.ultimoAcesso;
        const ms = iso ? Date.parse(iso) : 0;
        return Number.isFinite(ms) ? ms : 0;
    }

    function idMaisRecente(lista) {
        let melhor = null;
        let max = 0;
        for (const p of lista) {
            const t = ultimoAcessoMs(p);
            if (t > max) {
                max = t;
                melhor = p.detalhes?.id || null;
            }
        }
        return melhor;
    }

    function filtrarEOrdenar(lista) {
        const termo = R().normalizar(estadoUI.busca);
        const filtrada = lista.filter(p => {
            if (estadoUI.filtro === 'concluidos' && !p.fichaGerada) return false;
            if (estadoUI.filtro === 'rascunhos' && p.fichaGerada) return false;
            if (!termo) return true;
            const texto = R().normalizar([p.nome, p.raca, p.subraca, p.classe, p.subclasse, p.antecedente].join(' '));
            return texto.includes(termo);
        });
        return filtrada.sort((a, b) => {
            if (estadoUI.ordem === 'nome') return String(a.nome || 'ZZZ').localeCompare(String(b.nome || 'ZZZ'), 'pt-BR');
            if (estadoUI.ordem === 'nivel') return (b.nivel || 1) - (a.nivel || 1) || String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR');
            return ultimoAcessoMs(b) - ultimoAcessoMs(a);
        });
    }

    function fecharMenus(exceto = null) {
        document.querySelectorAll('.forja-card-menu').forEach(menu => {
            if (menu === exceto) return;
            menu.hidden = true;
            const btn = menu.previousElementSibling;
            btn?.setAttribute('aria-expanded', 'false');
        });
    }

    function montarMenuAcoes(p, acoes) {
        const wrap = el('div', { class: 'forja-card-menu-wrap' });
        const menu = el('div', { class: 'forja-card-menu', role: 'menu', hidden: true });
        const btnMenu = el('button', {
            type: 'button',
            class: 'btn-secundario forja-card-menu-btn',
            'aria-haspopup': 'menu',
            'aria-expanded': 'false',
            'aria-label': 'Mais ações para ' + (p.nome || 'Rascunho sem nome'),
            onclick: e => {
                e.stopPropagation();
                const abrir = menu.hidden;
                fecharMenus(abrir ? menu : null);
                if (abrir && typeof window !== 'undefined') {
                    const rect = btnMenu.getBoundingClientRect();
                    menu.classList.toggle('abre-baixo', rect.bottom + 240 <= window.innerHeight);
                }
                menu.hidden = !abrir;
                btnMenu.setAttribute('aria-expanded', String(abrir));
                if (abrir) menu.querySelector('button')?.focus();
            },
        }, 'Ações ▾');

        menu.append(el('div', { class: 'forja-card-menu-titulo' }, p.nome || 'Rascunho sem nome'));

        const itens = [
            ['Duplicar', () => acoes.duplicar(p)],
            ['Renomear', () => acoes.renomear(p)],
            ['Exportar ficha', () => acoes.exportarFicha(p)],
            ['Mover para a lixeira', () => acoes.lixeira(p), 'forja-menu-perigo'],
        ];
        for (const [rotulo, fn, cls] of itens) {
            menu.append(el('button', {
                type: 'button',
                role: 'menuitem',
                class: ('forja-card-menu-item ' + (cls || '')).trim(),
                onclick: () => { fecharMenus(); fn(); },
            }, rotulo));
        }
        menu.addEventListener('keydown', e => {
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fecharMenus(); btnMenu.focus(); }
        });
        wrap.append(btnMenu, menu);
        return wrap;
    }

    function visualCard(p) {
        const retrato = p.detalhes?.historia?.retrato;
        if (retrato) return el('img', { src: retrato, alt: 'Retrato de ' + (p.nome || 'personagem') });
        const inicial = (p.nome || '?').trim().slice(0, 1).toUpperCase();
        return el('div', { class: 'forja-heroi-monograma', 'aria-hidden': 'true' }, inicial);
    }

    function ehArmaduraSemEquipar(p) {
        if (!p.fichaGerada || p.equipamento?.armadura) return false;
        const armaduras = B()?.equipamentos?.armaduras || {};
        const nomes = new Set(Object.entries(armaduras).filter(([k]) => k !== 'escudo').flatMap(([, v]) => v.map(a => R().canonico(a.nome))));
        return (p.inventario || []).some(it => it.tipoPersonalizado === 'armadura' || nomes.has(R().canonico(it.nome)));
    }

    function ehArmaSemAtaque(p) {
        if (!p.fichaGerada || (p.ataques || []).length > 0) return false;
        const armas = B()?.equipamentos?.armas || {};
        const nomes = new Set(Object.values(armas).flatMap(v => v.map(a => R().canonico(a.nome))));
        return (p.inventario || []).some(it => it.tipoPersonalizado === 'arma' || nomes.has(R().canonico(it.nome)));
    }

    function badgesCard(ehRecente, rascunho, etapa, faltaEquipar = false) {
        const badges = el('div', { class: 'forja-heroi-badges' });
        if (ehRecente) badges.append(el('span', { class: 'forja-hub-badge recente' }, 'Último utilizado'));
        if (rascunho) badges.append(el('span', { class: 'forja-hub-badge rascunho' }, 'Rascunho · Etapa ' + etapa + ' de 9'));
        else if (faltaEquipar) badges.append(el('span', { class: 'forja-hub-badge rascunho' }, 'Ficha gerada — falta equipar'));
        else badges.append(el('span', { class: 'forja-hub-badge concluido' }, 'Ficha pronta'));
        return badges;
    }

    function textosCard(p) {
        const subclasse = p.subclasse ? ' — ' + p.subclasse : '';
        return {
            origem: [p.subraca || p.raca || 'Origem pendente', p.antecedente || 'Sem antecedente'].join(' • '),
            classe: (p.classe || 'Classe pendente') + subclasse,
            nome: p.nome || 'Rascunho sem nome',
            itens: String(p.inventario?.length || 0),
        };
    }

    function resumoCard(p, recenteId) {
        const ctx = { ...p, detalhes: p.detalhes, recursos: p.recursos, inventario: p.inventario, equipamento: p.equipamento };
        const max = F().pvMaximos(ctx, B());
        const etapa = Math.min(9, Math.max(1, Number(p.detalhes?.escolhas?.etapaAtual) || 1));
        return {
            max,
            pv: p.recursos?.pvAtual ?? max,
            rascunho: !p.fichaGerada,
            faltaEquipar: ehArmaduraSemEquipar(p) || ehArmaSemAtaque(p),
            etapa,
            ehRecente: Boolean(recenteId && p.detalhes?.id === recenteId),
            ...textosCard(p),
        };
    }

    function montarCard(p, recenteId, acoes) {
        const d = resumoCard(p, recenteId);
        const btnPrincipal = el('button', {
            type: 'button',
            class: 'btn-secundario forja-acao-principal',
            onclick: () => acoes.abrir(p),
        }, d.rascunho ? 'Continuar criação' : 'Abrir ficha');

        return el('article', {
            class: 'forja-heroi-card' + (d.ehRecente ? ' recente' : '') + (d.rascunho ? ' rascunho' : ''),
            'data-id': p.detalhes.id,
        },
        el('div', { class: 'forja-heroi-visual' }, visualCard(p), el('span', { class: 'forja-heroi-nivel' }, 'Nível ' + p.nivel)),
        el('div', { class: 'forja-heroi-corpo' },
            badgesCard(d.ehRecente, d.rascunho, d.etapa, d.faltaEquipar),
            el('small', {}, d.origem),
            el('h2', {}, d.nome),
            el('p', {}, d.classe),
            el('div', { class: 'forja-heroi-status' },
                el('span', {}, 'PV ', el('strong', {}, d.pv + '/' + d.max)),
                el('span', {}, 'Itens ', el('strong', {}, d.itens))
            )
        ),
        el('div', { class: 'forja-heroi-acoes-novo' }, btnPrincipal, montarMenuAcoes(p, acoes)));
    }

    function montarControles(lista, atualizarLista) {
        const totalConcluidos = lista.filter(p => p.fichaGerada).length;
        const totalRascunhos = lista.length - totalConcluidos;
        const barra = el('section', { class: 'forja-hub-controles', 'aria-label': 'Pesquisar e filtrar personagens' });

        const busca = el('input', {
            type: 'search',
            id: 'forja-hub-busca',
            class: 'input-elegante',
            placeholder: 'Buscar por nome, raça ou classe…',
            'aria-label': 'Pesquisar personagens por nome, raça ou classe',
        });
        busca.value = estadoUI.busca;
        busca.addEventListener('input', () => { estadoUI.busca = busca.value; atualizarLista(); });

        const filtros = el('div', { class: 'forja-hub-filtros', role: 'group', 'aria-label': 'Filtrar por situação' });
        for (const [chave, rotulo] of [['todos', 'Todos (' + lista.length + ')'], ['concluidos', 'Concluídos (' + totalConcluidos + ')'], ['rascunhos', 'Rascunhos (' + totalRascunhos + ')']]) {
            filtros.append(el('button', {
                type: 'button',
                'data-filtro': chave,
                'aria-pressed': String(estadoUI.filtro === chave),
                class: 'btn-secundario forja-hub-filtro-btn' + (estadoUI.filtro === chave ? ' ativo' : ''),
                onclick: () => {
                    estadoUI.filtro = chave;
                    filtros.querySelectorAll('button').forEach(b => {
                        const ativo = b.dataset.filtro === chave;
                        b.classList.toggle('ativo', ativo);
                        b.setAttribute('aria-pressed', String(ativo));
                    });
                    atualizarLista();
                },
            }, rotulo));
        }

        const ordem = el('select', {
            id: 'forja-hub-ordem',
            class: 'input-elegante',
            'data-forja-sem-seletor': 'true',
            'aria-label': 'Ordenar personagens',
        },
        el('option', { value: 'ultimo' }, 'Última utilização'),
        el('option', { value: 'nome' }, 'Nome (A–Z)'),
        el('option', { value: 'nivel' }, 'Maior nível'));
        ordem.value = estadoUI.ordem;
        ordem.addEventListener('change', () => { estadoUI.ordem = ordem.value; atualizarLista(); });

        barra.append(busca, filtros, ordem);
        return barra;
    }

    function renderizar(hub, colecao, acoes) {
        const lista = colecao.personagens || [];
        const recenteId = idMaisRecente(lista);

        const cab = el('header', { class: 'forja-hub-cabecalho' },
            el('div', {},
                el('span', { class: 'forja-hub-marca' }, 'FORJA DE PERSONAGENS'),
                el('h1', {}, 'Seus heróis'),
                el('p', {}, lista.length ? 'Retome uma aventura ou comece uma nova ficha.' : 'Crie seu primeiro personagem para começar.'),
                el('p', { class: 'forja-nota forja-hub-aviso-local' }, PE()?.avisoLocal || '')
            ),
            el('div', { class: 'forja-hub-acoes' },
                el('button', { type: 'button', class: 'btn-secundario forja-acao-principal', onclick: acoes.novo }, 'Novo personagem'),
                el('div', { class: 'forja-hub-utilitarios', role: 'group', 'aria-label': 'Gerenciar coleção' },
                    el('button', { type: 'button', class: 'btn-secundario forja-hub-util', onclick: acoes.importar }, 'Importar ficha'),
                    el('button', { type: 'button', class: 'btn-secundario forja-hub-util', onclick: acoes.backup }, 'Exportar coleção (Backup)'),
                    el('button', {
                        type: 'button',
                        id: 'forja-btn-lixeira-hub',
                        'aria-label': 'Abrir lixeira (' + colecao.lixeira.length + ')',
                        class: 'btn-secundario forja-hub-util forja-lixeira-atalho',
                        onclick: acoes.abrirLixeira,
                    }, acoes.iconeLixeira(), el('span', {}, 'Lixeira'), el('span', { class: 'forja-contador' }, String(colecao.lixeira.length)))
                )
            )
        );
        hub.append(cab);

        const grade = el('section', { class: 'forja-herois-grade', 'aria-label': 'Personagens salvos' });
        const atualizarLista = () => {
            grade.replaceChildren();
            if (!lista.length) {
                grade.append(el('div', { class: 'forja-hub-vazio' },
                    el('span', { 'aria-hidden': 'true' }, '✦'),
                    el('h2', {}, 'Uma nova história espera por você'),
                    el('p', {}, 'Monte sua ficha em nove etapas e deixe os cálculos por conta da Forja.'),
                    el('button', { type: 'button', class: 'btn-secundario forja-acao-principal', onclick: acoes.novo }, 'Criar personagem')));
                return;
            }
            const visiveis = filtrarEOrdenar(lista);
            if (!visiveis.length) {
                grade.append(el('div', { class: 'forja-hub-vazio' },
                    el('h2', {}, 'Nenhum personagem encontrado'),
                    el('p', {}, 'Nenhum herói corresponde aos filtros atuais.'),
                    el('button', {
                        type: 'button',
                        class: 'btn-secundario',
                        onclick: () => { estadoUI.busca = ''; estadoUI.filtro = 'todos'; acoes.reRender(); },
                    }, 'Limpar pesquisa e filtros')));
                return;
            }
            visiveis.forEach(p => grade.append(montarCard(p, recenteId, acoes)));
            TR()?.staggerCards?.(grade);
        };

        if (lista.length) hub.append(montarControles(lista, atualizarLista));
        hub.append(grade);
        hub.append(el('footer', { class: 'forja-hub-rodape' },
            el('div', { class: 'forja-hub-rodape-info' },
                el('strong', {}, 'Forja de Personagens 5e · v3.0'),
                el('span', {}, 'D&D 5e — base 2014 + Patrulheiro Revisado · Projeto independente, não afiliado à Wizards of the Coast.')),
            el('div', { class: 'forja-hub-rodape-privacidade' },
                el('span', {}, 'Seus personagens ficam salvos apenas neste navegador.'),
                el('button', { type: 'button', class: 'forja-link-btn', onclick: acoes.backup }, 'Fazer backup JSON'))));
        atualizarLista();
        if (typeof document !== 'undefined') document.addEventListener('click', () => fecharMenus(), { once: true });
    }

    return Object.freeze({ renderizar, estadoUI });
})();
