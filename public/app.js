'use strict';
/* Loja de camisetas personalizadas — catálogo, configurador e fechamento no WhatsApp.
   Preços definidos pelo Flavio (custo x 1,6). Desconto de volume proporcional,
   conferido nos exemplos reais: PV estampada R$ 40,00 -> 20 peças R$ 36,90 e
   50 peças R$ 32,90; Dry Fit básico R$ 38,90 -> 20 peças R$ 35,90 (lote R$ 718,00). */

const CATALOGO = [
  { id: 'algodao-301', nome: 'Algodão fio 30.1', categoria: 'algodao', tag: 'Mais pedida', preco: 26.90, precoMax: 32.90,
    desc: 'A clássica de algodão para grupo, evento e frase. Boa caimento e preço de fábrica para pedidos em quantidade.' },
  { id: 'algodao-penteado', nome: 'Algodão penteado', categoria: 'algodao', tag: 'Premium', preco: 42.90,
    desc: 'Fio penteado, toque mais macio e acabamento superior. Para quem quer a camiseta com cara de loja.' },
  { id: 'algodao-pima', nome: 'Algodão Pima', categoria: 'algodao', tag: 'Premium', preco: 40.90, precoMax: 42.90,
    desc: 'Algodão Pima de fibra longa: maciez e durabilidade acima da média, ideal para marca própria e presente.' },
  { id: 'pv-lisa', nome: 'Malha PV lisa', categoria: 'empresa', tag: 'Uniforme', preco: 30.90,
    desc: 'Poliviscose resistente, não amassa fácil e aguenta o uso diário do uniforme da equipe.' },
  { id: 'pv-estampada', nome: 'Malha PV estampada', categoria: 'empresa', tag: 'Custo-benefício', preco: 40.00,
    desc: 'A queridinha dos pedidos em grupo: malha PV com a sua estampa, sublimação com cor viva que não racha.' },
  { id: 'oversized', nome: 'Oversized algodão', categoria: 'algodao', tag: 'Estilo', preco: 26.90, precoMax: 41.90,
    desc: 'Modelagem ampla e moderna, do jeito que a turma gosta. Veste solta, confira a tabela de medidas.' },
  { id: 'piquet-polo', nome: 'Piquet polo', categoria: 'empresa', tag: 'Empresa', preco: 71.90,
    desc: 'Camisa polo piquet para uniforme com presença: recepção, vendas, feira e equipe que atende o público.' },
  { id: 'dry-basico', nome: 'Dry Fit básico liso', categoria: 'esportivo', tag: 'Esporte', preco: 38.90,
    desc: 'Tecido leve que respira e seca rápido. Base perfeita para time, corrida e academia.' },
  { id: 'dry-dtf-pequeno', nome: 'Dry Fit com DTF pequeno', categoria: 'esportivo', tag: 'Esporte', preco: 46.90,
    desc: 'Dry Fit com estampa DTF pequena no peito: escudo, logo ou nome, com acabamento limpo.' },
  { id: 'dry-estampa-maior', nome: 'Dry Fit estampa maior', categoria: 'esportivo', tag: 'Time completo', preco: 57.90, precoMax: 67.90,
    desc: 'Estampa grande na frente e/ou costas, do jeito do uniforme de time: patrocínio, número e nome.' },
  { id: 'uv-regata', nome: 'UV50+ regata', categoria: 'uv', tag: 'Proteção UV', preco: 64.90,
    desc: 'Regata Dry Fit com proteção UV50+ para treino, praia, obra e trabalho ao ar livre.' },
  { id: 'uv-personalizada', nome: 'UV50+ personalizada', categoria: 'uv', tag: 'Proteção UV', preco: 79.90,
    desc: 'Camiseta UV50+ personalizada com a sua arte. Proteção do sol com a identidade do grupo.' },
  { id: 'uv-manga-longa', nome: 'Manga longa UV50+ personalizada', categoria: 'uv', tag: 'Proteção UV', preco: 112.90,
    desc: 'Manga longa com proteção UV50+ e personalização completa. A favorita de pesca, agro e trabalho externo.' },
  { id: 'uv-outro-fornecedor', nome: 'UV personalizada premium', categoria: 'uv', tag: 'Premium', preco: 144.90,
    desc: 'Linha UV personalizada de fornecedor premium, para quem quer o tecido mais top da categoria.' },
];

const CORES = [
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

const TAMANHOS = ['P', 'M', 'G', 'GG', 'XG'];
const MINIMO = 10;
const FRETE_GRATIS_ACIMA = 499;

/* Desconto de volume: fatores conferidos nos exemplos reais do Flavio. */
function precoUnitario(precoBase, quantidade) {
  let fator = 1;
  if (quantidade >= 50) fator = 0.8225;       // R$ 40,00 -> R$ 32,90
  else if (quantidade >= 20) fator = 0.9225;  // R$ 40,00 -> R$ 36,90 | R$ 38,90 -> R$ 35,90
  return Math.round(precoBase * fator * 10) / 10;
}

/* Estimativa simples de frete pela região do CEP (origem: Contagem, MG).
   Valor final é confirmado no WhatsApp antes do pagamento. */
function estimarFrete(cep, subtotal) {
  if (subtotal >= FRETE_GRATIS_ACIMA) return 0;
  const digitos = String(cep || '').replace(/\D/g, '');
  if (digitos.length < 5) return null; // sem CEP, frete a calcular
  const regiao = digitos[0];
  const tabela = { '3': 19.90, '0': 24.90, '1': 24.90, '2': 24.90, '8': 29.90, '9': 29.90, '4': 34.90, '5': 34.90, '6': 44.90, '7': 44.90 };
  return tabela[regiao] ?? 34.90;
}

function regraPagamento({ personalizada, cidade }) {
  const local = /contagem/i.test(cidade || '');
  if (personalizada) return '100% adiantado no Pix (pedido personalizado, para entrar em produção)';
  if (!local) return '100% adiantado no Pix antes do envio (pedido para fora da cidade)';
  return '50% de entrada no Pix e 50% antes da entrega (pedido liso em Contagem)';
}

/* Qual caminho o cliente usou: estúdio, arte pronta ou os dois. */
function caminhoTexto(p) {
  if (!p.personalizada) return null;
  if (p.estudio && p.arteNome && !p.arteDoEstudio) return 'montei a camiseta no Estúdio de Criação da MYS Estampa e também tenho a arte pronta para enviar';
  if (p.estudio) return 'montei a camiseta no Estúdio de Criação da MYS Estampa';
  if (p.arteNome) return 'já tenho minha arte/foto pronta, feita fora do aplicativo (não montei no estúdio)';
  return 'ainda vou enviar a arte ou quero ajuda para montar';
}

function brl(valor) {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { CATALOGO, CORES, precoUnitario, estimarFrete, regraPagamento, caminhoTexto, MINIMO, FRETE_GRATIS_ACIMA };
}

/* ---------------- Interface (só no navegador) ---------------- */
if (typeof document !== 'undefined') {
  const $ = (s) => document.querySelector(s);
  const estado = {
    modelo: CATALOGO.find((p) => p.id === 'pv-estampada'),
    cor: CORES[0],
    personalizada: true,
    arteNome: null,
    quantidades: Object.fromEntries(TAMANHOS.map((t) => [t, 0])),
    whatsappLoja: null,
    estudio: null, // resumo do mockup montado no Estúdio de Criação (estudio.js)
  };
  estado.quantidades.M = 5; estado.quantidades.G = 5; // exemplo inicial já no mínimo

  /* Catálogo */
  function rotuloCategoria(c) {
    return { algodao: 'Algodão', esportivo: 'Dry Fit e esporte', uv: 'Proteção UV50+', empresa: 'Empresa e uniforme' }[c] || c;
  }
  function renderCatalogo(filtro) {
    const grade = $('#grade-produtos');
    grade.innerHTML = '';
    CATALOGO.filter((p) => filtro === 'todos' || p.categoria === filtro).forEach((p) => {
      const el = document.createElement('article');
      el.className = 'produto';
      const precoTxt = p.precoMax
        ? `<small>a partir de</small> ${brl(p.preco)} <small>até ${brl(p.precoMax)}</small>`
        : `${brl(p.preco)}`;
      el.innerHTML = `
        <span class="tag">${p.tag} · ${rotuloCategoria(p.categoria)}</span>
        <h3>${p.nome}</h3>
        <p>${p.desc}</p>
        <div class="preco">${precoTxt} <small>/ peça (10+)</small></div>
        <div class="volume">20+ peças: ${brl(precoUnitario(p.preco, 20))}/peça · 50+ peças: ${brl(precoUnitario(p.preco, 50))}/peça</div>
        <button class="btn btn-primario" type="button">Montar com este modelo</button>`;
      el.querySelector('button').addEventListener('click', () => {
        $('#cfg-modelo').value = p.id;
        trocarModelo(p.id);
        document.getElementById('montar').scrollIntoView({ behavior: 'smooth' });
      });
      grade.appendChild(el);
    });
  }
  document.querySelectorAll('.filtro').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('.filtro').forEach((x) => { x.classList.remove('ativo'); x.setAttribute('aria-selected', 'false'); });
    b.classList.add('ativo'); b.setAttribute('aria-selected', 'true');
    renderCatalogo(b.dataset.filtro);
  }));

  /* Configurador: modelo */
  const selModelo = $('#cfg-modelo');
  CATALOGO.forEach((p) => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = `${p.nome} — ${p.precoMax ? 'a partir de ' : ''}${brl(p.preco)}/peça`;
    selModelo.appendChild(opt);
  });
  selModelo.value = estado.modelo.id;
  function trocarModelo(id) {
    estado.modelo = CATALOGO.find((p) => p.id === id);
    $('#cfg-modelo-desc').textContent = estado.modelo.desc +
      (estado.modelo.precoMax ? ' O preço varia com tecido, cor e tamanho da estampa; o cálculo usa o valor inicial e o final é confirmado no WhatsApp.' : '');
    atualizar();
  }
  selModelo.addEventListener('change', () => trocarModelo(selModelo.value));

  /* Cores */
  const coresEl = $('#cfg-cores');
  function selecionarCor(cor) {
    estado.cor = cor;
    coresEl.querySelectorAll('.cor').forEach((x) => {
      const ativa = x.dataset.nome === cor.nome;
      x.classList.toggle('selecionada', ativa);
      x.setAttribute('aria-checked', ativa ? 'true' : 'false');
    });
    atualizar();
  }
  CORES.forEach((cor) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'cor' + (cor === estado.cor ? ' selecionada' : '');
    b.dataset.nome = cor.nome;
    b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', cor === estado.cor ? 'true' : 'false');
    b.innerHTML = `<span class="amostra" style="background:${cor.hex}"></span>${cor.nome}`;
    b.addEventListener('click', () => selecionarCor(cor));
    coresEl.appendChild(b);
  });

  /* Estampa e arte */
  document.querySelectorAll('input[name="estampa"]').forEach((r) => r.addEventListener('change', () => {
    estado.personalizada = r.value === 'personalizada' && r.checked;
    $('#bloco-arte').hidden = !estado.personalizada;
    atualizar();
  }));
  const inputArte = $('#cfg-arte');
  inputArte.addEventListener('change', () => {
    const arquivo = inputArte.files && inputArte.files[0];
    if (!arquivo) return;
    estado.arteNome = arquivo.name;
    estado.arteDoEstudio = false; // caminho "já tenho minha arte/foto pronta"
    $('#arte-nome').textContent = arquivo.name;
    $('#arte-info').hidden = false;
    const leitor = new FileReader();
    leitor.onload = () => {
      const img = $('#previa-arte');
      img.setAttribute('href', leitor.result);
      img.hidden = false;
      $('#previa-placeholder').hidden = true;
    };
    leitor.readAsDataURL(arquivo);
    atualizar();
  });
  $('#arte-remover').addEventListener('click', () => {
    estado.arteNome = null;
    estado.arteDoEstudio = false;
    inputArte.value = '';
    $('#arte-info').hidden = true;
    const img = $('#previa-arte');
    img.hidden = true; img.removeAttribute('href');
    $('#previa-placeholder').hidden = false;
    atualizar();
  });

  /* Tamanhos */
  const tamEl = $('#cfg-tamanhos');
  TAMANHOS.forEach((t) => {
    const div = document.createElement('div');
    div.className = 'tamanho';
    div.innerHTML = `<strong>${t}</strong><div class="stepper">
      <button type="button" data-acao="menos" aria-label="Diminuir tamanho ${t}">−</button>
      <input type="number" min="0" max="999" value="${estado.quantidades[t]}" inputmode="numeric" aria-label="Quantidade tamanho ${t}">
      <button type="button" data-acao="mais" aria-label="Aumentar tamanho ${t}">+</button></div>`;
    const input = div.querySelector('input');
    div.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      const delta = b.dataset.acao === 'mais' ? 1 : -1;
      estado.quantidades[t] = Math.max(0, Math.min(999, estado.quantidades[t] + delta));
      input.value = estado.quantidades[t];
      atualizar();
    }));
    input.addEventListener('input', () => {
      estado.quantidades[t] = Math.max(0, Math.min(999, parseInt(input.value, 10) || 0));
      atualizar();
    });
    tamEl.appendChild(div);
  });

  ['cfg-nome', 'cfg-whats', 'cfg-cidade', 'cfg-cep', 'cfg-obs'].forEach((id) =>
    document.getElementById(id).addEventListener('input', atualizar));
  $('#cfg-cep').addEventListener('input', (e) => {
    const d = e.target.value.replace(/\D/g, '').slice(0, 8);
    e.target.value = d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d;
  });

  function pedidoAtual() {
    const totalPecas = TAMANHOS.reduce((s, t) => s + estado.quantidades[t], 0);
    const unitario = precoUnitario(estado.modelo.preco, totalPecas);
    const subtotal = Math.round(unitario * totalPecas * 100) / 100;
    const cep = $('#cfg-cep').value;
    const frete = estimarFrete(cep, subtotal);
    const cidade = $('#cfg-cidade').value.trim();
    return {
      modelo: estado.modelo, cor: estado.cor.nome, personalizada: estado.personalizada,
      arteNome: estado.arteNome, arteDoEstudio: Boolean(estado.arteDoEstudio),
      quantidades: { ...estado.quantidades },
      totalPecas, unitario, subtotal, frete,
      total: subtotal + (frete || 0),
      nome: $('#cfg-nome').value.trim(), whats: $('#cfg-whats').value.trim(),
      cidade, cep, obs: $('#cfg-obs').value.trim(),
      estudio: estado.estudio,
      pagamento: regraPagamento({ personalizada: estado.personalizada, cidade }),
    };
  }

  function atualizar() {
    const p = pedidoAtual();
    $('#previa-corpo').setAttribute('fill', estado.cor.hex);
    const gradeTxt = TAMANHOS.filter((t) => p.quantidades[t] > 0)
      .map((t) => `${t}: ${p.quantidades[t]}`).join(' · ') || 'nenhum tamanho ainda';
    const desconto = p.totalPecas >= 50 ? ' (desconto de volume 50+ aplicado)'
      : p.totalPecas >= 20 ? ' (desconto de volume 20+ aplicado)' : '';
    const freteTxt = p.frete === 0 ? 'Grátis (acima de R$ 499)'
      : p.frete === null ? 'Informe o CEP para estimar' : `${brl(p.frete)} (estimativa)`;
    $('#resumo-linhas').innerHTML = `
      <div><dt>Modelo</dt><dd>${p.modelo.nome}</dd></div>
      <div><dt>Cor</dt><dd>${p.cor}</dd></div>
      <div><dt>Estampa</dt><dd>${p.personalizada ? (p.arteNome ? 'Personalizada, arte enviada' : 'Personalizada, arte a enviar') : 'Lisa, sem estampa'}</dd></div>
      ${p.estudio ? `<div><dt>Mockup do estúdio</dt><dd>${p.estudio.golaNome} · ${p.estudio.tecnicaNome}</dd></div>` : ''}
      <div><dt>Tamanhos</dt><dd>${gradeTxt}</dd></div>
      <div><dt>Quantidade</dt><dd>${p.totalPecas} peças</dd></div>
      <div><dt>Preço por peça</dt><dd>${brl(p.unitario)}${desconto}</dd></div>
      <div><dt>Subtotal</dt><dd>${brl(p.subtotal)}</dd></div>
      <div><dt>Frete</dt><dd>${freteTxt}</dd></div>`;
    $('#resumo-total').textContent = brl(p.total) + (p.frete === null ? ' + frete' : '');
    $('#resumo-pagamento').textContent = 'Pagamento: ' + p.pagamento + '. Produção em 10 dias úteis após aprovação da arte e confirmação do pagamento.';
    const alerta = $('#resumo-alerta');
    const btn = $('#btn-fechar');
    if (p.totalPecas < MINIMO) {
      alerta.textContent = `Faltam ${MINIMO - p.totalPecas} peça(s) para o pedido mínimo de ${MINIMO}.`;
      btn.disabled = true;
    } else if (!estado.whatsappLoja) {
      alerta.textContent = 'O fechamento pelo WhatsApp está sendo configurado. Volte em instantes ou fale com a fábrica pelos canais do perfil.';
      btn.disabled = true;
    } else {
      alerta.textContent = '';
      btn.disabled = false;
    }
    $('#barra-qtd').textContent = `${p.totalPecas} peça(s)`;
    $('#barra-total').textContent = brl(p.total);
    $('#barra-mobile').hidden = p.totalPecas === 0;
  }

  function mensagemWhatsApp(p) {
    const gradeTxt = TAMANHOS.filter((t) => p.quantidades[t] > 0)
      .map((t) => `${t}: ${p.quantidades[t]}`).join(', ');
    const linhas = [
      'Olá, MYS Estampa! Montei um pedido de camisetas e quero fechar:',
      '',
      `Modelo: ${p.modelo.nome}`,
      `Cor: ${p.cor}`,
      `Estampa: ${p.personalizada ? 'personalizada' : 'lisa, sem estampa'}`,
      p.personalizada ? `Caminho: ${caminhoTexto(p)}` : null,
      p.personalizada ? `Arte: ${p.arteNome ? `já escolhi o arquivo "${p.arteNome}" na página (envio aqui na conversa)` : 'ainda vou enviar / quero ajuda para montar'}` : null,
      ...(p.estudio ? [
        '',
        'Montei a camiseta no Estúdio de Criação da MYS Estampa:',
        `Gola: ${p.estudio.golaNome}`,
        `Técnica: ${p.estudio.tecnicaNome}`,
        p.estudio.frente && p.estudio.frente.length ? `Frente: ${p.estudio.frente.join('; ')}` : 'Frente: sem estampa',
        p.estudio.costas && p.estudio.costas.length ? `Costas: ${p.estudio.costas.join('; ')}` : 'Costas: sem estampa',
        'Vou anexar aqui na conversa a imagem do mockup (frente e costas) e a arte original em boa qualidade.',
        '',
      ] : []),
      `Tamanhos: ${gradeTxt}`,
      `Quantidade total: ${p.totalPecas} peças`,
      `Preço por peça: ${brl(p.unitario)}`,
      `Subtotal: ${brl(p.subtotal)}`,
      `Frete: ${p.frete === 0 ? 'grátis (pedido acima de R$ 499)' : p.frete === null ? 'a calcular pelo CEP' : brl(p.frete) + ' (estimativa da página)'}`,
      `Total estimado: ${brl(p.total)}${p.frete === null ? ' + frete' : ''}`,
      `Pagamento: ${p.pagamento}`,
      'Prazo: produção em 10 dias úteis após aprovação da arte e confirmação do pagamento.',
      p.nome ? `Nome: ${p.nome}` : null,
      p.cidade || p.cep ? `Entrega: ${[p.cidade, p.cep].filter(Boolean).join(' — CEP ')}` : null,
      p.obs ? `Observações: ${p.obs}` : null,
    ].filter(Boolean);
    return linhas.join('\n');
  }

  $('#btn-fechar').addEventListener('click', () => {
    const p = pedidoAtual();
    if (p.totalPecas < MINIMO || !estado.whatsappLoja) return;
    // Registra o pedido no servidor (apoio). Não bloqueia o WhatsApp se falhar.
    fetch('/api/pedidos', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nome: p.nome, whatsapp: p.whats, resumo: { ...p, modelo: p.modelo.nome } }),
    }).catch(() => {});
    const url = `https://wa.me/${estado.whatsappLoja}?text=${encodeURIComponent(mensagemWhatsApp(p))}`;
    window.open(url, '_blank', 'noopener');
  });

  /* Configuração da MYS Estampa (número de WhatsApp vem do servidor) */
  fetch('/api/config').then((r) => r.json()).then((cfg) => {
    estado.whatsappLoja = cfg.whatsappNumber || null;
    atualizar();
  }).catch(() => atualizar());

  /* Ponte com o Estúdio de Criação (estudio.js): o estúdio lê catálogo/cores/
     preços daqui e devolve as escolhas para este configurador fechar o pedido. */
  window.Loja = {
    CATALOGO, CORES, precoUnitario, brl, MINIMO, FRETE_GRATIS_ACIMA,
    aplicarEstudio({ modeloId, corNome, arteNome, resumo }) {
      if (modeloId && CATALOGO.some((p) => p.id === modeloId)) {
        selModelo.value = modeloId;
        estado.modelo = CATALOGO.find((p) => p.id === modeloId);
        $('#cfg-modelo-desc').textContent = estado.modelo.desc;
      }
      const cor = CORES.find((c) => c.nome === corNome);
      if (cor) estado.cor = cor;
      estado.personalizada = true;
      document.querySelectorAll('input[name="estampa"]').forEach((r) => { r.checked = r.value === 'personalizada'; });
      $('#bloco-arte').hidden = false;
      if (arteNome && !estado.arteNome) {
        estado.arteNome = arteNome;
        estado.arteDoEstudio = true;
        $('#arte-nome').textContent = arteNome + ' (enviada no estúdio)';
        $('#arte-info').hidden = false;
      }
      estado.estudio = resumo || null;
      selecionarCor(estado.cor); // atualiza amostras + resumo
      document.getElementById('montar').scrollIntoView({ behavior: 'smooth' });
    },
  };

  renderCatalogo('todos');
  trocarModelo(estado.modelo.id);
}

if (typeof window !== 'undefined' && typeof document !== 'undefined' && typeof window.addEventListener === 'function') {
  /* ---------------- PWA: baixar o app na tela inicial ----------------
     Mesmo padrão do TT Training: service worker com network-first para a
     loja nunca ficar presa numa versão velha, botão de instalação com
     beforeinstallprompt e instruções de fallback quando o navegador
     não oferece o prompt (iPhone, por exemplo). */
  let promptInstalar = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    promptInstalar = e;
  });
  window.addEventListener('appinstalled', () => {
    promptInstalar = null;
    document.body.classList.add('app-instalado');
  });
  if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) {
    document.body.classList.add('app-instalado');
  }
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').then((reg) => {
        // Checa atualização toda vez que a loja abre e recarrega quando
        // uma versão nova assume, para ninguém ficar preso na versão velha.
        reg.update().catch(() => {});
        let recarregando = false;
        navigator.serviceWorker.addEventListener('controllerchange', () => {
          if (recarregando) return;
          recarregando = true;
          window.location.reload();
        });
      }).catch(() => {});
    });
  }
  window.instalarApp = async function () {
    if (promptInstalar) {
      promptInstalar.prompt();
      const escolha = await promptInstalar.userChoice.catch(() => null);
      promptInstalar = null;
      if (escolha && escolha.outcome === 'accepted') {
        document.body.classList.add('app-instalado');
        return;
      }
      if (escolha && escolha.outcome === 'dismissed') return;
    }
    const ehIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const fundo = document.createElement('div');
    fundo.className = 'instalar-fundo';
    fundo.innerHTML = '<div class="instalar-caixa" role="dialog" aria-modal="true" aria-label="Baixar o app da MYS Estampa">' +
      '<h3>Baixar o app da MYS Estampa</h3>' +
      '<p>O app instala direto do navegador, sem loja e sem custo. Depois de instalar, a MYS Estampa abre em tela cheia com o ícone na tela inicial, como um aplicativo normal.</p>' +
      (ehIOS
        ? '<p><b>No iPhone (Safari):</b><br>1. Toque em <b>Compartilhar</b> (o quadrado com a seta).<br>2. Toque em <b>Adicionar à Tela de Início</b>.<br>3. Toque em <b>Adicionar</b>.</p>'
        : '<p><b>No Android (Chrome):</b><br>1. Toque nos <b>três pontinhos ⋮</b> no canto superior.<br>2. Toque em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.<br>3. Confirme em <b>Instalar</b>.</p>') +
      '<p>Se a opção não aparecer no menu, atualize a página e tente de novo: o navegador só oferece a instalação depois de carregar a loja por completo.</p>' +
      '<button class="btn btn-primario" type="button">Entendi</button></div>';
    fundo.addEventListener('click', (e) => {
      if (e.target === fundo || e.target.closest('button')) fundo.remove();
    });
    document.body.appendChild(fundo);
  };
}
