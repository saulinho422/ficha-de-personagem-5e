/* Integra as três páginas, escolhas assistidas e ações de sessão. */
const ForjaInterface = (() => {
'use strict';
const R=ForjaRegras, F=ForjaCampanha, O=ForjaOpcoes, A=ForjaAuxiliares;
const $=id=>document.getElementById(id);
let executando=false,temporizadorSalvar,focoDialogo=null,focoDialogoId='',exibindoHub=false,dialogoAtual='',ganhosPVNivel=null,parteOrigem=1,wizardRenderizado=false;
const abasSujas=new Set();
const criacao=ForjaCriacao.criar({contexto:()=>contexto(),detalhes:()=>detalhesFicha,el,campo,botao,aplicar:()=>aplicar(),salvar:()=>salvar()});
const midia=ForjaMidia.criar({detalhes:()=>detalhesFicha,el,botao,salvar:()=>salvar(),atualizar:()=>midia.preencher()});
const historia=ForjaHistoria.criar({contexto:()=>contexto(),detalhes:()=>detalhesFicha,campos:()=>camposHistoria,el,campo,botao,midia,salvar:()=>salvar(),tabelasPersonalidade,sugerirFisico});
function el(tag,attrs={},...filhos){const n=document.createElement(tag);for(const [k,v]of Object.entries(attrs)){if(k==='text')n.textContent=v;else if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else if(k==='class')n.className=v;else if(k==='checked'||k==='disabled'||k==='hidden')n[k]=!!v;else n.setAttribute(k,String(v));}for(const f of filhos.flat(Infinity))if(f!==null&&f!==undefined)n.append(typeof f==='string'?document.createTextNode(f):f);return n;}
function botao(text,acao,attrs={}){return el('button',{type:'button',class:'btn-secundario',onclick:e=>{if(e?.currentTarget&&document.activeElement!==e.currentTarget)e.currentTarget.focus();tentar(acao);},...attrs},text);}
function icone(nome){const caminhos={fechar:'m6 6 12 12M18 6 6 18',lixeira:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7',arquivo:'M14 3H5v18h14V8zM14 3v5h5M8 13h8M8 17h5',baixar:'M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5',enviar:'M12 16V4m-4 4 4-4 4 4M4 17v4h16v-4',voltar:'m14 5-7 7 7 7',mais:'M12 5v14M5 12h14',restaurar:'M4 10a8 8 0 1 1 1 8M4 4v6h6',menu:'M5 6h14M5 12h14M5 18h14'};const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');for(const [k,v]of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',class:'forja-icone'}))svg.setAttribute(k,v);const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',caminhos[nome]||caminhos.arquivo);svg.append(path);return svg;}
function acoesDialogo(principal){return el('div',{class:'forja-dialogo-acoes'},botao('Cancelar',fecharDialogo),principal);}
function tentar(fn){try{return fn();}catch(e){mostrarToast(e.message,'aviso');}}
function contexto(){return {...contextoDaFicha(),recursos:recursosPersonagem,inventario:inventarioPersonagem,equipamento:equipamentoPersonagem};}
function salvar(){clearTimeout(temporizadorSalvar);ForjaPersistencia?.marcarPendente?.();temporizadorSalvar=setTimeout(salvarEstado,180);}
function aplicar(){if(executando)return;recalcularFicha();}
function eventoCampo(opcoes,area,tipo){return !opcoes&&(area||tipo==='text'||tipo==='number')?'input':'change';}
function campo(nome,id,valor,acao,{tipo='text',opcoes=null,area=false,...attrs}={}){const entrada=opcoes?el('select',{id,...attrs},opcoes.map(x=>{const [v,t]=Array.isArray(x)?x:[x,x];return el('option',{value:v},t);})):el(area?'textarea':'input',{id,...(!area?{type:tipo}:{}),...attrs});entrada.value=valor??'';entrada.addEventListener(eventoCampo(opcoes,area,tipo),()=>tentar(()=>acao(entrada.value)));return el('label',{class:'forja-campo',for:id},el('span',{},nome),entrada);}
function painel(titulo,id=null){const n=el('section',{class:'forja-card',...(id?{id}:{})},el('h3',{},titulo));return n;}
function limpar(id){const n=$(id);if(n)n.replaceChildren();return n;}
function detalhes(titulo,...conteudo){return el('details',{class:'forja-detalhes'},el('summary',{},titulo),...conteudo);}
function notificacao(mensagem){$('forja-mensagem').textContent=mensagem;mostrarToast(mensagem,'sucesso');}

const NOMES_ATRIBUTOS={forca:'Força',destreza:'Destreza',constituicao:'Constituição',inteligencia:'Inteligência',sabedoria:'Sabedoria',carisma:'Carisma',for:'Força',des:'Destreza',con:'Constituição',int:'Inteligência',sab:'Sabedoria',car:'Carisma'};
function formatarBonusRaca(nome,dado){
 if(nome==='Humano')return ['+1 em todos os atributos','Opção Humano Variante (+1 em 2 atributos + Talento)'];
 if(nome==='Humano Variante')return ['+1 em dois atributos à escolha','1 Perícia à escolha','1 Talento no 1º nível'];
 const res=Object.entries(dado?.bonusAtributos||{}).map(([k,v])=>'+'+v+' '+(NOMES_ATRIBUTOS[k]||k));
 if(nome==='Meio-Elfo')res.push('+1 em outros dois atributos');
 return res;
}
function iconeOrigem(categoria){
 const caminhos={
  racas:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0',
  classes:'M14.5 3.5 20.5 9.5M18 6 7 17l-3 3 3-3 1.5 1.5M12 19l-7-7',
  subracas:'M12 3 4 7v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V7l-8-4Z',
  subclasses:'m12 3 2.6 5.4L20.5 9l-4.3 4.2 1 5.9L12 16.3l-5.2 2.8 1-5.9L3.5 9l5.9-.6L12 3Z',
 };
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 for(const [k,v]of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',class:'forja-origem-svg'}))svg.setAttribute(k,v);
 const path=document.createElementNS(svg.namespaceURI,'path');
 path.setAttribute('d',caminhos[categoria]||caminhos.subclasses);
 svg.append(path);
 return svg;
}
function quadroArteOrigem(categoria,nome,subtitulo=''){
 const url=O.imagensOrigem?.[categoria]?.[nome]||'';
 const wrap=el('div',{class:'forja-origem-card-midia'+(url?' com-imagem':' forja-origem-emblema-fundo')});
 if(url){
  const img=el('img',{src:url,alt:nome,class:'forja-origem-card-img',loading:'lazy'});
  const est=ForjaCatalogo.estiloImagem?.(O.posicoesOrigem?.[categoria]?.[nome]);
  if(est)Object.assign(img.style,est);
  wrap.append(img);
 }else wrap.append(el('div',{class:'forja-origem-card-placeholder','aria-hidden':'true'},iconeOrigem(categoria)));
 if(subtitulo)wrap.append(el('span',{class:'forja-origem-card-tag'},subtitulo));
 return wrap;
}
function perguntarHumanoVariante(){
 const jaVariante=!!detalhesFicha.opcoes.humanoVariante;
 const radioPadrao=el('input',{type:'radio',name:'escolha-humano-variante',value:'padrao',checked:!jaVariante});
 const radioVariante=el('input',{type:'radio',name:'escolha-humano-variante',value:'variante',checked:jaVariante});
 const syncSel=()=>{
  radioPadrao.closest('label')?.classList.toggle('selecionado',radioPadrao.checked);
  radioVariante.closest('label')?.classList.toggle('selecionado',radioVariante.checked);
 };
 [radioPadrao,radioVariante].forEach(r=>r.addEventListener('change',syncSel));
 const corpo=el('div',{class:'forja-confirmacao forja-modal-humano-variante'},
  el('p',{class:'forja-dialogo-descricao'},'Escolha qual versão de Humano deseja usar (Livro do Jogador 2014):'),
  el('div',{class:'forja-variante-comparacao',role:'radiogroup','aria-label':'Versão de Humano'},
   el('label',{class:'forja-variante-opcao'+(!jaVariante?' selecionado':'')},radioPadrao,el('div',{},el('div',{class:'forja-variante-topo'},el('strong',{},'Humano Padrão'),el('span',{class:'forja-variante-badge'},'Selecionado')),el('p',{},'Recebe +1 em todos os seis atributos (Força, Destreza, Constituição, Inteligência, Sabedoria e Carisma).'))),
   el('label',{class:'forja-variante-opcao'+(jaVariante?' selecionado':'')},radioVariante,el('div',{},el('div',{class:'forja-variante-topo'},el('strong',{},'Humano Variante'),el('span',{class:'forja-variante-badge'},'Selecionado')),el('p',{},'Recebe +1 em dois atributos à escolha, proficiência em 1 perícia adicional e 1 talento já no 1º nível.')))
  ),
  el('div',{class:'forja-dialogo-acoes'},
   botao('Cancelar',fecharDialogo),
   botao('Confirmar escolha',()=>{
    const usarVar=radioVariante.checked;
    detalhesFicha.opcoes.humanoVariante=usarVar;
    $('select-raca').value=usarVar?'Humano Variante':'Humano';
    $('select-raca').dispatchEvent(new Event('change',{bubbles:true}));
    fecharDialogo();
    if($('select-classe').value)parteOrigem=2;
    aplicar();
   },{class:'btn-secundario forja-acao-principal'})
  )
 );
 abrirDialogo('Escolha a versão de Humano',corpo,'humano-variante');
}
function limparDependentesOrigem(tipo,novoValor){
 if(tipo==='raca'){
  if(detalhesFicha.escolhas.atributosRaciais)delete detalhesFicha.escolhas.atributosRaciais;
  if(detalhesFicha.escolhas.periciasRaciais)delete detalhesFicha.escolhas.periciasRaciais;
  if(novoValor!=='Humano Variante')tracosPersonagem=tracosPersonagem.filter(t=>!t.progressaoRaca);
 }
 if(tipo==='classe'){
  document.querySelectorAll('#lista-pericias-criacao input:checked').forEach(x=>{x.checked=false;});
  detalhesFicha.magias.selecoes=detalhesFicha.magias.selecoes.filter(s=>!s.fonte.startsWith('classe:'));
  if(detalhesFicha.kitAplicado?.classe&&detalhesFicha.kitAplicado.classe!==novoValor)detalhesFicha.kitAplicado=null;
 }
}
function aplicarSelecaoOrigem(tipo,valor){
 if(tipo==='raca'){
  if(valor==='Humano'){detalhesFicha.opcoes.humanoVariante=false;$('select-raca').value='Humano';$('select-raca').dispatchEvent(new Event('change',{bubbles:true}));fecharDialogo();perguntarHumanoVariante();return;}
  detalhesFicha.opcoes.humanoVariante=false;$('select-raca').value=valor;$('select-raca').dispatchEvent(new Event('change',{bubbles:true}));fecharDialogo();if($('select-classe').value){parteOrigem=2;rolarTopo();}aplicar();return;
 }
 if(tipo==='classe'){$('select-classe').value=valor;$('select-classe').dispatchEvent(new Event('change',{bubbles:true}));fecharDialogo();if($('select-raca').value){parteOrigem=2;rolarTopo();}aplicar();return;}
 if(tipo==='subraca'){const radio=document.querySelector('input[name="usar-subraca"][value="'+(valor?'sim':'nao')+'"]');if(radio){radio.checked=true;radio.dispatchEvent(new Event('change',{bubbles:true}));}$('select-subraca').value=valor;$('select-subraca').dispatchEvent(new Event('change',{bubbles:true}));fecharDialogo();aplicar();return;}
 if(tipo==='subclasse'){$('select-subclasse').value=valor;$('select-subclasse').dispatchEvent(new Event('change',{bubbles:true}));fecharDialogo();aplicar();}
}
function selecionarOrigem(tipo,valor){
 if(['raca','classe'].includes(tipo)&&typeof ForjaCatalogoUX!=='undefined'){
  const impactos=ForjaCatalogoUX.impactosMudanca({contexto:contexto(),detalhes:detalhesFicha,periciasSelecionadas:obterPericiasSelecionadas(),tracos:tracosPersonagem,campo:tipo,novoValor:valor});
  if(impactos.length){
   const lista=el('ul',{class:'forja-lista-impactos'},...impactos.map(i=>el('li',{},i)));
   abrirDialogo('Alterar '+(tipo==='raca'?'raça':'classe')+'?',el('div',{class:'forja-confirmacao'},el('p',{class:'forja-dialogo-descricao'},'Trocar para '+valor+' afetará as seguintes escolhas já preenchidas:'),lista,acoesDialogo(botao('Confirmar alteração',()=>{limparDependentesOrigem(tipo,valor);aplicarSelecaoOrigem(tipo,valor);},{class:'forja-acao-principal'}))),'confirmacao');
   return;
  }
 }
 aplicarSelecaoOrigem(tipo,valor);
}
function abrirCatalogoOrigem(tipo){
 const c=contexto(),racaBase=c.raca==='Humano Variante'?'Humano':c.raca;
 const titulos={raca:'Catálogo de Raças',classe:'Catálogo de Classes',subraca:'Sub-raças de '+(racaBase||'sua raça'),subclasse:'Subclasses de '+(c.classe||'sua classe')};
 const atual=tipo==='raca'?racaBase:tipo==='classe'?c.classe:tipo==='subraca'?c.subraca:c.subclasse;
 const modal=ForjaCatalogoUX.construirModalCatalogo({tipo,atual,racaBase,classeAtual:c.classe,onSelecionar:v=>selecionarOrigem(tipo,v),onToast:mostrarToast,quadroFn:quadroArteOrigem});
 abrirDialogo(titulos[tipo],modal.wrap,'catalogo-origem');
 modal.render();
 modal.busca.focus();
}
function renderOrigem(){
 const palco=limpar('forja-origem-palco');if(!palco)return;
 const c=contexto(),racaBase=c.raca==='Humano Variante'?'Humano':c.raca;
 const temRacaClasse=!!(c.raca&&c.classe);
 if(!temRacaClasse)parteOrigem=1;
 const nav=el('div',{class:'forja-origem-etapas',role:'tablist','aria-label':'Partes de origem e treinamento'},
  botao('1. Raça e Classe',()=>{parteOrigem=1;renderOrigem();},{class:'forja-origem-etapa-btn'+(parteOrigem===1?' ativo':''),'aria-selected':String(parteOrigem===1)}),
  botao('2. Sub-raça e Subclasse',()=>{if(!temRacaClasse){mostrarToast('Escolha primeiro a raça e a classe.');return;}parteOrigem=2;renderOrigem();},{class:'forja-origem-etapa-btn'+(parteOrigem===2?' ativo':''),'aria-selected':String(parteOrigem===2),disabled:!temRacaClasse})
 );
 palco.append(nav);
 const grade=el('div',{class:'forja-origem-dupla'});
 if(parteOrigem===1){
  const dadoRaca=bancoDnD.racas[c.raca];
  const nTracos=(dadoRaca?.caracteristicas||[]).length;
  const cardRaca=el('article',{class:'forja-origem-escolha-card compacto'+(c.raca?' preenchido':'')},
   quadroArteOrigem('racas',c.raca||racaBase,''),
   el('div',{class:'forja-origem-card-corpo'},
    el('span',{class:'forja-origem-kicker'},c.raca?'Raça selecionada':'Raça · Ancestralidade'),
    el('h4',{},c.raca==='Humano Variante'?'Humano (Variante)':(c.raca||'Escolha sua Raça')),
    dadoRaca?el('div',{class:'forja-origem-pills'},...formatarBonusRaca(c.raca,dadoRaca).map(b=>el('span',{class:'forja-origem-pill destaque'},b)),el('span',{class:'forja-origem-pill'},nTracos+(nTracos===1?' traço racial':' traços raciais'))):el('ul',{class:'forja-origem-beneficios'},el('li',{},'Bônus iniciais nos atributos'),el('li',{},'Deslocamento e sentidos'),el('li',{},'Idiomas e traços raciais')),
    el('div',{class:'forja-origem-card-acoes'},
     botao(c.raca?'Trocar Raça':'Escolher Raça',()=>abrirCatalogoOrigem('raca'),{id:'forja-btn-origem-raca',class:'btn-secundario forja-origem-acao'+(!c.raca?' pendente':''),'aria-label':'Escolher Raça: '+(c.raca||'Selecionar')}),
     ['Humano','Humano Variante'].includes(c.raca)?botao(c.raca==='Humano Variante'?'Trocar variante':'Humano Variante',perguntarHumanoVariante):null
    )
   )
  );
  const dadoClasse=bancoDnD.classes[c.classe];
  const salvas=dadoClasse?(dadoClasse.proficienciasSalvaguarda||[]).map(s=>NOMES_ATRIBUTOS[s]||s).join(' e '):'';
  const cardClasse=el('article',{class:'forja-origem-escolha-card compacto'+(c.classe?' preenchido':'')},
   quadroArteOrigem('classes',c.classe,''),
   el('div',{class:'forja-origem-card-corpo'},
    el('span',{class:'forja-origem-kicker'},c.classe?'Classe selecionada':'Classe · Vocação'),
    el('h4',{},c.classe||'Escolha sua Classe'),
    dadoClasse?el('div',{class:'forja-origem-pills'},el('span',{class:'forja-origem-pill destaque'},'Dado d'+dadoClasse.dadoVida),el('span',{class:'forja-origem-pill'},'Salvaguardas: '+salvas),typeof ForjaAjuda!=='undefined'?el('span',{class:'forja-origem-pill'},'Foco: '+ForjaAjuda.guiaClasse(c.classe).atributos.slice(0,2).join(', ')):null):el('ul',{class:'forja-origem-beneficios'},el('li',{},'Dado de Vida (d6 a d12) e salvaguardas'),el('li',{},'Armas, armaduras e perícias'),el('li',{},'Habilidades de combate ou magia')),
    el('div',{class:'forja-origem-card-acoes'},
     botao(c.classe?'Trocar Classe':'Escolher Classe',()=>abrirCatalogoOrigem('classe'),{id:'forja-btn-origem-classe',class:'btn-secundario forja-origem-acao'+(!c.classe?' pendente':''),'aria-label':'Escolher Classe: '+(c.classe||'Selecionar')})
    )
   )
  );
  grade.append(cardRaca,cardClasse);
  palco.append(grade);
 }else{
  const subracas=bancoDnD.racas[racaBase]?.subracas||{};
  const temSubracas=Object.keys(subracas).length>0;
  const dadoSub=subracas[c.subraca];
  const cardSubraca=el('article',{class:'forja-origem-escolha-card compacto'+(c.subraca?' preenchido':'')},
   quadroArteOrigem('subracas',c.subraca,''),
   el('div',{class:'forja-origem-card-corpo'},
    el('span',{class:'forja-origem-kicker'},temSubracas?'Sub-raça (opcional)':'Linhagem de '+(c.raca||'sua raça')),
    el('h4',{},c.subraca||(temSubracas?'Sub-raça (Opcional)':['Humano','Humano Variante'].includes(c.raca)?c.raca:'Sem sub-raça adicional')),
    el('p',{},dadoSub?(O.descricoesSubracas?.[c.subraca]||'Sub-raça selecionada.'):temSubracas?'Opcional: escolha uma linhagem de '+racaBase+' ou siga apenas com a raça base.':(['Humano','Humano Variante'].includes(c.raca)?'Humanos não têm sub-raça, mas oferecem a opção Humano Variante.':'A raça '+c.raca+' possui linhagem única.')),
    dadoSub?el('div',{class:'forja-origem-pills'},...formatarBonusRaca(c.subraca,dadoSub).map(b=>el('span',{class:'forja-origem-pill destaque'},b))):null,
    el('div',{class:'forja-origem-card-acoes'},
     temSubracas?botao(c.subraca?'Trocar Sub-raça':'Escolher Sub-raça',()=>abrirCatalogoOrigem('subraca'),{id:'forja-btn-origem-subraca',class:'btn-secundario forja-origem-acao','aria-label':'Escolher Sub-raça: '+(c.subraca||'Opcional')}):null,
     temSubracas&&c.subraca?botao('Remover sub-raça',()=>selecionarOrigem('subraca','')):null,
     ['Humano','Humano Variante'].includes(c.raca)?botao('Alterar variante',perguntarHumanoVariante):null,
     botao('Trocar Raça',()=>{parteOrigem=1;abrirCatalogoOrigem('raca');})
    )
   )
  );
  const subs=bancoDnD.classes[c.classe]?.subclasses||[],nvSub=R.nivelSubclasse(c.classe),alcancouSub=c.nivel>=nvSub,liberaSub=alcancouSub&&subs.length>0;
  const tituloSub=c.subclasse||(liberaSub?'Escolha sua Subclasse':alcancouSub?'Sem subclasse cadastrada':'Subclasse no '+nvSub+'º nível');
  const descSub=c.subclasse?(O.descricoesSubclasses?.[c.subclasse]||'Subclasse selecionada.'):liberaSub?'Seu nível ('+c.nivel+') já libera uma subclasse de '+c.classe+'.':alcancouSub?'Sem subclasses cadastradas para '+c.classe+'. Você pode continuar.':'No nível '+c.nivel+', '+c.classe+' ainda não exige subclasse.';
  const cardSubclasse=el('article',{class:'forja-origem-escolha-card compacto'+(c.subclasse?' preenchido':'')},
   quadroArteOrigem('subclasses',c.subclasse,''),
   el('div',{class:'forja-origem-card-corpo'},
    el('span',{class:'forja-origem-kicker'},liberaSub?'Subclasse obrigatória':alcancouSub?'Especialização':'Desbloqueia no '+nvSub+'º nível'),
    el('h4',{},tituloSub),
    el('p',{},descSub),
    el('div',{class:'forja-origem-card-acoes'},
     liberaSub?botao(c.subclasse?'Trocar Subclasse':'Escolher Subclasse',()=>abrirCatalogoOrigem('subclasse'),{id:'forja-btn-origem-subclasse',class:'btn-secundario forja-origem-acao'+(!c.subclasse?' pendente':''),'aria-label':'Escolher Subclasse: '+(c.subclasse||'Selecionar')}):null,
     botao('Trocar Classe',()=>{parteOrigem=1;abrirCatalogoOrigem('classe');})
    )
   )
  );
  grade.append(cardSubraca,cardSubclasse);
  palco.append(grade);
 }
 const btnCont=$('btn-continuar-etapa-2');
 if(btnCont)btnCont.textContent='Continuar';
}
function irParteOrigem(p){parteOrigem=p;renderOrigem();rolarTopo();}
function avancarParteOrigem(){if(parteOrigem===1){parteOrigem=2;renderOrigem();rolarTopo();return true;}return false;}
function voltarParteOrigem(){if(parteOrigem===2){parteOrigem=1;renderOrigem();rolarTopo();return true;}return false;}

function anexarAjudasInterface(){
 if(typeof ForjaAjuda==='undefined')return;
 const anexarAjuda=(seletor,chave)=>{const alvo=document.querySelector(seletor);if(alvo&&!alvo.querySelector('.forja-btn-ajuda'))alvo.append(' ',ForjaAjuda.botaoTermo(chave,'?',abrirDialogo));};
 [['[data-etapa="3"] .titulo-secao','modificador'],['[data-etapa="4"] .titulo-secao','proficiencia'],['[data-etapa="5"] .titulo-secao','antecedente'],['[data-etapa="6"] .titulo-secao','dadoVida'],['[data-etapa="8"] .titulo-secao','espacosMagia'],['.caixa-destaque > div:last-child','proficiencia'],['.lista-habilidades .titulo-lista','salvaguardas'],['.combate-box .titulo-combate','ca']].forEach(([s,k])=>anexarAjuda(s,k));
}
let ultimoGatilho=null;
function vincularEntradasEtapas(){
 document.querySelectorAll('.etapa-criacao input,.etapa-criacao select,.etapa-criacao textarea').forEach(n=>{
  if(n.tagName!=='SELECT'&&!['checkbox','radio'].includes(n.type))n.addEventListener('input',()=>salvar());
  n.addEventListener('change',()=>{wizardRenderizado=false;salvar();renderizar();});
 });
 ['change','click'].forEach(ev=>$('criacao-rapida')?.addEventListener(ev,()=>{wizardRenderizado=false;},true));
 const marcarGatilho=e=>{const g=e.target?.closest?.('button,a,[role="button"],summary');if(g&&!g.closest('dialog'))ultimoGatilho=g;};
 ['pointerdown','click'].forEach(ev=>document.addEventListener(ev,marcarGatilho,true));
}
function atualizarVisibilidadeXP(){const xpWrap=$('forja-xp')?.closest('.forja-campo');if(xpWrap)xpWrap.hidden=detalhesFicha.metodoNivel!=='xp';}
function temMagiasNaCriacao(c=contexto()){return F.fontesConjuracao(c,bancoDnD).length>0;}
function atualizarAcoesBarra(){
 const emCriacao=$('criacao-rapida')?.style.display!=='none';
 const temFicha=!emCriacao&&capturarEstado().fichaGerada;
 const bEditar=$('forja-barra-editar'),bExportar=$('forja-barra-exportar'),bImprimir=$('forja-barra-imprimir');
 if(bEditar)bEditar.hidden=emCriacao;
 const motivo='Disponível após gerar a ficha na Etapa 9';
 for(const b of [bExportar,bImprimir]){
  if(!b)continue;
  b.disabled=!temFicha;
  if(!temFicha)b.title=motivo;else b.removeAttribute('title');
 }
}
function sincronizarRotaHash(hash){
 if(typeof window==='undefined'||!window.history?.replaceState)return;
 if(window.location.hash===hash)return;
 try{window.history.replaceState(null,'',hash);}catch(_){/* ignora restrições de file:// */}
}
function vincularCliqueStepper(){
 document.querySelectorAll('.passo-indicador').forEach(passo=>{
  passo.addEventListener('click',()=>{
   const n=Number(passo.dataset.passo);
   const max=Number(detalhesFicha?.escolhas?.etapaMaximaVisitada)||1;
   if(passo.disabled||passo.classList.contains('nao-aplicavel'))return;
   if(n<=max){mostrarEtapa(n);renderizar();salvarEstado();}
  });
 });
}
function iniciar(){
 ForjaCatalogo.aplicarCustomizacoes?.(bancoDnD,O,ForjaClasses);
 detalhesFicha.escolhas.criacaoNova=true;
 if('serviceWorker' in navigator&&(window.location.protocol==='https:'||window.location.hostname==='localhost'||window.location.hostname==='127.0.0.1')){navigator.serviceWorker.register('./sw.js').catch(()=>undefined);}
 const barra=el('header',{id:'forja-barra',class:'forja-barra'},el('div',{},el('strong',{},'FORJA DE PERSONAGENS'),el('small',{},'D&D 5e • base 2014 + Patrulheiro Revisado')),
 el('nav',{'aria-label':'Gerenciar fichas'},botao('Personagens',mostrarHub),botao('Editar criação',()=>editar(1),{id:'forja-barra-editar'}),botao('Exportar JSON',exportar,{id:'forja-barra-exportar'}),botao('Importar',importar),botao('Imprimir / PDF',imprimir,{id:'forja-barra-imprimir'})));
 const hub=el('main',{id:'forja-hub',class:'forja-hub',hidden:true});
 const topoMobile=el('header',{id:'forja-mobile-topo',class:'forja-mobile-topo'},botao('‹',mostrarHub,{'aria-label':'Voltar aos personagens',class:'forja-mobile-voltar'}),el('div',{},el('small',{},'PERSONAGEM ATUAL'),el('strong',{id:'forja-mobile-personagem'},'Forja de Personagens')),botao('•••',()=>{const temFicha=capturarEstado().fichaGerada&&$('criacao-rapida').style.display==='none';abrirDialogo('Ações da ficha',el('div',{class:'forja-acoes-mobile'},temFicha?botao('Editar criação',()=>{fecharDialogo();editar(1);}):null,botao('Exportar JSON',exportar,{disabled:!temFicha,title:temFicha?'':'Disponível após gerar a ficha na Etapa 9'}),botao('Importar',importar),botao('Imprimir / PDF',imprimir,{disabled:!temFicha,title:temFicha?'':'Disponível após gerar a ficha na Etapa 9'})));},{'aria-label':'Mais ações'}));
 const navMobile=el('nav',{id:'forja-mobile-nav',class:'forja-mobile-nav','aria-label':'Navegação do aplicativo'},...[['Combate','pagina-sessao'],['Ficha','pagina-1'],['Magias','pagina-3'],['Inventário','pagina-inventario'],['História','pagina-2']].map(([nome,aba],i)=>botao(nome,()=>abrirPaginaMobile(aba),{'data-aba':aba,class:'forja-mobile-destino'+(i===1?' ativo':'')})));
 document.body.prepend(hub);document.body.prepend(barra);document.body.prepend(topoMobile);document.body.append(navMobile,el('p',{id:'forja-mensagem',class:'forja-sr',role:'status','aria-live':'polite'}));
 window.addEventListener('hashchange',()=>{if(!exibindoHub)aplicarRotaDaUrl();});
 ForjaPersistencia?.instalar?.({
  aoFlush:()=>{clearTimeout(temporizadorSalvar);salvarEstado();},
  aoRecarregar:()=>window.location.reload(),
  aoManter:()=>{clearTimeout(temporizadorSalvar);salvamentoBloqueado=false;salvarEstado();if(typeof ForjaColecao!=='undefined'&&ForjaColecao.ler(window.localStorage).personagens.some(p=>p.detalhes?.id===detalhesFicha.id))salvarColecao();},
  aoAvisar:(m,t)=>mostrarToast(m,t),
 });
 const dialogo=el('dialog',{id:'forja-dialogo','aria-labelledby':'forja-dialogo-titulo'},el('div',{class:'forja-dialogo-topo'},el('h2',{id:'forja-dialogo-titulo',tabIndex:-1}),botao(icone('fechar'),fecharDialogo,{'aria-label':'Fechar diálogo',class:'forja-fechar-dialogo'})),el('div',{id:'forja-dialogo-corpo'}));
 dialogo.addEventListener('cancel',e=>{e.preventDefault();fecharDialogo();});
 dialogo.addEventListener('keydown',e=>{if(e.key==='Escape'&&dialogo.open){e.preventDefault();fecharDialogo();}});
 dialogo.addEventListener('close',()=>{if(dialogo.open)return;dialogoAtual='';$('forja-dialogo-corpo').replaceChildren();const alvo=focoDialogo?.isConnected?focoDialogo:(focoDialogoId?$(focoDialogoId):null);alvo?.focus();});document.body.append(dialogo);
 $('pagina-2').replaceChildren();$('pagina-3').replaceChildren();
 const p2=$('pagina-2');p2.append(el('h2',{},'História e apresentação'),el('div',{id:'forja-historia',class:'forja-grid'}),el('div',{id:'forja-auxiliares'}));
 montarHistoria();
 $('pagina-3').append(el('h2',{},'Conjuração'),el('div',{id:'forja-conjuracao'}));
 const resumo=el('div',{id:'forja-resumo'}),sessao=el('div',{id:'forja-sessao',class:'forja-grid'}),escolhas=el('div',{id:'forja-escolhas'}),inventario=el('div',{id:'forja-inventario-extra'}),evolucao=el('div',{id:'forja-evolucao'});
 $('pagina-1').append(resumo,escolhas);
 document.querySelector('.cabecalho-ficha').after(resumo);
 document.querySelector('.coluna-meio').append(sessao);
 document.querySelector('.coluna-direita').append(inventario,evolucao);
 document.querySelector('[data-etapa="1"]').insertBefore(midia.controle('retrato','criacao'),document.querySelector('[data-etapa="1"] .acoes-etapa'));
 const retrato=el('img',{id:'forja-cabecalho-retrato',class:'forja-cabecalho-retrato','data-forja-imagem':'retrato',alt:'Retrato do personagem',hidden:true});document.querySelector('.cabecalho-ficha').prepend(retrato);
 const primeira=document.querySelector('[data-etapa="1"] .grid-formulario');
 primeira.append(campo('Nome do jogador','forja-jogador','',v=>{detalhesFicha.jogador=v;salvar();},{maxlength:80}),campo('Evolução','forja-metodo-nivel','marcos',v=>{detalhesFicha.metodoNivel=v;atualizarVisibilidadeXP();salvar();},{opcoes:[['marcos','Marcos'],['xp','Experiência (XP)']]}),campo('XP','forja-xp',0,v=>{detalhesFicha.xp=Math.max(0,R.inteiro(v));salvar();},{tipo:'number',min:0}));
 atualizarVisibilidadeXP();
 const racas=$('select-raca');if(racas.querySelector('option[value="Humano Variante"]'))racas.querySelector('option[value="Humano Variante"]').hidden=true;
 const attrs=document.querySelector('[data-etapa="3"]');attrs.insertBefore(el('div',{id:'forja-metodos'}),attrs.querySelector('.grid-atributos-base'));attrs.insertBefore(el('p',{id:'forja-resumo-atributos',class:'forja-nota',role:'status'}),attrs.querySelector('.acoes-etapa'));
 for(const sigla of Object.keys(R.ATRIBUTOS)){const input=$('attr-'+sigla);input.previousElementSibling?.setAttribute('for',input.id);input.addEventListener('change',()=>{validarAtributos(false);aplicar();});}
 const metasEtapas=[
  ['Escolhas','forja-criacao-escolhas','Obrigatório completar escolhas e PV · Multiclasse opcional','Defina idiomas, ferramentas, perícias adicionais, talentos e ganhos de pontos de vida após o 1º nível.'],
  ['Equipamento','forja-criacao-kit','Obrigatório escolher kit inicial ou riqueza','Escolha o conjunto inicial de equipamentos da sua classe e antecedente ou role a riqueza em PO.'],
  ['Magias','forja-criacao-magias','Obrigatório para conjuradores','Selecione truques, magias conhecidas ou seu grimório inicial, conforme as regras da sua classe.'],
  ['Revisão','forja-criacao-revisao','Confira antes de concluir','Revise atributos, PV, equipamento e magias. Pendências abertas levam diretamente ao campo correspondente.'],
 ];
 document.querySelector('[data-etapa="5"] .acoes-etapa button:last-child').textContent='Continuar';document.querySelector('[data-etapa="5"] .acoes-etapa button:last-child').onclick=()=>{mostrarEtapa(6);renderizar();};
 document.querySelector('[data-passo="5"]').lastChild.textContent=' Antecedente';
 metasEtapas.forEach(([nome,id,regra,dica],i)=>{const n=i+6;document.querySelector('.progresso-criacao').append(el('button',{type:'button',class:'passo-indicador futura','data-passo':n,disabled:true},el('span',{},String(n)),' '+nome));const etapa=el('section',{class:'etapa-criacao','data-etapa':n},el('div',{class:'forja-etapa-meta'},el('span',{class:'forja-etapa-passo'},'Etapa '+n+' de 9'),el('span',{class:'forja-badge-regra'},regra)),el('h3',{class:'titulo-secao'},nome),el('p',{class:'dica-etapa'},dica),el('div',{class:'forja-resumo-etapa','aria-label':'Resumo das escolhas anteriores'}),el('div',{id}),n===9?el('small',{id:'forja-motivo-gerar',class:'forja-nota forja-motivo-gerar',role:'status',hidden:true}):null,el('div',{class:'acoes-etapa'},botao('Voltar',()=>{mostrarEtapa(n===9&&!temMagiasNaCriacao()?7:n-1);renderizar();}),botao(n===9?'Gerar ficha':'Continuar',()=>{if(n===9){const erros=pendencias();if(erros.length){mostrarToast(erros[0].mensagem);return;}iniciarPersonagem();}else{if(n===6&&!validarAtributos())return;mostrarEtapa(n===7&&!temMagiasNaCriacao()?9:n+1);renderizar();}},{class:'btn-primario btn-inline',...(n===9?{id:'forja-btn-gerar-ficha'}:{})})) );$('criacao-rapida').append(etapa);});
 vincularCliqueStepper();
 anexarAjudasInterface();
 const abas=[...document.querySelectorAll('.menu-abas .btn-aba')];
 abas.forEach((b,i)=>{const abaId=b.dataset.aba||'pagina-'+(i+1);b.id='forja-aba-'+abaId;b.setAttribute('role','tab');b.setAttribute('aria-controls',abaId);b.setAttribute('aria-selected',String(i===0));b.tabIndex=i===0?0:-1;b.addEventListener('keydown',e=>{if(!['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return;e.preventDefault();const j=e.key==='Home'?0:e.key==='End'?abas.length-1:(i+(e.key==='ArrowRight'?1:abas.length-1))%abas.length;abas[j].click();abas[j].focus();});$(abaId)?.setAttribute('role','tabpanel');$(abaId)?.setAttribute('aria-labelledby',b.id);});document.querySelector('.menu-abas').setAttribute('role','tablist');
 vincularEntradasEtapas();
 const fecharPorId={'modal-nivel':fecharModalNivel,'modal-pv':fecharModalPV,'modal-ataque':fecharModalAtaque,'modal-progressao':fecharModalProgressao,'modal-traco':fecharModalTraco,'modal-proficiencia':fecharModalProficiencia};
 document.querySelectorAll('.modal-overlay').forEach(n=>{n.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();if(fecharPorId[n.id])fecharPorId[n.id]();else n.style.display='none';focoModal.get(n)?.focus();}if(e.key==='Tab'){const vis=[...n.querySelectorAll('button,input,select,textarea')].filter(x=>!x.disabled&&x.offsetParent!==null);const primeiro=vis[0],ultimo=vis.at(-1);if(e.shiftKey&&document.activeElement===primeiro){e.preventDefault();ultimo?.focus();}else if(!e.shiftKey&&document.activeElement===ultimo){e.preventDefault();primeiro?.focus();}}});});
 ForjaSeletores.instalar();ForjaVitais.instalar({recursos:()=>recursosPersonagem,maximo:()=>F.pvMaximos(contexto(),bancoDnD),confirmar:confirmarPV});
 const observador=new MutationObserver(ms=>ms.forEach(m=>{const n=m.target;if(n.classList?.contains('modal-overlay')&&n.style.display==='flex'){if(!focoModal.has(n))focoModal.set(n,document.activeElement);const conteudo=n.querySelector('.modal-conteudo');conteudo?.setAttribute('role','dialog');conteudo?.setAttribute('aria-modal','true');const h=conteudo?.querySelector('h2,h3');if(h){if(!h.id)h.id='modal-titulo-'+n.id;conteudo.setAttribute('aria-labelledby',h.id);}if(!n.contains(document.activeElement))n.querySelector('input:not([type=hidden]),select,button')?.focus();}else if(n.style?.display==='none'&&focoModal.has(n)){focoModal.get(n)?.focus();focoModal.delete(n);}}));document.querySelectorAll('.modal-overlay').forEach(n=>observador.observe(n,{attributes:true,attributeFilter:['style']}));
}
const focoModal=new Map();
function origemFoco(dialogo){const a=document.activeElement;return a&&a!==document.body&&!dialogo.contains(a)?a:ultimoGatilho;}
function abrirPaginaMobile(abaId){const id=typeof abaId==='number'?['pagina-1','pagina-2','pagina-3'][abaId]:abaId;document.querySelector('.menu-abas .btn-aba[data-aba="'+id+'"]')?.click();window.scrollTo({top:0,behavior:'smooth'});}
function abrirDialogo(titulo,conteudo,tipo=''){const dialogo=$('forja-dialogo');if(dialogo.open&&dialogo.matches&&!dialogo.matches(':modal'))dialogo.close();dialogoAtual=tipo;if(!dialogo.open){focoDialogo=origemFoco(dialogo);focoDialogoId=focoDialogo?.id||'';}dialogo.dataset.tipo=tipo;$('forja-dialogo-titulo').textContent=titulo;$('forja-dialogo-corpo').replaceChildren(conteudo);if(!dialogo.open){dialogo.showModal();ForjaTransicoes.animarDialogo?.(dialogo);}ForjaSeletores.atualizar();const alvoInicial=conteudo?.querySelector?.('input[type="search"],input[type="radio"]:checked,input:not([type="hidden"]),select,textarea')||$('forja-dialogo-titulo');if(alvoInicial?.focus)alvoInicial.focus();const zerarScroll=()=>{dialogo.scrollTop=0;const corpo=$('forja-dialogo-corpo');if(corpo)corpo.scrollTop=0;};zerarScroll();window.requestAnimationFrame?.(zerarScroll);}
function fecharDialogo(){dialogoAtual='';$('forja-dialogo').close();$('forja-dialogo-corpo').replaceChildren();const alvo=focoDialogo?.isConnected?focoDialogo:(focoDialogoId?$(focoDialogoId):null);alvo?.focus();}
function editar(etapa){wizardRenderizado=false;if($('ficha-completa').style.display==='block')criacao.preservarGanhos();exibindoHub=false;ForjaTransicoes.limpar?.();document.body.classList.remove('modo-hub');$('forja-hub').hidden=true;$('forja-barra').hidden=false;$('criacao-rapida').hidden=false;$('ficha-completa').hidden=false;$('criacao-rapida').style.display='block';$('ficha-completa').style.display='none';if(etapa===2)parteOrigem=1;mostrarEtapa(etapa);renderizar();document.querySelector('.etapa-criacao.ativa input,.etapa-criacao.ativa select,.etapa-criacao.ativa button')?.focus();}
function metodosAtributos(){criacao.renderAtributos(limpar('forja-metodos'));}

function validarAtributos(avisar=true){const a=contexto().atributos,m=detalhesFicha.metodoAtributos;let msg=criacao.validar()?'':'Distribua os seis resultados nos atributos.';if(m==='pontos'){try{const c=F.custoPontos(a);msg=c>27?'Você gastou '+c+' de 27 pontos.':'';}catch(e){msg=e.message;}}if(m==='padrao'&&!F.validarDistribuicao(a))msg='Distribua exatamente 15, 14, 13, 12, 10 e 8.';if(m==='rolagem'&&!F.validarDistribuicao(a,detalhesFicha.rolagens.map(x=>x.total)))msg='Distribua os seis resultados da rolagem sem criar ou repetir valores extras.';if(msg&&avisar)mostrarToast(msg);return !msg;}
function grupoEscolha(id,nome,max,opcoes,selecionadas,aoAlterar,extra=''){
 const nota=typeof extra==='string'?extra:(extra?.nota||''),bloqueados=(extra&&typeof extra==='object'?extra.bloqueados:null)||{};
 const fs=el('fieldset',{class:'forja-escolha'},el('legend',{},nome+' ('+selecionadas.length+'/'+max+')'));
 if(nota)fs.append(el('p',{class:'forja-nota'},nota));
 fs.append(el('div',{class:'forja-escolha-status'+(selecionadas.length===max?' completo':'')},selecionadas.length?'Selecionado: '+selecionadas.join(', '):'Selecione '+max+(max===1?' opção abaixo:':' opções abaixo:')));
 const lista=el('div',{class:'forja-checks'});
 opcoes.forEach((valor,i)=>{
  const marcado=selecionadas.includes(valor),motivoBloq=bloqueados[valor]||'';
  const desab=!marcado&&Boolean(motivoBloq);
  const input=el('input',{type:'checkbox',id:id+'-'+i,checked:marcado,disabled:desab});
  input.addEventListener('change',()=>{
   if(input.checked&&motivoBloq){input.checked=false;mostrarToast('Já escolhido em '+motivoBloq+'.');return;}
   let nova=selecionadas.filter(x=>x!==valor);
   if(input.checked)nova.push(valor);
   if(nova.length>max){input.checked=false;mostrarToast('Escolha no máximo '+max+'.');return;}
   aoAlterar(nova);aplicar();$(id+'-'+i)?.focus();
  });
  const cls=marcado?(motivoBloq?'selecionado forja-check-duplicado':'selecionado'):(motivoBloq?'forja-check-bloqueado':'');
  const notaBloq=motivoBloq?el('small',{class:'forja-check-motivo'},(marcado?'Duplicado em ':'Já escolhido em ')+motivoBloq+(marcado?' — escolha outro':'')):null;
  lista.append(el('label',{for:id+'-'+i,class:cls},input,el('span',{},valor,notaBloq)));
 });
 fs.append(lista);return fs;
}
function grupos(ctx=contexto()){
 const dados=R.dadosOrigem(ctx,bancoDnD),e=detalhesFicha.escolhas,grupos=[];const add=(id,nome,max,opcoes,tipo='simples',nota='')=>{if(max)grupos.push({id,nome,max,opcoes,tipo,nota,selecionadas:tipo==='prof'?(e.proficiencias?.[id]||[]):(e[id]||[])});};
 const pericias=Object.keys(bancoDnD.pericias),idiomas=['Comum','Anão','Élfico','Gigante','Gnômico','Goblin','Halfling','Orc','Abissal','Celestial','Dracônico','Dialeto Subterrâneo','Infernal','Primordial','Silvestre','Subcomum'];
 if(['Meio-Elfo','Humano Variante'].includes(ctx.raca)){add('atributosRaciais','Dois bônus raciais de +1',2,Object.keys(R.ATRIBUTOS).filter(s=>ctx.raca!=='Meio-Elfo'||s!=='car'));add('periciasRaciais','Perícias raciais',ctx.raca==='Meio-Elfo'?2:1,pericias);}
 const fontes=[['raca',ctx.raca,dados.raca],['subraca',ctx.subraca,dados.subraca],['classe',ctx.classe,dados.classe],['antecedente',ctx.antecedente,dados.antecedente]];
 for(const [tipo,nome,dado]of fontes){add('idioma:'+tipo+':'+nome,'Idiomas — '+nome,dado.idiomasEscolha||0,idiomas,'prof');let ferramentas=O.ferramentas.map(x=>x.nome);if(tipo==='raca'&&ctx.raca==='Anão')ferramentas=['Ferramentas de ferreiro','Suprimentos de cervejeiro','Ferramentas de pedreiro'];if(tipo==='classe'&&ctx.classe==='Bardo'||['Artista','Gladiador','Forasteiro'].includes(nome))ferramentas=O.ferramentas.filter(x=>x.grupo==='instrumento').map(x=>x.nome);if(tipo==='classe'&&ctx.classe==='Monge')ferramentas=O.ferramentas.filter(x=>['instrumento','artesao'].includes(x.grupo)).map(x=>x.nome);if(['Artesão da Guilda','Herói do Povo'].includes(nome))ferramentas=O.ferramentas.filter(x=>x.grupo==='artesao').map(x=>x.nome);if(['Criminoso','Espião','Soldado','Nobre','Cavaleiro'].includes(nome))ferramentas=O.ferramentas.filter(x=>x.grupo==='jogo').map(x=>x.nome);if(nome!=='Mercador de Guilda')add('ferramenta:'+tipo+':'+nome,'Ferramentas — '+nome,dado.ferramentasEscolha||0,ferramentas,'prof');}
 if(ctx.raca==='Draconato')add('ancestral','Ancestral dracônico',1,Object.keys(O.dragoes));
 const semBg=R.fontesPericias({...ctx,antecedente:'',periciasManuais:{},detalhes:{...detalhesFicha,escolhas:{...e,substituicoesAntecedente:[]}}},bancoDnD);
 const duplicadas=(dados.antecedente.pericias||[]).filter(n=>semBg[n]?.length);
 const notaDup=duplicadas.length?'Seu antecedente concede '+duplicadas.join(' e ')+', que você já possui por outra origem. Escolha '+duplicadas.length+(duplicadas.length>1?' novas perícias livres no lugar.':' nova perícia livre no lugar.'):'';
 add('substituicoesAntecedente','Substituir perícias duplicadas do antecedente',duplicadas.length,pericias.filter(p=>!semBg[p]?.length&&!(dados.antecedente.pericias||[]).includes(p)),'simples',notaDup);
 if(ctx.antecedente==='Personalizado'){add('periciasPersonalizadas','Duas perícias do antecedente',2,pericias);add('antecedenteMisto','Duas escolhas de idiomas/ferramentas',2,[...idiomas.map(x=>'idioma: '+x),...O.ferramentas.map(x=>'ferramenta: '+x)]);}
 if(ctx.antecedente==='Mercador de Guilda')add('mercador','Idioma ou ferramentas de navegador',1,[...idiomas.map(x=>'idioma: '+x),'ferramenta: Ferramentas de navegador']);
 for(const item of F.escolhasClasse(ctx)){let opcoes=item.opcoes;if(item.id.startsWith('especializacao-'))opcoes=opcoes.filter(p=>p==='Ferramentas de ladrão'||R.fontesPericias(ctx,bancoDnD)[p]?.length);if(item.id.startsWith('magoDominio')){const circulo=item.id.endsWith('1')?1:2;opcoes=detalhesFicha.magias.selecoes.filter(s=>s.fonte==='classe:Mago'&&ForjaMagias.find(m=>m.id===s.id)?.nivel===circulo).map(s=>s.id);}if(item.id==='magoAssinatura')opcoes=detalhesFicha.magias.selecoes.filter(s=>s.fonte==='classe:Mago'&&s.preparada&&ForjaMagias.find(m=>m.id===s.id)?.nivel===3).map(s=>s.id);add(item.id,item.nome,item.max,opcoes.map(x=>ForjaMagias.find(m=>m.id===x)?.nome||x),'simples',item.nota);}
 if(ctx.classe==='Bardo'&&ctx.subclasse==='Colégio do Conhecimento'&&ctx.nivel>=3)add('periciasConhecimento','Proficiências do Colégio do Conhecimento',3,pericias);
 if(ctx.classe==='Clérigo'&&ctx.subclasse==='Domínio do Conhecimento')add('conhecimento','Bênçãos do Conhecimento (especialização)',2,['Arcanismo','História','Natureza','Religião']);
 if(ctx.classe==='Clérigo'&&ctx.subclasse==='Domínio da Natureza')add('natureza','Acólito da Natureza',1,['Lidar com Animais','Natureza','Sobrevivência']);
 const fixas=R.proficiencias({...ctx,detalhes:{...detalhesFicha,escolhas:{...e,proficiencias:{}}}},bancoDnD);
 const profsGrupos=grupos.filter(x=>x.tipo==='prof');
 for(const g of profsGrupos){
  const tipo=g.id.split(':')[0],conhecidas=fixas[tipo]||[];
  g.opcoes=g.opcoes.filter(v=>!conhecidas.some(x=>R.canonico(x)===R.canonico(v)));
  const bloqueados={};
  for(const outro of profsGrupos){
   if(outro===g||outro.id.split(':')[0]!==tipo)continue;
   for(const v of outro.selecionadas)bloqueados[v]=outro.nome;
  }
  for(const misto of grupos.filter(x=>x.id==='antecedenteMisto'||x.id==='mercador')){
   for(const v of misto.selecionadas){
    const [t,...resto]=String(v).split(': ');
    if(t===tipo&&resto.length)bloqueados[resto.join(': ')]=misto.nome;
   }
  }
  g.bloqueados=bloqueados;
 }
 return grupos;
}
function regraKit(classe){return classe&&bancoDnD.classes?.[classe]?(ForjaKits[classe]||{grupos:[],fixos:'',riqueza:[4,10],padraoCustom:true}):null;}
function riquezaInicialValida(c=contexto()){const regra=regraKit(c.classe),dados=detalhesFicha.escolhas?.kit?.[c.classe];return !!(regra&&dados?.modo==='riqueza'&&Number.isInteger(dados.riqueza)&&dados.riqueza>=regra.riqueza[0]*regra.riqueza[1]&&dados.riqueza<=4*regra.riqueza[0]*regra.riqueza[1]&&(!dados.dadosRiqueza?.length||kitInicialAplicadoAtual(c)));}
function kitInicialAplicadoAtual(c=contexto()){const dados=detalhesFicha.escolhas?.kit?.[c.classe],a=detalhesFicha.kitAplicado;return !!(a&&dados&&a.classe===c.classe&&a.antecedente===c.antecedente&&a.modo===dados.modo);}
function escolhaEmPainel(destino){for(const g of grupos())destino.append(grupoEscolha(ForjaCatalogo.id(g.id),g.nome,g.max,g.opcoes,g.selecionadas,nova=>{if(g.tipo==='prof'){detalhesFicha.escolhas.proficiencias??={};detalhesFicha.escolhas.proficiencias[g.id]=nova;}else detalhesFicha.escolhas[g.id]=nova;if(g.id==='ancestral')detalhesFicha.escolhas.dragao=nova[0]||'';},{nota:g.nota,bloqueados:g.bloqueados}));
 if(contexto().raca==='Humano Variante'){destino.append(campo('Talento de Humano Variante','forja-talento-racial',tracosPersonagem.find(x=>x.progressaoRaca==='Humano Variante')?.nome||'',nome=>{const dados=talentos[nome];if(!dados)return;const erros=F.requisitoTalento(contexto(),bancoDnD,dados);if(erros.length)throw Error(erros.join(' '));const antigos=tracosPersonagem.filter(t=>t.progressaoRaca!=='Humano Variante');tracosPersonagem=[...antigos,{id:'talento-humano-variante',nome,talentoId:dados.id,tipo:'talento',descricao:dados.beneficios,progressaoRaca:'Humano Variante',bonusAtributo:null,escolhas:{}}];aplicar();editarTalento(tracosPersonagem.at(-1));},{opcoes:[['','Escolha um talento'],...Object.keys(talentos)]}));}
 for(const t of tracosPersonagem.filter(x=>x.tipo==='talento'))destino.append(botao('Escolhas de '+t.nome,()=>editarTalento(t)));
 for(const lv of obterIncrementosPendentes())destino.append(botao('Resolver melhoria do nível '+lv,()=>abrirModalProgressao(lv)));
 destino.append(multiclasse());
}
function irParaPendencia(p){editar(p.etapa);if(!p.foco)return;setTimeout(()=>{const alvo=document.querySelector(p.foco);if(alvo&&!alvo.disabled)alvo.focus();},30);}
function pendencias(){const c=contexto(),res=[];const add=(mensagem,etapa,foco='')=>res.push({mensagem,etapa,foco});if(!c.nome)add('Informe o nome do personagem.',1,'#nome-personagem');if(!c.raca||!c.classe)add('Escolha raça e classe.',2,!c.raca?'#forja-btn-origem-raca':'#forja-btn-origem-classe');if(!c.alinhamento)add('Escolha um alinhamento.',5,'#select-alinhamento');if(c.raca==='Humano Variante'&&!detalhesFicha.opcoes.humanoVariante)add('Ative a opção Humano Variante.',2,'#forja-btn-origem-raca');if(c.nivel>=R.nivelSubclasse(c.classe)&&(bancoDnD.classes?.[c.classe]?.subclasses||[]).length>0&&!c.subclasse)add('Escolha a subclasse deste nível.',2,'#forja-btn-origem-subclasse');if(!c.antecedente)add('Escolha um antecedente.',5,'#select-antecedente');if(!validarAtributos(false))add('Revise a distribuição dos atributos.',3,'#forja-metodo-atributos');if(!criacao.validarPV()&&!capturarEstado().fichaGerada)add('Escolha média ou rolagem de PV para cada nível.',6,'#forja-criacao-escolhas');const config=configuracaoPericiasClasse();if(c.periciasClasse.length!==config.quantidade)add('Escolha '+config.quantidade+' perícias da classe.',4,'#lista-pericias-criacao input');for(const g of grupos(c)){if(g.selecionadas.length!==g.max||g.selecionadas.some(v=>!g.opcoes.includes(v)))add('Complete: '+g.nome+'.',6,'#'+ForjaCatalogo.id(g.id)+'-0');if(g.bloqueados&&g.selecionadas.some(v=>g.bloqueados[v]))add('Remova opção duplicada em '+g.nome+'.',6,'#'+ForjaCatalogo.id(g.id)+'-0');}if(c.raca==='Humano Variante'&&!tracosPersonagem.some(t=>t.progressaoRaca===c.raca))add('Escolha o talento racial.',6,'#forja-talento-racial');for(const t of R.talentosAtivos(c)){const erros=validarTalento(t.nome,t.escolhas||{},t);erros.forEach(e=>add(t.nome+': '+e,6,'#forja-criacao-escolhas'));}for(const lv of obterIncrementosPendentes())add('Melhoria de atributo ou talento do nível '+lv+'.',6,'#forja-criacao-escolhas');if(!kitInicialAplicadoAtual(c)&&!riquezaInicialValida(c))add('Escolha equipamento inicial ou riqueza.',7,'#forja-kit-modo');for(const fonte of F.fontesConjuracao(c,bancoDnD)){if(fonte.modo==='fixa')continue;const s=detalhesFicha.magias.selecoes.filter(x=>x.fonte===fonte.id),n0=s.filter(x=>ForjaMagias.find(m=>m.id===x.id)?.nivel===0).length,n1=s.length-n0;if(n0<fonte.truques)add('Escolha '+fonte.truques+(fonte.truques===1?' truque — ':' truques — ')+fonte.nome+'.',8,'#forja-criacao-magias button');if(['conhecidas','terco','iniciado','segredos','arcano','ritual'].includes(fonte.modo)&&(fonte.modo==='segredos'?s.length:n1)<fonte.conhecidas)add('Magias conhecidas incompletas — '+fonte.nome+'.',8,'#forja-criacao-magias button');if(fonte.modo==='grimorio'&&n1<6+2*(fonte.nivel-1))add('Grimório: registre '+(6+2*(fonte.nivel-1))+' magias obtidas pela classe.',8,'#forja-criacao-magias button');if(['grimorio','preparadas'].includes(fonte.modo)&&s.filter(x=>x.preparada&&ForjaMagias.find(m=>m.id===x.id)?.nivel>0).length<fonte.conhecidas)add('Preparação de magias incompleta — '+fonte.nome+'.',8,'#forja-criacao-magias button');}
 for(const e of F.classes(c))if(e.nivel>=R.nivelSubclasse(e.classe)&&(bancoDnD.classes?.[e.classe]?.subclasses||[]).length>0&&!e.subclasse)add('Escolha subclasse de '+e.classe+'.',6,'#forja-criacao-escolhas');
 return res;
}
function atualizarResumoEtapas(c){
 const texto=[c.nome||'Sem nome',(c.subraca||c.raca||'Raça ?')+' · '+(c.classe||'Classe ?')+' Nv '+F.nivelTotal(c),c.antecedente||'Sem antecedente'].join(' | ');
 document.querySelectorAll('.forja-resumo-etapa').forEach(box=>{box.textContent='Resumo: '+texto;});
}
function capturarDetailsAbertos(){const mapa=new Set();document.querySelectorAll('#ficha-completa details[open] > summary').forEach(s=>{const t=s.textContent.replace(/\s*\(\d+\)\s*$/,'').trim();if(t)mapa.add(t);});return mapa;}
function restaurarDetailsAbertos(mapa){if(!mapa.size)return;document.querySelectorAll('#ficha-completa details > summary').forEach(s=>{const t=s.textContent.replace(/\s*\(\d+\)\s*$/,'').trim();if(mapa.has(t))s.parentElement.open=true;});}
function etapasComPendencia(erros=pendencias()){return new Set(erros.map(e=>e.etapa));}
function sincronizarBotaoGerar(erros){
 const btnGerar=$('forja-btn-gerar-ficha'),motivo=$('forja-motivo-gerar');
 if(!btnGerar)return;
 const n=erros.length;
 btnGerar.disabled=n>0;
 btnGerar.textContent=n>0?'Resolver pendências':'Gerar ficha';
 if(n>0)btnGerar.title='Resolva as pendências acima para gerar a ficha';
 else btnGerar.removeAttribute('title');
 if(motivo){motivo.hidden=n===0;motivo.textContent=n>0?'Resolva '+n+(n===1?' pendência acima para habilitar.':' pendências acima para habilitar.'):'';}
}
function sincronizarStepperWizard(erros){
 const ativa=Number(document.querySelector('.etapa-criacao.ativa')?.dataset.etapa||1);
 if(typeof sincronizarStepper==='function')sincronizarStepper(ativa,erros);
}
function renderizarWizard(c,erros){
 renderOrigem();metodosAtributos();$('forja-resumo-atributos').textContent='';$('forja-resumo-atributos').hidden=true;
 escolhaEmPainel(limpar('forja-criacao-escolhas'));criacao.renderPV($('forja-criacao-escolhas'));kit(limpar('forja-criacao-kit'));
 if(document.querySelector('[data-etapa="8"]').classList.contains('ativa'))renderMagias(limpar('forja-criacao-magias'),true);
 atualizarResumoEtapas(c);
 const revEl=limpar('forja-criacao-revisao');if(revEl){renderRevisao(revEl,c);if(erros.length)revEl.append(el('section',{class:'forja-pendencias-revisao'},el('h4',{},erros.length+' pendência(s) para concluir a ficha'),el('ul',{},erros.map(e=>el('li',{},el('span',{},e.mensagem),botao('Ir para etapa '+e.etapa,()=>irParaPendencia(e)))))));else revEl.append(el('p',{class:'forja-ok'},'✓ Todas as escolhas obrigatórias estão concluídas. Você já pode gerar sua ficha.'));}
 sincronizarBotaoGerar(erros);
 sincronizarStepperWizard(erros);
}
function pendenciasEquipamentoFicha(c=contexto()){
 const lista=[];
 const temArmadura=c.inventario.some(it=>{const a=localizarArmadura(it.nome);return a&&a.subtipo!=='escudo';});
 const temArma=c.inventario.some(it=>Boolean(obterArmaBanco(it.nome)));
 if(temArmadura&&!c.equipamento?.armadura)lista.push({mensagem:'Há armadura no inventário ainda não vestida.',acao:'Abrir inventário',fn:()=>abrirPaginaMobile('pagina-inventario')});
 if(temArma&&!ataquesPersonagem.length)lista.push({mensagem:'Há arma no inventário sem ataque configurado.',acao:'Adicionar ataque',fn:()=>abrirModalAtaque()});
 return lista;
}
function renderizarResumoP1(c,erros){atualizaSessaoTradicional(limpar('forja-sessao'),c);const resEl=limpar('forja-resumo');if(!resEl)return;const pendEq=capturarEstado().fichaGerada?pendenciasEquipamentoFicha(c):[];if(erros.length)resEl.append(detalhes(erros.length+' escolhas pendentes',el('ul',{},erros.map(e=>el('li',{},botao(e.mensagem,()=>irParaPendencia(e)))))));else if(pendEq.length)resEl.append(el('section',{class:'forja-pendencias-revisao forja-aviso-equipar',role:'status'},el('strong',{},'Ficha gerada — falta equipar'),el('ul',{},pendEq.map(p=>el('li',{},el('span',{},p.mensagem),botao(p.acao,p.fn))))));else resEl.append(el('p',{class:'forja-ok'},'✓ Escolhas obrigatórias concluídas.'));}
function abaAtivaId(){return document.querySelector('.menu-abas .btn-aba.ativa')?.dataset?.aba||'pagina-1';}
function renderizarAbaEspecifica(abaId,c,erros){
 if(abaId==='pagina-1')renderizarResumoP1(c,erros);
 else if(abaId==='pagina-sessao')renderModoSessaoPainel();
 else if(abaId==='pagina-inventario')renderInventario(c);
 else if(abaId==='pagina-3')renderMagias(limpar('forja-conjuracao'),false);
 else if(abaId==='pagina-2'){preencherHistoria();renderCriaturas();}
 abasSujas.delete(abaId);
}
function motivosDeslocamento(c,eq,p){
 const motivos=[];
 const req=R.inteiro(String(eq.armadura?.forca||'').match(/\d+/)?.[0]);
 if(eq.armadura?.subtipo==='pesada'&&req&&R.atributos(c,bancoDnD).valores.for<req&&c.raca!=='Anão')motivos.push(eq.armadura.nome+' exige Força '+req+' (−3 m)');
 const mapFaixa={sobrecarregado:'Sobrecarga (−3 m)','sobrecarga pesada':'Sobrecarga pesada (−6 m)','acima do limite':'Acima do limite de carga (0 m)'};
 if(mapFaixa[p.faixa])motivos.push(mapFaixa[p.faixa]);
 const ex=detalhesFicha.sessao.exaustao||0;
 if(ex>=5)motivos.push('Exaustão '+ex+' (0 m)');
 else if(ex>=2)motivos.push('Exaustão '+ex+' (metade)');
 const conds=(detalhesFicha.sessao.condicoes||[]).filter(x=>['Agarrado','Impedido','Paralisado','Atordoado','Inconsciente','Petrificado'].includes(x));
 if(conds.length)motivos.push('Condição: '+conds.join(', '));
 if(R.temTalento(c,'mobile'))motivos.push('Talento Mobilidade (+3 m)');
 const aj=F.ajuste(c,'deslocamento');
 if(aj)motivos.push('Ajuste manual ('+(aj>0?'+':'')+aj+' m)');
 return motivos;
}
function sincronizarMetricasBasicas(c){
 const p=F.peso(c,bancoDnD);$('peso-total').textContent=R.formatarNumero(p.total,1);$('peso-maximo').textContent=R.formatarNumero(p.capacidade,1);$('barra-progresso-carga').style.width=Math.min(100,p.total/p.capacidade*100)+'%';
 const passiva=R.percepcaoPassiva(c,bancoDnD);$('display-percepcao-passiva').textContent=passiva.valor+F.ajuste(c,'passiva');
 const eq=equipamentoAtivo(),mov=F.movimento(c,bancoDnD,eq.armadura,eq.escudo);
 $('display-deslocamento').textContent=R.formatarNumero(mov,1);
 const aviso=$('aviso-deslocamento');
 if(aviso){
  const {raca,subraca}=R.dadosOrigem(c,bancoDnD),base=Number(subraca.deslocamento??raca.deslocamento??9);
  const motivos=mov!==base?motivosDeslocamento(c,eq,p):[];
  aviso.hidden=mov===base;
  if(mov!==base)aviso.textContent='Deslocamento '+R.formatarNumero(mov,1)+' m (base '+R.formatarNumero(base,1)+' m)'+(motivos.length?': '+motivos.join('; ')+'.':'.');
 }
 if(detalhesFicha.sessao.exaustao===6)detalhesFicha.sessao.morte.morto=true;
 atualizarStatusPVFicha();
}
function aoMudarAba(abaId){if(!abasSujas.has(abaId))return;const ab=capturarDetailsAbertos();renderizarAbaEspecifica(abaId,contexto(),pendencias());restaurarDetailsAbertos(ab);ForjaSeletores.atualizar();}
function atualizarTodasAbas(c,erros){['pagina-1','pagina-sessao','pagina-inventario','pagina-3','pagina-2'].forEach(id=>renderizarAbaEspecifica(id,c,erros));}
function atualizarAbasSeletivo(c,erros,ativa){['pagina-1','pagina-sessao','pagina-inventario','pagina-3','pagina-2'].forEach(id=>abasSujas.add(id));renderizarAbaEspecifica(ativa,c,erros);if(dialogoAtual==='inventario'&&ativa!=='pagina-inventario')renderInventario(c);}
function renderizar(){if(executando||!$('forja-sessao'))return;const foco=document.activeElement,focoId=foco?.id,itemFoco=foco?.closest('[data-item-id]'),idItem=itemFoco?.dataset.itemId,indiceFoco=itemFoco?[...itemFoco.querySelectorAll('button')].indexOf(foco):-1,abertos=capturarDetailsAbertos();executando=true;try{
 for(const [id,v]of [['forja-jogador',detalhesFicha.jogador],['forja-xp',detalhesFicha.xp],['forja-metodo-nivel',detalhesFicha.metodoNivel]])if($(id)&&$(id)!==document.activeElement)$(id).value=v;
 atualizarVisibilidadeXP();
 const v=$('select-raca').querySelector('option[value="Humano Variante"]');if(v)v.hidden=!detalhesFicha.opcoes.humanoVariante;
 const c=contexto(),erros=pendencias();$('forja-mobile-personagem').textContent=c.nome||'Forja de Personagens';
 if(!wizardRenderizado||$('criacao-rapida').style.display!=='none'||Boolean(foco?.closest?.('#criacao-rapida'))){renderizarWizard(c,erros);wizardRenderizado=true;}
 atualizarAcoesBarra();
 if(abasSujas.size===0&&!$('forja-conjuracao').children.length)atualizarTodasAbas(c,erros);
 else atualizarAbasSeletivo(c,erros,abaAtivaId());
 sincronizarMetricasBasicas(c);renderEvolucao();restaurarDetailsAbertos(abertos);ForjaSeletores.atualizar();if($('modal-nivel').style.display==='flex')prepararPVNivel();
 }finally{executando=false;if(foco&&!foco.isConnected){if(focoId)$(focoId)?.focus();else if(idItem){const row=[...document.querySelectorAll('[data-item-id]')].find(x=>x.dataset.itemId===idItem);(row?.querySelectorAll('button')[indiceFoco]||document.querySelector('#forja-inventario-gerenciador button'))?.focus();}}}}
function opcoesSpecKit(spec){
 let itens=ForjaCatalogo.itens(bancoDnD).filter(x=>spec.includes('marcial')?x.tipo==='armas'&&x.subtipo.startsWith('marciais'):spec.includes('simples')?x.tipo==='armas'&&x.subtipo.startsWith('simples'):spec==='@instrumento'?x.grupo==='instrumento':['Bastão','Cajado','Cristal','Orbe','Varinha'].includes(x.nome));
 if(spec.includes('corpo'))itens=itens.filter(x=>x.subtipo.includes('corpo'));
 return itens.map(x=>x.nome);
}
function defaultSpecKit(spec,nomes){
 if(spec.includes('marcial')&&nomes.includes('Espada Longa'))return 'Espada Longa';
 return nomes[0];
}
function garantirDefaultsKit(regra,dados){
 dados.alternativas??=[];dados.itens??={};
 regra.grupos.forEach((opcoes,i)=>{
  const selecionada=Math.min(opcoes.length-1,dados.alternativas[i]||0);
  dados.alternativas[i]=selecionada;
  opcoes[selecionada].split('|').forEach((spec,j)=>{
   if(!spec.startsWith('@'))return;
   const k=i+'-'+j,nomes=opcoesSpecKit(spec);
   if(!nomes.includes(dados.itens[k]))dados.itens[k]=defaultSpecKit(spec,nomes);
  });
 });
}
function textoFixosKit(regra){
 if(regra.fixos)return el('p',{},'Também recebe: '+regra.fixos.replaceAll('|',', ').replaceAll('*',' × '));
 if(regra.padraoCustom)return el('p',{class:'forja-nota'},'Classe customizada sem kit fixo cadastrado: o equipamento do antecedente será aplicado e você poderá comprar ou criar itens no inventário.');
 return el('p',{class:'forja-nota'},'Todo o equipamento inicial desta classe é definido pelas escolhas acima, somado aos itens do antecedente.');
}
function kit(destino){
 const c=contexto(),regra=regraKit(c.classe);
 if(!regra){destino.append(el('p',{},'Escolha uma classe para montar o equipamento.'));return;}
 const escolha=detalhesFicha.escolhas;escolha.kit??={};
 const dados=escolha.kit[c.classe]??={modo:'equipamento',alternativas:[],itens:{},revisados:{}};
 dados.revisados??={};
 destino.append(campo('Opção inicial','forja-kit-modo',dados.modo,v=>{dados.modo=v;renderizar();salvar();},{opcoes:[['equipamento','Equipamento de classe e antecedente'],['riqueza','Riqueza inicial (substitui ambos os kits)']]}));
 if(dados.modo==='riqueza'){
  criacao.renderRiqueza(destino,regra,dados,{confirmar:()=>{aplicarKit();mostrarToast('Riqueza colocada na carteira.','sucesso');},aplicado:kitInicialAplicadoAtual(c)});
  if(kitInicialAplicadoAtual(c))destino.append(botao('Comprar equipamento com esta riqueza',catalogo));
  return;
 }
 const aplicado=kitInicialAplicadoAtual(c);
 if(!aplicado){
  const descAnt=A.antecedentes[bancoDnD.antecedentes[c.antecedente]?.varianteDe||c.antecedente]?.equipamento||'Defina o equipamento personalizado com o Mestre.';
  const estadoVazio=el('div',{class:'forja-kit-vazio'},
   el('p',{class:'forja-nota'},'Nenhum equipamento inicial foi adicionado à ficha ainda. Ao clicar abaixo, o kit padrão de '+(c.classe||'sua classe')+' e do antecedente '+(c.antecedente||'escolhido')+' será adicionado ao inventário, equipando automaticamente armadura/escudo e ataques quando incluídos no kit.'),
   regra.padraoCustom?el('p',{class:'forja-nota'},'Esta classe customizada não possui kit fixo; serão aplicados apenas os itens do antecedente.'):null,
   c.antecedente?el('p',{class:'forja-nota'},'Antecedente: '+descAnt):null,
   botao('Usar kit inicial',()=>{dados.revisados={};garantirDefaultsKit(regra,dados);aplicarKit();},{id:'forja-btn-usar-kit',class:'btn-secundario forja-acao-principal'})
  );
  destino.append(estadoVazio);
  return;
 }
 regra.grupos.forEach((opcoes,i)=>{
  const selecionada=Math.min(opcoes.length-1,dados.alternativas[i]||0);
  const wrapGrupo=campo('Escolha de equipamento '+(i+1),'forja-kit-'+i,selecionada,v=>{
   dados.alternativas[i]=R.inteiro(v);
   dados.revisados??={};
   dados.revisados['g-'+i]=true;
   Object.keys(dados.revisados).filter(x=>x.startsWith('i-'+i+'-')).forEach(x=>delete dados.revisados[x]);
   garantirDefaultsKit(regra,dados);
   aplicarKit(true);
  },{opcoes:opcoes.map((x,j)=>[String(j),x.replaceAll('@marcial-corpo','Arma marcial corpo a corpo à escolha').replaceAll('@simples-corpo','Arma simples corpo a corpo à escolha').replaceAll('@marcial','Arma marcial à escolha').replaceAll('@simples','Arma simples à escolha').replaceAll('@foco','Foco arcano').replaceAll('@instrumento','Instrumento musical').replaceAll('|',' + ').replaceAll('*',' × ')])});
  if(opcoes.length>1&&!dados.revisados['g-'+i]){
   wrapGrupo.classList.add('forja-kit-preselecionado');
   wrapGrupo.append(el('small',{class:'forja-kit-nota-revisar'},'Pré-selecionada — revise ou troque se preferir.'));
  }
  destino.append(wrapGrupo);
  opcoes[selecionada].split('|').forEach((spec,j)=>{
   if(!spec.startsWith('@'))return;
   const k=i+'-'+j,nomes=opcoesSpecKit(spec);
   if(!nomes.includes(dados.itens[k]))dados.itens[k]=defaultSpecKit(spec,nomes);
   const wrap=campo('Item para a escolha '+(i+1)+'.'+(j+1),'forja-kit-item-'+k,dados.itens[k],v=>{dados.itens[k]=v;dados.revisados??={};dados.revisados['i-'+k]=true;aplicarKit(true);},{opcoes:nomes});
   if(!dados.revisados['i-'+k]){
    wrap.classList.add('forja-kit-preselecionado');
    wrap.append(el('small',{class:'forja-kit-nota-revisar'},'Pré-selecionada — revise ou troque se preferir.'));
   }
   destino.append(wrap);
  });
 });
 destino.append(textoFixosKit(regra),el('p',{class:'forja-nota'},'Antecedente: '+(A.antecedentes[bancoDnD.antecedentes[c.antecedente]?.varianteDe||c.antecedente]?.equipamento||'Defina o equipamento personalizado com o Mestre.')));
 destino.append(el('p',{class:'forja-ok'},'✓ Kit inicial aplicado e sincronizado com o inventário.'));
 destino.append(botao('Redefinir kit inicial',()=>abrirDialogo('Substituir equipamento inicial',el('div',{},el('p',{},'Os itens ainda vinculados ao kit anterior serão substituídos. Itens personalizados e comprados continuam na ficha. O saldo original do kit será retirado antes de conceder o novo.'),botao('Substituir kit e recalcular',()=>{dados.revisados={};garantirDefaultsKit(regra,dados);aplicarKit();fecharDialogo();},{class:'btn-secundario forja-acao-principal'})))));
}
function adicionarItem(nome,quantidade=1,origemKit=null){
 const pacote=Object.entries(O.pacotes).find(([k])=>R.normalizar(k)===R.normalizar(nome));
 if(pacote)return pacote[1].flatMap(([n,q])=>adicionarItem(n,q*quantidade,origemKit||pacote[0]));
 const item=ForjaCatalogo.itens(bancoDnD).find(x=>R.canonico(x.nome)===R.canonico(nome));
 const nomeFinal=item?.nome||nome,origemNorm=origemKit||null;
 const existente=inventarioPersonagem.find(x=>x.nome===nomeFinal&&(x.origemKit||null)===origemNorm&&!x.personalizado);
 if(existente){existente.quantidade+=quantidade;return [{id:existente.id,nome:existente.nome,quantidadeAdicionada:quantidade}];}
 const novo={id:novoId('item'),nome:nomeFinal,peso:item?F.pesoNumero(item.peso):0,quantidade,origemKit,catalogoId:item?.id||null,...(!item?{personalizado:true,tipoPersonalizado:'item',descricao:'Item narrativo do antecedente. Peso pode ser ajustado.'}:{})};
 inventarioPersonagem.push(novo);
 return [{id:novo.id,nome:novo.nome,quantidadeAdicionada:quantidade}];
}
function aplicarKit(silencioso=false){const c=contexto(),r=regraKit(c.classe),d=detalhesFicha.escolhas.kit[c.classe],anterior=detalhesFicha.kitAplicado;const ganho=d.modo==='riqueza'?d.riqueza*100:({Acólito:1500,'Artesão da Guilda':1500,Artista:1500,Charlatão:1500,Criminoso:1500,Eremita:500,Forasteiro:1000,'Herói do Povo':1000,Marinheiro:1000,Nobre:2500,'Órfão':1000,Sábio:1000,Soldado:1000}[bancoDnD.antecedentes[c.antecedente]?.varianteDe||c.antecedente]||0);
 if(d.modo==='riqueza'&&(!Number.isInteger(d.riqueza)||d.riqueza<r.riqueza[0]*r.riqueza[1]||d.riqueza>4*r.riqueza[0]*r.riqueza[1]))throw Error('Riqueza fora dos limites da rolagem da classe.');
 const carteira=F.movimentarCarteira(detalhesFicha.moedas,ganho-(anterior?.moedas||0));const kitId='kit-inicial';const idsKitAntigos=new Set(inventarioPersonagem.filter(x=>x.origemKit===kitId).map(x=>x.id));inventarioPersonagem=inventarioPersonagem.filter(x=>x.origemKit!==kitId);if(d.modo!=='riqueza'){let specs=r.fixos?r.fixos.split('|'):[];r.grupos.forEach((g,i)=>g[d.alternativas[i]||0].split('|').forEach((x,j)=>specs.push(x.startsWith('@')?d.itens[i+'-'+j]:x)));const bg=bancoDnD.antecedentes[c.antecedente]?.varianteDe||c.antecedente;const bgs={Acólito:'Amuleto|Livro de preces|Vareta de incenso*5|Robes|Roupas comuns|Algibeira','Artesão da Guilda':'Roupas de viajante|Carta de apresentação|Algibeira',Artista:'Roupas de entretenimento|Presente de admirador|Algibeira',Charlatão:'Roupas finas|Kit de disfarce|Instrumento de trapaça|Algibeira',Criminoso:'Pé de cabra|Roupas comuns|Algibeira',Eremita:'Estojo de anotações|Cobertor de inverno|Roupas comuns|Kit de herbalismo',Forasteiro:'Bordão|Armadilha de caça|Troféu de caça|Roupas de viajante','Herói do Povo':'Pá|Panela de ferro|Roupas comuns|Algibeira',Marinheiro:'Porrete|Corda de seda (15 metros)|Amuleto da sorte|Roupas comuns',Nobre:'Roupas finas|Sinete|Pergaminho de linhagem|Algibeira','Órfão':'Pequena faca|Mapa da cidade|Camundongo de estimação|Lembrança dos pais|Roupas comuns|Algibeira',Sábio:'Tinta (frasco de 30ml)|Caneta tinteiro|Pequena faca|Carta de colega|Roupas comuns',Soldado:'Insígnia de patente|Troféu de guerra|Roupas comuns|Algibeira'};specs.push(...(bgs[bg]||'').split('|').filter(Boolean));const prof=detalhesFicha.escolhas.proficiencias||{};specs.push(...(prof['ferramenta:antecedente:'+c.antecedente]||[]));for(const spec of specs){if(!spec)throw Error('Complete as escolhas do kit.');const [nome,q]=spec.split('*');adicionarItem(nome,Number(q)||1,kitId);}}
 detalhesFicha.moedas=carteira;detalhesFicha.kitAplicado={classe:c.classe,antecedente:c.antecedente,modo:d.modo,moedas:ganho};for(const k of ['armadura','escudo'])if(idsKitAntigos.has(equipamentoPersonagem[k])||!inventarioPersonagem.some(x=>x.id===equipamentoPersonagem[k]))equipamentoPersonagem[k]=null;if(d.modo!=='riqueza'){if(detalhesFicha.equipados&&idsKitAntigos.has(detalhesFicha.equipados.mao1))detalhesFicha.equipados.mao1=null;ataquesPersonagem=ataquesPersonagem.filter(a=>a.nomeArma==='Ataque Desarmado'||inventarioPersonagem.some(x=>x.nome===a.nomeArma));equiparEGerarAtaquesDoKit();}ForjaHistorico?.registrar?.(detalhesFicha,{tipo:'kit',resumo:'Aplicou kit inicial / riqueza',reversivel:false});aplicar();salvarEstado();if(!silencioso){const equipouArm=Boolean(equipamentoPersonagem.armadura||equipamentoPersonagem.escudo),temAtaques=ataquesPersonagem.some(a=>a.nomeArma!=='Ataque Desarmado');const msgKit=d.modo==='riqueza'?'Riqueza inicial colocada na carteira.':equipouArm&&temAtaques?'Kit inicial adicionado com armadura equipada e ataques prontos.':equipouArm?'Kit inicial adicionado com armadura equipada.':temAtaques?'Kit inicial adicionado com ataques configurados.':'Kit inicial adicionado ao inventário.';mostrarToast(msgKit,'sucesso');}}
function definirTesteMorte(tipo,valor){if(recursosPersonagem.pvAtual!==0)throw Error('Os testes contra a morte só podem ser marcados com 0 PV.');const m=detalhesFicha.sessao.morte,atual=m[tipo];m[tipo]=atual===valor?valor-1:valor;m.estavel=m.sucessos===3;m.morto=m.falhas===3;aplicar();}
function linhaTesteMorte(rotulo,tipo,valor,desabilitado){return el('div',{class:'forja-morte-linha'},el('strong',{},rotulo),el('div',{class:'forja-morte-pontos',role:'group','aria-label':rotulo},...Array.from({length:3},(_,i)=>botao(String(i+1),()=>definirTesteMorte(tipo,i+1),{class:'forja-morte-ponto'+(valor>i?' marcado':''),'aria-label':rotulo+' '+(i+1),'aria-pressed':String(valor>i),disabled:desabilitado}))));}
function atualizaSessaoTradicional(root,c){
 const identidade=painel('Identidade e condições');const tipo=['Halfling','Gnomo'].includes(c.raca)?'Pequeno':'Médio';let visao=c.subraca==='Drow (Elfo Negro)'?'36 m':['Anão','Elfo','Gnomo','Meio-Elfo','Meio-Orc','Tiefling'].includes(c.raca)?'18 m':'sem visão no escuro';identidade.append(el('p',{},'Jogador: '+(detalhesFicha.jogador||'—')+' • '+tipo+' • Visão: '+visao),el('p',{},detalhesFicha.metodoNivel==='xp'?'XP '+detalhesFicha.xp+' • nível indicado '+Math.max(1,O.xp.filter(x=>x<=detalhesFicha.xp).length):'Progressão por marcos'),botao(detalhesFicha.inspiracao?'★ Gastar inspiração':'☆ Marcar inspiração',()=>{detalhesFicha.inspiracao=!detalhesFicha.inspiracao;aplicar();}),grupoEscolha('forja-condicao','Condições',14,Object.keys(O.condicoes),detalhesFicha.sessao.condicoes,v=>{detalhesFicha.sessao.condicoes=v;if(v.some(x=>['Incapacitado','Atordoado','Paralisado','Inconsciente','Petrificado'].includes(x)))detalhesFicha.magias.concentracao=null;}),campo('Nível de exaustão','forja-exaustao',detalhesFicha.sessao.exaustao,v=>{detalhesFicha.sessao.exaustao=R.inteiro(v);aplicar();},{opcoes:Array.from({length:7},(_,i)=>String(i))}));for(const x of detalhesFicha.sessao.condicoes)identidade.append(el('p',{class:'forja-nota'},x+': '+O.condicoes[x]));if(detalhesFicha.sessao.exaustao)identidade.append(el('p',{class:'forja-nota'},['','1: desvantagem em testes.','2: deslocamento pela metade.','3: desvantagem em ataques e salvaguardas.','4: PV máximos pela metade.','5: deslocamento 0.','6: morte.'].slice(1,detalhesFicha.sessao.exaustao+1).join(' ')));const resist=F.resistencias(c,bancoDnD);identidade.append(el('p',{},'Resistências: '+(resist.join('; ')||'nenhuma automática')));const condicoes=identidade.querySelector('.forja-escolha'),expansor=detalhes('Condições ('+detalhesFicha.sessao.condicoes.length+')');condicoes.before(expansor);expansor.append(condicoes);expansor.open=detalhesFicha.sessao.condicoes.length>0;root.append(identidade);
 const recursos=painel('Recursos e descansos');
 recursos.append(el('div',{class:'forja-descansos-grade'},
  botao('Descanso curto',()=>descanso('curto'),{class:'btn-secundario forja-btn-descanso'}),
  botao('Descanso longo',()=>descanso('longo'),{class:'btn-secundario forja-btn-descanso'})
 ));
 const listaRecursos=el('div',{class:'forja-recursos-lista'});
 for(const x of F.maxRecursos(c,bancoDnD)){
  const maxTxt=x.max===1000000?'∞':x.max;
  const row=el('div',{class:'forja-recurso'},
   el('div',{class:'forja-recurso-topo'},
    el('div',{class:'forja-recurso-info'},
     el('strong',{},x.nome),
     el('span',{class:'forja-recurso-meta'},x.disponivel+'/'+maxTxt+' disponíveis • recupera em descanso '+x.recupera)
    ),
    el('div',{class:'forja-recurso-acoes'},
     botao('Usar',()=>{const gAntes={...detalhesFicha.gastos};detalhesFicha=F.gastar(contexto(),bancoDnD,x.id);ForjaHistorico?.registrar?.(detalhesFicha,{tipo:'recurso',resumo:'Usou '+x.nome,reversivel:true,payload:{id:x.id,delta:1,gastosAntes:gAntes}});aplicar();salvarEstado();mostrarToast(x.nome+': recurso utilizado.','sucesso');},{disabled:x.disponivel<1,class:'btn-secundario forja-acao-principal'}),
     botao('Devolver',()=>{detalhesFicha=F.gastar(contexto(),bancoDnD,x.id,-1);ForjaHistorico?.registrar?.(detalhesFicha,{tipo:'recurso_devolucao',resumo:'Devolveu uso de '+x.nome,reversivel:false});aplicar();salvarEstado();mostrarToast(x.nome+': uso devolvido.','sucesso');},{disabled:!x.gasto})
    )
   )
  );
  if(x.nota)row.append(el('small',{class:'forja-nota'},x.nota));
  listaRecursos.append(row);
 }
 recursos.append(listaRecursos);
 if(F.nivelClasse(c,'Bárbaro'))recursos.append(botao(detalhesFicha.sessao.furia?'Encerrar fúria':'Ativar fúria (gasta 1 uso)',()=>{const fAntes=Boolean(detalhesFicha.sessao.furia),gAntes={...detalhesFicha.gastos};if(!fAntes)detalhesFicha=F.gastar(contexto(),bancoDnD,'furia');detalhesFicha.sessao.furia=!fAntes;ForjaHistorico?.registrar?.(detalhesFicha,{tipo:'furia',resumo:!fAntes?'Ativou Fúria':'Encerrou Fúria',reversivel:true,payload:{furiaAntes:fAntes,gastosAntes:gAntes}});aplicar();salvarEstado();},{class:'btn-secundario forja-furia-btn'+(detalhesFicha.sessao.furia?' ativo':'')}));
 const sopro=F.sopro(c,bancoDnD);if(sopro)recursos.append(el('p',{class:'forja-nota forja-sopro-destaque'},'Sopro '+sopro.cor+': '+sopro.dano+' '+sopro.tipo+' • '+sopro.area+' • '+sopro.salvaguarda.toUpperCase()+' CD '+sopro.cd+'; metade no sucesso.'));
 recursos.append(el('div',{class:'forja-acoes-sessao'},botao('Novo turno',()=>{detalhesFicha.magias.turno={bonusNivel:false,outraNivel:false};ForjaHistorico?.registrar?.(detalhesFicha,{tipo:'turno',resumo:'Novo turno iniciado',reversivel:false});aplicar();mostrarToast('Novo turno iniciado.','sucesso');}),botao('Ajustes com origem',ajustes)));
 root.append(recursos);
 const morte=painel('Testes contra a morte'),m=detalhesFicha.sessao.morte,indisponivel=recursosPersonagem.pvAtual!==0;morte.classList.add('forja-morte');morte.append(el('p',{class:'forja-estado-morte'},indisponivel?'Disponível quando os PV chegarem a zero.':m.morto?'Três falhas — personagem morto.':m.estavel?'Três sucessos — personagem estável.':'Marque o resultado de cada teste.'),linhaTesteMorte('Sucessos','sucessos',m.sucessos,indisponivel),linhaTesteMorte('Falhas','falhas',m.falhas,indisponivel),botao('Limpar marcações',()=>{detalhesFicha.sessao.morte={sucessos:0,falhas:0,estavel:false,morto:false};aplicar();},{disabled:indisponivel||(!m.sucessos&&!m.falhas)}));root.append(morte);
}
function atualizarStatusPVFicha(){const elSt=$('forja-status-pv');if(!elSt||typeof ForjaModoSessao==='undefined')return;const st=ForjaModoSessao.statusPV(recursosPersonagem.pvAtual,F.pvMaximos(contexto(),bancoDnD),detalhesFicha.sessao.morte);elSt.className='forja-status-pv forja-status-badge '+st.classe;elSt.textContent=st.texto;}
function renderModoSessaoPainel(){const alvo=$('pagina-sessao');if(!alvo||typeof ForjaModoSessao==='undefined'||typeof ForjaHistorico==='undefined')return;const acoes=ForjaHistorico.criarAcoesSessao({contexto,detalhes:()=>detalhesFicha,setDetalhes:v=>{detalhesFicha=v;},recursos:()=>recursosPersonagem,setRecursos:v=>{recursosPersonagem=v;},inventario:()=>inventarioPersonagem,setInventario:v=>{inventarioPersonagem=v;},ataques:()=>ataquesPersonagem,equipamento:equipamentoAtivo,equipamentoEstado:()=>equipamentoPersonagem,setEquipamento:v=>{equipamentoPersonagem=v;},montarEstado:cand=>({...capturarEstado(),detalhes:cand.detalhes,recursos:cand.recursos,inventario:cand.inventario,equipamento:cand.equipamento}),calcularAtaque:calcularDadosAtaque,aplicar,salvar,salvarAgora:salvarEstado,toast:mostrarToast,abrirDialogo,fecharDialogo,irParaTab:abrirPaginaMobile,abrirAtaque:()=>document.querySelector('.btn-add-ataque')?.click(),conjurar,consumir,abrirDescanso:descanso,definirMorte:definirTesteMorte,limparMorte:()=>{detalhesFicha.sessao.morte={sucessos:0,falhas:0,estavel:false,morto:false};aplicar();},confirmarPV,aposPV,atualizarDisplayPV});ForjaModoSessao.renderizar(alvo,acoes);}
function ajusteRapidoPV(delta){tentar(()=>confirmarPV('pvAtual',delta<0?'dano':'cura',Math.abs(delta)));}
function aoSofrerDano(quantidade,recursos){if(recursos.pvAtual===0&&quantidade>0)detalhesFicha=F.danoZero(detalhesFicha);const max=F.pvMaximos(contexto(),bancoDnD),excesso=quantidade-recursos.pvTemporarios-recursos.pvAtual;if(excesso>=max)detalhesFicha.sessao.morte.morto=true;if(detalhesFicha.magias.concentracao&&quantidade>0)mostrarToast('Concentração: faça uma salvaguarda de CON CD '+Math.max(10,Math.floor(quantidade/2))+(R.temTalento(contexto(),'war-caster')?' com vantagem.':'.'));}
function registrarCura(quantidade,recursos){if(typeof ForjaSessao==='undefined')return R.aplicarCura(recursos,quantidade,F.pvMaximos(contexto(),bancoDnD));const out=ForjaSessao.curar(contexto(),bancoDnD,recursos,quantidade);detalhesFicha=out.detalhes;return out.recursos;}
function aposPV(){if(recursosPersonagem.pvAtual>0)detalhesFicha.sessao.morte={sucessos:0,falhas:0,estavel:false,morto:false};else detalhesFicha.magias.concentracao=null;renderizar();}
function descanso(tipo){const c=contexto(),previa=typeof ForjaModoSessao!=='undefined'?ForjaModoSessao.resumoPreviaDescanso(c,tipo):[];const corpo=el('div',{},el('p',{},tipo==='longo'?'Descanso de pelo menos 8 horas, máximo um benefício por 24 horas.':'Descanso de pelo menos 1 hora. Escolha os Dados de Vida a gastar.'),previa.length?el('ul',{class:'forja-lista-impactos'},...previa.map(p=>el('li',{},p))):null);const selecionados={};if(tipo==='curto')for(const e of F.classes(c))corpo.append(campo(e.classe+' — d'+bancoDnD.classes[e.classe].dadoVida+' ('+(e.nivel-(detalhesFicha.dadosVidaGastos[e.classe]||0))+' disponíveis)','forja-dv-'+ForjaCatalogo.id(e.classe),0,v=>selecionados[e.classe]=R.inteiro(v),{tipo:'number',min:0,max:e.nivel-(detalhesFicha.dadosVidaGastos[e.classe]||0)}));corpo.append(botao('Concluir descanso '+tipo,()=>{const out=F.descansar(contexto(),bancoDnD,tipo,selecionados);detalhesFicha=out.detalhes;recursosPersonagem=out.recursos;ForjaHistorico?.registrar?.(detalhesFicha,{tipo:'descanso',resumo:'Descanso '+tipo+(out.cura?' (+'+out.cura+' PV)':''),reversivel:false});fecharDialogo();aplicar();mostrarToast('Descanso concluído. '+(out.cura?'Cura rolada: '+out.cura+' PV.':''),'sucesso');}));abrirDialogo('Prévia de descanso '+tipo,corpo);}
function alternarMaoArma(item){const eq=detalhesFicha.equipados,eqAntes={...equipamentoPersonagem},maosAntes={...eq},guardando=eq.mao1===item.id||eq.mao2===item.id;if(eq.mao1===item.id)eq.mao1=null;else if(eq.mao2===item.id)eq.mao2=null;else if(!eq.mao1)eq.mao1=item.id;else eq.mao2=item.id;ForjaHistorico?.registrar?.(detalhesFicha,{tipo:'equipamento',resumo:(guardando?'Guardou ':'Empunhou ')+item.nome,reversivel:true,payload:{equipamentoAntes:eqAntes,equipadosAntes:maosAntes}});aplicar();salvarEstado();if(guardando){mostrarToast(item.nome+' guardada.','sucesso');return;}if(!ataquesPersonagem.some(a=>a.nomeArma===item.nome)){abrirDialogo('Arma empunhada',el('div',{class:'forja-confirmacao'},el('p',{class:'forja-dialogo-descricao'},'Deseja configurar o ataque de '+item.nome+' agora?'),acoesDialogo(botao('Configurar ataque',()=>{fecharDialogo();abrirModalAtaque(item.nome);},{class:'btn-secundario forja-acao-principal'}))),'confirmacao');}else mostrarToast(item.nome+' empunhada.','sucesso');}
function removerItemInventario(id){const item=inventarioPersonagem.find(x=>x.id===id);if(!item)return;inventarioPersonagem=inventarioPersonagem.filter(x=>x.id!==id);for(const k of Object.keys(detalhesFicha.equipados))if(detalhesFicha.equipados[k]===id)detalhesFicha.equipados[k]=null;for(const k of Object.keys(equipamentoPersonagem))if(equipamentoPersonagem[k]===id)equipamentoPersonagem[k]=null;ForjaHistorico?.registrar?.(detalhesFicha,{tipo:'remocao_item',resumo:'Removeu '+item.nome,reversivel:false});aplicar();salvarEstado();mostrarToast(item.nome+' removido do inventário.','sucesso');}
function apiInventario(){return{contexto,localizarArmadura,ataques:()=>ataquesPersonagem,definirMoedaRascunho:(tipo,raw)=>{const n=Number(raw);if(Number.isSafeInteger(n)&&n>=0){detalhesFicha.moedas[tipo]=n;salvar();}},alterarMoeda:(tipo,n)=>{tentar(()=>{if(!Number.isSafeInteger(n)||n<0)throw Error('Informe uma quantidade inteira de moedas.');detalhesFicha.moedas[tipo]=n;ForjaHistorico?.registrar?.(detalhesFicha,{tipo:'ajuste_moedas',resumo:'Editou '+tipo.toUpperCase(),reversivel:false});aplicar();salvarEstado();});},alterarSobrecarga:v=>{detalhesFicha.opcoes.sobrecarga=v;aplicar();},definirEquipado:(k,v)=>{const eqAntes={...equipamentoPersonagem},maosAntes={...detalhesFicha.equipados};detalhesFicha.equipados[k]=v||null;ForjaHistorico?.registrar?.(detalhesFicha,{tipo:'equipamento',resumo:'Alterou '+k,reversivel:true,payload:{equipamentoAntes:eqAntes,equipadosAntes:maosAntes}});aplicar();salvarEstado();},alternarMao:alternarMaoArma,configurarAtaque:nome=>{if(dialogoAtual==='inventario')fecharDialogo();abrirModalAtaque(nome);},alternarArmadura:id=>alternarEquipamento(inventarioPersonagem.findIndex(x=>x.id===id)),consumir:id=>tentar(()=>consumir(id)),alternarArmazenado:id=>{const x=inventarioPersonagem.find(i=>i.id===id);if(x){x.armazenado=!x.armazenado;aplicar();}},editarItem,vender,removerItem:removerItemInventario,transacao,catalogo,abrirPersonalizado,irKit:()=>{if(dialogoAtual==='inventario')fecharDialogo();editar(7);}};}
function renderInventario(){const api=apiInventario();
 ForjaInventarioUX?.renderizar?.($('pagina-inventario'),api,'inv-pag');
 if(dialogoAtual==='inventario'&&$('forja-inventario-gerenciador'))ForjaInventarioUX?.renderizar?.($('forja-inventario-gerenciador'),api,'forja');
 $('forja-inventario-extra').replaceChildren();$('forja-inventario-extra').hidden=true;
}
function consumir(id){const item=inventarioPersonagem.find(x=>x.id===id);if(!item)throw Error('Item não encontrado.');const snap=JSON.parse(JSON.stringify(item));snap.quantidade=1;const eqAntes={...equipamentoPersonagem},maosAntes={...detalhesFicha.equipados};ForjaHistorico?.registrar?.(detalhesFicha,{tipo:'consumivel',resumo:'Usou 1× '+item.nome,reversivel:true,payload:{id,item:snap,equipamentoAntes:eqAntes,equipadosAntes:maosAntes}});item.quantidade--;if(item.quantidade===0){inventarioPersonagem=inventarioPersonagem.filter(x=>x.id!==id);for(const k of Object.keys(detalhesFicha.equipados))if(detalhesFicha.equipados[k]===id)detalhesFicha.equipados[k]=null;for(const k of Object.keys(equipamentoPersonagem))if(equipamentoPersonagem[k]===id)equipamentoPersonagem[k]=null;}aplicar();salvarEstado();mostrarToast(item.nome+' utilizado.','sucesso');}
function editarItem(id){const item=inventarioPersonagem.find(x=>x.id===id);const campos={...item};const n=el('div',{class:'forja-grid'},campo('Nome','forja-item-nome',item.nome,v=>campos.nome=v,{maxlength:120}),campo('Quantidade','forja-item-qtd',item.quantidade,v=>campos.quantidade=Number(v),{tipo:'number',min:1}),campo('Peso de uma unidade (kg)','forja-item-peso',item.peso,v=>campos.peso=Number(v),{tipo:'number',min:0,step:0.001}),campo('Notas','forja-item-notas',item.descricao||'',v=>campos.descricao=v,{area:true,maxlength:10000}),botao('Salvar item',()=>{if(!campos.nome.trim()||!Number.isInteger(campos.quantidade)||campos.quantidade<1||!Number.isFinite(campos.peso)||campos.peso<0)throw Error('Nome, quantidade ou peso inválido.');Object.assign(item,campos);ForjaHistorico?.registrar?.(detalhesFicha,{tipo:'edicao_item',resumo:'Editou '+item.nome,reversivel:false});fecharDialogo();aplicar();salvarEstado();}));abrirDialogo('Editar '+item.nome,n);}
function catalogo(){fecharDialogo();abrirModalEquipamentos();}
function abrirPersonalizado(){fecharDialogo();abrirModalEquipamentos('personalizados');ForjaSeletores.atualizar();}
function abrirInventario(){abrirDialogo('Gerenciar inventário',el('div',{id:'forja-inventario-gerenciador'}),'inventario');renderInventario();ForjaSeletores.atualizar();}

function vender(id){const item=inventarioPersonagem.find(x=>x.id===id);let quantidade=1,preco=0;abrirDialogo('Venda: '+item.nome,el('div',{},el('p',{},'Informe o preço combinado para uma unidade. A ficha não presume preço de revenda.'),campo('Quantidade','forja-venda-qtd',1,v=>quantidade=Number(v),{tipo:'number',min:1,max:item.quantidade}),campo('Preço por unidade (PC)','forja-venda-valor',0,v=>preco=Number(v),{tipo:'number',min:0}),botao('Registrar venda',()=>{if(!Number.isInteger(quantidade)||quantidade<1||quantidade>item.quantidade||!Number.isSafeInteger(preco)||preco<0)throw Error('Quantidade ou preço inválido.');const snap=JSON.parse(JSON.stringify(item)),eqAntes={...equipamentoPersonagem},maosAntes={...detalhesFicha.equipados},dataTx=new Date().toISOString();detalhesFicha.moedas=F.movimentarCarteira(detalhesFicha.moedas,preco*quantidade);item.quantidade-=quantidade;if(!item.quantidade){inventarioPersonagem=inventarioPersonagem.filter(x=>x.id!==id);for(const k of Object.keys(equipamentoPersonagem))if(equipamentoPersonagem[k]===id)equipamentoPersonagem[k]=null;for(const k of Object.keys(detalhesFicha.equipados))if(detalhesFicha.equipados[k]===id)detalhesFicha.equipados[k]=null;}detalhesFicha.transacoes.unshift({tipo:'venda',nome:item.nome,cobre:preco*quantidade,quantidade,data:dataTx});ForjaHistorico?.registrar?.(detalhesFicha,{tipo:'venda',resumo:'Vendeu '+quantidade+'× '+item.nome,reversivel:true,payload:{id,item:snap,quantidade,cobreTotal:preco*quantidade,equipamentoAntes:eqAntes,equipadosAntes:maosAntes,transacaoData:dataTx}});fecharDialogo();aplicar();salvarEstado();})));
}
function transacao(){let texto='',valor=0;abrirDialogo('Despesa ou receita',el('div',{},campo('Descrição / estilo de vida','forja-despesa-texto','',v=>texto=v,{maxlength:160}),campo('Valor em PC (negativo para despesa)','forja-despesa-valor',0,v=>valor=Number(v),{tipo:'number'}),el('p',{class:'forja-nota'},'Exemplos por dia: miserável 0, esquálido 10 PC, pobre 20 PC, modesto 100 PC, confortável 200 PC, rico 400 PC, aristocrático a partir de 1000 PC.'),botao('Registrar e movimentar carteira',()=>{if(!texto.trim())throw Error('Identifique a movimentação.');detalhesFicha.moedas=F.movimentarCarteira(detalhesFicha.moedas,valor);detalhesFicha.transacoes.unshift({tipo:'ajuste',nome:texto,cobre:valor,data:new Date().toISOString()});ForjaHistorico?.registrar?.(detalhesFicha,{tipo:'ajuste_moedas',resumo:'Movimentou carteira: '+texto,reversivel:false});fecharDialogo();aplicar();salvarEstado();})));
}
function ajustes(){const n=el('div');let alvo='ca',valor=0,origem='';n.append(el('p',{},'Ajustes são aplicados separadamente dos atributos base e podem ser removidos.'),campo('Valor a ajustar','forja-ajuste-alvo',alvo,v=>alvo=v,{opcoes:['ca','pvmax','iniciativa','deslocamento','passiva','ataque','ataquemagia','cdmagia',...Object.keys(bancoDnD.pericias).map(x=>'pericia:'+x)]}),campo('Bônus ou penalidade','forja-ajuste-valor',0,v=>valor=Number(v),{tipo:'number',min:-10000,max:10000}),campo('Origem / justificativa','forja-ajuste-origem','',v=>origem=v,{maxlength:160}),botao('Adicionar ajuste',()=>{if(!origem.trim()||!Number.isFinite(valor)||Math.abs(valor)>10000)throw Error('Informe valor e origem válidos.');detalhesFicha.ajustes.push({id:novoId('ajuste'),alvo,valor,origem});fecharDialogo();aplicar();}));for(const x of detalhesFicha.ajustes)n.append(el('p',{},x.origem+': '+x.alvo+' '+formatarBonus(x.valor),botao('Remover',()=>{detalhesFicha.ajustes=detalhesFicha.ajustes.filter(a=>a.id!==x.id);fecharDialogo();aplicar();ajustes();})));abrirDialogo('Ajustes de regras',n);}
function multiclasse(){const c=contexto(),n=detalhes('Multiclasse opcional',el('p',{class:'forja-nota'},'Requer os atributos mínimos de todas as classes. Não concede equipamento inicial adicional. Conhecimento e preparação seguem cada classe; espaços altos não ampliam a lista aprendida.'));
 n.append(campo('Usar multiclasse','forja-multiclasse',detalhesFicha.opcoes.multiclasse?'sim':'nao',v=>{detalhesFicha.opcoes.multiclasse=v==='sim';if(v==='sim'&&!detalhesFicha.niveis.length)detalhesFicha.niveis=[{classe:c.classe,nivel:c.nivel,subclasse:c.subclasse}];aplicar();},{opcoes:[['nao','Não'],['sim','Sim']]}));
 if(!detalhesFicha.opcoes.multiclasse)return n;
 detalhesFicha.niveis.forEach((e,i)=>{const row=el('div',{class:'forja-grid'},el('strong',{},e.classe),campo('Níveis em '+e.classe,'forja-multi-nivel-'+i,e.nivel,v=>{const novo=R.nivel(v),total=detalhesFicha.niveis.reduce((s,x,j)=>s+(i===j?novo:x.nivel),0);if(total>20)throw Error('O nível total não pode ultrapassar 20.');e.nivel=novo;$('nivel-personagem').value=total;aplicar();},{tipo:'number',min:1,max:20}),campo('Subclasse de '+e.classe,'forja-multi-sub-'+i,e.subclasse||'',v=>{e.subclasse=v;aplicar();},{opcoes:[['','Escolha no nível '+R.nivelSubclasse(e.classe)],...bancoDnD.classes[e.classe].subclasses]}));if(i>0)row.append(botao('Remover classe',()=>{detalhesFicha.niveis.splice(i,1);$('nivel-personagem').value=F.nivelTotal(contexto());aplicar();}));n.append(row);});
 let nova=Object.keys(bancoDnD.classes).find(x=>!detalhesFicha.niveis.some(e=>e.classe===x));if(nova)n.append(campo('Nova classe','forja-multi-nova',nova,v=>nova=v,{opcoes:Object.keys(bancoDnD.classes).filter(x=>!detalhesFicha.niveis.some(e=>e.classe===x))}),botao('Adicionar um nível',()=>{if(F.nivelTotal(contexto())>=20)throw Error('Limite de 20 níveis.');if(!F.requisitosMulticlasse(contexto(),bancoDnD,nova)||detalhesFicha.niveis.some(e=>!F.requisitosMulticlasse(contexto(),bancoDnD,e.classe)))throw Error('Os atributos mínimos de multiclasse não foram atendidos.');detalhesFicha.niveis.push({classe:nova,nivel:1,subclasse:''});$('nivel-personagem').value=F.nivelTotal(contexto());aplicar();}));return n;
}
function renderEvolucao(){limpar('forja-evolucao').hidden=true;}

const camposHistoria={idade:'Idade',altura:'Altura',peso:'Peso corporal',olhos:'Olhos',pele:'Pele',cabelos:'Cabelos',aparencia:'Aparência',tracos:'Traços de personalidade',ideais:'Ideais',vinculos:'Vínculos',defeitos:'Defeitos',historia:'História do personagem',aliados:'Aliados e organizações',tesouro:'Tesouros e vínculos com itens do inventário',adicionais:'Características e anotações adicionais',divindade:'Divindade / panteão',planos:'Planos e cosmologia',estiloVida:'Estilo de vida e despesas'};
function montarHistoria(){historia.montar(limpar('forja-historia'));}
function preencherHistoria(){historia.preencher();midia.preencher();}

function tabelasPersonalidade(){const c=contexto(),base=bancoDnD.antecedentes[c.antecedente]?.varianteDe||c.antecedente,t=A.antecedentes[base];if(!t)throw Error('Esse antecedente usa texto livre.');const n=el('div');for(const [k,nome]of [['tracos','Traços'],['ideais','Ideais'],['vinculos','Vínculos'],['defeitos','Defeitos']])n.append(detalhes(nome,...t[k].map((s,i)=>el('div',{class:'forja-sugestao'},el('p',{},(i+1)+'. '+s),botao('Acrescentar',()=>{detalhesFicha.historia[k]=(detalhesFicha.historia[k]?detalhesFicha.historia[k]+'\n':'')+s;preencherHistoria();salvar();notificacao('Sugestão acrescentada.');})))));abrirDialogo('Personalidade — '+base,n);}
function sugerirFisico(){
 const tabelas={'Humano':[142,6,10,55,2,4],'Humano Variante':[142,6,10,55,2,4],'Anão da Colina':[112,6,4,57,2,6],'Anão da Montanha':[122,6,4,65,2,6],'Alto Elfo':[137,6,10,45,1,4],'Elfo da Floresta':[137,6,10,50,1,4],'Drow (Elfo Negro)':[132,6,6,48,1,6],'Halfling':[78,6,4,18,0,1],'Draconato':[167,6,8,87,2,6],'Gnomo':[88,6,4,18,0,1],'Meio-Elfo':[145,6,8,55,2,4],'Meio-Orc':[147,6,10,70,2,6],'Tiefling':[145,6,8,55,2,4]};
 const c=contexto(),base=tabelas[c.subraca]||tabelas[c.raca];if(!base)throw Error('Use os campos livres para essa origem.');
 const rolar=(q,f)=>Array.from({length:q},()=>1+Math.floor(Math.random()*f)).reduce((s,x)=>s+x,0);const modificador=rolar(base[1],base[2]);const altura=base[0]+modificador,peso=Math.round((base[3]+modificador*(base[4]?rolar(base[4],base[5]):1)/5)*10)/10;
 abrirDialogo('Sugestão física — Livro do Jogador (2014), p. 123',el('div',{},el('p',{},'Altura: '+altura+' cm • peso: '+peso+' kg. Valores narrativos editáveis.'),botao('Usar sugestão',()=>{detalhesFicha.historia.altura=altura+' cm';detalhesFicha.historia.peso=peso+' kg';fecharDialogo();preencherHistoria();salvar();})));
}

function renderCriaturas(){const root=limpar('forja-auxiliares');root.classList.add('forja-criaturas');root.append(el('h3',{},'Familiares, companheiros e formas'),botao('Adicionar criatura do apêndice',escolherCriatura),botao('Criatura personalizada',()=>editarCriatura()));for(const [i,c]of detalhesFicha.criaturas.entries())root.append(detalhes(c.nome+' • '+c.papel+' • '+c.pvAtual+'/'+c.pv+' PV',el('p',{class:'forja-texto'},c.descricao),campo('PV atuais de '+c.nome,'forja-criatura-pv-'+i,c.pvAtual,v=>{c.pvAtual=Math.max(0,Math.min(c.pv,R.inteiro(v)));salvar();},{tipo:'number',min:0,max:c.pv}),botao('Editar criatura',()=>editarCriatura(i)),botao('Remover criatura',()=>{detalhesFicha.criaturas.splice(i,1);aplicar();})));}
function escolherCriatura(){let papel='Familiar',vistas=true;const n=el('div'),lista=el('div');const atual=()=>{lista.replaceChildren();const c=contexto(),l=F.nivelClasse(c,'Druida'),lua=F.classes(c).some(e=>e.subclasse==='Círculo da Lua');const max=lua?(l>=6?Math.floor(l/3):1):l>=8?1:l>=4?.5:.25;for(const cr of A.criaturas){if(papel==='Forma Selvagem'&&(!cr.tipo.startsWith('Besta')||cr.nd>max||cr.voo&&l<8||cr.natacao&&l<4))continue;if(papel==='Familiar'&&!['Coruja','Corvo','Gato','Rato','Morcego','Aranha','Sapo','Lagarto','Doninha','Cobra Venenosa','Cavalo-Marinho','Caranguejo','Peixe','Polvo','Falcão'].includes(cr.nome))continue;lista.append(el('div',{class:'forja-item-detalhe'},el('span',{},cr.nome+' • ND '+cr.nd+' • '+cr.deslocamento),botao('Adicionar',()=>{if(papel==='Forma Selvagem'&&(!l||!vistas))throw Error('Forma Selvagem exige druida e criatura já vista.');if(papel==='Companheiro Revisado'&&!F.classes(c).some(e=>e.classe==='Patrulheiro'&&e.subclasse==='Conclave da Besta'&&e.nivel>=3))throw Error('Essa origem exige o Conclave da Besta nível 3.');const e={...JSON.parse(JSON.stringify(cr)),papel,pvAtual:cr.pv};if(papel==='Companheiro Revisado'){const lv=F.nivelClasse(c,'Patrulheiro');e.pv=Math.max(cr.pv,cr.pv+(lv-3)*(Math.floor(8/2)+1));e.pvAtual=e.pv;e.descricao+='\nCompanheiro Revisado: usa seu bônus de proficiência '+R.bonusProficiencia(F.nivelTotal(c))+' no lugar do próprio; adiciona à CA e dano, duas perícias à escolha e proficiência em todas as salvaguardas. Recebe um Dado de Vida por nível após o 3º e melhorias nos níveis do patrulheiro. Revise os atributos ao evoluir.';}detalhesFicha.criaturas.push(e);fecharDialogo();aplicar();})));}};n.append(campo('Papel','forja-criatura-papel',papel,v=>{papel=v;atual();},{opcoes:['Familiar','Forma Selvagem','Companheiro Revisado','Aliado']}),el('p',{class:'forja-nota'},'Forma Selvagem: as criaturas da lista devem ter sido vistas; limites de voo/natação e ND são filtrados. Substituir a forma não altera atributos ou PV da ficha original.'),lista);atual();abrirDialogo('Criaturas do apêndice',n);}
function editarCriatura(indice){const c=indice===undefined?{id:novoId('criatura'),nome:'',papel:'Aliado',tipo:'Besta',nd:0,pv:1,pvAtual:1,ca:10,deslocamento:'9 m',atributos:{},ataques:[],descricao:'',autorizada:true}:{...detalhesFicha.criaturas[indice]};abrirDialogo('Criatura autorizada pelo Mestre',el('div',{},campo('Nome','forja-cr-nome',c.nome,v=>c.nome=v,{maxlength:100}),campo('Papel','forja-cr-papel',c.papel,v=>c.papel=v,{opcoes:['Familiar','Forma Selvagem','Companheiro Revisado','Aliado']}),campo('Tipo','forja-cr-tipo',c.tipo||'Besta',v=>c.tipo=v,{maxlength:80}),campo('Nível de desafio','forja-cr-nd',c.nd??0,v=>c.nd=Number(v),{tipo:'number',min:0,max:30,step:.125}),campo('Classe de Armadura','forja-cr-ca',c.ca||10,v=>c.ca=R.inteiro(v),{tipo:'number',min:1,max:40}),campo('PV máximos','forja-cr-max',c.pv,v=>c.pv=R.inteiro(v),{tipo:'number',min:1}),campo('Deslocamentos','forja-cr-deslocamento',c.deslocamento||'9 m',v=>c.deslocamento=v,{maxlength:120}),campo('Estatísticas, atributos, ataques e origem','forja-cr-desc',c.descricao,v=>c.descricao=v,{area:true,maxlength:30000}),botao('Salvar criatura',()=>{if(typeof ForjaCriaturas!=='undefined'){const validada=ForjaCriaturas.criarPersonalizada(c);Object.assign(c,validada,{papel:c.papel,pvAtual:Math.min(c.pv,c.pvAtual||c.pv),autorizada:true});}else if(!c.nome.trim()||c.pv<1)throw Error('Informe nome e PV.');c.pvAtual=Math.min(c.pv,c.pvAtual);if(indice===undefined)detalhesFicha.criaturas.push(c);else detalhesFicha.criaturas[indice]=c;fecharDialogo();aplicar();})) );}
function alternarPrepMagia(f,s,proprias){tentar(()=>{if(!s.preparada&&proprias.filter(x=>x.preparada&&ForjaMagias.find(m=>m.id===x.id)?.nivel>0).length>=f.conhecidas)throw Error('Limite de preparação alcançado.');s.preparada=!s.preparada;aplicar();});}
function removerSelecaoMagia(s){detalhesFicha.magias.selecoes=detalhesFicha.magias.selecoes.filter(x=>!(x.id===s.id&&x.fonte===s.fonte));aplicar();}
function devolverEspacoMagia(id){if((detalhesFicha.magias.gastos[id]||0)>0){detalhesFicha.magias.gastos[id]--;ForjaHistorico?.registrar?.(detalhesFicha,{tipo:'espaco_devolucao',resumo:'Devolveu espaço '+id,reversivel:false});aplicar();salvarEstado();}}
function renderMagias(root,criacao){
 ForjaMagiasUX.renderPagina(root,criacao,{contexto,equipamento:equipamentoAtivo,devolverEspaco:devolverEspacoMagia,encerrarConcentracao:()=>{detalhesFicha.magias.concentracao=null;ForjaHistorico?.registrar?.(detalhesFicha,{tipo:'concentracao',resumo:'Concentração encerrada',reversivel:false});aplicar();salvarEstado();},abrirCatalogo:catalogoMagias,alternarPreparacao:alternarPrepMagia,removerSelecao:removerSelecaoMagia,conjurar});
 if(!criacao&&detalhesFicha.magias.historico.length)root.append(detalhes('Últimos lançamentos',...detalhesFicha.magias.historico.map(x=>el('p',{},(ForjaMagias.find(m=>m.id===x.id)?.nome||x.id)+' • '+x.fonte+' • '+x.reserva))));
}
function catalogoMagias(fonte){
 const {titulo,conteudo}=ForjaMagiasUX.criarCatalogo({fonte,api:{contexto,adicionar:(f,id)=>tentar(()=>adicionarMagia(f,id))}});
 abrirDialogo(titulo,conteudo,'catalogo-magias');
}
function adicionarMagia(fonte,id){const {f,m}=F.validarEscolhaMagia(contexto(),bancoDnD,ForjaMagias,fonte,id),s=detalhesFicha.magias.selecoes.filter(x=>x.fonte===fonte);if(s.some(x=>x.id===id))throw Error('Essa magia já está registrada nessa fonte.');const truques=s.filter(x=>ForjaMagias.find(m=>m.id===x.id)?.nivel===0).length;if(m.nivel===0&&f.modo!=='segredos'&&truques>=f.truques)throw Error('Limite de truques alcançado.');if(m.nivel>0&&['conhecidas','terco','iniciado','ritual','arcano'].includes(f.modo)&&s.length-truques>=f.conhecidas)throw Error('Limite de magias conhecidas alcançado.');if(f.modo==='segredos'&&s.length>=2)throw Error('Escolha duas magias de Segredos Mágicos.');if(f.modo==='iniciado'&&m.nivel>1)throw Error('Iniciado em Magia concede uma magia de 1º círculo.');if(f.modo==='terco'&&m.nivel>0){const escolas=f.nome==='Cavaleiro Arcano'?['abjuração','evocação']:['encantamento','ilusão'];const livres=1+[8,14,20].filter(l=>l<=f.nivel).length;if(!escolas.includes(m.escola)&&s.filter(x=>{const a=ForjaMagias.find(m=>m.id===x.id);return a?.nivel>0&&!escolas.includes(a.escola);}).length>=livres)throw Error('As demais magias devem pertencer às escolas '+escolas.join(' / ')+'.');}
 const maxPreparadas=f.conhecidas,preparadas=s.filter(x=>x.preparada&&ForjaMagias.find(m=>m.id===x.id)?.nivel>0).length,autoPrep=m.nivel===0||!['grimorio','preparadas'].includes(f.modo)||preparadas<maxPreparadas;detalhesFicha.magias.selecoes.push({id,fonte,preparada:autoPrep,nivelEscolha:F.nivelTotal(contexto())});aplicar();notificacao(['grimorio','preparadas'].includes(f.modo)&&m.nivel>0?(autoPrep?m.nome+' registrada e preparada automaticamente — revise na lista se quiser trocar.':m.nome+' adicionada ao grimório (não preparada — limite de '+maxPreparadas+' preparadas atingido).'):m.nome+' registrada.');
}
function confirmarConjurarMagia(selecao,m,st){tentar(()=>{const c=contexto(),e=equipamentoAtivo(),magiasGastosAntes={...detalhesFicha.magias.gastos},gastosAntes={...detalhesFicha.gastos},concAntes=detalhesFicha.magias.concentracao,turnoAntes={...detalhesFicha.magias.turno},sessaoTurnoAntes={...detalhesFicha.sessao.turno},protecaoAntes=detalhesFicha.sessao.protecaoArcana||0;const semProficiencia=R.classeArmadura(c,bancoDnD,e.armadura,e.escudo).semProficiencia.length>0;detalhesFicha=F.lancar(c,bancoDnD,ForjaMagias,selecao,st.reserva,{ritual:st.ritual,materialConfirmado:st.materialConfirmado,trocarConcentracao:st.trocarConcentracao,semProficiencia});const lancamentoData=detalhesFicha.magias.historico[0]?.data||null;ForjaHistorico?.registrar?.(detalhesFicha,{tipo:'magia',resumo:'Conjurou '+m.nome+(st.ritual?' (ritual)':''),reversivel:true,payload:{magiasGastosAntes,gastosAntes,concAntes,turnoAntes,sessaoTurnoAntes,protecaoAntes,lancamentoData}});fecharDialogo();aplicar();salvarEstado();mostrarToast(m.nome+' conjurada'+(st.ritual?' como ritual.':'.'),'sucesso');});}
function conjurar(selecao){const n=ForjaMagiasUX.criarDialogoConjurar({selecao,api:{contexto,equipamento:equipamentoAtivo,confirmar:(m,st)=>confirmarConjurarMagia(selecao,m,st)}});abrirDialogo('Lançamento de magia',n);}
let escolhasTemporarias={};
function configuracaoTalento(nome,valor,alterar){const t=talentos[nome];if(!t)return el('p',{},'Talento não cadastrado.');const id=t.id,n=el('div',{},el('p',{class:'forja-texto'},t.beneficios));const escolher=(key,titulo,max,opcoes)=>n.append(grupoEscolha('forja-talento-'+key,titulo,max,opcoes,valor[key]||[],nova=>{valor[key]=nova;alterar(valor);}));
 const bonus=BONUS_ATRIBUTOS_TALENTOS[nome];if(bonus)n.append(campo('Atributo que recebe +1','forja-talento-bonus',valor.atributo||bonus[0],v=>{valor.atributo=v;alterar(valor);},{opcoes:bonus}));
 if(bonus&&!valor.atributo)valor.atributo=bonus[0];
 if(id==='skilled')escolher('mistas','Três perícias / ferramentas',3,[...Object.keys(bancoDnD.pericias).map(x=>'pericia: '+x),...O.ferramentas.map(x=>'ferramenta: '+x)]);
 if(id==='weapon-master')escolher('armas','Quatro armas',4,listarArmasBanco(false).map(x=>x.nome));
 if(id==='linguist')escolher('idiomas','Três idiomas',3,['Anão','Élfico','Gigante','Gnômico','Goblin','Halfling','Orc','Abissal','Celestial','Dracônico','Infernal','Primordial','Silvestre','Subcomum']);
 if(id==='elemental-adept')escolher('elemento','Elemento',1,['ácido','elétrico','fogo','frio','trovão']);
 if(id==='martial-adept')escolher('manobras','Duas manobras',2,O.manobras);
 if(['magic-initiate','ritual-caster','spell-sniper'].includes(id))n.append(campo('Lista / atributo de conjuração','forja-talento-classe',valor.classe||'',v=>{valor.classe=v;alterar(valor);},{opcoes:[['','Escolha uma classe'],...['Bardo','Bruxo','Clérigo','Druida','Feiticeiro','Mago']]}),el('p',{class:'forja-nota'},'Depois de salvar, selecione as magias na página de Conjuração.'));
 return n;
}
function normalizarEscolhasTalento(valor){const v=JSON.parse(JSON.stringify(valor));if(v.mistas){v.pericias=v.mistas.filter(x=>x.startsWith('pericia: ')).map(x=>x.slice(9));v.ferramentas=v.mistas.filter(x=>x.startsWith('ferramenta: ')).map(x=>x.slice(12));}return v;}
function validarTalento(nome,escolhas={},atual=null){const t=talentos[nome]||Object.values(talentos).find(x=>x.id===atual?.talentoId);if(!t)return [];const erros=F.requisitoTalento(contexto(),bancoDnD,t);const obrigatorio={skilled:['mistas',3],'weapon-master':['armas',4],linguist:['idiomas',3],'elemental-adept':['elemento',1],'martial-adept':['manobras',2]};const a=obrigatorio[t.id];if(a&&(!Array.isArray(escolhas[a[0]])||escolhas[a[0]].length!==a[1]||new Set(escolhas[a[0]]).size!==a[1]))erros.push('Complete as '+a[1]+' escolhas do talento.');if(['magic-initiate','ritual-caster','spell-sniper'].includes(t.id)&&!escolhas.classe)erros.push('Escolha uma lista de magias.');if(t.id==='elemental-adept'&&tracosPersonagem.some(x=>x!==atual&&x.talentoId===t.id&&x.escolhas?.elemento?.[0]===escolhas.elemento?.[0]))erros.push('Esse elemento já foi escolhido em Adepto Elemental.');return erros;}
function editarTalento(traco){const valor=JSON.parse(JSON.stringify(traco.escolhas||{}));const n=configuracaoTalento(traco.nome,valor,v=>Object.assign(valor,v));n.append(botao('Salvar escolhas do talento',()=>{const e=validarTalento(traco.nome,valor,traco);if(e.length)throw Error(e.join(' '));if(BONUS_ATRIBUTOS_TALENTOS[traco.nome]){const sigla=valor.atributo;const antes=R.atributos({...contexto(),tracos:tracosPersonagem.filter(x=>x!==traco)},bancoDnD).valores[sigla];if(antes>=20)throw Error('O bônus não pode aumentar o atributo acima de 20.');traco.bonusAtributo={sigla,quantidade:1};}traco.escolhas=normalizarEscolhasTalento(valor);fecharDialogo();aplicar();}));abrirDialogo('Escolhas de '+traco.nome,n);}
function prepararTalento(nome){escolhasTemporarias={};let botaoExtra=$('forja-configurar-talento');if(botaoExtra)botaoExtra.remove();botaoExtra=botao('Configurar escolhas do talento',()=>{const valor=escolhasTemporarias,n=configuracaoTalento(nome,valor,v=>Object.assign(valor,v));n.append(botao('Guardar escolhas',()=>{escolhasTemporarias=normalizarEscolhasTalento(valor);fecharDialogo();}));abrirDialogo('Escolhas de '+nome,n);},{id:'forja-configurar-talento'});$('resumo-talento-selecionado').append(botaoExtra);}
function obterEscolhasTalento(nome){const valor=normalizarEscolhasTalento(escolhasTemporarias),erros=validarTalento(nome,valor);if(erros.length)throw Error(erros.join(' '));return valor;}
function podeRepetirTalento(nome){const id=talentos[nome]?.id;return id==='elemental-adept'||!tracosPersonagem.some(x=>x.tipo==='talento'&&R.talentoId(x)===id);}
function exportar(){ForjaEstado.validar(capturarEstado());baixar('forja-'+ForjaCatalogo.id(contexto().nome||'rascunho')+'.json',{formato:'forja-ficha',schemaVersion:3,ficha:capturarEstado()});}
function baixar(nome,dados){const blob=new Blob([JSON.stringify(dados,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=el('a',{href:url,download:nome});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function importar(){
 const arq=el('input',{type:'file',accept:'.json,application/json',class:'forja-arquivo-input','aria-label':'Arquivo JSON da ficha ou coleção'}),estado=el('p',{class:'forja-importacao-estado',role:'status'}),erro=el('p',{class:'forja-erro-inline',role:'alert',hidden:true});
 const escolher=botao('Selecionar arquivo JSON',()=>arq.click(),{class:'forja-acao-principal'});
 arq.addEventListener('change',async()=>{const f=arq.files[0];if(!f)return;erro.hidden=true;escolher.disabled=true;estado.textContent='Lendo '+f.name+'…';try{if(f.size>20000000)throw Error('Limite de 20 MB por arquivo.');const texto=await f.text();if(!arq.isConnected||!$('forja-dialogo').open)return;ForjaColecao.importar(window.localStorage,texto,bancoDnD,ForjaMagias);fecharDialogo();colecao();mostrarToast('Importação validada. Abra a ficha importada na coleção.','sucesso');}catch(e){erro.hidden=false;erro.textContent='Não foi possível importar. '+(e instanceof SyntaxError?'O arquivo não contém um JSON válido. Selecione um arquivo exportado pela Forja.':e.message);estado.textContent=f.name;mostrarToast('Importação recusada: '+e.message);}finally{escolher.disabled=false;arq.value='';}});
 abrirDialogo('Importar personagens',el('div',{class:'forja-transferencia'},el('p',{class:'forja-dialogo-descricao'},'Traga uma ficha ou uma coleção exportada pela Forja.'),el('div',{class:'forja-arquivo-area'},icone('enviar'),el('strong',{},'Escolha seu arquivo'),el('span',{},'Formato JSON · até 20 MB'),escolher,arq),estado,erro,el('p',{class:'forja-nota'},'Fichas que já estão na coleção entram como cópias. Seus personagens atuais são preservados.')),'importar');
}
function salvarColecao(){if(salvamentoBloqueado)throw Error('Resolva o aviso de salvamento antes de trocar de personagem.');ForjaColecao.guardar(window.localStorage,capturarEstado());}
function rolarTopo(){if(!/jsdom/i.test(navigator.userAgent||'')&&typeof window.scrollTo==='function'){window.scrollTo({top:0,behavior:'instant'});return;}document.documentElement.scrollTop=0;if(document.body)document.body.scrollTop=0;}
function registrarAberturaFicha(estado){const copia=JSON.parse(JSON.stringify(estado));copia.detalhes.escolhas??={};copia.detalhes.escolhas.ultimoAcesso=new Date().toISOString();ForjaEstado.salvar(window.localStorage,copia);try{if(typeof ForjaColecao!=='undefined'&&window.localStorage.getItem(ForjaColecao.CHAVE)){const col=ForjaColecao.ler(window.localStorage);if(col.personagens.some(p=>p.detalhes?.id===copia.detalhes?.id))ForjaColecao.guardar(window.localStorage,copia);}}catch(_){/* preserva estado ativo */}return copia;}
function abrirFicha(estado){ForjaEstado.validar(estado);const copia=registrarAberturaFicha(estado);wizardRenderizado=false;abasSujas.clear();exibindoHub=false;ForjaTransicoes.limpar?.();document.body.classList.remove('modo-hub');$('forja-hub').hidden=true;$('forja-barra').hidden=false;$('criacao-rapida').hidden=Boolean(copia.fichaGerada);$('ficha-completa').hidden=false;$('criacao-rapida').style.display=copia.fichaGerada?'none':'block';$('ficha-completa').style.display=copia.fichaGerada?'block':'none';restaurarEstado();if(!copia.fichaGerada){$('criacao-rapida').hidden=false;$('criacao-rapida').style.display='block';const etapaSalva=Math.min(9,Math.max(1,Number(copia.detalhes?.escolhas?.etapaAtual)||1));mostrarEtapa(etapaSalva);}else sincronizarRotaHash('#/personagem/'+encodeURIComponent(copia.detalhes.id)+'/ficha');atualizarAcoesBarra();renderizar();rolarTopo();}
function estadoNovoPersonagem(){const e=capturarEstado();Object.assign(e,{nome:'',raca:'',subraca:'',classe:'',subclasse:'',alinhamento:'',antecedente:'',nivel:1,atributos:Object.fromEntries(Object.keys(R.ATRIBUTOS).map(x=>[x,10])),tracos:[],ataques:[],inventario:[],proficienciasAdicionais:[],progressosResolvidos:[],periciasClasse:[],periciasManuais:{},especializacoes:[],percepcaoSituacao:'normal',detalhes:F.novo(),recursos:{pvAtual:null,pvTemporarios:0},equipamento:{armadura:null,escudo:null},tracosAutomaticosExpandidos:[],fichaGerada:false});return e;}
function criarPersonagem(){const estado=estadoNovoPersonagem();estado.detalhes.escolhas.criacaoNova=true;abrirFicha(estado);}
function exportarFichaDoHub(p){ForjaEstado.validar(p);baixar('forja-'+ForjaCatalogo.id(p.nome||'rascunho')+'.json',{formato:'forja-ficha',schemaVersion:3,ficha:p});mostrarToast('Ficha exportada.','sucesso');}
function duplicarPersonagem(p){const copia=JSON.parse(JSON.stringify(p));copia.detalhes.id=F.novo().id;copia.detalhes.escolhas??={};copia.detalhes.escolhas.ultimoAcesso=new Date().toISOString();copia.nome=(p.nome||'Rascunho')+' (cópia)';ForjaColecao.guardar(window.localStorage,copia);renderizarHub();mostrarToast('Personagem duplicado.','sucesso');}
function renomearPersonagem(p){let nome=p.nome||'';abrirDialogo('Renomear personagem',el('div',{class:'forja-confirmacao'},campo('Novo nome','forja-renomear',nome,v=>nome=v,{maxlength:60}),acoesDialogo(botao('Salvar nome',()=>{if(!nome.trim())throw Error('Informe um nome para o personagem.');p.nome=nome.trim();ForjaColecao.guardar(window.localStorage,p);if(p.detalhes.id===detalhesFicha.id){$('nome-personagem').value=p.nome;recalcularFicha();salvarEstado();}fecharDialogo();renderizarHub();mostrarToast('Nome do personagem atualizado.','sucesso');},{class:'forja-acao-principal'}))),'renomear');}
function moverParaLixeira(p){ForjaColecao.excluir(window.localStorage,p.detalhes.id);renderizarHub();mostrarToast('Personagem movido para a lixeira.','sucesso');}
function renderizarHub(){
 const c=ForjaColecao.ler(window.localStorage),hub=limpar('forja-hub');
 ForjaHub.renderizar(hub,c,{novo:criarPersonagem,importar,backup:confirmarBackup,abrirLixeira,iconeLixeira:()=>icone('lixeira'),abrir:abrirFicha,duplicar:duplicarPersonagem,renomear:renomearPersonagem,exportarFicha:exportarFichaDoHub,lixeira:moverParaLixeira,reRender:renderizarHub});
}
function temProgressoRascunho(estado){if(!estado||estado.fichaGerada)return false;if(estado.nome||estado.raca||estado.classe||estado.antecedente||estado.alinhamento)return true;try{const c=ForjaColecao.ler(window.localStorage);return c.personagens.some(p=>p.detalhes?.id===estado.detalhes?.id);}catch(_){return false;}}
function mostrarHub(){ForjaPersistencia?.flush?.();if(!exibindoHub&&($('ficha-completa').style.display==='block'||temProgressoRascunho(capturarEstado())))salvarColecao();exibindoHub=true;ForjaTransicoes.limpar?.();document.body.classList.add('modo-hub');$('forja-hub').hidden=false;$('forja-barra').hidden=true;$('criacao-rapida').hidden=true;$('ficha-completa').hidden=true;sincronizarRotaHash('#/herois');renderizarHub();rolarTopo();}
function localizarPorId(id){
 try{
  const col=ForjaColecao.ler(window.localStorage);
  const achado=col.personagens.find(p=>p.detalhes?.id===id);
  if(achado)return achado;
 }catch(_){/* usa ficha ativa */}
 const ativo=capturarEstado();
 return ativo.detalhes?.id===id?ativo:null;
}
function aplicarRotaDaUrl(){
 const hash=window.location.hash||'';
 if(!hash||hash==='#/'){return false;}
 if(hash==='#/herois'){mostrarHub();return true;}
 const mFicha=hash.match(/^#\/personagem\/([^/]+)\/ficha$/);
 if(mFicha){
  const p=localizarPorId(decodeURIComponent(mFicha[1]));
  if(p){abrirFicha(p);return true;}
  mostrarHub();return true;
 }
 const mEtapa=hash.match(/^#\/(?:personagem\/([^/]+)\/)?criacao\/etapa-([1-9])$/);
 if(mEtapa){
  const n=Number(mEtapa[2]);
  if(mEtapa[1]){const p=localizarPorId(decodeURIComponent(mEtapa[1]));if(p){abrirFicha({...p,fichaGerada:false});mostrarEtapa(n);return true;}}
  editar(n);return true;
 }
 return false;
}
function abrirHubInicial(){if(window.sessionStorage.getItem('forjaPersonagens.abrirDireto')){window.sessionStorage.removeItem('forjaPersonagens.abrirDireto');return;}if(salvamentoBloqueado)return;if(aplicarRotaDaUrl())return;try{let c=ForjaColecao.ler(window.localStorage);if($('ficha-completa').style.display==='block'&&!c.personagens.some(p=>p.detalhes.id===detalhesFicha.id)){salvarColecao();c=ForjaColecao.ler(window.localStorage);}if(c.personagens.length)mostrarHub();}catch(_){/* mantém alerta/recuperação visível */}}
function colecao(){mostrarHub();}
function imprimir(){
 ForjaEvolucaoUX.abrirDialogoImpressao({
  tentar,abrirDialogo,fecharDialogo,
  dados:()=>({c:contexto(),d:detalhesFicha,rec:recursosPersonagem,inv:inventarioPersonagem,eq:equipamentoPersonagem,ataques:ataquesPersonagem,tracos:tracosPersonagem,calcAtaque:calcularDadosAtaque,fmtBonus:formatarBonus,camposHistoria,getVal:id=>$(id)?.textContent||''}),
 });
}
function capturarSnapshotVida(){return ForjaHistorico?.capturarVida?ForjaHistorico.capturarVida(detalhesFicha,recursosPersonagem):{pvAntes:recursosPersonagem.pvAtual,tempAntes:recursosPersonagem.pvTemporarios,morteAntes:{...detalhesFicha.sessao.morte}};}
function confirmarPV(chave,tipo,valor){const concentracao=chave==='pvAtual'&&tipo==='dano'&&detalhesFicha.magias.concentracao,antes=capturarSnapshotVida();if(chave==='pvTemporarios')recursosPersonagem={...recursosPersonagem,pvTemporarios:valor};else if(tipo==='valor')recursosPersonagem={...recursosPersonagem,pvAtual:valor};else if(tipo==='dano'){aoSofrerDano(Math.abs(valor),recursosPersonagem);recursosPersonagem=R.aplicarDano(recursosPersonagem,Math.abs(valor));}else{if(detalhesFicha.sessao.morte.morto)throw Error('Cura comum não revive um personagem morto.');recursosPersonagem=registrarCura(valor,recursosPersonagem);}ForjaHistorico?.registrarPV?.(detalhesFicha,{chave,tipo,valor,antes});aposPV();atualizarDisplayPV();salvarEstado();if(!concentracao)mostrarToast(chave==='pvTemporarios'?'PV temporários atualizados.':'Pontos de vida atualizados.','sucesso');}
function contextoNivel(){const c=contexto(),n=R.nivel($('novo-nivel-personagem').value);return {...c,nivel:n,detalhes:{...detalhesFicha,niveis:detalhesFicha.opcoes.multiclasse?detalhesFicha.niveis:[]}};}
function prepararPVNivel(){
 ganhosPVNivel??={...detalhesFicha.ganhosPV};
 const foco=document.activeElement?.id;
 let root=$('forja-pv-nivel');
 if(!root){root=el('div',{id:'forja-pv-nivel'});document.querySelector('#modal-nivel .acoes-modal-traco').before(root);}
 let prev=$('forja-previa-evolucao');
 if(!prev){prev=el('div',{id:'forja-previa-evolucao'});root.before(prev);}
 root.replaceChildren();
 const novo=contextoNivel();
 criacao.renderPV(root,novo,F.nivelTotal(contexto()),{ganhos:ganhosPVNivel,atualizar:prepararPVNivel});
 ForjaEvolucaoUX?.renderPreviaNivel?.(prev,{ctxAtual:contexto(),ctxNovo:{...novo,detalhes:{...detalhesFicha,ganhosPV:ganhosPVNivel}},subclasseVal:$('nova-subclasse-personagem')?.value||'',validarPV:validarPVNivel()});
 ForjaSeletores.atualizar();
 if(foco?.startsWith('forja-pv-nivel-'))$(foco)?.focus();
}
function validarPVNivel(){return criacao.validarPV(contextoNivel(),F.nivelTotal(contexto()),ganhosPVNivel||detalhesFicha.ganhosPV);}
function confirmarPVNivel(){if(ganhosPVNivel)detalhesFicha.ganhosPV={...ganhosPVNivel};ganhosPVNivel=null;}
function cancelarPVNivel(){ganhosPVNivel=null;}
function renderRevisao(n,c){const attrs=R.atributos(c,bancoDnD),temMagias=temMagiasNaCriacao(c),origem=(c.subraca||c.raca||'Raça não definida')+' · '+(c.classe?(c.classe+' '+F.nivelTotal(c)):'Classe não definida')+' · '+(c.antecedente||'Antecedente não definido'),po=R.formatarNumero(F.dinheiroEmCobre(detalhesFicha.moedas)/100,1),qtdMag=detalhesFicha.magias.selecoes.length,qtdFontes=F.fontesConjuracao(c,bancoDnD).length;n.append(el('div',{class:'forja-revisao-identidade'},el('h3',{},c.nome||'Seu personagem'),el('p',{},origem)),el('div',{class:'forja-revisao-grid'},el('section',{},el('h4',{},'Atributos finais'),el('div',{class:'forja-revisao-atributos'},Object.entries(attrs.valores).map(([s,v])=>el('span',{},el('small',{},s.toUpperCase()),el('strong',{},v+' ('+formatarBonus(attrs.modificadores[s])+')'))))),el('section',{},el('h4',{},'Pontos de vida'),el('p',{},el('strong',{},String(F.pvMaximos(c,bancoDnD))+' PV máximos')),botao('Rever ganhos de PV',()=>editar(6))),el('section',{},el('h4',{},'Equipamento'),el('p',{},inventarioPersonagem.length+' itens · '+po+' PO'),botao('Rever equipamento',()=>editar(7))),el('section',{},el('h4',{},'Conjuração'),temMagias?el('div',{},el('p',{},qtdMag+(qtdMag===1?' magia registrada · ':' magias registradas · ')+qtdFontes+(qtdFontes===1?' fonte':' fontes')),botao('Rever magias',()=>editar(8))):el('p',{class:'forja-nota'},'Não se aplica a esta classe neste nível.'))));}
function confirmarBackup(){const c=ForjaColecao.ler(window.localStorage);abrirDialogo('Exportar coleção (Backup completo)',el('div',{class:'forja-confirmacao'},el('p',{class:'forja-dialogo-descricao'},'Exporte todas as suas fichas e a lixeira em um único arquivo JSON. Para exportar apenas uma ficha, use o menu Ações do card ou a barra da ficha.'),el('div',{class:'forja-backup-resumo'},icone('arquivo'),el('div',{},el('strong',{},'forja-colecao.json'),el('span',{},c.personagens.length+' personagens · '+c.lixeira.length+' na lixeira'),el('small',{},'Inclui inventário, história e imagens.'))),el('p',{class:'forja-nota'},ForjaPersistencia?.avisoLocal||'Você poderá importar os personagens desse arquivo em outro navegador.'),acoesDialogo(botao([icone('baixar'),'Baixar backup da coleção'],()=>{baixar('forja-colecao.json',{formato:'forja-colecao',schemaVersion:1,personagens:c.personagens,lixeira:c.lixeira});fecharDialogo();mostrarToast('Backup da coleção preparado para download.','sucesso');},{class:'forja-acao-principal'}))),'backup');}
function confirmarExclusaoPermanente(p){
 const nome=p.nome||'Rascunho';
 abrirDialogo('Apagar permanentemente?',el('div',{class:'forja-confirmacao'},
  el('p',{class:'forja-dialogo-descricao'},'Tem certeza que deseja apagar permanentemente "'+nome+'"? Esta ação não pode ser desfeita.'),
  el('div',{class:'forja-dialogo-acoes'},
   botao('Voltar à lixeira',abrirLixeira),
   botao([icone('lixeira'),'Apagar permanentemente'],()=>{ForjaColecao.excluirPermanentemente(window.localStorage,p.detalhes.id);renderizarHub();abrirLixeira();mostrarToast('Personagem apagado permanentemente.','sucesso');},{class:'btn-secundario forja-btn-perigo','aria-label':'Confirmar exclusão permanente de '+nome})
  )
 ),'confirmacao');
}
function confirmarEsvaziarLixeira(){
 const c=ForjaColecao.ler(window.localStorage);
 abrirDialogo('Esvaziar lixeira?',el('div',{class:'forja-confirmacao'},
  el('p',{class:'forja-dialogo-descricao'},'Tem certeza que deseja apagar permanentemente todos os '+c.lixeira.length+' personagens da lixeira? Esta ação não pode ser desfeita.'),
  el('div',{class:'forja-dialogo-acoes'},
   botao('Voltar à lixeira',abrirLixeira),
   botao([icone('lixeira'),'Esvaziar lixeira'],()=>{ForjaColecao.esvaziarLixeira(window.localStorage);renderizarHub();abrirLixeira();mostrarToast('Lixeira esvaziada permanentemente.','sucesso');},{class:'btn-secundario forja-btn-perigo'})
  )
 ),'confirmacao');
}
function abrirLixeira(){
 const c=ForjaColecao.ler(window.localStorage),n=el('div',{class:'forja-lixeira-lista'});
 if(!c.lixeira.length)n.append(el('div',{class:'forja-estado-vazio'},icone('lixeira'),el('h3',{},'Nenhum personagem na lixeira'),el('p',{},'Personagens removidos aparecem aqui e podem voltar para sua coleção ou ser apagados definitivamente.')));
 else n.append(el('div',{class:'forja-lixeira-cabecalho'},el('p',{class:'forja-dialogo-descricao'},'Restaure um personagem para sua coleção ou apague permanentemente.'),botao([icone('lixeira'),'Esvaziar lixeira'],confirmarEsvaziarLixeira,{class:'btn-secundario forja-btn-perigo'})));
 for(const p of c.lixeira){
  const nome=p.nome||'Rascunho';
  n.append(el('article',{class:'forja-lixeira-item'},
   el('div',{},el('strong',{},nome),el('small',{},(p.classe||'Classe pendente')+' · nível '+p.nivel)),
   el('div',{class:'forja-lixeira-item-acoes'},
    botao([icone('restaurar'),'Restaurar'],()=>{ForjaColecao.restaurar(window.localStorage,p.detalhes.id);renderizarHub();abrirLixeira();mostrarToast('Personagem restaurado.','sucesso');},{'aria-label':'Restaurar '+nome}),
    botao([icone('lixeira'),'Apagar permanentemente'],()=>confirmarExclusaoPermanente(p),{class:'btn-secundario forja-btn-perigo','aria-label':'Apagar permanentemente '+nome})
   )
  ));
 }
 abrirDialogo('Lixeira de personagens',n,'lixeira');
}
return {iniciar,editar,abrirInventario,catalogo,prepararPVNivel,validarPVNivel,confirmarPVNivel,cancelarPVNivel,renderizar,aoMudarAba,pendencias,etapasComPendencia,validarAtributos,prepararTalento,obterEscolhasTalento,podeRepetirTalento,aoSofrerDano,registrarCura,aposPV,adicionarItem,contexto,abrirHubInicial,mostrarHub,irParteOrigem,avancarParteOrigem,voltarParteOrigem,abrirAjuda:abrirDialogo,fecharAjuda:fecharDialogo,ajusteRapidoPV,temMagiasNaCriacao,atualizarAcoesBarra,sincronizarRotaHash};
})();
