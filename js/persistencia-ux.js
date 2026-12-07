const ForjaPersistencia = (() => {
    'use strict';

    const ROTULOS = {
        pendente: 'Alterações pendentes…',
        salvando: 'Salvando…',
        salvo: 'Salvo neste dispositivo',
        erro: 'Falha ao salvar neste dispositivo',
    };
    const CHAVES_VIGIADAS = ['forjaPersonagens.ficha.v3', 'forjaPersonagens.colecao.v1'];

    let estadoAtual = 'salvo';
    let erroAtual = '';
    let hooks = {};
    let conflitoAtual = null;
    let instalado = false;
    const ultimoPorChave = new Map();

    const online = () => typeof navigator === 'undefined' || navigator.onLine !== false;
    const estadoLib = () => (typeof ForjaEstado !== 'undefined' ? ForjaEstado : globalThis.ForjaEstado);
    const colecaoLib = () => (typeof ForjaColecao !== 'undefined' ? ForjaColecao : globalThis.ForjaColecao);

    function textoStatus() {
        const base = ROTULOS[estadoAtual] || ROTULOS.salvo;
        if (estadoAtual === 'erro' && erroAtual) return base + ': ' + erroAtual;
        return online() ? base : base + ' (Offline)';
    }

    function atualizarIndicadores() {
        if (typeof document === 'undefined') return;
        const txt = textoStatus(), off = !online();
        document.querySelectorAll('[data-forja-status-salvamento]').forEach(el => {
            el.dataset.estado = estadoAtual;
            el.dataset.offline = String(off);
            el.textContent = txt;
        });
    }

    function garantirIndicador(pai, extraClass = '') {
        if (!pai || pai.querySelector('[data-forja-status-salvamento]')) return null;
        const badge = document.createElement('span');
        badge.className = ('forja-status-salvamento ' + extraClass).trim();
        badge.setAttribute('data-forja-status-salvamento', 'true');
        badge.setAttribute('role', 'status');
        badge.setAttribute('aria-live', 'polite');
        badge.textContent = textoStatus();
        pai.append(badge);
        return badge;
    }

    function montarIndicadores() {
        if (typeof document === 'undefined') return;
        garantirIndicador(document.querySelector('#forja-barra > div'), 'forja-status-barra');
        const subtitulo = document.querySelector('#criacao-rapida .subtitulo');
        if (subtitulo) {
            let wrap = document.getElementById('forja-criacao-status-wrap');
            if (!wrap) {
                wrap = document.createElement('div');
                wrap.id = 'forja-criacao-status-wrap';
                wrap.className = 'forja-criacao-status-wrap';
                subtitulo.after(wrap);
            }
            garantirIndicador(wrap, 'forja-status-criacao');
        }
        garantirIndicador(document.querySelector('#forja-mobile-topo > div'), 'forja-status-mobile');
        atualizarIndicadores();
    }

    function criarBotaoBanner(texto, classe, onClick) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = classe;
        b.textContent = texto;
        b.addEventListener('click', onClick);
        return b;
    }

    function salvarBackupConflito(st, chave, valor) {
        try {
            if (valor !== null) st.setItem(chave + '.conflito.backup', valor);
        } catch (_) { /* backup de conflito opcional se cota estiver justa */ }
    }

    function resolverManter(banner) {
        if (!conflitoAtual || typeof window === 'undefined') return;
        const st = window.localStorage;
        const atualNoStorage = st.getItem(conflitoAtual.chave);
        if (atualNoStorage !== conflitoAtual.valorConfirmado) {
            conflitoAtual.hora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
            const aviso = 'Nova alteração concorrente detectada (' + conflitoAtual.hora + '). Confirme novamente para manter esta aba.';
            exibirBannerConflito(conflitoAtual.chave, atualNoStorage, aviso, true);
            hooks.aoAvisar?.(aviso, 'aviso');
            return;
        }
        salvarBackupConflito(st, conflitoAtual.chave, atualNoStorage);
        try {
            const manter = hooks.aoManter || hooks.aoFlush;
            if (manter) manter();
            if (estadoAtual === 'erro') return;
            conflitoAtual = null;
            banner.hidden = true;
            banner.remove();
            hooks.aoAvisar?.('Alterações desta aba mantidas e salvas (cópia concorrente preservada).', 'sucesso');
        } catch (err) {
            marcarErro(err.message);
            hooks.aoAvisar?.('Falha ao consolidar esta aba: ' + err.message, 'aviso');
        }
    }

    function exibirBannerConflito(chave, valorRemoto = null, notaExtra = '', confirmado = false) {
        if (typeof document === 'undefined') return;
        const hora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        const mesmoAlvoAberto = conflitoAtual && conflitoAtual.chave === chave;
        const valorConfirmado = confirmado || !mesmoAlvoAberto ? valorRemoto : conflitoAtual.valorConfirmado;
        conflitoAtual = { chave, valorRemoto, valorConfirmado, hora };
        let banner = document.getElementById('forja-conflito-aba');
        if (!banner) {
            banner = document.createElement('aside');
            banner.id = 'forja-conflito-aba';
            banner.className = 'forja-conflito-aba';
            banner.setAttribute('role', 'alert');
            document.body.prepend(banner);
        }
        banner.hidden = false;
        banner.replaceChildren();
        const alvo = chave === 'forjaPersonagens.colecao.v1' ? 'coleção de personagens' : 'ficha ativa';
        const msg = document.createElement('p');
        msg.textContent = notaExtra || ('A ' + alvo + ' foi alterada em outra aba (' + hora + '). Escolha como prosseguir para evitar sobrescrita silenciosa.');
        const acoes = document.createElement('div');
        acoes.className = 'forja-conflito-acoes';
        acoes.append(
            criarBotaoBanner('Recarregar versão recente', 'btn-primario btn-inline', () => {
                conflitoAtual = null;
                banner.hidden = true;
                banner.remove();
                if (hooks.aoRecarregar) hooks.aoRecarregar();
                else if (typeof window !== 'undefined') window.location.reload();
            }),
            criarBotaoBanner('Manter alterações desta aba', 'btn-secundario', () => resolverManter(banner))
        );
        banner.append(msg, acoes);
    }

    function registrarGravacao(chave, valor) {
        if (chave) ultimoPorChave.set(chave, String(valor ?? ''));
    }

    function marcarPendente() { estadoAtual = 'pendente'; erroAtual = ''; atualizarIndicadores(); }
    function marcarSalvando() { estadoAtual = 'salvando'; erroAtual = ''; atualizarIndicadores(); }
    function marcarSalvo(snapshotMap = null) {
        if (snapshotMap) Object.entries(snapshotMap).forEach(([k, v]) => registrarGravacao(k, v));
        estadoAtual = 'salvo';
        erroAtual = '';
        atualizarIndicadores();
    }
    function marcarErro(mensagem = '') { estadoAtual = 'erro'; erroAtual = String(mensagem || ''); atualizarIndicadores(); }

    function flush() {
        const precisa = estadoAtual === 'pendente' || Boolean(hooks.temPendente?.());
        if (precisa && typeof hooks.aoFlush === 'function') hooks.aoFlush();
    }

    function validarChave(storage, chave, rotulo, fn) {
        const raw = storage.getItem(chave);
        if (raw === null) return { chave, rotulo, estado: 'ausente', presente: false, erro: '' };
        try {
            fn(JSON.parse(raw));
            return { chave, rotulo, estado: 'valido', presente: true, erro: '' };
        } catch (err) {
            return { chave, rotulo, estado: 'corrompido', presente: true, erro: err.message };
        }
    }

    function diagnosticarStorage(storage, banco) {
        const E = estadoLib(), C = colecaoLib();
        const itens = [
            validarChave(storage, E.CHAVE, 'Ficha ativa (v3)', v => E.validar(v)),
            validarChave(storage, E.BACKUP, 'Backup automático da ficha (v3)', v => E.validar(v)),
            validarChave(storage, E.LEGADO, 'Ficha legada (v2)', v => E.migrarV2(v, banco)),
            validarChave(storage, C.CHAVE, 'Coleção de personagens (v1)', _v => C.ler(storage)),
        ];
        return {
            itens,
            corrompidos: itens.filter(x => x.estado === 'corrompido'),
            recuperaveis: itens.filter(x => x.estado === 'valido' && x.chave !== E.CHAVE),
        };
    }

    function instalar(opcoes = {}) {
        hooks = { ...hooks, ...opcoes };
        montarIndicadores();
        if (instalado || typeof window === 'undefined') return;
        instalado = true;
        window.addEventListener('online', atualizarIndicadores);
        window.addEventListener('offline', atualizarIndicadores);
        window.addEventListener('pagehide', flush);
        window.addEventListener('beforeunload', flush);
        if (typeof document !== 'undefined') {
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'hidden') flush();
            });
        }
        window.addEventListener('storage', evento => {
            if (!evento?.key || !CHAVES_VIGIADAS.includes(evento.key)) return;
            if (evento.newValue === ultimoPorChave.get(evento.key)) return;
            exibirBannerConflito(evento.key, evento.newValue);
        });
    }

    function status() { return { estado: estadoAtual, erro: erroAtual, online: online(), texto: textoStatus() }; }

    return Object.freeze({
        instalar,
        montarIndicadores,
        registrarGravacao,
        marcarPendente,
        marcarSalvando,
        marcarSalvo,
        marcarErro,
        flush,
        diagnosticarStorage,
        status,
        avisoLocal: 'Dados salvos apenas neste navegador — sem sincronização entre dispositivos. Exporte JSON regularmente.',
    });
})();
if (typeof module !== 'undefined' && module.exports) module.exports = ForjaPersistencia;
