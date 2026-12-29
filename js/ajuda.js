const ForjaAjuda = (() => {
    'use strict';

    const GLOSSARIO = {
        ca: {
            titulo: 'Classe de Armadura (CA)',
            resumo: 'Define o quão difícil é acertar você com um ataque.',
            detalhe: 'Para acertar, o inimigo precisa igualar ou superar sua CA na rolagem de ataque. Sem armadura, a CA base é 10 + modificador de Destreza (algumas classes como Bárbaro e Monge têm fórmulas especiais).',
        },
        proficiencia: {
            titulo: 'Bônus de Proficiência',
            resumo: 'Bônus somado aos testes em que seu personagem é treinado.',
            detalhe: 'Começa em +2 no 1º nível e aumenta conforme seu nível total (chegando a +6 no nível 17). Soma-se automaticamente em ataques com armas proficientes, perícias marcadas, testes de resistência da classe e CD de magias.',
        },
        salvaguardas: {
            titulo: 'Testes de Resistência (Salvaguardas)',
            resumo: 'Tentativas de evitar ou reduzir perigos súbitos, como armadilhas e magias.',
            detalhe: 'Diferente das perícias, você reage a um efeito (como desviar de uma Bola de Fogo com Destreza ou resistir a um veneno com Constituição). Sua classe define em quais dois atributos você é proficiente.',
        },
        dadoVida: {
            titulo: 'Dado de Vida',
            resumo: 'Representa sua vitalidade e define quanto de vida ganha ao subir de nível ou descansar.',
            detalhe: 'Cada classe usa um dado (d6 para Magos, d12 para Bárbaros). No 1º nível você ganha o valor máximo do dado + Constituição. Em descansos curtos, pode gastar Dados de Vida para recuperar PV.',
        },
        antecedente: {
            titulo: 'Antecedente',
            resumo: 'Quem seu personagem era antes de se tornar um aventureiro.',
            detalhe: 'Concede duas perícias, ferramentas ou idiomas, equipamento inicial e uma característica narrativa útil fora do combate. Se uma perícia do antecedente repetir uma já recebida pela classe ou raça, a Forja permite escolher outra no lugar.',
        },
        modificador: {
            titulo: 'Modificador de Atributo',
            resumo: 'O bônus (ou penalidade) aplicado às rolagens a partir do valor do atributo.',
            detalhe: 'Calculado como (Atributo − 10) ÷ 2 arredondado para baixo. Exemplo: 10–11 dá +0; 14–15 dá +2; 16–17 dá +3; 8–9 dá −1. Na prática da mesa, o modificador importa mais do que o valor bruto.',
        },
        espacosMagia: {
            titulo: 'Espaços de Magia',
            resumo: 'Energia diária gasta para conjurar magias de 1º círculo ou superior.',
            detalhe: 'Conhecê-la ou prepará-la não gasta espaço — você só gasta quando conjura. Espaços comuns voltam em descanso longo; Bruxos recuperam espaços de Pacto em descanso curto.',
        },
        concentracao: {
            titulo: 'Concentração',
            resumo: 'Algumas magias exigem foco contínuo para permanecerem ativas.',
            detalhe: 'Você só pode manter uma magia de concentração por vez. Se sofrer dano, faça um teste de resistência de Constituição com CD 10 ou metade do dano (o que for maior) para não perdê-la.',
        },
        magiasPreparadas: {
            titulo: 'Magias Preparadas vs Conhecidas',
            resumo: 'Classes diferentes organizam seu repertório mágico de formas distintas.',
            detalhe: 'Clérigos, Druidas e Paladinos conhecem toda a lista da classe e preparam um grupo após descanso longo. Magos registram magias no Grimório e preparam parte delas. Bardos, Feiticeiros, Bruxos e Patrulheiros têm uma lista fixa de magias conhecidas.',
        },
        truques: {
            titulo: 'Truques (Círculo 0)',
            resumo: 'Magias simples que podem ser conjuradas à vontade, sem gastar espaços.',
            detalhe: 'Truques ofensivos ficam automaticamente mais fortes nos níveis totais 5, 11 e 17.',
        },
        descansos: {
            titulo: 'Descanso Curto e Descanso Longo',
            resumo: 'Momentos de recuperação entre perigos.',
            detalhe: 'Descanso curto (~1 hora): permite gastar Dados de Vida para curar e recupera recursos de recarga curta (como Chi, Retomar o Fôlego e Magia de Pacto). Descanso longo (~8 horas): recupera todos os PV, espaços normais, metade dos Dados de Vida e reduz 1 nível de exaustão.',
        },
    };

    const CLASSES_GUIA = {
        'Bárbaro': { papel: 'Linha de frente', complexidade: 'Baixa', estilo: 'Tanque resistente movido pela Fúria e ataques físicos diretos.', atributos: ['FOR', 'CON', 'DES'], pericias: ['Atletismo', 'Percepção'], equipamento: 'Machado grande ou duas armas marciais e pacote de explorador.' },
        'Bardo': { papel: 'Suporte / Versátil', complexidade: 'Média', estilo: 'Conjurador completo focado em inspirar aliados, magias sociais e perícias.', atributos: ['CAR', 'DES', 'CON'], pericias: ['Persuasão', 'Atuação', 'Percepção'], equipamento: 'Rapieira, armadura de couro e instrumento musical.' },
        'Bruxo': { papel: 'Conjurador / Pacto', complexidade: 'Média', estilo: 'Poucos espaços de magia de poder máximo que retornam no descanso curto.', atributos: ['CAR', 'CON', 'DES'], pericias: ['Enganação', 'Arcanismo'], equipamento: 'Besta leve ou arma simples e foco arcano.' },
        'Clérigo': { papel: 'Suporte / Linha de frente', complexidade: 'Média', estilo: 'Prepara magias diárias de cura, proteção e poder divino conforme o domínio.', atributos: ['SAB', 'CON', 'FOR'], pericias: ['Intuição', 'Religião'], equipamento: 'Maça ou martelo, cota de malha/brunea e escudo com símbolo sagrado.' },
        'Druida': { papel: 'Conjurador / Metamorfose', complexidade: 'Alta', estilo: 'Controla terreno e elementos e assume formas de feras com Forma Selvagem.', atributos: ['SAB', 'CON', 'DES'], pericias: ['Percepção', 'Sobrevivência'], equipamento: 'Escudo de madeira, armadura de couro e foco druídico.' },
        'Feiticeiro': { papel: 'Conjurador ofensivo', complexidade: 'Média', estilo: 'Magias conhecidas moldadas com Pontos de Feitiçaria e Metamagia.', atributos: ['CAR', 'CON', 'DES'], pericias: ['Persuasão', 'Arcanismo'], equipamento: 'Besta leve ou adagas e foco arcano.' },
        'Guerreiro': { papel: 'Linha de frente', complexidade: 'Baixa', estilo: 'Combatente versátil e confiável com todas as armas, armaduras e Surto de Ação.', atributos: ['FOR', 'CON', 'DES'], pericias: ['Atletismo', 'Percepção'], equipamento: 'Cota de malha, escudo + arma ou arma de duas mãos.' },
        'Ladino': { papel: 'Furtivo / Precisão', complexidade: 'Baixa', estilo: 'Especialista em perícias, mobilidade e dano alto único com Ataque Furtivo.', atributos: ['DES', 'INT', 'CON'], pericias: ['Furtividade', 'Percepção', 'Acrobacia', 'Investigação'], equipamento: 'Rapieira, arco curto, armadura de couro e ferramentas de ladrão.' },
        'Mago': { papel: 'Conjurador arcano', complexidade: 'Alta', estilo: 'Maior repertório de magias em grimório; frágil fisicamente, decisivo taticamente.', atributos: ['INT', 'CON', 'DES'], pericias: ['Arcanismo', 'Investigação'], equipamento: 'Bordão ou adaga, grimório e foco arcano ou bolsa de componentes.' },
        'Monge': { papel: 'Mobilidade / Corpo a corpo', complexidade: 'Média', estilo: 'Alta movimentação sem armadura, golpes desarmados e técnicas de Chi.', atributos: ['DES', 'SAB', 'CON'], pericias: ['Acrobacia', 'Furtividade'], equipamento: 'Espada curta ou dardos e pacote de aventureiro.' },
        'Paladino': { papel: 'Linha de frente / Suporte', complexidade: 'Média', estilo: 'Combina armadura pesada, curas por toque e Destruição Divina explosiva.', atributos: ['FOR', 'CAR', 'CON'], pericias: ['Atletismo', 'Intimidação'], equipamento: 'Arma marcial, escudo, cota de malha e símbolo sagrado.' },
        'Patrulheiro': { papel: 'Batedor / Combate tático', complexidade: 'Média', estilo: 'Patrulheiro Revisado: especialista em terreno, exploração e ataques à distância ou duas armas.', atributos: ['DES', 'SAB', 'CON'], pericias: ['Percepção', 'Furtividade', 'Sobrevivência'], equipamento: 'Brunea ou couro, duas espadas curtas e arco longo.' },
    };

    const ALINHAMENTOS_DESC = {
        'Leal e Bom': 'Age pela honra e pelas leis justas para proteger e ajudar os outros.',
        'Neutro e Bom': 'Faz o bem como guia principal, com ou sem apego a leis rígidas.',
        'Caótico e Bom': 'Valoriza a liberdade e a bondade acima de regras e autoridades.',
        'Leal e Neutro': 'Prioriza ordem, código pessoal, tradição ou dever acima de bem e mal.',
        'Neutro': 'Busca equilíbrio e evita extremos morais ou conflitos ideológicos.',
        'Caótico e Neutro': 'Segue o próprio instinto e valoriza liberdade individual sem crueldade.',
        'Leal e Mau': 'Usa regras, hierarquia e contratos para impor poder ou tirar vantagem.',
        'Neutro e Mau': 'Age apenas em benefício próprio, sem lealdade nem escrúpulos.',
        'Caótico e Mau': 'Impulso egoísta ou destrutivo, sem respeito por leis nem pela vida alheia.',
    };

    function descricaoAlinhamento(nome) {
        return ALINHAMENTOS_DESC[nome] || '';
    }

    function guiaClasse(nome) {
        return CLASSES_GUIA[nome] || {
            papel: 'Classe personalizada',
            complexidade: 'Variável',
            estilo: 'Vocação customizada cadastrada para sua mesa.',
            atributos: ['Principal da classe', 'CON'],
            pericias: [],
            equipamento: 'Conforme o equipamento inicial ou combinado com o Mestre.',
        };
    }

    function abrirGlossario(chave, abrirDialogoFn) {
        const item = GLOSSARIO[chave];
        if (!item || typeof abrirDialogoFn !== 'function') return;
        const box = document.createElement('div');
        box.className = 'forja-ajuda-dialogo';
        const resumo = document.createElement('p');
        resumo.className = 'forja-ajuda-resumo';
        resumo.textContent = item.resumo;
        const detalhe = document.createElement('p');
        detalhe.className = 'forja-texto';
        detalhe.textContent = item.detalhe;
        const outros = document.createElement('div');
        outros.className = 'forja-ajuda-indice';
        const sub = document.createElement('strong');
        sub.textContent = 'Outros termos de regras';
        const lista = document.createElement('div');
        lista.className = 'forja-ajuda-chips';
        for (const [k, v] of Object.entries(GLOSSARIO)) {
            if (k === chave) continue;
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'btn-secundario forja-chip-ajuda';
            b.textContent = v.titulo;
            b.addEventListener('click', () => abrirGlossario(k, abrirDialogoFn));
            lista.append(b);
        }
        outros.append(sub, lista);
        box.append(resumo, detalhe, outros);
        abrirDialogoFn(item.titulo, box, 'ajuda');
    }

    function botaoTermo(chave, textoBotao = '?', abrirDialogoFn) {
        const item = GLOSSARIO[chave];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'forja-btn-ajuda';
        btn.textContent = textoBotao;
        btn.setAttribute('aria-label', 'Explicar: ' + (item?.titulo || chave));
        btn.title = item?.resumo || 'Ver explicação';
        btn.addEventListener('click', e => {
            e.stopPropagation();
            const iface = typeof ForjaInterface !== 'undefined' ? ForjaInterface : globalThis.ForjaInterface;
            const fn = abrirDialogoFn || iface?.abrirAjuda;
            abrirGlossario(chave, fn);
        });
        return btn;
    }

    function listaGlossario() {
        return Object.entries(GLOSSARIO).map(([chave, item]) => ({ chave, ...item }));
    }

    return Object.freeze({
        GLOSSARIO,
        CLASSES_GUIA,
        ALINHAMENTOS_DESC,
        descricaoAlinhamento,
        guiaClasse,
        abrirGlossario,
        botaoTermo,
        listaGlossario,
    });
})();
