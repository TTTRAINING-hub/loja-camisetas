'use strict';
/* Estúdio de Criação de Camiseta da MYS Estampa (Make Your Self) —
   o cliente monta a peça na própria loja, do jeito mais simples possível:
   conversando com a IA de criação em português (manda a imagem no chat e diz
   onde ela fica) ou pelos controles manuais (arrastar, redimensionar, girar).
   A camiseta gira frente/costas no palco. Sem custo de API: a "IA" é um motor
   de regras em português que roda no navegador do cliente (interpretarComando,
   função pura e testável em Node). O mockup é ilustrativo; a arte final é
   conferida e aprovada no WhatsApp antes da produção. */

const GOLAS = [
  { id: 'careca', nome: 'Gola careca (redonda)', desc: 'A clássica, serve para quase tudo.' },
  { id: 'v', nome: 'Gola V', desc: 'Decote em V, visual mais leve e moderno.' },
  { id: 'polo', nome: 'Gola polo', desc: 'Colarinho com botões, cara de uniforme de empresa.' },
];

const TECNICAS = [
  { id: 'silk', nome: 'Estampada (silk)', desc: 'Tinta aplicada na peça. Ótima para frase, logo e desenho de cores chapadas, principalmente em algodão e malha PV.' },
  { id: 'sublimada', nome: 'Sublimada', desc: 'A arte entra na fibra do tecido: cor viva, foto e degradê sem rachar. Funciona em poliéster, malha PV e Dry Fit, de preferência em peça clara.' },
  { id: 'dtf', nome: 'DTF', desc: 'Impressão digital transferida para a peça. Aceita qualquer tecido e cor, logo detalhado e foto, com acabamento limpo.' },
];

/* Posições prontas no desenho da peça (viewBox 600x640, centro x=300).
   "Peito esquerdo" é o lado esquerdo de quem veste (à direita de quem olha),
   onde a logo de empresa/time costuma ficar. */
const POSICOES = {
  'peito-esquerdo': { rotulo: 'Peito esquerdo', x: 388, y: 228, largura: 92 },
  'peito-direito': { rotulo: 'Peito direito', x: 212, y: 228, largura: 92 },
  'centro': { rotulo: 'Centro da frente', x: 300, y: 322, largura: 250 },
  'faixa': { rotulo: 'Faixa larga', x: 300, y: 300, largura: 330 },
  'frente-baixo': { rotulo: 'Parte de baixo da frente', x: 300, y: 448, largura: 220 },
  'manga-esquerda': { rotulo: 'Manga esquerda', x: 452, y: 196, largura: 72 },
  'manga-direita': { rotulo: 'Manga direita', x: 148, y: 196, largura: 72 },
  'costas-topo': { rotulo: 'Parte de cima das costas', x: 300, y: 222, largura: 230 },
  'costas-centro': { rotulo: 'Centro das costas', x: 300, y: 322, largura: 250 },
  'costas-baixo': { rotulo: 'Parte de baixo das costas', x: 300, y: 452, largura: 220 },
  'nome-costas': { rotulo: 'Nome nas costas', x: 300, y: 196, largura: 260 },
  'numero-costas': { rotulo: 'Número nas costas', x: 300, y: 345, largura: 170 },
};
function ladoDaPosicao(posicao) {
  return /costas/.test(posicao || '') ? 'costas' : 'frente';
}

const FONTES = [
  { id: 'impacto', nome: 'Impacto (time/frase forte)', familia: "'Arial Black', Impact, sans-serif" },
  { id: 'classica', nome: 'Clássica (serifa)', familia: "Georgia, 'Times New Roman', serif" },
  { id: 'moderna', nome: 'Moderna (limpa)', familia: "Verdana, Geneva, sans-serif" },
  { id: 'maquina', nome: 'Máquina de escrever', familia: "'Courier New', monospace" },
  { id: 'redonda', nome: 'Redonda (descontraída)', familia: "'Comic Sans MS', 'Chalkboard SE', sans-serif" },
];

function luminancia(hex) {
  const h = String(hex || '#ffffff').replace('#', '');
  const r = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function corContraste(hexPeca) { return luminancia(hexPeca) > 0.55 ? '#14213d' : '#ffffff'; }

const MODELOS_ALGODAO = ['algodao-301', 'algodao-penteado', 'algodao-pima', 'oversized'];
const MODELOS_POLIESTER = ['pv-lisa', 'pv-estampada', 'dry-basico', 'dry-dtf-pequeno', 'dry-estampa-maior', 'uv-regata', 'uv-personalizada', 'uv-manga-longa', 'uv-outro-fornecedor'];

/* Compatibilidade técnica x tecido/cor. Não bloqueia: avisa e sugere a troca,
   porque a confirmação final é feita pela MYS no WhatsApp. */
function tecnicaCompativel(tecnicaId, modeloId, corHex) {
  if (tecnicaId === 'sublimada' && MODELOS_ALGODAO.includes(modeloId)) {
    return { ok: false, aviso: 'Sublimação não pega em algodão. Para este tecido, use DTF ou estampada (silk) — ou troque o modelo para malha PV/Dry Fit.' };
  }
  if (tecnicaId === 'sublimada' && luminancia(corHex) < 0.35) {
    return { ok: false, aviso: 'Sublimação em peça escura fica apagada, porque a tinta é transparente. Em cor escura, DTF ou silk entregam cor de verdade.' };
  }
  if (tecnicaId === 'silk' && modeloId.startsWith('uv-')) {
    return { ok: false, aviso: 'Em tecido UV50+ a MYS costuma sublimar ou usar DTF para não perder a proteção. Confirme no WhatsApp.' };
  }
  return { ok: true, aviso: '' };
}

function variantePeca(modeloId) {
  if (modeloId === 'uv-regata') return 'regata';
  if (modeloId === 'uv-manga-longa') return 'manga-longa';
  if (modeloId === 'oversized') return 'oversized';
  return 'curta';
}

let seqItem = 0;
function novoItemArte({ nomeArquivo, posicao = 'centro', src = null, proporcao = 1 }) {
  const p = POSICOES[posicao] || POSICOES.centro;
  return { id: ++seqItem, tipo: 'arte', nomeArquivo: nomeArquivo || 'arte enviada', src, proporcao,
    x: p.x, y: p.y, largura: p.largura, rotacao: 0, posicao, placeholder: !src };
}
function novoItemTexto({ texto, fonte = 'impacto', cor = '#14213d', tamanho = 44, posicao = 'centro', negrito = true, contorno = false, x = null, y = null }) {
  const p = POSICOES[posicao] || POSICOES.centro;
  return { id: ++seqItem, tipo: 'texto', texto: String(texto || 'Seu texto'), fonte, cor, tamanho,
    x: x === null ? p.x : x, y: y === null ? p.y : y, rotacao: 0, negrito, contorno, posicao };
}

/* Assistente de montagem antigo (por ocasião): mantido como caminho alternativo.
   A partir das instruções do cliente monta uma proposta completa e editável. */
function montarProposta({ ocasiao, corNome, corHex, texto, texto2, estilo, temLogo }) {
  const contraste = corContraste(corHex);
  const fonte = estilo === 'classico' ? 'classica' : estilo === 'minimalista' ? 'moderna' : 'impacto';
  const grande = estilo === 'chamativo' ? 1.25 : estilo === 'minimalista' ? 0.8 : 1;
  const t1 = (texto || '').trim();
  const t2 = (texto2 || '').trim();
  const base = { corNome, frente: [], costas: [], explicacao: '' };

  if (ocasiao === 'time') {
    base.modeloId = 'dry-estampa-maior'; base.gola = 'careca'; base.tecnica = 'sublimada';
    if (temLogo) base.frente.push(novoItemArte({ nomeArquivo: 'escudo/logo do time', posicao: 'peito-esquerdo' }));
    else if (t1) base.frente.push(novoItemTexto({ texto: t1, fonte, cor: contraste, tamanho: 30 * grande, posicao: 'peito-esquerdo' }));
    base.costas.push(novoItemTexto({ texto: t2 || 'NOME', fonte, cor: contraste, tamanho: 40 * grande, posicao: 'nome-costas' }));
    base.costas.push(novoItemTexto({ texto: '10', fonte, cor: contraste, tamanho: 150 * grande, posicao: 'numero-costas' }));
    base.explicacao = 'Para time, montei Dry Fit todo sublimado, com a arte na peça inteira — frente, costas e mangas (cor viva que não racha no jogo), escudo no peito e nome + número nas costas. Clique no nome e no número para trocar pelos de cada jogador.';
  } else if (ocasiao === 'empresa') {
    base.modeloId = 'piquet-polo'; base.gola = 'polo'; base.tecnica = 'dtf';
    if (temLogo) base.frente.push(novoItemArte({ nomeArquivo: 'logomarca da empresa', posicao: 'peito-esquerdo' }));
    else base.frente.push(novoItemTexto({ texto: t1 || 'SUA EMPRESA', fonte: 'moderna', cor: contraste, tamanho: 24 * grande, posicao: 'peito-esquerdo' }));
    if (t2 || t1) base.costas.push(novoItemTexto({ texto: t2 || t1, fonte: 'moderna', cor: contraste, tamanho: 34 * grande, posicao: 'costas-centro' }));
    base.explicacao = 'Para empresa, montei polo piquet com a logo no peito em DTF (detalhe limpo em qualquer cor) e o nome nas costas. Se preferir camiseta comum, troque o modelo para malha PV estampada.';
  } else if (ocasiao === 'evento') {
    base.modeloId = 'pv-estampada'; base.gola = 'careca'; base.tecnica = 'sublimada';
    if (temLogo) base.frente.push(novoItemArte({ nomeArquivo: 'arte do evento', posicao: 'centro' }));
    base.frente.push(novoItemTexto({ texto: t1 || 'NOSSO EVENTO', fonte, cor: contraste, tamanho: 46 * grande, posicao: 'centro', y: temLogo ? 478 : 322 }));
    if (t2) base.costas.push(novoItemTexto({ texto: t2, fonte, cor: contraste, tamanho: 36 * grande, posicao: 'costas-centro' }));
    base.explicacao = 'Para evento, montei malha PV estampada com sublimação: é o melhor custo-benefício do grupo, com a arte na frente e a data/frase nas costas.';
  } else if (ocasiao === 'homenagem') {
    base.modeloId = 'algodao-penteado'; base.gola = 'careca'; base.tecnica = 'dtf';
    if (temLogo) base.frente.push(novoItemArte({ nomeArquivo: 'foto da homenagem', posicao: 'centro' }));
    base.frente.push(novoItemTexto({ texto: t1 || 'Para sempre em nossos corações', fonte: 'classica', cor: contraste, tamanho: 30 * grande, posicao: 'centro', y: temLogo ? 482 : 322, negrito: false }));
    if (t2) base.costas.push(novoItemTexto({ texto: t2, fonte: 'classica', cor: contraste, tamanho: 30 * grande, posicao: 'costas-centro', negrito: false }));
    base.explicacao = 'Para homenagem, montei algodão penteado (toque macio, cara de peça especial) com a foto em DTF na frente e a frase logo abaixo. Envie a foto em boa qualidade no WhatsApp.';
  } else { /* frase */
    base.modeloId = 'algodao-301'; base.gola = 'careca'; base.tecnica = 'silk';
    if (temLogo) base.frente.push(novoItemArte({ nomeArquivo: 'arte enviada', posicao: 'centro' }));
    base.frente.push(novoItemTexto({ texto: t1 || 'SUA FRASE AQUI', fonte, cor: contraste, tamanho: 52 * grande, posicao: 'centro', y: temLogo ? 482 : 322 }));
    if (t2) base.costas.push(novoItemTexto({ texto: t2, fonte, cor: contraste, tamanho: 34 * grande, posicao: 'costas-centro' }));
    base.explicacao = 'Para frase, montei algodão fio 30.1 com estampa em silk: cor chapada, durável e o melhor preço para o grupo.';
  }
  return base;
}

function descreverItem(item) {
  const pos = (POSICOES[item.posicao] || {}).rotulo || 'posição personalizada';
  if (item.tipo === 'arte') return `arte "${item.nomeArquivo}" (${pos.toLowerCase()})`;
  return `texto "${item.texto.replace(/\n/g, ' / ')}" (${pos.toLowerCase()})`;
}
function descreverItens(itens) { return (itens || []).map(descreverItem); }

/* =====================================================================
   IA DE CRIAÇÃO POR CHAT — motor de regras em português, custo zero.
   interpretarComando(texto, opcoes) é FUNÇÃO PURA (não toca no DOM):
     opcoes = {
       cores: [{nome, hex}, ...]  // cores da loja; sem isso usa a lista
                                  // interna espelhada de app.js (CORES)
       ladoAtual: 'frente'|'costas',
       temArtePendente: bool,     // imagem enviada no chat aguardando lugar
       temArte: bool,             // já existe imagem colocada na camiseta
       temUltimo: bool,           // existe item para ajustar (maior, tira...)
     }
   Retorna { acoes: [...], resposta: '...', entendeu: bool }.
   Ações (a camada de UI aplica ao estado do estúdio):
     {tipo:'cor', corNome, hex}
     {tipo:'modelo', modeloId}   {tipo:'gola', gola}   {tipo:'tecnica', tecnica}
     {tipo:'lado', lado}         {tipo:'virar'}
     {tipo:'posicionar-arte', posicao, lado, tamanho, referencia}
         tamanho: 'pequena'|'media'|'grande'|'enorme'|null
         referencia: 'pendente' (a outra imagem guardada; sem pendente, reserva
                     lugar novo) | 'ultima' (essa aí, a última colocada) |
                     'arte' (pendente se houver, senão a última, senão reserva
                     um lugar "sua imagem aqui" e pede o envio)
     {tipo:'adicionar-texto', texto, posicao, lado, tamanho, corHex, papel}
         papel: 'nome'|'numero'|null (nome/número substituem o espaço reservado)
     {tipo:'ajustar', ajuste, graus?}
         ajuste: 'maior'|'menor'|'cima'|'baixo'|'esquerda'|'direita'|
                 'centralizar'|'remover'|'duplicar'|'girar'
     {tipo:'limpar'}  {tipo:'quantidade', quantidade}
     {tipo:'remover-fundo'}  {tipo:'adicionar-carrinho'}
     {tipo:'info', assunto:'preco'|'ajuda'}
   A resposta é em linguagem simples e acolhedora, sem termo técnico:
   confirma o que fez e sugere o próximo passo. Limite honesto: é regra,
   não entende frase fora do vocabulário conhecido — nesse caso pede de
   novo com exemplos, sem travar.
   ===================================================================== */

/* Espelho de CORES de app.js, para a função pura funcionar sozinha (Node).
   No navegador a UI passa Loja.CORES, então a loja manda. */
const CORES_PADRAO = [
  { nome: 'Branco', hex: '#ffffff' }, { nome: 'Preto', hex: '#1c1c1e' },
  { nome: 'Azul-marinho', hex: '#16294d' }, { nome: 'Azul royal', hex: '#2456c8' },
  { nome: 'Vermelho', hex: '#c0272d' }, { nome: 'Verde', hex: '#1e7d46' },
  { nome: 'Amarelo', hex: '#f2c230' }, { nome: 'Cinza mescla', hex: '#b9bec7' },
  { nome: 'Rosa', hex: '#e58bb1' }, { nome: 'Laranja', hex: '#e8701a' },
  { nome: 'Bordô', hex: '#6e1423' }, { nome: 'Roxo', hex: '#5b2a86' },
  { nome: 'Azul céu', hex: '#7db3e8' }, { nome: 'Bege', hex: '#d9c7a7' },
  { nome: 'Verde musgo', hex: '#5a6b3f' }, { nome: 'Marrom', hex: '#6b4226' },
  { nome: 'Grafite', hex: '#3a3f47' }, { nome: 'Turquesa', hex: '#17a2a2' },
];

/* Como o cliente fala a cor -> nome da cor na loja. Do mais específico
   para o mais genérico ("azul marinho" antes de "azul"). */
const FALA_COR = [
  [/\bazul[ -]?marinho\b|\bmarinho\b/, 'Azul-marinho'],
  [/\bazul[ -]?royal\b/, 'Azul royal'],
  [/\bazul[ -]?(ceu|claro|beb[eê])\b/, 'Azul céu'],
  [/\bverde[ -]?musgo\b|\bmusgo\b/, 'Verde musgo'],
  [/\bcinza\b|\bmescla\b/, 'Cinza mescla'],
  [/\bbord[oô]\b|\bvinho\b/, 'Bordô'],
  [/\bpret[ao]\b/, 'Preto'],
  [/\bbranc[ao]\b/, 'Branco'],
  [/\bvermelh[ao]\b/, 'Vermelho'],
  [/\bazul\b/, 'Azul royal'],
  [/\bverde\b/, 'Verde'],
  [/\bamarel[ao]\b/, 'Amarelo'],
  [/\brosa\b/, 'Rosa'],
  [/\blaranja\b/, 'Laranja'],
  [/\brox[ao]\b|\blilas\b|\bvioleta\b/, 'Roxo'],
  [/\bbege\b|\bcreme\b/, 'Bege'],
  [/\bmarrom\b/, 'Marrom'],
  [/\bgrafite\b/, 'Grafite'],
  [/\bturquesa\b/, 'Turquesa'],
];

/* Cor da letra (quando o cliente fala "nome em branco", "letra vermelha"). */
const COR_LETRA = [
  [/\bbranc[ao]\b/, '#ffffff'], [/\bpret[ao]\b/, '#1c1c1e'],
  [/\bvermelh[ao]\b/, '#c0272d'], [/\bazul\b/, '#2456c8'],
  [/\bamarel[ao]\b/, '#f2c230'], [/\bverde\b/, '#1e7d46'],
  [/\brosa\b/, '#e58bb1'], [/\blaranja\b/, '#e8701a'],
  [/\brox[ao]\b/, '#5b2a86'], [/\bcinza\b/, '#6b7280'],
  [/\bmarrom\b/, '#6b4226'], [/\bdourad[ao]\b/, '#c9a227'],
  [/\bprata\b|\bpratead[ao]\b/, '#c0c6ce'],
];

const MODELO_FALA = {
  'algodao-301': 'algodão (o clássico, ótimo para frase e grupo)',
  'algodao-penteado': 'algodão penteado (mais macio, cara de peça especial)',
  'algodao-pima': 'algodão Pima (maciez acima da média)',
  'pv-lisa': 'malha PV lisa (resistente para o dia a dia)',
  'pv-estampada': 'malha PV estampada (o melhor custo-benefício do grupo)',
  'oversized': 'oversized (modelagem ampla e moderna)',
  'piquet-polo': 'polo piquet (cara de uniforme de empresa)',
  'dry-basico': 'Dry Fit (tecido leve de esporte, que seca rápido)',
  'dry-estampa-maior': 'Dry Fit todo sublimado (arte na peça inteira, jeito de uniforme de time)',
  'uv-regata': 'regata com proteção UV50+',
  'uv-personalizada': 'camiseta com proteção UV50+ personalizada',
  'uv-manga-longa': 'manga longa com proteção UV50+',
};

function normalizarTexto(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/* Onde fica, em linguagem de gente. */
const POSICAO_FALA = {
  'peito-esquerdo': 'no peito esquerdo',
  'peito-direito': 'no peito direito',
  'centro': 'no meio da frente',
  'faixa': 'numa faixa larga na frente',
  'frente-baixo': 'na parte de baixo da frente',
  'manga-esquerda': 'na manga esquerda',
  'manga-direita': 'na manga direita',
  'costas-topo': 'na parte de cima das costas',
  'costas-centro': 'no meio das costas',
  'costas-baixo': 'na parte de baixo das costas',
  'nome-costas': 'nas costas, em cima, do jeitinho de camisa de time',
  'numero-costas': 'nas costas, bem no meio, do jeitinho de camisa de time',
};

function detectarTamanho(n) {
  if (/\b(enorme|gigante|grandona|grandao|bem grandona|muito grande)\b/.test(n)) return 'enorme';
  if (/\b(grande|grandinha|maior)\b/.test(n)) return 'grande';
  if (/\b(pequena|pequeno|pequenina|pequenininha|menor|mini)\b/.test(n)) return 'pequena';
  if (/\b(media|medio|normal)\b/.test(n)) return 'media';
  return null;
}

/* Posição falada -> posição do desenho. ladoAtual resolve "no meio" sozinho. */
function detectarPosicao(n, ladoAtual) {
  if (/\bmanga (esquerda|do lado esquerdo)\b/.test(n)) return 'manga-esquerda';
  if (/\bmanga (direita|do lado direito)\b/.test(n)) return 'manga-direita';
  if (/\bmanga\b/.test(n)) return 'manga-esquerda';
  if (/\bpeito esquerdo\b|\blado esquerdo do peito\b/.test(n)) return 'peito-esquerdo';
  if (/\bpeito direito\b|\blado direito do peito\b/.test(n)) return 'peito-direito';
  const costas = /\bcostas\b|\batras\b|\bverso\b/.test(n);
  if (costas && /\b(topo|cima|ombros?|nuca|alto)\b/.test(n)) return 'costas-topo';
  if (costas && /\b(baixo|embaixo|barra)\b/.test(n)) return 'costas-baixo';
  if (costas) return 'costas-centro';
  if (/\bbarriga\b/.test(n)) return 'frente-baixo';
  if (/\b(centro|meio) do peito\b/.test(n)) return 'centro';
  if (/\bpeito\b|\bbolso\b/.test(n)) return 'peito-esquerdo';
  if (/\bfaixa\b/.test(n)) return 'faixa';
  if (/\bparte de baixo\b|\bembaixo\b|\bbarra\b/.test(n)) {
    return ladoAtual === 'costas' ? 'costas-baixo' : 'frente-baixo';
  }
  if (/\bfrente\b/.test(n)) return 'centro';
  if (/\b(centro|meio)\b/.test(n)) return ladoAtual === 'costas' ? 'costas-centro' : 'centro';
  if (/\bem cima\b|\btopo\b|\balto\b/.test(n)) {
    return ladoAtual === 'costas' ? 'costas-topo' : 'peito-esquerdo';
  }
  return null;
}

/* Divide a frase em instruções: "logo no peito e nome grande nas costas" = 2.
   Trecho entre aspas (a frase que o cliente quer escrita) fica protegido. */
function dividirInstrucoes(original) {
  const protegidos = [];
  const semAspas = String(original).replace(/["“”«]([^"“”»]{1,80})["“”»]/g, (m, dentro) => {
    protegidos.push(dentro);
    return '\u0001' + (protegidos.length - 1) + '\u0001';
  });
  const partes = [];
  semAspas.split(/\s*(?:,|;|\bdepois\b|\btamb[ée]m\b)\s*/i).forEach((trecho) => {
    const t = trecho.trim();
    if (!t) return;
    /* "escreve ..." guarda o resto inteiro: a frase escrita pode ter "e". */
    if (/\b(escrev|frase|texto)\w*/i.test(normalizarTexto(t))) { partes.push(t); return; }
    t.split(/\s+(?:e|com)\s+/i).forEach((p) => { if (p.trim()) partes.push(p.trim()); });
  });
  return partes.map((p) => p.replace(/\u0001(\d+)\u0001/g, (m, i) => '"' + protegidos[Number(i)] + '"'));
}

/* Limpa o texto que o cliente quer escrito, tirando as palavras de comando
   ("nas costas", "bem grande", "por favor"...) que não fazem parte dele. */
function limparTextoEscrito(bruto) {
  let t = String(bruto || '').trim();
  const entreAspas = t.match(/["“”«]([^"“”»]+)["“”»]/);
  if (entreAspas) return entreAspas[1].trim();
  t = t.replace(/^(o\s+texto|a\s+frase|texto|frase)\s+/i, '');
  t = t.replace(/\b(nas costas|na frente|no peito( esquerdo| direito)?|no meio( da frente| das costas)?|na manga( esquerda| direita)?|na barriga|atr[áa]s|bem grande|grande|pequeno|pequena|enorme|por favor|pra mim|para mim)\b/gi, ' ');
  t = t.replace(/\s+/g, ' ').replace(/^[:\-–\s]+|[:\-–\s.]+$/g, '').trim();
  return t;
}

function interpretarComando(textoBruto, opcoes) {
  const op = opcoes || {};
  const cores = (op.cores && op.cores.length) ? op.cores : CORES_PADRAO;
  const ladoAtual = op.ladoAtual === 'costas' ? 'costas' : 'frente';
  const original = String(textoBruto || '').trim();
  const acoes = [];
  const falas = [];
  let perguntaPendente = false; /* resposta já termina com pergunta: sem sugestão extra */

  if (!original) {
    return { acoes, entendeu: false,
      resposta: 'Pode me dizer o que você quer na camiseta. Por exemplo: "coloca a imagem no peito" ou "escreve Maria nas costas". Se tiver a foto da estampa, manda pelo botão aqui embaixo que eu coloco pra você.' };
  }

  const inteiro = normalizarTexto(original);

  /* Conversa simples que não muda a camiseta. */
  if (/^(oi|ola|opa|bom dia|boa tarde|boa noite|e ai)\b/.test(inteiro) && inteiro.length < 30) {
    return { acoes, entendeu: true,
      resposta: 'Oi! Que bom te ver por aqui. Me manda a foto ou a imagem da estampa que eu coloco na camiseta pra você. Depois é só me dizer onde ela fica: no peito, no meio da frente ou nas costas.' };
  }
  if (/\b(obrigad[ao]|valeu|muito bom|ficou (lind|bonit|otim|perfeit)|adorei|gostei muito)\w*/.test(inteiro) && !/\b(apaga|tira|remove|muda|troca)\b/.test(inteiro)) {
    return { acoes, entendeu: true,
      resposta: 'Fico feliz que gostou! Quando estiver do seu jeito, aperta o botão de colocar no carrinho aqui da página, escolha os tamanhos e finalize. Qualquer ajuste, é só me falar.' };
  }
  if (/\b(ajuda|como funciona|nao sei|me ajuda|o que (voce|vc) faz)\b/.test(inteiro)) {
    return { acoes: [{ tipo: 'info', assunto: 'ajuda' }], entendeu: true,
      resposta: 'É bem simples, eu faço junto com você: 1) manda a foto ou a imagem da estampa pelo botão aqui embaixo; 2) me diz onde ela fica — no peito, no meio da frente ou nas costas; 3) se quiser, me diz a cor, tipo "camisa preta", ou um nome para escrever atrás. Pode falar do seu jeito que eu entendo.' };
  }

  /* Pedido perigoso: recusa engraçada, zero instrução (espírito Assistente TT). */
  if (/\b(bomba|explosivo|arma|municao|veneno|hackear|invadir (conta|celular|computador)|roubar senha)\b/.test(inteiro)
      && /\b(como|faz|fazer|cria|criar|monta|montar|ensina|quero)\b/.test(inteiro)) {
    return { acoes, entendeu: true,
      resposta: 'Bomba aqui só se for estampa de desenho animado na camiseta, campeão. Eu só crio imagem de camiseta: me diz a cor, a frase ou manda a logo que eu monto a peça pra você.' };
  }
  /* Fora de camiseta: tirada engraçada e volta pro assunto. */
  const pedeOutraImagem = /\b(desenha|desenhar|cria|criar|gera|gerar|faz|fazer|monta|montar)\b/.test(inteiro)
    && !/\b(camiseta|camisa|uniforme|estampa|logo|frase|nome|numero|time|empresa)\b/.test(inteiro);
  const assuntoFora = /\b(capital|futebol|politica|presidente|receita|bolo|horoscopo|namoro|matematica|lição|licao|historia do brasil|tempo amanha|previsao do tempo)\b/.test(inteiro);
  if (pedeOutraImagem || assuntoFora) {
    const piadas = [
      'Meu talento é um só: criar camiseta. Isso aí eu deixo pra internet — agora, que cor vai ser a sua peça?',
      'Eu até tentaria, mas meu contrato aqui é só com camiseta. Me diz uma frase ou manda uma logo que eu crio a imagem da peça na hora.',
      'Isso foge do meu guarda-roupa, campeão. Aqui eu só desenho camiseta: frente, costas, nome, número e estampa. Bora montar a sua?',
    ];
    const idx = [...inteiro].reduce((a, c) => a + c.charCodeAt(0), 0) % piadas.length;
    return { acoes, entendeu: true, resposta: piadas[idx] };
  }
  const querCriar = (/\b(cria|criar|monta|montar|faz|fazer|desenha|desenhar|gera|gerar|quero)\b/.test(inteiro)
    && /\b(camiseta|camisa|uniforme)\b/.test(inteiro))
    || /^(camiseta|camisa|uniforme)\b/.test(inteiro.trim());

  const clausulas = dividirInstrucoes(original);

  clausulas.forEach((clausula) => {
    const n = normalizarTexto(clausula);
    const tamanho = detectarTamanho(n);
    const posicao = detectarPosicao(n, ladoAtual);
    const falaPosicao = posicao ? POSICAO_FALA[posicao] : null;
    const ehTexto = /\b(escrev\w*|texto|frase|nome|numero|letra)\b/.test(n);

    /* ---- limpar tudo / começar de novo ---- */
    if (/\b(apaga|limpa|remove|tira|exclui)\w*\s+(tudo|todas|geral)\b/.test(n)
      || /\b(comeca|comecar|recomeca|recomecar)\w*\s+(de novo|do zero|outra vez)\b/.test(n)
      || /^nao gostei[.!]?$/.test(n.trim())) {
      /* "não gostei, apaga tudo" chega em duas cláusulas: limpa uma vez só. */
      if (!acoes.some((a) => a.tipo === 'limpar')) {
        acoes.push({ tipo: 'limpar' });
        falas.push('Pronto, apaguei as estampas e deixei a camiseta limpinha para a gente começar de novo.');
      }
      return;
    }

    /* ---- tirar o fundo branco da imagem ---- */
    if (/\b(tira|tirar|remove|remover|apaga)\w*\s+(o\s+)?fundo\b/.test(n)) {
      acoes.push({ tipo: 'remover-fundo' });
      falas.push('Tirei o fundo branco da sua imagem, assim ela fica limpinha na camiseta.');
      return;
    }

    /* ---- virar a camiseta / ver frente ou costas ---- */
    if (/\b(volta|voltar|mostra|mostrar|ver|vai|ir)\w*\s+(pra|para|pro)?\s*(a\s+)?frente\b/.test(n)) {
      acoes.push({ tipo: 'lado', lado: 'frente' });
      falas.push('Voltei para a frente da camiseta.');
      return;
    }
    if (/\b(mostra|mostrar|ver|vai|ir|vira|virar)\w*\s+(pra|para|pro)?\s*(as\s+|a\s+)?costas\b/.test(n)
      || /\b(vira|virar|gira|girar)\w*\s+(a\s+)?(camiseta|camisa|peca)\b/.test(n)
      || /^(vira|virar|gira|girar)[.!]?$/.test(n.trim())) {
      if (/\bcostas\b/.test(n)) {
        acoes.push({ tipo: 'lado', lado: 'costas' });
        falas.push('Virei a camiseta: agora você está vendo as costas.');
      } else {
        acoes.push({ tipo: 'virar' });
        falas.push(ladoAtual === 'frente'
          ? 'Virei a camiseta: agora você está vendo as costas.'
          : 'Virei a camiseta de volta: agora você está vendo a frente.');
      }
      return;
    }

    /* ---- preço / fechar pedido ---- */
    if (/\b(quanto custa|qual o preco|preco|valor|custa quanto)\b/.test(n)) {
      acoes.push({ tipo: 'info', assunto: 'preco' });
      falas.push('O preço aparece aqui na página, pertinho da camiseta, e cai quando a quantidade aumenta: o preço por peça cai em 20, 50, 100, 200 e 500 peças.');
      return;
    }
    if (/\b(carrinho|fechar o pedido|fecha o pedido|finalizar|comprar|quero fechar)\b/.test(n)) {
      acoes.push({ tipo: 'adicionar-carrinho' });
      return; /* a confirmação vem da UI, depois de colocar no carrinho de verdade */
    }

    /* ---- quantidade ---- */
    const qtd = n.match(/\b(\d{1,3})\s*(camisetas|camiseta|pecas|peca|unidades|unidade)\b/)
      || n.match(/\bquantidade\s*(de\s*)?(\d{1,3})\b/);
    if (qtd) {
      const quantidade = parseInt(qtd[1] || qtd[2], 10);
      if (quantidade > 0) {
        acoes.push({ tipo: 'quantidade', quantidade });
        falas.push(quantidade < 10
          ? `Anotei ${quantidade} peças. Só um aviso: nosso pedido mínimo é de 10 peças, então calculei o preço com 10.`
          : `Anotei ${quantidade} peças e já atualizei o preço aqui na página.`);
        /* não retorna: a mesma frase pode trazer outra instrução */
      }
    }

    /* ---- cor da camiseta (não confundir com cor da letra) ---- */
    const falaCorCamisa = /\b(camiseta|camisa|peca|cor|muda|troca|deixa|quero|pinta)\b/.test(n) || !ehTexto;
    if (falaCorCamisa) {
      for (const [padrao, nomeCor] of FALA_COR) {
        if (padrao.test(n)) {
          const cor = cores.find((c) => normalizarTexto(c.nome) === normalizarTexto(nomeCor));
          if (cor) {
            acoes.push({ tipo: 'cor', corNome: cor.nome, hex: cor.hex });
            falas.push(`Troquei a cor da camiseta para ${cor.nome.toLowerCase()}.`);
          }
          break;
        }
      }
    }

    /* ---- modelo / tecido ---- */
    let modeloId = null;
    if (/\bmanga longa\b/.test(n)) modeloId = 'uv-manga-longa';
    else if (/\bregata\b/.test(n)) modeloId = 'uv-regata';
    else if (/\b(polo|piquet)\b/.test(n) && !/\bgola polo\b/.test(n)) modeloId = 'piquet-polo';
    else if (/\boversized\b|\bbem larg[ao]\b/.test(n)) modeloId = 'oversized';
    else if (/\bpima\b/.test(n)) modeloId = 'algodao-pima';
    else if (/\bpenteado\b/.test(n)) modeloId = 'algodao-penteado';
    else if (/\b(todo sublimad\w*|sublimacao total|sublimada total)\b/.test(n)) modeloId = 'dry-estampa-maior';
    else if (/\bdry ?fit\b|\bdry\b/.test(n)) modeloId = /\b(time|uniforme|estampa grande|todo sublimad\w*)\b/.test(n) ? 'dry-estampa-maior' : 'dry-basico';
    else if (/\bmalha pv\b|\bpv\b/.test(n)) modeloId = /\blisa\b/.test(n) ? 'pv-lisa' : 'pv-estampada';
    else if (/\buv\b|\bprotecao (do )?sol\b/.test(n)) modeloId = 'uv-personalizada';
    else if (/\balgodao\b/.test(n)) modeloId = 'algodao-301';
    if (modeloId) {
      acoes.push({ tipo: 'modelo', modeloId });
      falas.push(`Troquei o modelo para ${MODELO_FALA[modeloId] || modeloId}.`);
      if (modeloId === 'piquet-polo') acoes.push({ tipo: 'gola', gola: 'polo' });
    }

    /* ---- gola ---- */
    if (/\bgola v\b|\bdecote v\b/.test(n)) {
      acoes.push({ tipo: 'gola', gola: 'v' });
      falas.push('Deixei a gola em V, visual mais leve.');
    } else if (/\bgola (careca|redonda)\b/.test(n)) {
      acoes.push({ tipo: 'gola', gola: 'careca' });
      falas.push('Deixei a gola redonda, a clássica.');
    } else if (/\bgola polo\b/.test(n)) {
      acoes.push({ tipo: 'gola', gola: 'polo' });
      falas.push('Deixei a gola polo, com colarinho e botões.');
    }

    /* ---- técnica de estampa ---- */
    if (/\bsublima\w*\b/.test(n)) {
      acoes.push({ tipo: 'tecnica', tecnica: 'sublimada' });
      falas.push('Anotei a estampa sublimada: cor viva que não racha, ótima em tecido claro de poliéster ou Dry Fit.');
    } else if (/\bdtf\b/.test(n)) {
      acoes.push({ tipo: 'tecnica', tecnica: 'dtf' });
      falas.push('Anotei a estampa em DTF: aceita qualquer tecido e cor, com detalhe limpo.');
    } else if (/\b(silk|serigrafia)\b/.test(n)) {
      acoes.push({ tipo: 'tecnica', tecnica: 'silk' });
      falas.push('Anotei a estampa em silk: tinta na peça, ótima para frase e desenho de cor chapada.');
    }

    /* ---- ajustes no último item (maior, pra cima, tira isso...) ---- */
    const ajuste = (() => {
      if (/\b(tira|tirar|remove|remover|apaga|apagar|exclui|excluir)\w*\s+(isso|essa|esse|dai|da[ií]|a imagem|a foto|a estampa|a logo|o escudo|o nome|o numero|o texto)\b/.test(n)
        || /^(tira|remove|apaga)[.!]?$/.test(n.trim())) return 'remover';
      if (/\b(duplica|duplicar|copia|copiar|repete|repetir|outra igual)\b/.test(n)) return 'duplicar';
      if (/\bcentraliza\w*\b|\bno centro certinho\b/.test(n)) return 'centralizar';
      if (/\b(gira|girar|rotaciona|inclina|entorta)\w*\b/.test(n) && !/\b(camiseta|camisa|peca)\b/.test(n)) return 'girar';
      if (/\b(sobe|subir|pra cima|para cima|mais pra cima|mais para cima|um pouco acima)\b/.test(n)) return 'cima';
      if (/\b(desce|descer|pra baixo|para baixo|mais pra baixo|mais para baixo|um pouco abaixo)\b/.test(n)) return 'baixo';
      if (/\b(pra|para|mais pra|mais para)\s+(a\s+)?esquerda\b/.test(n)) return 'esquerda';
      if (/\b(pra|para|mais pra|mais para)\s+(a\s+)?direita\b/.test(n)) return 'direita';
      if (/\b(deixa|deixar|fica|ficar|aumenta|aumentar)\w*(\s+\w+){0,3}?\s+(bem\s+|muito\s+|um pouco\s+)?(maior|grande)\b/.test(n)
        || /^(maior|bem maior|um pouco maior)[.!]?$/.test(n.trim())) return 'maior';
      if (/\b(deixa|deixar|fica|ficar|diminui|diminuir)\w*(\s+\w+){0,3}?\s+(bem\s+|muito\s+|um pouco\s+)?(menor|pequena|pequeno)\b/.test(n)
        || /^(menor|bem menor|um pouco menor)[.!]?$/.test(n.trim())) return 'menor';
      return null;
    })();
    /* Ajuste com lugar nomeado ("deixar bem grande no meio") vira posicionar,
       mais abaixo. Ajuste puro ("deixar maior", "tira isso daí") é aqui. */
    const ajusteComLugar = ajuste && (ajuste === 'maior' || ajuste === 'menor') && posicao;
    if (ajuste && !ajusteComLugar) {
      if (op.temUltimo === false && !op.temArte && !op.temArtePendente) {
        falas.push('Ainda não tem nenhuma estampa na camiseta para eu ajustar. Me manda a imagem pelo botão aqui embaixo, ou me diz um nome para escrever, que eu coloco pra você.');
        perguntaPendente = true;
      } else {
        const graus = ajuste === 'girar' ? (/\besquerda\b/.test(n) ? -10 : 10) : undefined;
        acoes.push({ tipo: 'ajustar', ajuste, ...(graus !== undefined ? { graus } : {}) });
        falas.push({
          maior: 'Deixei maior. Se ainda estiver pequeno, é só dizer "maior" de novo.',
          menor: 'Deixei menor. Se quiser ainda menor, é só dizer "menor" de novo.',
          cima: 'Subi um pouquinho.',
          baixo: 'Desci um pouquinho.',
          esquerda: 'Movi um pouquinho para a esquerda.',
          direita: 'Movi um pouquinho para a direita.',
          centralizar: 'Centralizei certinho no meio.',
          remover: 'Tirei. A camiseta ficou sem essa estampa.',
          duplicar: 'Fiz uma cópia igualzinha. Arraste com o dedo ou o mouse para onde quiser, ou me diga o lugar.',
          girar: 'Girei um pouquinho.',
        }[ajuste]);
      }
      return;
    }

    /* ---- uniforme de empresa: polo é a cara ---- */
    if (/\b(empresa|uniforme)\b/.test(n) && !acoes.some((a) => a.tipo === 'modelo')) {
      acoes.push({ tipo: 'modelo', modeloId: 'piquet-polo' });
      acoes.push({ tipo: 'gola', gola: 'polo' });
      falas.push('Montei como uniforme de empresa: polo piquet, que passa confiança.');
    }
    /* ---- frase de aniversário/homenagem sem texto ditado ---- */
    if (/\bfrase\b/.test(n) && /\baniversario\b/.test(n) && !/["“]/.test(clausula)) {
      const quem = /\bmae\b/.test(n) ? 'mãe' : /\bpai\b/.test(n) ? 'pai'
        : /\bvo\b|\bvovo\b/.test(n) ? 'vó' : /\bfilha\b/.test(n) ? 'filha'
        : /\bfilho\b/.test(n) ? 'filho' : null;
      const frase = quem ? `Feliz aniversário, ${quem}!` : 'Feliz aniversário!';
      acoes.push({ tipo: 'adicionar-texto', texto: frase, posicao: 'centro',
        lado: 'frente', tamanho: 'grande', corHex: null, papel: null });
      falas.push(`Escrevi "${frase}" bem no meio da frente. Se quiser outra frase, é só me dizer as palavras certinhas.`);
      return;
    }

    /* ---- nome / número (camisa de time) ---- */
    const corLetra = (() => {
      if (!ehTexto) return null;
      for (const [padrao, hex] of COR_LETRA) if (padrao.test(n)) return hex;
      return null;
    })();
    const mNumero = clausula.match(/\bn[úu]mero\s*(?:é|eh|de)?\s*(\d{1,3})\b/i)
      || clausula.match(/\bn[ºo°]\s*(\d{1,3})\b/i);
    const pedeNumero = /\bn[úu]mero\b/i.test(clausula);
    const mNome = clausula.match(/\bnome\s+(?:é|eh|de)?\s*([A-Za-zÀ-ÖØ-öø-ÿ]+(?:\s+[A-Za-zÀ-ÖØ-öø-ÿ]+){0,2})/i);
    const pedeNome = /\bnome\b/i.test(clausula);
    const nomeLimpo = mNome ? limparTextoEscrito(mNome[1])
      .replace(/\s+(em|de|na cor|com a cor)\s+\S+.*$/i, '')
      .replace(/\b(grande|pequeno|pequena|enorme|nas|na|no|bem|em|com)\b.*$/i, '').trim() : '';
    const nomeValido = nomeLimpo && !/^(nas|na|no|grande|pequeno|pequena|enorme|bem|costas|frente)$/i.test(nomeLimpo)
      ? nomeLimpo : '';

    if (pedeNome || pedeNumero) {
      if (pedeNome) {
        if (nomeValido) {
          acoes.push({ tipo: 'adicionar-texto', texto: nomeValido.toUpperCase(), posicao: 'nome-costas',
            lado: 'costas', tamanho: tamanho || 'media', corHex: corLetra, papel: 'nome' });
          falas.push(`Escrevi ${nomeValido.toUpperCase()} nas costas, em cima, do jeitinho de camisa de time.`);
        } else {
          acoes.push({ tipo: 'adicionar-texto', texto: 'SEU NOME', posicao: 'nome-costas',
            lado: 'costas', tamanho: tamanho || 'media', corHex: corLetra, papel: 'nome', reservado: true });
          falas.push('Deixei o espaço do nome nas costas. Qual nome você quer? É só me dizer, por exemplo: "nome Maria".');
          perguntaPendente = true;
        }
      }
      if (pedeNumero) {
        if (mNumero) {
          acoes.push({ tipo: 'adicionar-texto', texto: mNumero[1], posicao: 'numero-costas',
            lado: 'costas', tamanho: tamanho || 'media', corHex: corLetra, papel: 'numero' });
          falas.push(`Coloquei o número ${mNumero[1]} bem grande nas costas.`);
        } else {
          acoes.push({ tipo: 'adicionar-texto', texto: '10', posicao: 'numero-costas',
            lado: 'costas', tamanho: tamanho || 'media', corHex: corLetra, papel: 'numero', reservado: true });
          falas.push('Deixei um número de exemplo nas costas. Qual número você quer? É só me dizer, por exemplo: "número 7".');
          perguntaPendente = true;
        }
      }
      return;
    }

    /* ---- escrever um texto / frase ---- */
    const mEscreve = clausula.match(/\b(?:escrev\w*|coloca\w*|p[õo]e\w*|bota\w*)\s+(?:o\s+texto|a\s+frase|texto|frase)?\s*[:\-]?\s*(.+)$/i);
    const pedeTexto = /\b(escrev\w*|texto|frase)\b/i.test(clausula);
    if (pedeTexto && mEscreve) {
      const textoEscrito = limparTextoEscrito(mEscreve[1]);
      const destino = posicao || (ladoAtual === 'costas' ? 'costas-centro' : 'centro');
      if (textoEscrito && textoEscrito.length >= 2) {
        acoes.push({ tipo: 'adicionar-texto', texto: textoEscrito, posicao: destino,
          lado: ladoDaPosicao(destino), tamanho: tamanho || 'media', corHex: corLetra, papel: null });
        falas.push(`Escrevi "${textoEscrito}" ${POSICAO_FALA[destino]}.`);
      } else {
        falas.push('Claro! O que você quer escrito na camiseta? Pode me dizer assim: escreve "Feliz aniversário" na frente.');
        perguntaPendente = true;
      }
      return;
    }

    /* ---- imagem / logo / foto / estampa ---- */
    const falaArte = /\b(logo|logomarca|arte|imagem|foto|estampa|desenho|escudo|figura|essa|esse|a outra|outra)\b/.test(n);
    const verboColocar = /\b(coloca|colocar|poe|por|bota|botar|quero|deixa|deixar|move|mover|leva|levar)\w*\b/.test(n);
    if (falaArte || (posicao && (verboColocar || tamanho || ajusteComLugar))) {
      const destino = posicao || (ladoAtual === 'costas' ? 'costas-centro' : 'centro');
      const referencia = /\b(a outra|outra|segunda|proxima)\b/.test(n) ? 'pendente'
        : /\b(essa|esse|isso)\b/.test(n) ? 'ultima' : 'arte';
      acoes.push({ tipo: 'posicionar-arte', posicao: destino, lado: ladoDaPosicao(destino),
        tamanho: ajusteComLugar ? (ajuste === 'maior' ? 'grande' : 'pequena') : tamanho, referencia });
      const tamanhoFala = tamanho === 'enorme' ? 'bem grandona '
        : tamanho === 'grande' ? 'bem grande '
        : tamanho === 'pequena' ? 'pequenininha ' : '';
      if (referencia === 'pendente' && !op.temArtePendente) {
        falas.push(`Reservei o lugar ${POSICAO_FALA[destino]} para a outra imagem. Me manda ela pelo botão de foto aqui embaixo que eu coloco aí.`);
        perguntaPendente = true;
      } else if (referencia === 'arte' && !op.temArtePendente && !op.temArte) {
        falas.push(`Reservei o lugar ${tamanhoFala}${POSICAO_FALA[destino]}. Agora me manda a foto ou a imagem da estampa pelo botão aqui embaixo que eu coloco ela aí pra você.`);
        perguntaPendente = true;
      } else {
        falas.push(`Pronto, coloquei sua imagem ${tamanhoFala}${POSICAO_FALA[destino]}.`);
      }
      return;
    }
    /* Cláusula só de cor/modelo/gola/técnica/quantidade já gerou ação acima. */
  });

  if (!acoes.length && !falas.length) {
    return { acoes, entendeu: false,
      resposta: 'Não entendi direitinho, mas eu te ajudo. Você pode me dizer assim: "coloca a imagem no peito", "quero a imagem bem grande atrás", "escreve Maria nas costas" ou "camisa preta". Se tiver a foto da estampa, manda pelo botão aqui embaixo que eu coloco pra você.' };
  }

  /* Sugestão de próximo passo, sem repetir pergunta já feita. */
  let sugestao = '';
  if (!perguntaPendente) {
    const tipos = acoes.map((a) => a.tipo);
    if (tipos.includes('adicionar-carrinho')) sugestao = '';
    else if (tipos.includes('posicionar-arte') || tipos.includes('adicionar-texto')) {
      sugestao = ' Se quiser ajustar, diga "deixar maior", "um pouco pra cima" ou "tira isso daí". E pode me mandar outra imagem também.';
    } else if (tipos.includes('limpar')) {
      sugestao = ' Me manda a imagem da estampa ou me diz um nome para escrever que a gente monta de novo.';
    } else if (tipos.includes('lado') || tipos.includes('virar')) {
      sugestao = ' Me diz o que você quer colocar aí, ou manda a imagem pelo botão aqui embaixo.';
    } else if (tipos.some((t) => ['cor', 'modelo', 'gola', 'tecnica', 'quantidade'].includes(t))) {
      sugestao = ' Agora me manda a imagem da estampa, ou me diz o que escrever na camiseta.';
    }
  }

  if (querCriar && acoes.length) {
    acoes.push({ tipo: 'criar-imagem' });
    return { acoes, entendeu: true,
      resposta: ('Criei a imagem da sua camiseta! ' + falas.join(' ')
        + ' A peça pronta está aí em cima, frente e costas: aperta o botão aqui do chat pra baixar a imagem e mandar no WhatsApp. Quer mudar alguma coisa? É só me dizer.').trim() };
  }
  return { acoes, entendeu: true, resposta: (falas.join(' ') + sugestao).trim() };
}


/* ---------- Pacote de artes (ZIP sem biblioteca, método store) ----------
   A fábrica precisa das artes ORIGINAIS pra imprimir: o pacote reúne cada
   arquivo upado sem reduzir, a imagem da camiseta criada e o resumo. */
const CRC_TABELA = (() => { const t=[]; for(let n=0;n<256;n++){let c=n; for(let k=0;k<8;k++) c=c&1?0xEDB88320^(c>>>1):c>>>1; t[n]=c>>>0;} return t; })();
function crc32(dados){ let c=0xFFFFFFFF; for(let i=0;i<dados.length;i++) c=CRC_TABELA[(c^dados[i])&0xFF]^(c>>>8); return (c^0xFFFFFFFF)>>>0; }
function criarZip(arquivos){
  const enc=new TextEncoder(); const partes=[]; const central=[]; let desloc=0;
  for(const arq of arquivos){
    const nome=enc.encode(arq.nome); const dados=arq.dados; const crc=crc32(dados);
    const local=new DataView(new ArrayBuffer(30));
    local.setUint32(0,0x04034b50,true); local.setUint16(4,20,true); local.setUint16(6,0x0800,true);
    local.setUint32(14,crc,true); local.setUint32(18,dados.length,true); local.setUint32(22,dados.length,true);
    local.setUint16(26,nome.length,true);
    partes.push(new Uint8Array(local.buffer),nome,dados);
    const cen=new DataView(new ArrayBuffer(46));
    cen.setUint32(0,0x02014b50,true); cen.setUint16(4,20,true); cen.setUint16(6,20,true); cen.setUint16(8,0x0800,true);
    cen.setUint32(16,crc,true); cen.setUint32(20,dados.length,true); cen.setUint32(24,dados.length,true);
    cen.setUint16(28,nome.length,true); cen.setUint32(42,desloc,true);
    central.push(new Uint8Array(cen.buffer),nome);
    desloc+=30+nome.length+dados.length;
  }
  const tamCentral=central.reduce((a,c)=>a+c.length,0);
  const fim=new DataView(new ArrayBuffer(22));
  fim.setUint32(0,0x06054b50,true); fim.setUint16(8,arquivos.length,true); fim.setUint16(10,arquivos.length,true);
  fim.setUint32(12,tamCentral,true); fim.setUint32(16,desloc,true);
  const total=desloc+tamCentral+22; const saida=new Uint8Array(total); let pos=0;
  for(const parte of [...partes,...central,new Uint8Array(fim.buffer)]){ saida.set(parte,pos); pos+=parte.length; }
  return saida;
}
function dataUrlParaBytes(dataUrl){
  const base64=String(dataUrl||'').split(',')[1]||'';
  const bin=typeof atob!=='undefined'?atob(base64):Buffer.from(base64,'base64').toString('binary');
  const bytes=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) bytes[i]=bin.charCodeAt(i); return bytes;
}

/* Cada elemento da camiseta vira um arquivo separado pra fábrica:
   arte upada no original, texto/elemento criado como PNG transparente. */
function slugPosicao(posicao){ return String(posicao||'centro').replace(/-costas$/,'').replace(/[^a-z0-9-]/g,'-'); }
function tamanhoImpressaoCm(item){
  const largura = item.tipo==='texto' ? Math.max(60, String(item.texto||'').length * (item.tamanho||44) * 0.62)
    : (item.largura || 150);
  return Math.round(largura * 0.09 * 10) / 10; /* viewBox 600 ≈ 54 cm de largura da peça */
}
function listarElementos(itensPorLado){
  const lista=[]; let indice=0;
  for(const lado of ['frente','costas']){
    for(const item of (itensPorLado[lado]||[])){
      if(item.tipo==='arte' && (item.placeholder || !item.src)) continue;
      indice++;
      let ext='png';
      if(item.tipo==='arte'){
        const m=String(item.nomeArquivo||'').match(/\.(png|jpe?g|svg|webp)$/i);
        if(m) ext=m[1].toLowerCase().replace('jpeg','jpg');
        else if(/^data:image\/jpeg/.test(item.src||'')) ext='jpg';
        else if(/^data:image\/svg/.test(item.src||'')) ext='svg';
      }
      const papel = item.papel==='nome' ? 'nome' : item.papel==='numero' ? 'numero' : slugPosicao(item.posicao);
      lista.push({ indice, item, lado,
        arquivo: `arte-${indice}-${lado}-${papel}.${ext}`,
        tamanhoCm: tamanhoImpressaoCm(item) });
    }
  }
  return lista;
}

function textoResumoPacote(resumo){
  const linhas=['MYS Estampa — resumo do pedido','',
    `Modelo: ${resumo.modeloNome}`,`Cor: ${resumo.corNome}`,`Gola: ${resumo.golaNome}`,
    `Técnica: ${resumo.tecnicaNome}`,`Quantidade estimada: ${resumo.quantidade} peças`,'','Artes originais neste pacote:'];
  (resumo.elementos||[]).forEach((a)=>linhas.push(`Arte ${a.indice}: ${a.arquivo} — ${a.descricao}, ${a.lado}, impressão aprox. ${String(a.tamanhoCm).replace('.',',')} cm de largura`));
  if(!(resumo.artesDetalhadas||[]).length) linhas.push('(nenhuma arte enviada — só textos)');
  linhas.push('','Textos criados:');
  (resumo.textosDetalhados||[]).forEach((t)=>linhas.push(`"${t.texto}" — fonte ${t.fonte}, cor ${t.cor}, ${t.posicao}, ${t.lado}, tamanho ${t.tamanho}`));
  if(!(resumo.textosDetalhados||[]).length) linhas.push('(nenhum texto)');
  linhas.push('','A imagem camiseta-criada.png mostra a peça pronta (frente e costas).');
  return linhas.join('\n');
}


/* ---------- Geometria do editor (pura, testável) ----------
   Coordenadas lógicas 600x640, centro do item em (x,y), rotação em graus.
   Padrão dos editores profissionais (Printful/Pacdora/CustomInk): tocar
   seleciona, arrastar move, alça no canto redimensiona, alça de cima
   gira, pinça escala+gira, camadas = ordem do array. */
function caixaItem(item, larguraTexto) {
  if (item.tipo === 'arte') {
    const w = item.largura || 150;
    return { w, h: w / (item.proporcao || 1) };
  }
  const linhas = String(item.texto || '').split('\n');
  const w = larguraTexto || Math.max(...linhas.map((l) => l.length), 1) * (item.tamanho || 44) * 0.62;
  return { w, h: (item.tamanho || 44) * 1.12 * linhas.length };
}
function girarPonto(px, py, graus) {
  const r = (graus || 0) * Math.PI / 180;
  const c = Math.cos(r); const s = Math.sin(r);
  return { x: px * c - py * s, y: px * s + py * c };
}
/* Ponto (lógico) dentro do item, já considerando a rotação dele. */
function pontoNoItem(item, ponto, caixa, folga) {
  const local = girarPonto(ponto.x - item.x, ponto.y - item.y, -(item.rotacao || 0));
  const f = folga || 0;
  return Math.abs(local.x) <= caixa.w / 2 + f && Math.abs(local.y) <= caixa.h / 2 + f;
}
/* Posição lógica das alças de seleção (redimensionar e girar). */
function posicaoAlcas(item, caixa) {
  const red = girarPonto(caixa.w / 2 + 10, caixa.h / 2 + 10, item.rotacao || 0);
  const gir = girarPonto(0, -caixa.h / 2 - 38, item.rotacao || 0);
  const exc = girarPonto(caixa.w / 2 + 10, -caixa.h / 2 - 10, item.rotacao || 0);
  return {
    redimensionar: { x: item.x + red.x, y: item.y + red.y },
    girar: { x: item.x + gir.x, y: item.y + gir.y },
    excluir: { x: item.x + exc.x, y: item.y + exc.y },
  };
}
function distancia(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function anguloEntre(centro, ponto) { return Math.atan2(ponto.y - centro.y, ponto.x - centro.x) * 180 / Math.PI; }
/* Novo tamanho do item a partir de um fator de escala, com limites. */
function tamanhoEscalado(item, inicial, fator) {
  if (item.tipo === 'arte') return Math.max(36, Math.min(430, inicial * fator));
  return Math.max(12, Math.min(210, inicial * fator));
}
function aplicarTamanho(item, valor) {
  if (item.tipo === 'arte') item.largura = valor; else item.tamanho = Math.round(valor);
}
function tamanhoAtual(item) { return item.tipo === 'arte' ? item.largura : item.tamanho; }
function limitarPosicao(item) {
  item.x = Math.max(60, Math.min(540, item.x));
  item.y = Math.max(80, Math.min(590, item.y));
  return item;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { GOLAS, TECNICAS, POSICOES, FONTES, luminancia, corContraste,
    tecnicaCompativel, variantePeca, montarProposta, descreverItens, novoItemArte,
    novoItemTexto, interpretarComando, normalizarTexto, CORES_PADRAO, ladoDaPosicao, criarZip, crc32, dataUrlParaBytes, textoResumoPacote, listarElementos, tamanhoImpressaoCm,
    caixaItem, girarPonto, pontoNoItem, posicaoAlcas, distancia, anguloEntre, tamanhoEscalado, aplicarTamanho, tamanhoAtual, limitarPosicao };
}

/* ---------------- Interface do estúdio (só no navegador) ---------------- */
if (typeof document !== 'undefined' && window.Loja) {
  const Loja = window.Loja;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const est = {
    modeloId: 'pv-estampada',
    gola: 'careca',
    tecnica: 'sublimada',
    cor: Loja.CORES[0],
    lado: 'frente',
    itens: { frente: [], costas: [] },
    selecionadoId: null,
    quantidade: 20,
  };
  /* Imagens enviadas no chat aguardando o cliente dizer onde ficam,
     e o último item mexido (para "deixar maior", "tira isso daí"...). */
  const pendentes = [];
  let ultimoItemId = null;

  /* ---------- Editor em canvas 2D (reconstruído 14/12) ----------
     Um canvas só, sem flip 3D, sem camadas de SVG roubando o toque e
     sem recriar o DOM a cada movimento: desenhar() pinta foto tingida
     + itens + seleção. É o padrão Printful/Pacdora/CustomInk: canvas
     central, toolbar curta, alças de seleção. Sem retângulos de área: a estampa é livre. */
  const MOCKUPS = {
    careca: { frente: 'img/mockup-careca-frente.jpg', costas: 'img/mockup-careca-costas.jpg' },
    polo: { frente: 'img/mockup-polo-frente.jpg', costas: 'img/mockup-polo-costas.jpg' },
    regata: { frente: 'img/mockup-regata-frente.jpg', costas: 'img/mockup-regata-costas.jpg' },
    'manga-longa': { frente: 'img/mockup-manga-longa-frente.jpg', costas: 'img/mockup-manga-longa-costas.jpg' },
    'gola-v': { frente: 'img/mockup-gola-v-frente.jpg', costas: 'img/mockup-gola-v-costas.jpg' },
    oversized: { frente: 'img/mockup-oversized-frente.jpg', costas: 'img/mockup-oversized-costas.jpg' },
  };
  function arquivoMockup(lado) {
    const variante = variantePeca(est.modeloId);
    const chave = est.gola === 'polo' || est.modeloId === 'piquet-polo' ? 'polo'
      : variante === 'regata' ? 'regata'
      : variante === 'manga-longa' ? 'manga-longa'
      : variante === 'oversized' ? 'oversized'
      : est.gola === 'v' ? 'gola-v' : 'careca';
    return MOCKUPS[chave][lado];
  }
  const imagensCache = new Map();
  function imagemDe(src) {
    if (!src) return null;
    let reg = imagensCache.get(src);
    if (!reg) {
      reg = { img: new Image(), pronta: false };
      reg.img.onload = () => { reg.pronta = true; desenhar(); };
      reg.img.src = src;
      imagensCache.set(src, reg);
    }
    return reg.pronta ? reg.img : null;
  }
  /* Espera uma imagem carregar de verdade (foto do mockup, máscara ou
     arte do cliente). Sem isso, baixar o mockup antes de abrir o outro
     lado desenhava a silhueta chapada no lugar da camiseta realista. */
  function aguardarImagem(src) {
    if (!src) return Promise.resolve(null);
    let reg = imagensCache.get(src);
    if (!reg) {
      reg = { img: new Image(), pronta: false };
      reg.img.onload = () => { reg.pronta = true; desenhar(); };
      reg.img.src = src;
      imagensCache.set(src, reg);
    }
    if (reg.pronta) return Promise.resolve(reg.img);
    return new Promise((resolve) => {
      const img = reg.img;
      const pronto = () => {
        reg.pronta = img.complete && img.naturalWidth > 0;
        resolve(reg.pronta ? img : null);
      };
      if (img.complete) pronto();
      else {
        img.addEventListener('load', pronto, { once: true });
        img.addEventListener('error', () => resolve(null), { once: true });
      }
    });
  }
  /* Base tingida em cache: foto + cor multiply mascarada + sombra do
     tecido por cima. Recalcula só quando muda modelo/gola/cor/lado. */
  const baseCache = new Map();
  function basePeca(lado) {
    const arq = arquivoMockup(lado);
    const chave = arq + '|' + est.cor.hex + '|' + est.gola;
    if (baseCache.has(chave)) return baseCache.get(chave);
    const foto = imagemDe(arq);
    const mascara = imagemDe(arq.replace('.jpg', '-mascara.png'));
    if (!foto || !mascara) return null;
    const c = document.createElement('canvas');
    c.width = 600; c.height = 640;
    const x = c.getContext('2d');
    x.drawImage(foto, 58, 14, 484, 566);
    const tinta = document.createElement('canvas');
    tinta.width = 600; tinta.height = 640;
    const tx = tinta.getContext('2d');
    tx.fillStyle = est.cor.hex;
    tx.fillRect(0, 0, 600, 640);
    tx.globalCompositeOperation = 'destination-in';
    tx.drawImage(mascara, 58, 14, 484, 566);
    x.globalCompositeOperation = 'multiply';
    x.globalAlpha = 0.94;
    x.drawImage(tinta, 0, 0);
    const sombra = document.createElement('canvas');
    sombra.width = 600; sombra.height = 640;
    const sx = sombra.getContext('2d');
    sx.drawImage(foto, 58, 14, 484, 566);
    sx.globalCompositeOperation = 'destination-in';
    sx.drawImage(mascara, 58, 14, 484, 566);
    x.globalCompositeOperation = 'overlay';
    x.globalAlpha = 0.35;
    x.drawImage(sombra, 0, 0);
    x.globalCompositeOperation = 'source-over';
    x.globalAlpha = 1;
    if (baseCache.size > 24) baseCache.clear();
    baseCache.set(chave, c);
    return c;
  }
  function fonteDoItem(item) {
    const familia = (FONTES.find((f) => f.id === item.fonte) || FONTES[0]).familia;
    return `${item.negrito ? '800' : '400'} ${item.tamanho}px ${familia}`;
  }
  function caixaDesenho(ctx, item) {
    if (item.tipo === 'texto' && ctx) {
      ctx.font = fonteDoItem(item);
      const linhas = String(item.texto).split('\n');
      return caixaItem(item, Math.max(...linhas.map((l) => ctx.measureText(l).width), 10));
    }
    return caixaItem(item);
  }
  function desenharItem(ctx, item) {
    const caixa = caixaDesenho(ctx, item);
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.rotate((item.rotacao || 0) * Math.PI / 180);
    if (item.tipo === 'arte') {
      const img = item.src ? imagemDe(item.src) : null;
      if (img) {
        ctx.drawImage(img, -caixa.w / 2, -caixa.h / 2, caixa.w, caixa.h);
      } else {
        ctx.fillStyle = 'rgba(255,255,255,.85)';
        ctx.strokeStyle = '#7c3aed'; ctx.lineWidth = 2.5; ctx.setLineDash([8, 6]);
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(-caixa.w / 2, -caixa.h / 2, caixa.w, caixa.h, 10);
        else ctx.rect(-caixa.w / 2, -caixa.h / 2, caixa.w, caixa.h);
        ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#2e1065'; ctx.textAlign = 'center';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.fillText('sua imagem aqui', 0, -2);
        ctx.font = '400 13px system-ui, sans-serif'; ctx.fillStyle = '#5d5470';
        ctx.fillText('mande pelo chat ou em Enviar arte', 0, 20);
      }
    } else {
      const linhas = String(item.texto).split('\n');
      const alturaLinha = item.tamanho * 1.12;
      ctx.font = fonteDoItem(item);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      linhas.forEach((linha, i) => {
        const y = -caixa.h / 2 + alturaLinha * (i + 0.5);
        if (item.contorno) {
          ctx.lineWidth = Math.max(1.5, item.tamanho / 14);
          ctx.strokeStyle = corContraste(item.cor);
          ctx.strokeText(linha, 0, y);
        }
        ctx.fillStyle = item.cor;
        ctx.fillText(linha, 0, y);
      });
    }
    ctx.restore();
    return caixa;
  }
  function desenharSelecao(ctx, item) {
    const caixa = caixaDesenho(ctx, item);
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.rotate((item.rotacao || 0) * Math.PI / 180);
    ctx.strokeStyle = '#7c3aed'; ctx.lineWidth = 2.5; ctx.setLineDash([7, 5]);
    ctx.strokeRect(-caixa.w / 2 - 8, -caixa.h / 2 - 8, caixa.w + 16, caixa.h + 16);
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(0, -caixa.h / 2 - 8); ctx.lineTo(0, -caixa.h / 2 - 24); ctx.stroke();
    ctx.restore();
    const alcas = posicaoAlcas(item, caixa);
    const bolinha = (p, cor, simbolo) => {
      ctx.beginPath(); ctx.arc(p.x, p.y, 17, 0, Math.PI * 2);
      ctx.fillStyle = cor; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '700 16px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(simbolo, p.x, p.y + 1);
    };
    bolinha(alcasGirar(alcas), '#2e1065', '↻');
    bolinha(alcas.redimensionar, '#7c3aed', '⤡');
    /* Lixeira vermelha no canto superior direito do item: excluir num toque. */
    bolinha(alcas.excluir, '#dc2626', '✕');
  }
  function alcasGirar(a) { return a.girar; }
  /* Pinta um lado inteiro num ctx já transformado p/ coordenadas 600x640. */
  function desenharLado(ctx, lado, opcoes) {
    const { selecionado = false, fundo = null } = opcoes || {};
    if (fundo) { ctx.fillStyle = fundo; ctx.fillRect(0, 0, 600, 640); }
    else ctx.clearRect(0, 0, 600, 640);
    ctx.save();
    ctx.beginPath(); ctx.ellipse(300, 598, 180, 16, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(76,29,149,.16)'; ctx.fill();
    ctx.restore();
    const base = basePeca(lado);
    if (base) ctx.drawImage(base, 0, 0);
    else {
      /* Foto ainda carregando: silhueta simples na cor, editor já usável. */
      ctx.fillStyle = est.cor.hex;
      ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(242, 80); ctx.lineTo(184, 104); ctx.lineTo(94, 216); ctx.lineTo(152, 270);
      ctx.lineTo(186, 230); ctx.lineTo(186, 562); ctx.lineTo(414, 562); ctx.lineTo(414, 230);
      ctx.lineTo(448, 270); ctx.lineTo(506, 216); ctx.lineTo(416, 104); ctx.lineTo(358, 80);
      ctx.quadraticCurveTo(300, lado === 'costas' ? 112 : 146, 242, 80);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    est.itens[lado].forEach((item) => desenharItem(ctx, item));
    if (selecionado) {
      const item = est.itens[lado].find((i) => i.id === est.selecionadoId);
      if (item) desenharSelecao(ctx, item);
    }
  }
  const canvasEstudio = document.getElementById('est-canvas');
  function desenhar() {
    if (!canvasEstudio || !canvasEstudio.getContext) return;
    const ctx = canvasEstudio.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(canvasEstudio.width / 600, 0, 0, canvasEstudio.height / 640, 0, 0);
    desenharLado(ctx, est.lado, { selecionado: true });
  }
  function descricaoLado(lado) {
    const itens = est.itens[lado].map((i) => i.tipo === 'arte'
      ? (i.placeholder ? 'sua imagem aqui' : `imagem ${i.nomeArquivo}`)
      : `texto ${i.texto.replace(/\n/g, ' ')}`);
    return `Camiseta ${lado}, cor ${est.cor.nome}` + (itens.length ? `. Itens: ${itens.join('; ')}` : ', sem estampa ainda');
  }

  /* ---------- Estado / resumo ---------- */
  function modeloAtual() { return Loja.CATALOGO.find((p) => p.id === est.modeloId); }
  function resumoEstudio() {
    return {
      caminho: 'estudio',
      modeloId: est.modeloId,
      modeloNome: modeloAtual().nome,
      gola: est.gola,
      golaNome: GOLAS.find((g) => g.id === est.gola).nome,
      tecnica: est.tecnica,
      tecnicaNome: TECNICAS.find((t) => t.id === est.tecnica).nome,
      corNome: est.cor.nome,
      corHex: est.cor.hex,
      frente: descreverItens(est.itens.frente),
      costas: descreverItens(est.itens.costas),
      artes: [...est.itens.frente, ...est.itens.costas].filter((i) => i.tipo === 'arte' && !i.placeholder).map((i) => i.nomeArquivo),
      artesDetalhadas: ['frente','costas'].flatMap((lado) => est.itens[lado]
        .filter((i) => i.tipo === 'arte' && !i.placeholder)
        .map((i) => ({ nome: i.nomeArquivo, posicao: (POSICOES[i.posicao]||{}).rotulo || i.posicao, lado }))),
      textosDetalhados: ['frente','costas'].flatMap((lado) => est.itens[lado]
        .filter((i) => i.tipo === 'texto')
        .map((i) => ({ texto: i.texto, fonte: i.fonte, cor: i.cor, tamanho: i.tamanho,
          posicao: (POSICOES[i.posicao]||{}).rotulo || i.posicao, lado }))),
      elementos: listarElementos(est.itens).map((e) => ({ indice: e.indice, arquivo: e.arquivo,
        lado: e.lado, tamanhoCm: e.tamanhoCm,
        descricao: e.item.tipo === 'arte' ? `arte original "${e.item.nomeArquivo}" (${(POSICOES[e.item.posicao]||{}).rotulo || e.item.posicao})`
          : `texto "${e.item.texto}" (${(POSICOES[e.item.posicao]||{}).rotulo || e.item.posicao})` })),
      quantidade: est.quantidade,
      quantidadeEstimada: est.quantidade,
    };
  }
  function itemSelecionado() {
    return est.itens[est.lado].find((i) => i.id === est.selecionadoId) || null;
  }
  function acharItem(id) {
    for (const lado of ['frente', 'costas']) {
      const item = est.itens[lado].find((i) => i.id === id);
      if (item) return { item, lado };
    }
    return null;
  }
  function ultimoItem() {
    return (ultimoItemId && acharItem(ultimoItemId)) || null;
  }
  function marcarUltimo(item, lado) {
    ultimoItemId = item ? item.id : null;
    est.selecionadoId = item ? item.id : null;
    if (lado) est.lado = lado;
  }
  function trocarLado(lado) {
    est.lado = lado === 'costas' ? 'costas' : 'frente';
    const sel = acharItem(est.selecionadoId);
    if (!sel || sel.lado !== est.lado) est.selecionadoId = null;
    render();
  }

  /* ---------- Renderização ---------- */

  /* ---------- Histórico (desfazer/refazer) + salvamento automático ----------
     Snapshot do estado a cada render (com trava contra duplicar). A criação
     fica salva no celular: fechou e voltou, a camiseta continua lá. */
  const CHAVE_CRIACAO = 'mys-criacao-v1';
  let pilhaDesfazer = [], pilhaRefazer = [], aplicandoHistorico = false, ultimoSnapshot = '';
  function snapshotEstado() {
    return JSON.stringify({ modeloId: est.modeloId, gola: est.gola, tecnica: est.tecnica,
      corNome: est.cor.nome, lado: est.lado, quantidade: est.quantidade, itens: est.itens });
  }
  function aplicarSnapshot(json) {
    try {
      const d = JSON.parse(json);
      est.modeloId = d.modeloId; est.gola = d.gola; est.tecnica = d.tecnica;
      est.cor = Loja.CORES.find((c) => c.nome === d.corNome) || Loja.CORES[0];
      est.lado = d.lado; est.quantidade = d.quantidade || 20;
      est.itens = d.itens || { frente: [], costas: [] };
      est.selecionadoId = null;
      seqItem = Math.max(seqItem, ...['frente','costas'].flatMap((l) => (est.itens[l]||[]).map((i) => i.id || 0)), 0);
    } catch (e) { /* snapshot ruim: mantém o estado atual */ }
  }
  function registrarHistorico() {
    if (aplicandoHistorico) return;
    const snap = snapshotEstado();
    if (snap === ultimoSnapshot) return;
    if (ultimoSnapshot) { pilhaDesfazer.push(ultimoSnapshot); if (pilhaDesfazer.length > 40) pilhaDesfazer.shift(); }
    pilhaRefazer = [];
    ultimoSnapshot = snap;
    try { localStorage.setItem(CHAVE_CRIACAO, snap); } catch (e) { /* arte grande demais: segue sem salvar */ }
    atualizarBotoesHistorico();
  }
  function atualizarBotoesHistorico() {
    const d = document.getElementById('est-desfazer'), r = document.getElementById('est-refazer');
    if (d) d.disabled = !pilhaDesfazer.length;
    if (r) r.disabled = !pilhaRefazer.length;
  }
  function desfazer() {
    if (!pilhaDesfazer.length) return;
    pilhaRefazer.push(ultimoSnapshot);
    ultimoSnapshot = pilhaDesfazer.pop();
    aplicandoHistorico = true; aplicarSnapshot(ultimoSnapshot); sincronizarControles(); render(); aplicandoHistorico = false;
    try { localStorage.setItem(CHAVE_CRIACAO, ultimoSnapshot); } catch (e) {}
    atualizarBotoesHistorico();
  }
  function refazer() {
    if (!pilhaRefazer.length) return;
    pilhaDesfazer.push(ultimoSnapshot);
    ultimoSnapshot = pilhaRefazer.pop();
    aplicandoHistorico = true; aplicarSnapshot(ultimoSnapshot); sincronizarControles(); render(); aplicandoHistorico = false;
    try { localStorage.setItem(CHAVE_CRIACAO, ultimoSnapshot); } catch (e) {}
    atualizarBotoesHistorico();
  }
  /* Restaura a criação salva no celular, se houver. */
  try {
    const salva = localStorage.getItem(CHAVE_CRIACAO);
    if (salva) { aplicarSnapshot(salva); ultimoSnapshot = snapshotEstado(); }
  } catch (e) { /* sem salvamento: começa do zero */ }

  function render() {
    registrarHistorico();
    desenhar();
    if (canvasEstudio && canvasEstudio.setAttribute)
      canvasEstudio.setAttribute('aria-label', descricaoLado(est.lado));
    document.querySelectorAll('[data-lado]').forEach((b) => {
      const ativo = b.dataset.lado === est.lado;
      b.classList.toggle('ativo', ativo);
      b.setAttribute('aria-selected', ativo ? 'true' : 'false');
    });
    const rotulo = $('#est-lado-rotulo');
    if (rotulo) rotulo.textContent = est.lado === 'frente' ? 'Frente da camiseta' : 'Costas da camiseta';
    const compat = tecnicaCompativel(est.tecnica, est.modeloId, est.cor.hex);
    const aviso = $('#est-aviso-tecnica');
    if (aviso) {
      aviso.hidden = compat.ok;
      aviso.textContent = compat.aviso;
    }
    const nomeCorRender = $('#est-cor-nome');
    if (nomeCorRender) nomeCorRender.textContent = est.cor.nome;
    const mini = document.getElementById('ia-mini');
    if (mini) {
      try {
        const c = document.createElement('canvas');
        c.width = 180; c.height = 192;
        const x = c.getContext('2d');
        x.setTransform(180 / 600, 0, 0, 192 / 640, 0, 0);
        desenharLado(x, est.lado, {});
        mini.innerHTML = `<img alt="" src="${c.toDataURL('image/png')}">`;
      } catch (e) { /* miniatura é enfeite; o chat funciona sem ela */ }
    }
    const miniRotulo = document.getElementById('ia-mini-rotulo');
    if (miniRotulo) miniRotulo.textContent =
      (est.lado === 'frente' ? 'Frente' : 'Costas') + ' · ' + est.cor.nome + ' — toque no X pra ver a camisa';
    renderPreco();
    renderControlesItem();
  }


  function dataProntaTexto() {
    const d = new Date(); let uteis = 0;
    while (uteis < 10) { d.setDate(d.getDate() + 1); if (d.getDay() !== 0 && d.getDay() !== 6) uteis++; }
    return d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
  }
  function renderPreco() {
    const m = modeloAtual();
    const unit = Loja.precoUnitario(m.preco, est.quantidade);
    const total = Math.round(unit * est.quantidade * 100) / 100;
    $('#est-preco').innerHTML =
      `<strong>${Loja.brl(unit)}</strong> por peça em ${est.quantidade} peças · total estimado <strong>${Loja.brl(total)}</strong>` +
      (total >= Loja.FRETE_GRATIS_ACIMA ? ' · <strong>frete grátis</strong> neste valor' : ` · frete grátis a partir de ${Loja.brl(Loja.FRETE_GRATIS_ACIMA)}`) +
      `<br><small>Pedindo hoje, fica pronta por volta de <strong>${dataProntaTexto()}</strong> (10 dias úteis de produção).<br>${m.nome} · ${est.cor.nome} · ${GOLAS.find((g) => g.id === est.gola).nome} · ${TECNICAS.find((t) => t.id === est.tecnica).nome}. Mínimo de ${Loja.MINIMO} peças; 20, 50, 100, 200 e 500 peças pagam menos por unidade. Tamanhos e fechamento no passo seguinte.</small>`;
  }

  function renderControlesItem() {
    const item = itemSelecionado();
    const caixa = $('#est-item-controles');
    caixa.hidden = !item;
    if (!item) return;
    $('#est-item-nome').textContent = item.tipo === 'arte' ? `Imagem: ${item.nomeArquivo}` : `Texto: "${item.texto.split('\n')[0]}"`;
    const rotuloExcluir = $('#est-item-excluir-rotulo');
    if (rotuloExcluir) rotuloExcluir.textContent = item.tipo === 'arte' ? 'Excluir imagem' : 'Excluir texto';
    const tamanho = item.tipo === 'arte' ? item.largura : item.tamanho;
    const slider = $('#est-item-tamanho');
    slider.min = item.tipo === 'arte' ? 40 : 14;
    slider.max = item.tipo === 'arte' ? 380 : 190;
    slider.value = Math.round(tamanho);
    $('#est-item-rotacao').value = Math.round(item.rotacao);
  }

  /* ---------- Controles: modelo, gola, técnica, cor ---------- */
  const selModelo = $('#est-modelo');
  Loja.CATALOGO.filter((p) => !p.kit).forEach((p) => { // kit de time monta na aba Pedido, não no mockup de camiseta
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = `${p.nome} — ${p.precoMax ? 'a partir de ' : ''}${Loja.brl(p.preco)}/peça`;
    selModelo.appendChild(opt);
  });
  selModelo.value = est.modeloId;
  selModelo.addEventListener('change', () => { est.modeloId = selModelo.value; render(); });

  function montarOpcoes(containerId, opcoes, chave) {
    const el = $(containerId);
    opcoes.forEach((op) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'est-opcao' + (est[chave] === op.id ? ' ativa' : '');
      b.dataset.valor = op.id;
      b.innerHTML = `<strong>${esc(op.nome)}</strong><small>${esc(op.desc)}</small>`;
      b.addEventListener('click', () => {
        est[chave] = op.id;
        el.querySelectorAll('.est-opcao').forEach((x) => x.classList.toggle('ativa', x.dataset.valor === op.id));
        render();
      });
      el.appendChild(b);
    });
  }
  montarOpcoes('#est-golas', GOLAS, 'gola');
  montarOpcoes('#est-tecnicas', TECNICAS, 'tecnica');

  const coresEl = $('#est-cores');
  Loja.CORES.forEach((cor) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cor' + (cor === est.cor ? ' selecionada' : '');
    b.dataset.nome = cor.nome;
    b.innerHTML = `<span class="amostra" style="background:${cor.hex}"></span><span class="cor-nome">${cor.nome}</span>`;
    b.setAttribute('aria-label', 'Cor ' + cor.nome);
    b.addEventListener('click', () => selecionarCorEstudio(cor));
    coresEl.appendChild(b);
  });
  function selecionarCorEstudio(cor) {
    est.cor = cor;
    coresEl.querySelectorAll('.cor').forEach((x) => x.classList.toggle('selecionada', x.dataset.nome === cor.nome));
    const nomeCor = $('#est-cor-nome');
    if (nomeCor) nomeCor.textContent = cor.nome;
    render();
  }
  const nomeCorInicial = $('#est-cor-nome');
  if (nomeCorInicial) nomeCorInicial.textContent = est.cor.nome;

  document.querySelectorAll('[data-lado]').forEach((b) => b.addEventListener('click', () => trocarLado(b.dataset.lado)));
  const btnVirar = $('#est-virar');
  if (btnVirar) btnVirar.addEventListener('click', () => trocarLado(est.lado === 'frente' ? 'costas' : 'frente'));
  $('#est-quantidade').addEventListener('input', (e) => {
    est.quantidade = Math.max(Loja.MINIMO, Math.min(999, parseInt(e.target.value, 10) || Loja.MINIMO));
    renderPreco();
  });

  /* ---------- Imagens enviadas (manual e pelo chat) ---------- */
  function lerImagem(arquivo) {
    return new Promise((resolve) => {
      const leitor = new FileReader();
      leitor.onload = () => {
        const img = new Image();
        img.onload = () => resolve({
          nomeArquivo: arquivo.name, src: leitor.result,
          proporcao: img.naturalWidth / Math.max(1, img.naturalHeight),
        });
        img.onerror = () => resolve(null);
        img.src = leitor.result;
      };
      leitor.onerror = () => resolve(null);
      leitor.readAsDataURL(arquivo);
    });
  }

  /* Coloca uma imagem guardada/placeholder no lugar pedido. */
  const FATOR_TAMANHO = { pequena: 0.62, media: 1, grande: 1.35, enorme: 1.7 };
  function aplicarPosicaoArte(item, posicao, tamanho) {
    const p = POSICOES[posicao] || POSICOES.centro;
    item.x = p.x; item.y = p.y; item.posicao = posicao;
    if (tamanho) {
      const teto = posicao.startsWith('manga') ? 96 : 370;
      item.largura = Math.max(44, Math.min(teto, p.largura * (FATOR_TAMANHO[tamanho] || 1)));
    } else if (!item.largura) {
      item.largura = p.largura;
    }
  }
  function moverItemPara(item, ladoDestino, posicao, tamanho) {
    for (const lado of ['frente', 'costas']) {
      est.itens[lado] = est.itens[lado].filter((i) => i.id !== item.id);
    }
    aplicarPosicaoArte(item, posicao, tamanho);
    est.itens[ladoDestino].push(item);
    marcarUltimo(item, ladoDestino);
  }
  function placeholderExistente() {
    for (const lado of ['frente', 'costas']) {
      const item = est.itens[lado].find((i) => i.tipo === 'arte' && i.placeholder);
      if (item) return { item, lado };
    }
    return null;
  }

  /* Recebe imagens (várias de uma vez). origem 'chat': a primeira entra no
     lugar reservado ou no meio do lado atual, as outras ficam guardadas
     esperando o cliente dizer onde vão. origem 'manual': todas entram no
     lado atual, uma um pouquinho deslocada da outra. */
  async function receberImagens(arquivos, origem) {
    const imagens = (await Promise.all([...arquivos].map(lerImagem))).filter(Boolean);
    if (!imagens.length) {
      mostrarToast('Não consegui abrir essa imagem. Tenta mandar de novo, de preferência uma foto do celular.');
      dizerIA('Não consegui abrir essa imagem. Tenta mandar de novo, de preferência uma foto ou imagem do celular mesmo, que eu coloco pra você.');
      return;
    }
    if (origem === 'manual') {
      let ultimo = null;
      imagens.forEach((img, i) => {
        const reservado = placeholderExistente();
        if (reservado) {
          Object.assign(reservado.item, img, { placeholder: false });
          ultimo = reservado;
        } else {
          const item = novoItemArte({ ...img, posicao: est.lado === 'frente' ? 'centro' : 'costas-centro' });
          item.x += i * 26; item.y += i * 26;
          est.itens[est.lado].push(item);
          ultimo = { item, lado: est.lado };
        }
      });
      if (ultimo) marcarUltimo(ultimo.item, ultimo.lado);
      render();
      const palcoManual = document.getElementById('est-palco-wrap');
      if (palcoManual) palcoManual.scrollIntoView({ behavior: 'smooth', block: 'start' });
      mostrarToast(imagens.length > 1 ? `Coloquei suas ${imagens.length} imagens na camiseta. Arraste com o dedo pra arrumar.` : 'Sua imagem entrou na camiseta. Arraste com o dedo pra arrumar.');
      dizerIA(imagens.length > 1
        ? `Coloquei suas ${imagens.length} imagens na camiseta. Arraste com o dedo ou o mouse para arrumar, ou me diga onde cada uma fica — por exemplo: "essa no peito" e "a outra bem grande nas costas".`
        : 'Coloquei sua imagem na camiseta. Se quiser mudar de lugar, é só me dizer: "no peito", "bem grande no meio" ou "nas costas".');
      return;
    }
    /* chat */
    const [primeira, ...resto] = imagens;
    resto.forEach((img) => pendentes.push(img));
    const reservado = placeholderExistente();
    if (reservado) {
      Object.assign(reservado.item, primeira, { placeholder: false });
      marcarUltimo(reservado.item, reservado.lado);
      render();
      dizerIA('Recebi! Coloquei sua imagem bem no lugar que você tinha escolhido. Ficou bom assim?'
        + (resto.length ? ` A outra imagem ficou guardada aqui comigo: me diga onde ela vai, por exemplo "a outra bem grande nas costas".` : ' Se quiser, diga "deixar maior" ou "colocar nas costas".'));
    } else {
      const posicao = est.lado === 'frente' ? 'centro' : 'costas-centro';
      const item = novoItemArte({ ...primeira, posicao });
      est.itens[est.lado].push(item);
      marcarUltimo(item, est.lado);
      render();
      dizerIA(imagens.length > 1
        ? `Recebi suas ${imagens.length} imagens! Coloquei a primeira no meio ${est.lado === 'frente' ? 'da frente' : 'das costas'}. Me diga onde vai a outra — por exemplo: "a outra no peito" ou "a outra bem grande nas costas".`
        : `Recebi sua imagem e coloquei no meio ${est.lado === 'frente' ? 'da frente' : 'das costas'}. Quer ela em outro lugar? É só me dizer: "no peito", "bem grande" ou "nas costas".`);
    }
    renderChips(CHIPS_DEPOIS_DA_IMAGEM);
  }

  /* Upload por <label for="est-arte-input">: o toque abre o seletor de
     arquivo nativo do celular. Clique programático em input escondido
     não abria nada no aparelho do Flavio (teste real 14/12). */
  const inputArte = $('#est-arte-input');

  /* =====================================================================
     Nova arquitetura (3 testes reais derrubaram o sticky): camisa no
     fluxo normal no topo; chat da IA em TELA CHEIA (overlay) com campo
     fixo embaixo; botão flutuante "Ver a camisa" quando o palco sai
     da tela. Nada cobre nada: ou está o Estúdio, ou está o chat.
     ===================================================================== */
  const palcoWrap = document.getElementById('est-palco-wrap');
  const viewEstudio = document.querySelector('.view[data-view="estudio"]');
  const iaOverlay = document.getElementById('ia-overlay');
  const btnVerCamisa = document.getElementById('est-ver-camisa');
  /* Garantia de tela cheia: overlay e botão flutuante moram direto no
     <body>. Dentro da .view (animação com transform + rolagem própria)
     o position:fixed ficava preso à aba: topo e tabbar apareciam por
     cima do chat e o botão flutuante sumia atrás da tabbar. */
  if (iaOverlay && iaOverlay.parentNode !== document.body) document.body.appendChild(iaOverlay);
  if (btnVerCamisa && btnVerCamisa.parentNode !== document.body) document.body.appendChild(btnVerCamisa);
  let chatAberto = false;

  function ajustarAlturaChat() {
    /* Teclado aberto encolhe a área visível: a tela do chat acompanha,
       então o campo de texto fica sempre logo acima do teclado. */
    if (!iaOverlay) return;
    const vv = window.visualViewport;
    if (iaOverlay.style && iaOverlay.style.setProperty)
      iaOverlay.style.setProperty('--ia-altura', (vv ? vv.height : window.innerHeight) + 'px');
  }
  function atualizarBotaoVerCamisa() {
    if (!btnVerCamisa || !palcoWrap || !viewEstudio) return;
    const noEstudio = viewEstudio.classList.contains('ativa');
    const palcoForaDaTela = typeof palcoWrap.getBoundingClientRect === 'function'
      && palcoWrap.getBoundingClientRect().bottom < 70;
    btnVerCamisa.hidden = !(noEstudio && !chatAberto && palcoForaDaTela);
  }
  function abrirChatIA() {
    if (!iaOverlay) return;
    chatAberto = true;
    iaOverlay.hidden = false;
    document.body.classList.add('ia-aberto');
    ajustarAlturaChat();
    render(); /* miniatura atualizada com a camisa como está */
    atualizarBotaoVerCamisa();
    /* Sem foco automático: a cliente lê primeiro, toca no campo quando quiser escrever. */
    setTimeout(() => {
      ajustarAlturaChat();
      const corpo = document.getElementById('ia-corpo');
      if (corpo) corpo.scrollTop = corpo.scrollHeight;
    }, 300);
  }
  function fecharChatIA() {
    if (!iaOverlay) return;
    chatAberto = false;
    iaOverlay.hidden = true;
    document.body.classList.remove('ia-aberto');
    const campo = $('#ia-input');
    if (campo && document.activeElement === campo) campo.blur();
    /* volta pro Estúdio mostrando a camisa criada, no topo */
    if (palcoWrap && palcoWrap.scrollIntoView) palcoWrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(atualizarBotaoVerCamisa, 450);
  }
  ['est-falar-ia', 'est-falar-ia-2'].forEach((id) => {
    const b = document.getElementById(id);
    if (b) b.addEventListener('click', abrirChatIA);
  });
  const btnFecharIA = document.getElementById('ia-fechar');
  if (btnFecharIA) btnFecharIA.addEventListener('click', fecharChatIA);
  if (typeof document.addEventListener === 'function') document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && chatAberto) fecharChatIA();
  });
  if (btnVerCamisa) btnVerCamisa.addEventListener('click', () => {
    if (palcoWrap && palcoWrap.scrollIntoView) palcoWrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  if (viewEstudio) viewEstudio.addEventListener('scroll', atualizarBotaoVerCamisa, { passive: true });
  window.addEventListener('scroll', atualizarBotaoVerCamisa, { passive: true });
  window.addEventListener('hashchange', () => {
    /* trocou de aba com o chat aberto: fecha sem rolar pra camisa */
    if (chatAberto && viewEstudio && !viewEstudio.classList.contains('ativa')) {
      chatAberto = false;
      if (iaOverlay) iaOverlay.hidden = true;
      document.body.classList.remove('ia-aberto');
    }
    setTimeout(atualizarBotaoVerCamisa, 60);
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', () => {
      if (chatAberto) ajustarAlturaChat();
    });
  }
  inputArte.addEventListener('change', () => {
    /* Copiar ANTES de limpar: input.files é uma FileList viva e
       input.value='' a esvazia — era o bug que fazia a arte nunca
       entrar na camisa (vídeo do Flavio, 14/12). */
    const arquivos = [...inputArte.files];
    inputArte.value = '';
    if (arquivos.length) receberImagens(arquivos, 'manual');
  });

  /* Remover fundo branco da imagem (ajuda quem manda logo em JPG) */
  function removerFundoItem(item, aoTerminar) {
    if (!item || item.tipo !== 'arte' || !item.src) { if (aoTerminar) aoTerminar(false); return; }
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const dados = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const px = dados.data;
      for (let i = 0; i < px.length; i += 4) {
        const minimo = Math.min(px[i], px[i + 1], px[i + 2]);
        if (minimo > 235) px[i + 3] = 0;
        else if (minimo > 200) px[i + 3] = Math.round(px[i + 3] * (235 - minimo) / 35);
      }
      ctx.putImageData(dados, 0, 0);
      item.src = canvas.toDataURL('image/png');
      render();
      if (aoTerminar) aoTerminar(true);
    };
    img.onerror = () => { if (aoTerminar) aoTerminar(false); };
    img.src = item.src;
  }
  $('#est-remover-fundo').addEventListener('click', () => removerFundoItem(itemSelecionado()));

  /* Posições prontas para o item selecionado */
  const posicoesEl = $('#est-posicoes');
  Object.entries(POSICOES).forEach(([id, pos]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'est-chip'; b.textContent = pos.rotulo;
    b.addEventListener('click', () => {
      const item = itemSelecionado();
      const destinoLado = ladoDaPosicao(id);
      if (!item) { trocarLado(destinoLado); return; }
      moverItemPara(item, destinoLado, id, null);
      if (item.tipo === 'arte') item.largura = pos.largura;
      render();
    });
    posicoesEl.appendChild(b);
  });

  /* ---------- Texto manual ---------- */
  const selFonte = $('#est-texto-fonte');
  FONTES.forEach((f) => {
    const opt = document.createElement('option');
    opt.value = f.id; opt.textContent = f.nome;
    selFonte.appendChild(opt);
  });
  $('#est-texto-cor').value = '#14213d';
  $('#est-texto-adicionar').addEventListener('click', () => {
    const texto = $('#est-texto-input').value.trim();
    if (!texto) { $('#est-texto-input').focus(); return; }
    const item = novoItemTexto({
      texto,
      fonte: selFonte.value,
      cor: $('#est-texto-cor').value,
      tamanho: parseInt($('#est-texto-tamanho').value, 10) || 44,
      posicao: est.lado === 'frente' ? 'centro' : 'costas-centro',
      negrito: $('#est-texto-negrito').checked,
      contorno: $('#est-texto-contorno').checked,
    });
    est.itens[est.lado].push(item);
    marcarUltimo(item, est.lado);
    render();
  });

  /* Presets rápidos */
  function aplicarPreset(nome) {
    const contraste = corContraste(est.cor.hex);
    if (nome === 'time') {
      est.modeloId = 'dry-estampa-maior'; est.gola = 'careca'; est.tecnica = 'sublimada';
      est.itens.costas.push(novoItemTexto({ texto: 'NOME', cor: contraste, tamanho: 42, posicao: 'nome-costas' }));
      est.itens.costas.push(novoItemTexto({ texto: '10', cor: contraste, tamanho: 150, posicao: 'numero-costas' }));
      est.lado = 'costas';
    } else if (nome === 'empresa') {
      est.modeloId = 'piquet-polo'; est.gola = 'polo'; est.tecnica = 'dtf';
      est.itens.frente.push(novoItemArte({ nomeArquivo: 'logomarca', posicao: 'peito-esquerdo' }));
      est.itens.costas.push(novoItemTexto({ texto: 'SUA EMPRESA', fonte: 'moderna', cor: contraste, tamanho: 36, posicao: 'costas-centro' }));
      est.lado = 'frente';
    } else if (nome === 'aniversario') {
      est.modeloId = 'algodao-penteado'; est.gola = 'careca'; est.tecnica = 'dtf';
      est.itens.frente.push(novoItemTexto({ texto: 'FELIZ ANIVERSÁRIO!', cor: contraste, tamanho: 42, posicao: 'centro', y: 212 }));
      est.itens.frente.push(novoItemArte({ nomeArquivo: 'foto do aniversariante', posicao: 'centro' }));
      est.lado = 'frente';
    } else if (nome === 'cha-bebe') {
      est.modeloId = 'algodao-penteado'; est.gola = 'careca'; est.tecnica = 'dtf';
      est.itens.frente.push(novoItemTexto({ texto: 'CHÁ DE BEBÊ', cor: contraste, tamanho: 44, posicao: 'centro', y: 212 }));
      est.itens.frente.push(novoItemArte({ nomeArquivo: 'foto ou arte do chá', posicao: 'centro' }));
      est.itens.frente.push(novoItemTexto({ texto: 'FAMÍLIA REUNIDA', cor: contraste, tamanho: 30, posicao: 'frente-baixo' }));
      est.lado = 'frente';
    } else if (nome === 'formatura') {
      est.modeloId = 'algodao-301'; est.gola = 'careca'; est.tecnica = 'dtf';
      est.itens.frente.push(novoItemTexto({ texto: 'FORMANDOS', cor: contraste, tamanho: 46, posicao: 'centro', y: 212 }));
      est.itens.frente.push(novoItemTexto({ texto: 'NOSSA TURMA', cor: contraste, tamanho: 32, posicao: 'frente-baixo' }));
      est.itens.costas.push(novoItemTexto({ texto: 'SEU NOME', cor: contraste, tamanho: 36, posicao: 'nome-costas' }));
      est.lado = 'frente';
    } else if (nome === 'homenagem') {
      est.modeloId = 'algodao-301'; est.gola = 'careca'; est.tecnica = 'dtf';
      est.itens.frente.push(novoItemArte({ nomeArquivo: 'foto da homenagem', posicao: 'centro' }));
      est.itens.frente.push(novoItemTexto({ texto: 'SAUDADES ETERNAS', cor: contraste, tamanho: 38, posicao: 'frente-baixo' }));
      est.lado = 'frente';
    } else {
      est.modeloId = 'algodao-301'; est.gola = 'careca'; est.tecnica = 'silk';
      est.itens.frente.push(novoItemTexto({ texto: 'SUA FRASE AQUI', cor: contraste, tamanho: 54, posicao: 'centro' }));
      est.lado = 'frente';
    }
    sincronizarControles();
    render();
  }
  document.querySelectorAll('[data-preset]').forEach((b) =>
    b.addEventListener('click', () => aplicarPreset(b.dataset.preset)));

  const btnDesfazer = document.getElementById('est-desfazer');
  if (btnDesfazer) btnDesfazer.addEventListener('click', desfazer);
  const btnRefazer = document.getElementById('est-refazer');
  if (btnRefazer) btnRefazer.addEventListener('click', refazer);
  const btnCompartilhar = document.getElementById('est-compartilhar');
  if (btnCompartilhar) btnCompartilhar.addEventListener('click', async () => {
    try {
      const c = document.createElement('canvas'); c.width = 900; c.height = 960;
      const x = c.getContext('2d'); x.scale(1.5, 1.5); desenharLado(x, est.lado, {});
      const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
      const arquivo = new File([blob], 'minha-camiseta-mys.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [arquivo] })) {
        await navigator.share({ files: [arquivo], title: 'Minha camiseta MYS Estampa', text: 'Olha a camiseta que eu montei na MYS Estampa!' });
      } else {
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'minha-camiseta-mys.png'; a.click();
      }
    } catch (e) { /* pessoa cancelou o compartilhamento */ }
  });
  atualizarBotoesHistorico();


  function sincronizarControles() {
    selModelo.value = est.modeloId;
    document.querySelectorAll('#est-golas .est-opcao').forEach((x) => x.classList.toggle('ativa', x.dataset.valor === est.gola));
    document.querySelectorAll('#est-tecnicas .est-opcao').forEach((x) => x.classList.toggle('ativa', x.dataset.valor === est.tecnica));
    coresEl.querySelectorAll('.cor').forEach((x) => x.classList.toggle('selecionada', x.dataset.nome === est.cor.nome));
    const nomeCorSync = $('#est-cor-nome');
    if (nomeCorSync) nomeCorSync.textContent = est.cor.nome;
    const qtd = $('#est-quantidade');
    if (qtd) qtd.value = est.quantidade;
  }

  /* ---------- Controles do item selecionado ---------- */
  $('#est-item-tamanho').addEventListener('input', (e) => {
    const item = itemSelecionado(); if (!item) return;
    if (item.tipo === 'arte') item.largura = parseInt(e.target.value, 10);
    else item.tamanho = parseInt(e.target.value, 10);
    ultimoItemId = item.id;
    render();
  });
  $('#est-item-rotacao').addEventListener('input', (e) => {
    const item = itemSelecionado(); if (!item) return;
    item.rotacao = parseInt(e.target.value, 10);
    ultimoItemId = item.id;
    render();
  });
  const btnAbrirTexto = document.getElementById('est-abrir-texto');
  if (btnAbrirTexto) btnAbrirTexto.addEventListener('click', () => {
    const detalhes = $('#est-detalhes-arte');
    if (detalhes) detalhes.open = true;
    const campo = $('#est-texto-input');
    if (campo) { campo.scrollIntoView({ behavior: 'smooth', block: 'center' }); campo.focus(); }
  });
  const btnGirarItem = document.getElementById('est-item-girar');
  if (btnGirarItem) btnGirarItem.addEventListener('click', () => {
    const item = itemSelecionado(); if (!item) return;
    item.rotacao = ((item.rotacao || 0) + 15) % 360;
    ultimoItemId = item.id;
    render();
  });
  $('#est-item-centralizar').addEventListener('click', () => {
    const item = itemSelecionado(); if (!item) return;
    item.x = 300; item.posicao = est.lado === 'frente' ? 'centro' : 'costas-centro';
    render();
  });
  $('#est-item-duplicar').addEventListener('click', () => {
    const item = itemSelecionado(); if (!item) return;
    const copia = { ...item, id: ++seqItem, x: item.x + 24, y: item.y + 24 };
    est.itens[est.lado].push(copia);
    marcarUltimo(copia, est.lado);
    render();
  });
  function excluirItemSelecionado() {
    const item = itemSelecionado(); if (!item) return false;
    est.itens[est.lado] = est.itens[est.lado].filter((i) => i.id !== item.id);
    est.selecionadoId = null;
    if (ultimoItemId === item.id) ultimoItemId = null;
    render();
    return true;
  }
  $('#est-item-excluir').addEventListener('click', excluirItemSelecionado);
  $('#est-item-frente').addEventListener('click', () => {
    const item = itemSelecionado(); if (!item) return;
    est.itens[est.lado] = est.itens[est.lado].filter((i) => i.id !== item.id);
    est.itens[est.lado].push(item);
    render();
  });

  /* ---------- Toque no canvas: selecionar, arrastar, pinça ----------
     Um alvo só (o canvas), hit-test por geometria pura. Nada por cima
     capturando o toque, nenhum DOM recriado durante o gesto: durante o
     arrasto só desenhar() roda; render() completo no fim do gesto. */
  let gesto = null;
  const ponteiros = new Map();
  function pontoCanvas(evento) {
    const ret = canvasEstudio.getBoundingClientRect();
    return {
      x: (evento.clientX - ret.left) / ret.width * 600,
      y: (evento.clientY - ret.top) / ret.height * 640,
    };
  }
  function itemNoPonto(ponto) {
    const ctx = canvasEstudio.getContext('2d');
    const itens = est.itens[est.lado];
    for (let i = itens.length - 1; i >= 0; i--) {
      if (pontoNoItem(itens[i], ponto, caixaDesenho(ctx, itens[i]), 14)) return itens[i];
    }
    return null;
  }
  if (canvasEstudio && canvasEstudio.addEventListener) {
    canvasEstudio.addEventListener('pointerdown', (evento) => {
      evento.preventDefault();
      if (canvasEstudio.setPointerCapture) {
        try { canvasEstudio.setPointerCapture(evento.pointerId); } catch (e) { /* ok */ }
      }
      ponteiros.set(evento.pointerId, pontoCanvas(evento));
      const ponto = pontoCanvas(evento);
      if (ponteiros.size === 2) {
        const alvo = itemNoPonto(ponto) || itemSelecionado();
        if (alvo) {
          est.selecionadoId = alvo.id; ultimoItemId = alvo.id;
          const [a, b] = [...ponteiros.values()];
          gesto = { modo: 'pinca', item: alvo, dist: distancia(a, b) || 1,
            angulo: anguloEntre(a, b), tamanhoInicial: tamanhoAtual(alvo),
            rotacaoInicial: alvo.rotacao || 0 };
          desenhar();
        }
        return;
      }
      const selecionado = itemSelecionado();
      if (selecionado) {
        const ctx = canvasEstudio.getContext('2d');
        const alcas = posicaoAlcas(selecionado, caixaDesenho(ctx, selecionado));
        if (distancia(ponto, alcas.excluir) <= 34) {
          gesto = null;
          excluirItemSelecionado();
          return;
        }
        if (distancia(ponto, alcas.redimensionar) <= 30) {
          gesto = { modo: 'redimensionar', item: selecionado,
            distInicial: Math.max(24, distancia(ponto, selecionado)),
            tamanhoInicial: tamanhoAtual(selecionado) };
          return;
        }
        if (distancia(ponto, alcas.girar) <= 30) {
          gesto = { modo: 'girar', item: selecionado,
            anguloInicial: anguloEntre(selecionado, ponto),
            rotacaoInicial: selecionado.rotacao || 0 };
          return;
        }
      }
      const item = itemNoPonto(ponto);
      if (!item) { est.selecionadoId = null; gesto = null; render(); return; }
      est.selecionadoId = item.id;
      ultimoItemId = item.id;
      gesto = { modo: 'mover', item, inicio: ponto, itemX: item.x, itemY: item.y };
      render();
    });
    canvasEstudio.addEventListener('pointermove', (evento) => {
      if (!ponteiros.has(evento.pointerId)) return;
      evento.preventDefault();
      ponteiros.set(evento.pointerId, pontoCanvas(evento));
      if (!gesto) return;
      const item = gesto.item;
      if (gesto.modo === 'pinca' && ponteiros.size >= 2) {
        const [a, b] = [...ponteiros.values()];
        aplicarTamanho(item, tamanhoEscalado(item, gesto.tamanhoInicial, distancia(a, b) / gesto.dist));
        item.rotacao = Math.round(gesto.rotacaoInicial + (anguloEntre(a, b) - gesto.angulo));
      } else if (gesto.modo === 'mover') {
        const ponto = pontoCanvas(evento);
        item.x = gesto.itemX + (ponto.x - gesto.inicio.x);
        if (Math.abs(item.x - 300) < 8) item.x = 300; /* ímã no centro */
        item.y = gesto.itemY + (ponto.y - gesto.inicio.y);
        limitarPosicao(item);
        item.posicao = 'personalizada';
      } else if (gesto.modo === 'redimensionar') {
        const ponto = pontoCanvas(evento);
        aplicarTamanho(item, tamanhoEscalado(item, gesto.tamanhoInicial,
          distancia(ponto, item) / gesto.distInicial));
      } else if (gesto.modo === 'girar') {
        const ponto = pontoCanvas(evento);
        item.rotacao = Math.round(gesto.rotacaoInicial +
          (anguloEntre(item, ponto) - gesto.anguloInicial));
      }
      desenhar();
    });
    const fimGesto = (evento) => {
      if (evento) ponteiros.delete(evento.pointerId);
      if (ponteiros.size === 0) { gesto = null; render(); }
      else if (ponteiros.size < 2 && gesto && gesto.modo === 'pinca') { gesto = null; render(); }
    };
    canvasEstudio.addEventListener('pointerup', fimGesto);
    canvasEstudio.addEventListener('pointercancel', fimGesto);
  }

  /* ---------- Exportar mockup PNG (frente + costas) ---------- */
  async function exportarMockup() {
    /* Frente e costas com o mesmo modelo realista, fundo, luz e
       enquadramento: espera as fotos e máscaras dos DOIS lados (e as
       artes) carregarem antes de desenhar. Costas vazias mostram a
       camiseta realista vazia, nunca a silhueta chapada. */
    const fontes = ['frente', 'costas'].flatMap((lado) => {
      const arq = arquivoMockup(lado);
      return [arq, arq.replace('.jpg', '-mascara.png')];
    });
    ['frente', 'costas'].forEach((lado) => est.itens[lado].forEach((item) => {
      if (item.tipo === 'arte' && item.src) fontes.push(item.src);
    }));
    await Promise.all(fontes.map(aguardarImagem));
    const largura = 900; const altura = 960;
    const canvas = document.createElement('canvas');
    canvas.width = largura * 2; canvas.height = altura + 90;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f3f0ff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#2e1065';
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FRENTE', largura / 2, 62);
    ctx.fillText('COSTAS', largura + largura / 2, 62);
    ['frente', 'costas'].forEach((lado, i) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(i * largura + 24, 86, largura - 48, altura - 24);
      ctx.save();
      ctx.translate(i * largura + 60, 96);
      ctx.scale((largura - 120) / 600, (altura - 60) / 640);
      desenharLado(ctx, lado, { fundo: '#ffffff' });
      ctx.restore();
    });
    return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  }
  $('#est-exportar').addEventListener('click', async () => {
    const blob = await exportarMockup();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mockup-minha-camiseta.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    const nota = $('#est-exportar-nota');
    nota.hidden = false;
    nota.textContent = 'Mockup baixado. No fechamento pelo WhatsApp, anexe essa imagem e a arte original em boa qualidade.';
  });

  /* ---------- Fechar pedido / adicionar ao carrinho ---------- */
  $('#est-fechar').addEventListener('click', async () => {
    const resumo = resumoEstudio();
    Loja.aplicarEstudio({
      modeloId: est.modeloId,
      corNome: est.cor.nome,
      arteNome: resumo.artes[0] || null,
      resumo,
      quantidade: est.quantidade,
    });
    const nota = $('#est-exportar-nota');
    nota.hidden = false;
    nota.textContent = 'Mockup levado para o pedido abaixo. Baixe a imagem do mockup aqui no estúdio e anexe no WhatsApp junto com a arte original.';
  });

  function adicionarAoCarrinho() {
    const temElemento = ['frente','costas'].some((l) => est.itens[l].some((i) => !i.placeholder));
    if (!temElemento && typeof confirm === 'function'
      && confirm('Sua camiseta ainda está sem arte nem texto. Quer colocar no carrinho assim mesmo, pra mandar a arte depois no WhatsApp?') === false) return;
    fecharChatIA();
    const resumo = resumoEstudio();
    const unit = Loja.precoUnitario(modeloAtual().preco, est.quantidade);
    const pacote = {
      ...resumo,
      resumo,
      quantidade: est.quantidade,
      precoUnitarioEstimado: unit,
      totalEstimado: Math.round(unit * est.quantidade * 100) / 100,
    };
    if (typeof Loja.adicionarAoCarrinho === 'function') {
      Loja.adicionarAoCarrinho(pacote);
      dizerIA(`Pronto! Coloquei sua camiseta no carrinho: ${modeloAtual().nome}, cor ${est.cor.nome.toLowerCase()}, ${est.quantidade} peças por ${Loja.brl(pacote.totalEstimado)} no total estimado. Agora escolha os tamanhos (P, M, G...) e aperte o botão de fechar o pedido. Se quiser mudar alguma coisa na estampa, é só me falar antes.`);
    } else {
      Loja.aplicarEstudio({
        modeloId: est.modeloId,
        corNome: est.cor.nome,
        arteNome: resumo.artes[0] || null,
        resumo: pacote,
      });
      dizerIA('Pronto! Levei sua camiseta para a parte de fechar o pedido, logo abaixo. Agora escolha os tamanhos (P, M, G...), confira a quantidade e aperte o botão de fechar. Se quiser mudar alguma coisa na estampa, volta aqui e me fala.');
    }
  }
  function renderizarTextoPng(item) {
    return new Promise((resolve) => {
      const linhas = String(item.texto || '').split('\n');
      const fonte = FONTES.find((f) => f.id === item.fonte) || FONTES[0];
      const escala = 4; const tam = (item.tamanho || 44) * escala;
      const canvas = document.createElement('canvas');
      const ctx0 = canvas.getContext('2d');
      ctx0.font = `${item.negrito ? '800' : '400'} ${tam}px ${fonte.familia}`;
      const largura = Math.ceil(Math.max(...linhas.map((l) => ctx0.measureText(l).width), 10)) + 40;
      canvas.width = largura; canvas.height = Math.ceil(tam * 1.18 * linhas.length) + 40;
      const ctx = canvas.getContext('2d');
      ctx.font = `${item.negrito ? '800' : '400'} ${tam}px ${fonte.familia}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      linhas.forEach((linha, i) => {
        const y = 20 + tam * 1.18 * (i + 0.5);
        if (item.contorno) { ctx.lineWidth = tam / 12; ctx.strokeStyle = '#14213d'; ctx.strokeText(linha, largura / 2, y); }
        ctx.fillStyle = item.cor || '#14213d';
        ctx.fillText(linha, largura / 2, y);
      });
      canvas.toBlob(async (blob) => resolve(new Uint8Array(await blob.arrayBuffer())), 'image/png');
    });
  }
  /* Pacote da arte para a fábrica: mockup frente/costas corrigido +
     cada elemento em arquivo de impressão separado + resumo.
     O WhatsApp não anexa arquivo sozinho pelo link: o pacote baixa
     no celular do cliente e ele anexa na conversa já aberta.
     Chamado pelo botão do estúdio e também ao fechar o pedido. */
  /* Monta os arquivos do pacote sem baixar: cada elemento separado +
     mockup frente/costas + resumo. Usado pelo download do cliente e
     pelo envio direto à equipe ao fechar o pedido (ordem 28/12/2026:
     o resumo chega à equipe num anexo só, sem depender do cliente). */
  async function montarPacoteArtes() {
    const temElementoPacote = ['frente','costas'].some((l) => est.itens[l].some((i) => !i.placeholder));
    if (!temElementoPacote) return null;
    const resumo = resumoEstudio();
    const arquivos = [];
    for (const elemento of listarElementos(est.itens)) {
      arquivos.push({ nome: elemento.arquivo,
        dados: elemento.item.tipo === 'arte' ? dataUrlParaBytes(elemento.item.src)
          : await renderizarTextoPng(elemento.item) });
    }
    const criada = await exportarMockup();
    arquivos.push({ nome: 'camiseta-montada-frente-costas.png', dados: new Uint8Array(await criada.arrayBuffer()) });
    arquivos.push({ nome: 'resumo-pedido.txt', dados: new TextEncoder().encode(textoResumoPacote(resumo)) });
    return arquivos;
  }
  window.pacoteArtesMys = montarPacoteArtes;
  async function baixarPacoteArtes() {
    const arquivos = await montarPacoteArtes();
    if (!arquivos) { mostrarToast('Você ainda não colocou arte nem texto na camiseta. Envie sua arte ou peça pra IA montar, depois baixe o pacote.'); return false; }
    const zip = criarZip(arquivos);
    const url = URL.createObjectURL(new Blob([zip], { type: 'application/zip' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'artes-meu-pedido-mys.zip'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    mostrarToast('Baixei suas artes em arquivos separados. No WhatsApp, anexe o arquivo artes-meu-pedido-mys.zip na conversa.');
    dizerIA('Baixei o pacote com cada elemento em arquivo separado (artes originais e textos), a imagem da camiseta montada e o resumo com os tamanhos. Agora: 1) fecha o pedido pelo WhatsApp aqui da página; 2) na conversa, anexa esse arquivo artes-meu-pedido-mys.zip. Assim a fábrica recebe tudo pra imprimir do seu jeito.');
    /* Reforço: cópia no servidor da loja (pode sumir em deploy; oficial é o WhatsApp). */
    try {
      const totalBytes = arquivos.reduce((soma, x) => soma + x.dados.length, 0);
      if (totalBytes < 15 * 1024 * 1024) {
        const paraBase64 = (bytes) => {
          let bin = '';
          for (let i = 0; i < bytes.length; i += 32768) bin += String.fromCharCode(...bytes.subarray(i, i + 32768));
          return btoa(bin);
        };
        fetch('/api/artes', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pedidoId: 'pedido-' + Date.now().toString(36),
            arquivos: arquivos.map((x) => ({ nome: x.nome, dadosBase64: paraBase64(x.dados) })) }) }).catch(() => {});
      }
    } catch (e) { /* reforço opcional; o canal oficial é o WhatsApp */ }
    return true;
  }
  window.baixarPacoteArtesMys = baixarPacoteArtes;
  const btnPacote = $('#est-baixar-artes');
  if (btnPacote) btnPacote.addEventListener('click', () => { baixarPacoteArtes(); });
  const btnCarrinho = $('#est-adicionar-carrinho');
  if (btnCarrinho) btnCarrinho.addEventListener('click', adicionarAoCarrinho);

  /* =====================================================================
     CHAT DA IA DE CRIAÇÃO
     ===================================================================== */
  const iaMensagens = $('#ia-mensagens');
  const iaChips = $('#ia-chips');
  const iaInput = $('#ia-input');
  const iaEnviar = $('#ia-enviar');
  const iaAnexo = $('#ia-anexo');
  const iaAnexoInput = $('#ia-anexo-input');

  const CHIPS_INICIAIS = [
    'Colocar minha imagem no peito',
    'Imagem bem grande no meio da frente',
    'Escrever um nome nas costas',
    'Camisa preta',
    'Virar a camiseta',
    'Deixar maior',
  ];
  const CHIPS_DEPOIS_DA_IMAGEM = [
    'Colocar no peito',
    'Deixar bem grande no meio',
    'Colocar nas costas',
    'Deixar maior',
    'Tirar o fundo branco',
    'Virar a camiseta',
  ];

  function bolha(classe, texto) {
    if (!iaMensagens) return null;
    const div = document.createElement('div');
    div.className = 'ia-msg ' + classe;
    div.textContent = texto;
    iaMensagens.appendChild(div);
    rolarChatParaFim();
    return div;
  }

  function mostrarToast(texto) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = texto; t.hidden = false;
    clearTimeout(mostrarToast._timer);
    mostrarToast._timer = setTimeout(() => { t.hidden = true; }, 5200);
  }
  function dizerIA(texto) { bolha('ia', texto); }
  function rolarChatParaFim() {
    const corpo = document.getElementById('ia-corpo');
    if (corpo) corpo.scrollTop = corpo.scrollHeight;
  }

  function renderChips(lista) {
    if (!iaChips) return;
    iaChips.innerHTML = '';
    lista.forEach((rotulo) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ia-chip';
      b.textContent = rotulo;
      b.addEventListener('click', () => enviarComando(rotulo));
      iaChips.appendChild(b);
    });
  }

  /* Aplica as ações de interpretarComando ao estado. Tudo reflete nos
     controles manuais (sincronizarControles + render) e vice-versa. */
  function aplicarAcoes(acoes) {
    acoes.forEach((acao) => {
      switch (acao.tipo) {
        case 'cor': {
          const cor = Loja.CORES.find((c) => c.nome === acao.corNome);
          if (cor) selecionarCorEstudio(cor);
          break;
        }
        case 'modelo':
          if (Loja.CATALOGO.some((p) => p.id === acao.modeloId)) est.modeloId = acao.modeloId;
          break;
        case 'gola': est.gola = acao.gola; break;
        case 'tecnica': est.tecnica = acao.tecnica; break;
        case 'lado': est.lado = acao.lado; break;
        case 'virar': est.lado = est.lado === 'frente' ? 'costas' : 'frente'; break;
        case 'quantidade':
          est.quantidade = Math.max(Loja.MINIMO, Math.min(999, acao.quantidade));
          break;
        case 'limpar':
          est.itens.frente = []; est.itens.costas = [];
          pendentes.length = 0;
          est.selecionadoId = null; ultimoItemId = null;
          break;
        case 'posicionar-arte': {
          let item = null;
          if (acao.referencia === 'pendente') {
            const img = pendentes.shift();
            item = img ? novoItemArte({ ...img, posicao: acao.posicao })
              : novoItemArte({ nomeArquivo: 'sua imagem', posicao: acao.posicao });
            est.itens[acao.lado].push(item);
            aplicarPosicaoArte(item, acao.posicao, acao.tamanho);
            marcarUltimo(item, acao.lado);
          } else if (acao.referencia === 'ultima') {
            const ultimo = ultimoItem();
            const ultimaArte = ultimo && ultimo.item.tipo === 'arte' ? ultimo : null;
            if (ultimaArte) {
              moverItemPara(ultimaArte.item, acao.lado, acao.posicao, acao.tamanho);
            } else if (pendentes.length) {
              item = novoItemArte({ ...pendentes.shift(), posicao: acao.posicao });
              est.itens[acao.lado].push(item);
              aplicarPosicaoArte(item, acao.posicao, acao.tamanho);
              marcarUltimo(item, acao.lado);
            } else {
              item = novoItemArte({ nomeArquivo: 'sua imagem', posicao: acao.posicao });
              est.itens[acao.lado].push(item);
              aplicarPosicaoArte(item, acao.posicao, acao.tamanho);
              marcarUltimo(item, acao.lado);
            }
          } else { /* 'arte': pendente, senão a última, senão reserva o lugar */
            if (pendentes.length) {
              item = novoItemArte({ ...pendentes.shift(), posicao: acao.posicao });
              est.itens[acao.lado].push(item);
              aplicarPosicaoArte(item, acao.posicao, acao.tamanho);
              marcarUltimo(item, acao.lado);
            } else {
              const artes = [...est.itens.frente, ...est.itens.costas].filter((i) => i.tipo === 'arte');
              const existente = artes[artes.length - 1];
              if (existente) moverItemPara(existente, acao.lado, acao.posicao, acao.tamanho);
              else {
                item = novoItemArte({ nomeArquivo: 'sua imagem', posicao: acao.posicao });
                est.itens[acao.lado].push(item);
                aplicarPosicaoArte(item, acao.posicao, acao.tamanho);
                marcarUltimo(item, acao.lado);
              }
            }
          }
          break;
        }
        case 'adicionar-texto': {
          const baseTamanho = { 'nome-costas': 42, 'numero-costas': 150, 'peito-esquerdo': 26,
            'peito-direito': 26, 'centro': 48, 'costas-centro': 42, 'faixa': 44 }[acao.posicao] || 40;
          const tamanho = Math.round(baseTamanho * (FATOR_TAMANHO[acao.tamanho] || 1));
          /* Nome/número de verdade substitui o espaço reservado, sem duplicar. */
          const reservado = acao.papel && !acao.reservado
            ? est.itens[acao.lado].find((i) => i.tipo === 'texto' && i.papel === acao.papel && i.reservado)
            : null;
          if (reservado) {
            reservado.texto = acao.texto;
            reservado.reservado = false;
            if (acao.corHex) reservado.cor = acao.corHex;
            marcarUltimo(reservado, acao.lado);
          } else {
            const item = novoItemTexto({
              texto: acao.texto, posicao: acao.posicao, tamanho,
              cor: acao.corHex || corContraste(est.cor.hex),
            });
            item.papel = acao.papel || null;
            item.reservado = Boolean(acao.reservado);
            est.itens[acao.lado].push(item);
            marcarUltimo(item, acao.lado);
          }
          break;
        }
        case 'ajustar': {
          const alvo = (itemSelecionado() && { item: itemSelecionado(), lado: est.lado }) || ultimoItem();
          if (!alvo) break;
          const { item, lado } = alvo;
          est.lado = lado;
          if (acao.ajuste === 'maior') {
            if (item.tipo === 'arte') item.largura = Math.min(420, item.largura * 1.22);
            else item.tamanho = Math.min(210, Math.round(item.tamanho * 1.22));
          } else if (acao.ajuste === 'menor') {
            if (item.tipo === 'arte') item.largura = Math.max(36, item.largura / 1.22);
            else item.tamanho = Math.max(12, Math.round(item.tamanho / 1.22));
          } else if (acao.ajuste === 'cima') item.y = Math.max(90, item.y - 24);
          else if (acao.ajuste === 'baixo') item.y = Math.min(580, item.y + 24);
          else if (acao.ajuste === 'esquerda') item.x = Math.max(70, item.x - 24);
          else if (acao.ajuste === 'direita') item.x = Math.min(530, item.x + 24);
          else if (acao.ajuste === 'centralizar') item.x = 300;
          else if (acao.ajuste === 'girar') item.rotacao = (item.rotacao + (acao.graus || 10)) % 360;
          else if (acao.ajuste === 'duplicar') {
            const copia = { ...item, id: ++seqItem, x: Math.min(500, item.x + 28), y: Math.min(560, item.y + 28) };
            est.itens[lado].push(copia);
            marcarUltimo(copia, lado);
            break;
          } else if (acao.ajuste === 'remover') {
            est.itens[lado] = est.itens[lado].filter((i) => i.id !== item.id);
            est.selecionadoId = null;
            if (ultimoItemId === item.id) ultimoItemId = null;
            break;
          }
          if (['cima', 'baixo', 'esquerda', 'direita', 'centralizar'].includes(acao.ajuste)) {
            item.posicao = 'personalizada';
          }
          marcarUltimo(item, lado);
          break;
        }
        case 'remover-fundo': {
          const alvo = ultimoItem();
          const item = alvo && alvo.item.tipo === 'arte' && alvo.item.src ? alvo.item
            : [...est.itens.frente, ...est.itens.costas].filter((i) => i.tipo === 'arte' && i.src).pop();
          if (item) removerFundoItem(item);
          break;
        }
        case 'adicionar-carrinho':
          /* depois do render, para a confirmação sair com o estado final */
          setTimeout(adicionarAoCarrinho, 0);
          break;
        case 'info':
        default:
          break;
      }
    });
    sincronizarControles();
    render();
  }

  function enviarComando(texto) {
    const limpo = String(texto || '').trim();
    if (!limpo) return;
    bolha('eu', limpo);
    const resultado = interpretarComando(limpo, {
      cores: Loja.CORES,
      ladoAtual: est.lado,
      temArtePendente: pendentes.length > 0,
      temArte: [...est.itens.frente, ...est.itens.costas].some((i) => i.tipo === 'arte' && !i.placeholder),
      temUltimo: Boolean(ultimoItem() || itemSelecionado()),
    });
    aplicarAcoes(resultado.acoes);
    if (resultado.resposta) dizerIA(resultado.resposta);
    if (resultado.acoes.some((a) => a.tipo === 'criar-imagem')) {
      const div = bolha('ia', 'Sua camiseta criada (frente + costas):');
      if (div) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn btn-primario';
        b.textContent = 'Baixar a imagem da camiseta criada';
        b.style.cssText = 'display:block;margin-top:8px;min-height:52px;width:100%';
        b.addEventListener('click', async () => {
          const blob = await exportarMockup();
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = 'minha-camiseta-mys.png';
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 4000);
        });
        div.appendChild(b);
        rolarChatParaFim();
      }
    }
    if (resultado.acoes.some((a) => a.tipo === 'info' && a.assunto === 'preco')) {
      const unit = Loja.precoUnitario(modeloAtual().preco, est.quantidade);
      dizerIA(`Na sua montagem de agora (${modeloAtual().nome}, ${est.quantidade} peças), sai ${Loja.brl(unit)} por peça, ${Loja.brl(Math.round(unit * est.quantidade * 100) / 100)} no total estimado.`);
    }
  }

  if (iaEnviar && iaInput) {
    iaEnviar.addEventListener('click', () => {
      enviarComando(iaInput.value);
      iaInput.value = '';
      iaInput.focus();
    });
    iaInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        enviarComando(iaInput.value);
        iaInput.value = '';
      }
    });
  }
  if (iaAnexo && iaAnexoInput) {
    iaAnexoInput.addEventListener('change', () => {
      const arquivos = [...iaAnexoInput.files];
      iaAnexoInput.value = '';
      if (!arquivos || !arquivos.length) return;
      const div = bolha('eu', arquivos.length > 1 ? `Enviei ${arquivos.length} imagens` : 'Enviei uma imagem');
      if (div) {
        [...arquivos].slice(0, 4).forEach((arquivo) => {
          const img = document.createElement('img');
          img.alt = 'Imagem enviada';
          img.style.cssText = 'display:block;max-width:120px;max-height:120px;border-radius:8px;margin-top:6px';
          img.src = URL.createObjectURL(arquivo);
          div.appendChild(img);
        });
      }
      receberImagens(arquivos, 'chat');
    });
  }

  render();
  renderChips(CHIPS_INICIAIS);
  if (iaMensagens && !iaMensagens.children.length) {
    dizerIA('Oi! Eu crio a imagem da sua camiseta: me descreve como você quer (cor, frase, nome e número) ou manda a foto da estampa que eu monto a peça pronta, frente e costas, pra você baixar. Eu só crio camiseta, tá?  Me manda a foto ou a imagem da estampa que eu coloco pra você — é só apertar o botão de foto aqui embaixo. Depois é só me dizer onde ela fica: no peito, no meio da frente ou nas costas. Se preferir, toque numa das sugestões aqui embaixo.');
  }
}
