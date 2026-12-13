'use strict';
/* Estúdio de Criação de Camiseta da MYS Estamparia (Make Your Self) —
   o cliente monta a peça na própria loja:
   modelo/tecido, gola, técnica, cor, arte enviada posicionada na frente e nas
   costas (arrastar, redimensionar, girar), textos (nome, número, frase),
   assistente de montagem por ocasião e exportação do mockup em PNG.
   Sem custo de API: tudo roda no navegador do cliente. O mockup é ilustrativo;
   a arte final é conferida e aprovada no WhatsApp antes da produção. */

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

/* Posições prontas no desenho da peça (viewBox 600x640, centro x=300). */
const POSICOES = {
  'peito-esquerdo': { rotulo: 'Peito esquerdo', x: 388, y: 228, largura: 92 },
  'centro': { rotulo: 'Centro da frente', x: 300, y: 322, largura: 250 },
  'faixa': { rotulo: 'Faixa larga', x: 300, y: 300, largura: 330 },
  'costas-centro': { rotulo: 'Centro das costas', x: 300, y: 322, largura: 250 },
  'nome-costas': { rotulo: 'Nome nas costas', x: 300, y: 196, largura: 260 },
  'numero-costas': { rotulo: 'Número nas costas', x: 300, y: 345, largura: 170 },
};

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
    x: p.x, y: p.y, largura: p.largura, rotacao: 0, posicao };
}
function novoItemTexto({ texto, fonte = 'impacto', cor = '#14213d', tamanho = 44, posicao = 'centro', negrito = true, contorno = false, x = null, y = null }) {
  const p = POSICOES[posicao] || POSICOES.centro;
  return { id: ++seqItem, tipo: 'texto', texto: String(texto || 'Seu texto'), fonte, cor, tamanho,
    x: x === null ? p.x : x, y: y === null ? p.y : y, rotacao: 0, negrito, contorno, posicao };
}

/* Assistente de montagem: a partir das instruções do cliente (ocasião, cor,
   textos, tem logo) monta uma proposta completa e editável. Regras da casa,
   sem API externa e sem custo. */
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
    base.explicacao = 'Para time, montei Dry Fit com estampa maior e sublimação (cor viva que não racha no jogo), escudo no peito e nome + número nas costas. Clique no nome e no número para trocar pelos de cada jogador.';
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

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { GOLAS, TECNICAS, POSICOES, FONTES, luminancia, corContraste,
    tecnicaCompativel, variantePeca, montarProposta, descreverItens, novoItemArte, novoItemTexto };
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
    guias: true,
    quantidade: 20,
  };

  /* ---------- Desenho da peça (SVG) ---------- */
  function caminhoPeca(variante) {
    if (variante === 'regata') {
      return 'M238 78 L196 96 C186 150 188 196 196 232 L196 562 L404 562 L404 232 C412 196 414 150 404 96 L362 78';
    }
    if (variante === 'manga-longa') {
      return 'M242 80 L182 104 L108 470 L168 492 L186 300 L186 562 L414 562 L414 300 L432 492 L492 470 L418 104 L358 80';
    }
    if (variante === 'oversized') {
      return 'M240 82 L168 108 L76 228 L140 284 L172 240 L172 570 L428 570 L428 240 L460 284 L524 228 L432 108 L360 82';
    }
    return 'M242 80 L184 104 L94 216 L152 270 L186 230 L186 562 L414 562 L414 230 L448 270 L506 216 L416 104 L358 80';
  }

  function golaSVG(lado) {
    const escuro = luminancia(est.cor.hex) > 0.55 ? 'rgba(10,31,68,.28)' : 'rgba(255,255,255,.35)';
    if (lado === 'costas') {
      return `<path d="M242 80 Q300 112 358 80" fill="none" stroke="${escuro}" stroke-width="10"/>
              <path d="M242 80 Q300 112 358 80" fill="none" stroke="rgba(0,0,0,.18)" stroke-width="2"/>`;
    }
    if (est.gola === 'v') {
      return `<path d="M242 80 L300 182 L358 80" fill="none" stroke="${escuro}" stroke-width="13" stroke-linejoin="round"/>
              <path d="M242 80 L300 182 L358 80" fill="none" stroke="rgba(0,0,0,.16)" stroke-width="2"/>`;
    }
    if (est.gola === 'polo') {
      const c = est.cor.hex;
      return `<path d="M242 80 L300 168 L358 80 L330 72 L300 128 L270 72 Z" fill="${c}" stroke="rgba(0,0,0,.25)" stroke-width="2"/>
              <polygon points="242,80 300,168 276,196 232,104" fill="${c}" stroke="rgba(0,0,0,.3)" stroke-width="2"/>
              <polygon points="358,80 300,168 324,196 368,104" fill="${c}" stroke="rgba(0,0,0,.3)" stroke-width="2"/>
              <rect x="287" y="164" width="26" height="92" fill="${c}" stroke="rgba(0,0,0,.25)" stroke-width="2"/>
              <circle cx="300" cy="188" r="5" fill="rgba(0,0,0,.35)"/>
              <circle cx="300" cy="216" r="5" fill="rgba(0,0,0,.35)"/>
              <circle cx="300" cy="244" r="5" fill="rgba(0,0,0,.35)"/>`;
    }
    return `<path d="M242 80 Q300 146 358 80" fill="none" stroke="${escuro}" stroke-width="14"/>
            <path d="M242 80 Q300 146 358 80" fill="none" stroke="rgba(0,0,0,.16)" stroke-width="2"/>`;
  }

  function itemSVG(item, selecionado) {
    const rot = `rotate(${item.rotacao} ${item.x} ${item.y})`;
    let corpo = '';
    let larguraCaixa = 0; let alturaCaixa = 0;
    if (item.tipo === 'arte') {
      larguraCaixa = item.largura;
      alturaCaixa = item.largura / (item.proporcao || 1);
      if (item.src) {
        corpo = `<image href="${item.src}" x="${item.x - larguraCaixa / 2}" y="${item.y - alturaCaixa / 2}" width="${larguraCaixa}" height="${alturaCaixa}" preserveAspectRatio="xMidYMid meet"/>`;
      } else {
        corpo = `<rect x="${item.x - larguraCaixa / 2}" y="${item.y - alturaCaixa / 2}" width="${larguraCaixa}" height="${alturaCaixa}" rx="10" fill="rgba(255,255,255,.75)" stroke="#1d4fa1" stroke-width="2.5" stroke-dasharray="8 6"/>
          <text x="${item.x}" y="${item.y - 4}" text-anchor="middle" font-size="17" font-weight="700" fill="#0a1f44">sua arte aqui</text>
          <text x="${item.x}" y="${item.y + 20}" text-anchor="middle" font-size="13" fill="#51617d">${esc(item.nomeArquivo)}</text>`;
      }
    } else {
      const fonte = (FONTES.find((f) => f.id === item.fonte) || FONTES[0]).familia;
      const linhas = String(item.texto).split('\n');
      const alturaLinha = item.tamanho * 1.12;
      larguraCaixa = Math.max(...linhas.map((l) => l.length)) * item.tamanho * 0.62;
      alturaCaixa = alturaLinha * linhas.length;
      const y0 = item.y - alturaCaixa / 2 + item.tamanho * 0.85;
      corpo = `<text text-anchor="middle" font-family="${esc(fonte)}" font-size="${item.tamanho}" font-weight="${item.negrito ? '800' : '400'}" fill="${item.cor}" ${item.contorno ? `stroke="${corContraste(item.cor)}" stroke-width="${Math.max(1.5, item.tamanho / 18)}" paint-order="stroke"` : ''}>` +
        linhas.map((l, i) => `<tspan x="${item.x}" y="${y0 + i * alturaLinha}">${esc(l)}</tspan>`).join('') + '</text>';
    }
    const selecao = selecionado ? `
      <rect x="${item.x - larguraCaixa / 2 - 8}" y="${item.y - alturaCaixa / 2 - 8}" width="${larguraCaixa + 16}" height="${alturaCaixa + 16}" fill="none" stroke="#1d4fa1" stroke-width="2.5" stroke-dasharray="7 5" rx="8"/>
      <circle data-acao="redimensionar" cx="${item.x + larguraCaixa / 2 + 8}" cy="${item.y + alturaCaixa / 2 + 8}" r="13" fill="#1d4fa1" stroke="#fff" stroke-width="3" style="cursor:nwse-resize"/>
      <circle data-acao="girar" cx="${item.x}" cy="${item.y - alturaCaixa / 2 - 34}" r="13" fill="#0a1f44" stroke="#fff" stroke-width="3" style="cursor:grab"/>
      <line x1="${item.x}" y1="${item.y - alturaCaixa / 2 - 8}" x2="${item.x}" y2="${item.y - alturaCaixa / 2 - 22}" stroke="#0a1f44" stroke-width="2.5"/>` : '';
    return `<g data-item="${item.id}" transform="${rot}" style="cursor:move;touch-action:none">${corpo}${selecao}</g>`;
  }

  function svgPeca(lado, paraExportar) {
    const variante = variantePeca(est.modeloId);
    const d = caminhoPeca(variante);
    const fechamento = lado === 'frente' && est.gola === 'careca' ? 'Q300 146 242 80 Z'
      : lado === 'frente' && est.gola === 'v' ? 'L300 182 L242 80 Z'
      : lado === 'frente' && est.gola === 'polo' ? 'Q300 128 242 80 Z'
      : 'Q300 112 242 80 Z';
    const guias = (!paraExportar && est.guias) ? `
      <rect x="196" y="168" width="208" height="316" fill="none" stroke="#1d4fa1" stroke-opacity=".45" stroke-dasharray="7 6" stroke-width="2" rx="6"/>
      <text x="300" y="160" text-anchor="middle" font-size="14" fill="#1d4fa1" opacity=".8">área de impressão</text>
      ${lado === 'frente' ? '<rect x="348" y="192" width="80" height="72" fill="none" stroke="#1d4fa1" stroke-opacity=".35" stroke-dasharray="4 5" stroke-width="1.6" rx="6"/>' : ''}` : '';
    const itens = est.itens[lado].map((i) => itemSVG(i, !paraExportar && i.id === est.selecionadoId)).join('');
    return `<svg viewBox="0 0 600 640" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Mockup da camiseta, ${lado}">
      <defs>
        <linearGradient id="sombra-${lado}" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#000" stop-opacity=".20"/><stop offset=".22" stop-color="#000" stop-opacity="0"/>
          <stop offset=".5" stop-color="#fff" stop-opacity=".10"/><stop offset=".78" stop-color="#000" stop-opacity="0"/>
          <stop offset="1" stop-color="#000" stop-opacity=".20"/>
        </linearGradient>
        <linearGradient id="luz-${lado}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#fff" stop-opacity=".14"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/>
          <stop offset="1" stop-color="#000" stop-opacity=".12"/>
        </linearGradient>
      </defs>
      <ellipse cx="300" cy="592" rx="190" ry="20" fill="#0a1f44" opacity=".14"/>
      <path d="${d} ${fechamento}" fill="${est.cor.hex}" stroke="rgba(10,31,68,.35)" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="${d} ${fechamento}" fill="url(#sombra-${lado})"/>
      <path d="${d} ${fechamento}" fill="url(#luz-${lado})"/>
      <path d="M205 300 q14 90 4 190 M395 300 q-14 90 -4 190" fill="none" stroke="rgba(0,0,0,.07)" stroke-width="10" stroke-linecap="round"/>
      <path d="M230 470 q70 16 140 0" fill="none" stroke="rgba(0,0,0,.06)" stroke-width="8" stroke-linecap="round"/>
      <line x1="196" y1="540" x2="404" y2="540" stroke="rgba(0,0,0,.22)" stroke-width="2" stroke-dasharray="6 5"/>
      ${golaSVG(lado)}
      ${guias}
      ${itens}
    </svg>`;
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
      frente: descreverItens(est.itens.frente),
      costas: descreverItens(est.itens.costas),
      artes: [...est.itens.frente, ...est.itens.costas].filter((i) => i.tipo === 'arte').map((i) => i.nomeArquivo),
    };
  }
  function itemSelecionado() {
    return est.itens[est.lado].find((i) => i.id === est.selecionadoId) || null;
  }

  /* ---------- Renderização ---------- */
  function render() {
    $('#est-palco').innerHTML = svgPeca(est.lado, false);
    document.querySelectorAll('[data-lado]').forEach((b) => {
      const ativo = b.dataset.lado === est.lado;
      b.classList.toggle('ativo', ativo);
      b.setAttribute('aria-selected', ativo ? 'true' : 'false');
    });
    $('#est-lado-rotulo').textContent = est.lado === 'frente' ? 'Frente da peça' : 'Costas da peça';
    const compat = tecnicaCompativel(est.tecnica, est.modeloId, est.cor.hex);
    const aviso = $('#est-aviso-tecnica');
    aviso.hidden = compat.ok;
    aviso.textContent = compat.aviso;
    renderPreco();
    renderControlesItem();
  }

  function renderPreco() {
    const m = modeloAtual();
    const unit = Loja.precoUnitario(m.preco, est.quantidade);
    const total = Math.round(unit * est.quantidade * 100) / 100;
    $('#est-preco').innerHTML =
      `<strong>${Loja.brl(unit)}</strong> por peça em ${est.quantidade} peças · total estimado <strong>${Loja.brl(total)}</strong>` +
      (total >= Loja.FRETE_GRATIS_ACIMA ? ' · <strong>frete grátis</strong> neste valor' : ` · frete grátis a partir de ${Loja.brl(Loja.FRETE_GRATIS_ACIMA)}`) +
      `<br><small>${m.nome} · ${est.cor.nome} · ${GOLAS.find((g) => g.id === est.gola).nome} · ${TECNICAS.find((t) => t.id === est.tecnica).nome}. Mínimo de ${Loja.MINIMO} peças; 20+ e 50+ pagam menos por unidade. Tamanhos e fechamento no passo seguinte.</small>`;
  }

  function renderControlesItem() {
    const item = itemSelecionado();
    const caixa = $('#est-item-controles');
    caixa.hidden = !item;
    if (!item) return;
    $('#est-item-nome').textContent = item.tipo === 'arte' ? `Arte: ${item.nomeArquivo}` : `Texto: "${item.texto.split('\n')[0]}"`;
    const tamanho = item.tipo === 'arte' ? item.largura : item.tamanho;
    const slider = $('#est-item-tamanho');
    slider.min = item.tipo === 'arte' ? 40 : 14;
    slider.max = item.tipo === 'arte' ? 380 : 190;
    slider.value = Math.round(tamanho);
    $('#est-item-rotacao').value = Math.round(item.rotacao);
  }

  /* ---------- Controles: modelo, gola, técnica, cor ---------- */
  const selModelo = $('#est-modelo');
  Loja.CATALOGO.forEach((p) => {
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
    b.innerHTML = `<span class="amostra" style="background:${cor.hex}"></span>${cor.nome}`;
    b.addEventListener('click', () => selecionarCorEstudio(cor));
    coresEl.appendChild(b);
  });
  function selecionarCorEstudio(cor) {
    est.cor = cor;
    coresEl.querySelectorAll('.cor').forEach((x) => x.classList.toggle('selecionada', x.dataset.nome === cor.nome));
    render();
  }

  document.querySelectorAll('[data-lado]').forEach((b) => b.addEventListener('click', () => {
    est.lado = b.dataset.lado;
    est.selecionadoId = null;
    render();
  }));
  $('#est-guias').addEventListener('change', (e) => { est.guias = e.target.checked; render(); });
  $('#est-quantidade').addEventListener('input', (e) => {
    est.quantidade = Math.max(Loja.MINIMO, Math.min(999, parseInt(e.target.value, 10) || Loja.MINIMO));
    renderPreco();
  });

  /* ---------- Arte enviada pelo cliente ---------- */
  const inputArte = $('#est-arte-input');
  $('#est-arte-botao').addEventListener('click', () => inputArte.click());
  inputArte.addEventListener('change', () => {
    const arquivo = inputArte.files && inputArte.files[0];
    inputArte.value = '';
    if (!arquivo) return;
    const leitor = new FileReader();
    leitor.onload = () => {
      const img = new Image();
      img.onload = () => {
        const item = novoItemArte({
          nomeArquivo: arquivo.name,
          posicao: est.lado === 'frente' ? 'centro' : 'costas-centro',
          src: leitor.result,
          proporcao: img.naturalWidth / Math.max(1, img.naturalHeight),
        });
        est.itens[est.lado].push(item);
        est.selecionadoId = item.id;
        render();
      };
      img.src = leitor.result;
    };
    leitor.readAsDataURL(arquivo);
  });

  /* Remover fundo branco da logo (ajuda quem manda logo em JPG) */
  $('#est-remover-fundo').addEventListener('click', () => {
    const item = itemSelecionado();
    if (!item || item.tipo !== 'arte' || !item.src) return;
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
    };
    img.src = item.src;
  });

  /* Posições prontas para o item selecionado */
  const posicoesEl = $('#est-posicoes');
  Object.entries(POSICOES).forEach(([id, pos]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'est-chip'; b.textContent = pos.rotulo;
    b.addEventListener('click', () => {
      const item = itemSelecionado();
      const destinoLado = id.includes('costas') || id === 'nome-costas' || id === 'numero-costas' ? 'costas' : 'frente';
      if (!item) {
        est.lado = destinoLado;
        render();
        return;
      }
      if (destinoLado !== est.lado) {
        est.itens[est.lado] = est.itens[est.lado].filter((i) => i.id !== item.id);
        est.itens[destinoLado].push(item);
        est.lado = destinoLado;
      }
      item.x = pos.x; item.y = pos.y; item.posicao = id;
      if (item.tipo === 'arte') item.largura = pos.largura;
      render();
    });
    posicoesEl.appendChild(b);
  });

  /* ---------- Texto ---------- */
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
    est.selecionadoId = item.id;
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

  function sincronizarControles() {
    selModelo.value = est.modeloId;
    document.querySelectorAll('#est-golas .est-opcao').forEach((x) => x.classList.toggle('ativa', x.dataset.valor === est.gola));
    document.querySelectorAll('#est-tecnicas .est-opcao').forEach((x) => x.classList.toggle('ativa', x.dataset.valor === est.tecnica));
    coresEl.querySelectorAll('.cor').forEach((x) => x.classList.toggle('selecionada', x.dataset.nome === est.cor.nome));
  }

  /* ---------- Controles do item selecionado ---------- */
  $('#est-item-tamanho').addEventListener('input', (e) => {
    const item = itemSelecionado(); if (!item) return;
    if (item.tipo === 'arte') item.largura = parseInt(e.target.value, 10);
    else item.tamanho = parseInt(e.target.value, 10);
    render();
  });
  $('#est-item-rotacao').addEventListener('input', (e) => {
    const item = itemSelecionado(); if (!item) return;
    item.rotacao = parseInt(e.target.value, 10);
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
    est.selecionadoId = copia.id;
    render();
  });
  $('#est-item-excluir').addEventListener('click', () => {
    const item = itemSelecionado(); if (!item) return;
    est.itens[est.lado] = est.itens[est.lado].filter((i) => i.id !== item.id);
    est.selecionadoId = null;
    render();
  });
  $('#est-item-frente').addEventListener('click', () => {
    const item = itemSelecionado(); if (!item) return;
    est.itens[est.lado] = est.itens[est.lado].filter((i) => i.id !== item.id);
    est.itens[est.lado].push(item);
    render();
  });

  /* ---------- Arrastar / redimensionar / girar no palco ---------- */
  const palco = $('#est-palco');
  let arrasto = null;
  function pontoSVG(evento) {
    const svg = palco.querySelector('svg');
    const ret = svg.getBoundingClientRect();
    return {
      x: (evento.clientX - ret.left) / ret.width * 600,
      y: (evento.clientY - ret.top) / ret.height * 640,
    };
  }
  palco.addEventListener('pointerdown', (evento) => {
    const grupo = evento.target.closest('[data-item]');
    if (!grupo) { est.selecionadoId = null; render(); return; }
    const item = est.itens[est.lado].find((i) => i.id === Number(grupo.dataset.item));
    if (!item) return;
    est.selecionadoId = item.id;
    const p = pontoSVG(evento);
    const acao = evento.target.dataset ? evento.target.dataset.acao : null;
    arrasto = {
      item,
      modo: acao === 'redimensionar' ? 'redimensionar' : acao === 'girar' ? 'girar' : 'mover',
      inicioX: p.x, inicioY: p.y, itemX: item.x, itemY: item.y,
      larguraInicial: item.tipo === 'arte' ? item.largura : item.tamanho,
      rotacaoInicial: item.rotacao,
      anguloInicial: Math.atan2(p.y - item.y, p.x - item.x),
    };
    palco.setPointerCapture(evento.pointerId);
    render();
    evento.preventDefault();
  });
  palco.addEventListener('pointermove', (evento) => {
    if (!arrasto) return;
    const p = pontoSVG(evento);
    const { item } = arrasto;
    if (arrasto.modo === 'mover') {
      item.x = Math.max(90, Math.min(510, arrasto.itemX + (p.x - arrasto.inicioX)));
      item.y = Math.max(90, Math.min(580, arrasto.itemY + (p.y - arrasto.inicioY)));
      item.posicao = 'personalizada';
    } else if (arrasto.modo === 'redimensionar') {
      const escala = Math.max(0.25, (p.x - item.x) / Math.max(30, arrasto.inicioX - item.x || 30));
      if (item.tipo === 'arte') item.largura = Math.max(36, Math.min(420, arrasto.larguraInicial * escala));
      else item.tamanho = Math.max(12, Math.min(210, arrasto.larguraInicial * escala));
    } else {
      const angulo = Math.atan2(p.y - item.y, p.x - item.x);
      item.rotacao = Math.round(arrasto.rotacaoInicial + (angulo - arrasto.anguloInicial) * 180 / Math.PI);
    }
    render();
  });
  const fimArrasto = () => { arrasto = null; };
  palco.addEventListener('pointerup', fimArrasto);
  palco.addEventListener('pointercancel', fimArrasto);

  /* ---------- Assistente de montagem ---------- */
  const assistente = { ocasiao: 'time', estilo: 'chamativo' };
  function ligarChips(containerId, chave) {
    const el = $(containerId);
    el.querySelectorAll('[data-valor]').forEach((b) => b.addEventListener('click', () => {
      assistente[chave] = b.dataset.valor;
      el.querySelectorAll('[data-valor]').forEach((x) => x.classList.toggle('ativa', x.dataset.valor === b.dataset.valor));
    }));
  }
  ligarChips('#est-assistente-ocasiao', 'ocasiao');
  ligarChips('#est-assistente-estilo', 'estilo');

  $('#est-assistente-montar').addEventListener('click', () => {
    const proposta = montarProposta({
      ocasiao: assistente.ocasiao,
      estilo: assistente.estilo,
      corNome: est.cor.nome,
      corHex: est.cor.hex,
      texto: $('#est-assistente-texto').value,
      texto2: $('#est-assistente-texto2').value,
      temLogo: $('#est-assistente-logo').checked,
    });
    est.modeloId = proposta.modeloId;
    est.gola = proposta.gola;
    est.tecnica = proposta.tecnica;
    est.itens.frente = proposta.frente;
    est.itens.costas = proposta.costas;
    est.selecionadoId = null;
    est.lado = 'frente';
    const caixa = $('#est-assistente-resultado');
    caixa.hidden = false;
    caixa.innerHTML = `<strong>Proposta montada.</strong> ${esc(proposta.explicacao)}<br>
      <small>Arraste os itens para ajustar, troque cor, gola, tecido e técnica nos controles abaixo. Se marcou que tem logo/foto, envie o arquivo em "Enviar minha arte" e posicione onde quiser.</small>`;
    sincronizarControles();
    render();
    document.getElementById('est-palco-wrap').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  /* ---------- Exportar mockup PNG (frente + costas) ---------- */
  function svgParaImagem(svgTexto) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgTexto);
    });
  }
  async function exportarMockup() {
    const largura = 900; const altura = 960;
    const canvas = document.createElement('canvas');
    canvas.width = largura * 2; canvas.height = altura + 90;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0a1f44';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FRENTE', largura / 2, 62);
    ctx.fillText('COSTAS', largura + largura / 2, 62);
    for (const [i, lado] of ['frente', 'costas'].entries()) {
      const img = await svgParaImagem(svgPeca(lado, true));
      ctx.fillStyle = '#f4f7fc';
      ctx.fillRect(i * largura + 24, 86, largura - 48, altura - 24);
      ctx.drawImage(img, i * largura + 60, 96, largura - 120, altura - 60);
    }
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

  /* ---------- Fechar pedido com o mockup ---------- */
  $('#est-fechar').addEventListener('click', async () => {
    const resumo = resumoEstudio();
    const primeiraArte = resumo.artes[0] || null;
    Loja.aplicarEstudio({
      modeloId: est.modeloId,
      corNome: est.cor.nome,
      arteNome: primeiraArte,
      resumo,
    });
    const nota = $('#est-exportar-nota');
    nota.hidden = false;
    nota.textContent = 'Mockup levado para o pedido abaixo. Baixe a imagem do mockup aqui no estúdio e anexe no WhatsApp junto com a arte original.';
  });

  render();
}
