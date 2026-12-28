'use strict';
/* Loja de camisetas personalizadas — catálogo, configurador e fechamento no WhatsApp.
   Preços definidos pelo Flavio (custo x 1,6). Desconto por quantidade
   proporcional ao modelo, com piso no custo inferido (preço-base / 1,6):
   referência PV estampada R$ 40,00 -> 20 peças R$ 36,90, 50 R$ 32,90,
   100 R$ 30,90, 200 R$ 27,90 e 500 R$ 25,00 por peça. */

const CATALOGO = [
  { id: 'algodao-301', nome: 'Algodão fio 30.1', categoria: 'algodao', tag: 'Mais pedida', preco: 26.90, precoMax: 32.90,
    desc: 'A clássica de algodão para grupo, igreja, retiro, evento e frase. Boa caimento e preço de fábrica para pedidos em quantidade.' },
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
  { id: 'dry-estampa-maior', nome: 'Dry Fit todo sublimado', categoria: 'esportivo', tag: 'Time completo', preco: 57.90, precoMax: 67.90,
    desc: 'Sublimação na peça inteira: frente, costas e mangas com a sua arte, cor na peça toda, do jeito do uniforme de time e do abadá de bloco pro Carnaval — patrocínio, número e nome.' },
  { id: 'kit-time-promocional', nome: 'Kit completo de time — Promocional', categoria: 'esportivo', tag: 'Kit completo', preco: 120.00,
    kit: true, unidade: 'kit', minimo: 30, nomeExtra: null,
    busca: 'kit completo time futebol futsal uniforme short calcao meiao jogador escolinha colegio',
    desc: 'Camisa todo sublimada + short + meião, por jogador. Escudo e número na arte, sem nome individual. Para escolinha, colégio e time grande: mínimo de 30 kits. Short e meião só no kit completo.' },
  { id: 'kit-time-ouro', nome: 'Kit completo de time — Ouro', categoria: 'esportivo', tag: 'Kit completo', preco: 150.00,
    kit: true, unidade: 'kit', minimo: 10, nomeExtra: 5.00,
    busca: 'kit completo time futebol futsal uniforme short calcao meiao jogador varzea',
    desc: 'Camisa Dry Fit todo sublimada + short + meião, por jogador. Escudo, número e patrocinador na arte. Nome de cada jogador: + R$ 5,00 por kit. Short e meião só no kit completo.' },
  { id: 'kit-time-ouro-mais', nome: 'Kit completo de time — Ouro +', categoria: 'esportivo', tag: 'Kit completo', preco: 160.00,
    kit: true, unidade: 'kit', minimo: 10, nomeExtra: 5.00,
    busca: 'kit completo time futebol futsal uniforme short calcao meiao jogador varzea patrocinio',
    desc: 'Igual ao Ouro, com o short também todo sublimado com a arte do time, números e patrocínios. Nome de cada jogador: + R$ 5,00 por kit. Short e meião só no kit completo.' },
  { id: 'kit-time-premium', nome: 'Kit completo de time — Premium', categoria: 'esportivo', tag: 'Kit completo', preco: 215.00,
    kit: true, unidade: 'kit', minimo: 10, nomeExtra: 2.00,
    busca: 'kit completo time futebol futsal uniforme short calcao meiao jogador premium',
    desc: 'A linha mais completa do kit: camisa + short + meião, por jogador, acabamento premium e escudo em destaque na arte. Nome de cada jogador: + R$ 2,00 por kit. Short e meião só no kit completo.' },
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

/* Desconto por quantidade: a mesma régua proporcional vale para todos os
   modelos. O piso é o custo inferido do preço-base (custo x 1,6), sempre
   arredondado para cima no centavo, para nunca vender abaixo do custo. */
const FAIXAS_QUANTIDADE = [
  { minimo: 500, fator: 0.625 },   // referência R$ 40,00 -> R$ 25,00
  { minimo: 200, fator: 0.6975 },  // referência R$ 40,00 -> R$ 27,90
  { minimo: 100, fator: 0.7725 },  // referência R$ 40,00 -> R$ 30,90
  { minimo: 50, fator: 0.8225 },   // referência R$ 40,00 -> R$ 32,90
  { minimo: 20, fator: 0.9225 },   // referência R$ 40,00 -> R$ 36,90
  { minimo: 10, fator: 1 },
];
function faixaQuantidade(quantidade) {
  return FAIXAS_QUANTIDADE.find((f) => quantidade >= f.minimo) || FAIXAS_QUANTIDADE[FAIXAS_QUANTIDADE.length - 1];
}
function precoUnitario(precoBase, quantidade) {
  const base = Number(precoBase) || 0;
  const calculado = Math.round(base * faixaQuantidade(quantidade).fator * 10) / 10;
  const pisoCusto = Math.ceil((base / 1.6) * 100) / 100;
  return Math.max(calculado, pisoCusto);
}

/* Kit completo de time (ordem do Flavio 28/12/2026, preços copiados da
   Lider Sport): camisa + short + meião por jogador. Short e meião NÃO
   são vendidos separados — só dentro do kit. A camisa avulsa continua
   sendo o Dry Fit todo sublimado. Nome individual tem acréscimo por kit
   nas linhas Ouro/Ouro + (+R$ 5) e Premium (+R$ 2); no Promocional não
   há nome individual, igual à Lider. */
function minimoModelo(modelo) {
  return (modelo && modelo.minimo) || MINIMO;
}
function parseJogadores(texto) {
  return String(texto || '').split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 200);
}
/* Linha da lista tem nome? Formato sugerido: "10 - João" ou "João - 10 - M".
   Só número e tamanho não contam como nome. */
function jogadorTemNome(linha) {
  const resto = String(linha || '')
    .replace(/[0-9]/g, ' ')
    .replace(/\b(P|M|G|GG|XG)\b/gi, ' ')
    .replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g, ' ')
    .trim();
  return resto.length >= 2;
}
function kitTemNomeIndividual(jogadores) {
  return (jogadores || []).some(jogadorTemNome);
}
function extraNomeKit(modelo, kit) {
  if (!modelo || !modelo.kit || !kit || !kit.nomeIndividual) return 0;
  return Number(modelo.nomeExtra) || 0;
}

/* Estimativa simples de frete pela região do CEP.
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
  if (personalizada) return 'valor integral para entrar em produção, no Pix ou no cartão em até 6x (pedido personalizado)';
  if (!local) return 'valor integral antes do envio, no Pix ou no cartão em até 6x (pedido para fora da cidade)';
  return '50% de entrada e 50% antes da entrega, no Pix ou no cartão em até 6x (pedido liso com entrega local)';
}

/* Qual caminho o cliente usou: estúdio, arte pronta ou os dois. */
function caminhoTexto(p) {
  if (!p.personalizada) return null;
  if (p.estudio && p.arteNome && !p.arteDoEstudio) return 'montei a camiseta no Estúdio de Criação da MYS Estampa e também tenho a arte pronta para enviar';
  if (p.estudio) return 'montei a camiseta no Estúdio de Criação da MYS Estampa';
  if (p.arteNome) return 'já tenho minha arte/foto pronta, feita fora do aplicativo (não montei no estúdio)';
  return 'ainda vou enviar a arte ou quero ajuda para montar';
}

/* Data estimada de pronta: 10 dias úteis a partir de hoje, pulando fins
   de semana e feriados nacionais fixos (Natal, Ano Novo etc. não contam
   como dia de produção). A data final é confirmada no WhatsApp com a
   agenda da fábrica, pois a produção só começa após aprovação da arte
   e confirmação do pagamento. */
const FERIADOS_FIXOS = ['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'];
function dataProntaEstimada(hoje) {
  const d = new Date(hoje || Date.now());
  let restantes = 10;
  while (restantes > 0) {
    d.setDate(d.getDate() + 1);
    const mesDia = String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    if (d.getDay() !== 0 && d.getDay() !== 6 && !FERIADOS_FIXOS.includes(mesDia)) restantes--;
  }
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function brl(valor) {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/* Grade com estilo: Normal e Baby look, cada um com seus tamanhos.
   Item antigo sem baby look cai todo em Normal. */
function gradeLinhas(quantidadesNormal, quantidadesBaby, separador) {
  const fmt = (q) => TAMANHOS.filter((t) => q && q[t] > 0).map((t) => `${t}: ${q[t]}`).join(separador || ', ');
  const linhas = [];
  const normal = fmt(quantidadesNormal);
  const baby = fmt(quantidadesBaby);
  if (normal) linhas.push(`Normal: ${normal}`);
  if (baby) linhas.push(`Baby look: ${baby}`);
  return linhas;
}

/* ---------------- Carrinho (funções puras, testáveis) ----------------
   Item guardado: modelo, cor, personalizada/arte, resumo do estúdio
   (gola/técnica/frente/costas) quando houver, grade de tamanhos,
   quantidade, preço unitário com desconto de volume do próprio item
   e subtotal. Mínimo de 10 peças POR ITEM (regra da loja). */
function normalizarItemCarrinho(dados) {
  const d = dados || {};
  const modelo = d.modelo && typeof d.modelo === 'object' ? d.modelo : null;
  const modeloId = d.modeloId || (modelo && modelo.id) || null;
  const doCatalogo = CATALOGO.find((p) => p.id === modeloId) || null;
  const lerGrade = (fonte) => {
    const g = {};
    TAMANHOS.forEach((t) => {
      const q = fonte ? parseInt(fonte[t], 10) : 0;
      g[t] = Number.isFinite(q) ? Math.max(0, Math.min(999, q)) : 0;
    });
    return g;
  };
  const quantidadesBaby = lerGrade(d.quantidadesBaby);
  const temBaby = TAMANHOS.some((t) => quantidadesBaby[t] > 0);
  const quantidadesNormal = d.quantidadesNormal ? lerGrade(d.quantidadesNormal)
    : (temBaby ? lerGrade(null) : lerGrade(d.quantidades));
  const quantidades = {};
  TAMANHOS.forEach((t) => { quantidades[t] = quantidadesNormal[t] + quantidadesBaby[t]; });
  const somaGrade = TAMANHOS.reduce((s, t) => s + quantidades[t], 0);
  const quantidade = somaGrade > 0 ? somaGrade
    : Math.max(0, parseInt(d.quantidade ?? d.totalPecas, 10) || 0);
  const precoBase = Number(d.precoBase ?? (modelo && modelo.preco) ?? (doCatalogo && doCatalogo.preco)) || 0;
  const corNome = d.corNome || (typeof d.cor === 'string' ? d.cor : (d.cor && d.cor.nome)) || 'Branco';
  const corDoCatalogo = CORES.find((c) => c.nome === corNome) || null;
  const resumo = d.estudio || d.resumo || null;
  const kitBruto = d.kit && typeof d.kit === 'object' ? d.kit : null;
  const kit = doCatalogo && doCatalogo.kit ? {
    tamanhosShort: lerGrade(kitBruto && kitBruto.tamanhosShort),
    shortMesmoTamanho: !kitBruto || kitBruto.shortMesmoTamanho !== false,
    corMeiao: String((kitBruto && kitBruto.corMeiao) || 'Preto').slice(0, 40),
    jogadores: Array.isArray(kitBruto && kitBruto.jogadores)
      ? kitBruto.jogadores.slice(0, 200).map((j) => String(j).slice(0, 120))
      : parseJogadores(kitBruto && kitBruto.observacao),
    observacao: String((kitBruto && (kitBruto.observacao || kitBruto.jogadoresTexto)) || '').slice(0, 5000),
    nomeIndividual: Boolean(kitBruto && kitBruto.nomeIndividual),
  } : null;
  if (kit && kit.shortMesmoTamanho) {
    TAMANHOS.forEach((t) => { kit.tamanhosShort[t] = quantidadesNormal[t]; });
  }
  const unitario = Math.round((precoUnitario(precoBase, quantidade) + extraNomeKit(doCatalogo, kit)) * 100) / 100;
  return {
    id: d.id || null,
    modeloId,
    modeloNome: d.modeloNome || (modelo && modelo.nome) || (doCatalogo && doCatalogo.nome) || 'Camiseta',
    precoBase,
    cor: corNome,
    corHex: d.corHex || (d.cor && d.cor.hex) || (corDoCatalogo && corDoCatalogo.hex) || null,
    personalizada: d.personalizada !== undefined ? Boolean(d.personalizada) : Boolean(resumo || d.arteNome),
    arteNome: d.arteNome || null,
    arteDoEstudio: Boolean(d.arteDoEstudio),
    estudio: resumo ? {
      golaNome: resumo.golaNome || null,
      tecnicaNome: resumo.tecnicaNome || null,
      frente: Array.isArray(resumo.frente) ? [...resumo.frente] : [],
      costas: Array.isArray(resumo.costas) ? [...resumo.costas] : [],
      artesDetalhadas: Array.isArray(resumo.artesDetalhadas) ? resumo.artesDetalhadas.map((a) => ({ ...a })) : [],
      elementos: Array.isArray(resumo.elementos) ? resumo.elementos.map((a) => ({ ...a })) : [],
      textosDetalhados: Array.isArray(resumo.textosDetalhados) ? resumo.textosDetalhados.map((t) => ({ ...t })) : [],
    } : null,
    quantidades,
    quantidadesNormal,
    quantidadesBaby,
    kit,
    minimo: minimoModelo(doCatalogo),
    unidade: (doCatalogo && doCatalogo.unidade) || 'peça',
    quantidade,
    unitario,
    subtotal: Math.round(unitario * quantidade * 100) / 100,
  };
}

function adicionarItemCarrinho(itens, dados) {
  const atuais = Array.isArray(itens) ? itens : [];
  const item = normalizarItemCarrinho(dados);
  if (!item.id) {
    const maior = atuais.reduce((m, i) => {
      const n = parseInt(String(i && i.id || '').replace(/\D/g, ''), 10);
      return Number.isFinite(n) ? Math.max(m, n) : m;
    }, 0);
    item.id = 'item-' + (maior + 1);
  }
  return [...atuais, item];
}

function removerItemCarrinho(itens, id) {
  const atuais = Array.isArray(itens) ? itens : [];
  if (atuais.some((i) => i && i.id === id)) return atuais.filter((i) => !i || i.id !== id);
  if (typeof id === 'number' && id >= 0 && id < atuais.length) {
    return atuais.filter((_, indice) => indice !== id);
  }
  return [...atuais];
}

function totalCarrinho(itens, cep) {
  const lista = (Array.isArray(itens) ? itens : []).map(normalizarItemCarrinho);
  const subtotal = Math.round(lista.reduce((s, i) => s + i.subtotal, 0) * 100) / 100;
  const totalPecas = lista.reduce((s, i) => s + i.quantidade, 0);
  const frete = lista.length ? estimarFrete(cep, subtotal) : null;
  return {
    quantidadeItens: lista.length,
    totalPecas,
    subtotal,
    frete,
    freteGratis: frete === 0 && lista.length > 0,
    total: Math.round((subtotal + (frete || 0)) * 100) / 100,
    itensAbaixoMinimo: lista.filter((i) => i.quantidade < (i.minimo || MINIMO)).map((i) => i.id),
  };
}

/* Mensagem completa e simples do carrinho, para a cliente só conferir
   e tocar em enviar no WhatsApp. */
function mensagemWhatsAppCarrinho(itens, dados) {
  const d = dados || {};
  const lista = (Array.isArray(itens) ? itens : []).map(normalizarItemCarrinho);
  const totais = totalCarrinho(lista, d.cep);
  const pagamento = d.pagamento || regraPagamento({
    personalizada: lista.some((i) => i.personalizada), cidade: d.cidade,
  });
  const linhas = ['Olá, MYS Estampa! Quero fechar meu pedido pelo carrinho:', ''];
  lista.forEach((item, indice) => {
    const grade = gradeLinhas(item.quantidadesNormal, item.quantidadesBaby);
    linhas.push(`Item ${indice + 1}: ${item.modeloNome} — cor ${item.cor}`);
    if (grade.length) {
      linhas.push('Tamanhos e estilo:');
      grade.forEach((l) => linhas.push(`- ${l}`));
      linhas.push(`Quantidade total: ${item.quantidade} ${item.unidade === 'kit' ? 'kits' : 'peças'}`);
    } else {
      linhas.push(`Quantidade: ${item.quantidade} peças (tamanhos a escolher aqui na conversa)`);
    }
    linhas.push(`Estampa: ${item.personalizada ? 'personalizada' : 'lisa, sem estampa'}`);
    if (item.kit) {
      const shortTxt = TAMANHOS.filter((t) => item.kit.tamanhosShort[t] > 0)
        .map((t) => `${t}: ${item.kit.tamanhosShort[t]}`).join(', ');
      linhas.push('Kit completo por jogador: camisa todo sublimada + short + meião (short e meião só no kit completo).');
      linhas.push(`Tamanhos do short: ${shortTxt || 'iguais aos da camisa'}`);
      linhas.push(`Cor do meião: ${item.kit.corMeiao}`);
      linhas.push(item.kit.nomeIndividual
        ? 'Nome de cada jogador: sim, já somado no preço por kit.'
        : 'Nome de cada jogador: não (só número, escudo e patrocinador na arte).');
      if (item.kit.jogadores.length) {
        linhas.push('OBSERVAÇÃO — nomes, números e tamanho de cada kit:');
        item.kit.jogadores.forEach((j) => linhas.push(`- ${j}`));
      } else {
        linhas.push('OBSERVAÇÃO: ainda não tenho a lista de nomes, números e tamanhos. Combino aqui pelo WhatsApp.');
      }
    }
    if (item.personalizada) {
      linhas.push(`Caminho: ${caminhoTexto(item)}`);
      linhas.push(item.arteNome
        ? `Arte: já escolhi o arquivo "${item.arteNome}" na página (envio aqui na conversa)`
        : 'Arte: ainda vou enviar / quero ajuda para montar');
    }
    if (item.estudio) {
      if (item.estudio.golaNome) linhas.push(`Gola: ${item.estudio.golaNome}`);
      if (item.estudio.tecnicaNome) linhas.push(`Técnica: ${item.estudio.tecnicaNome}`);
      linhas.push(item.estudio.frente.length ? `Frente: ${item.estudio.frente.join('; ')}` : 'Frente: sem estampa');
      linhas.push(item.estudio.costas.length ? `Costas: ${item.estudio.costas.join('; ')}` : 'Costas: sem estampa');
      (item.estudio.elementos || []).forEach((a) => {
        linhas.push(`Arte ${a.indice}: ${a.arquivo} — ${a.descricao}, ${a.lado}, aprox. ${String(a.tamanhoCm).replace('.', ',')} cm`);
      });
      if (!(item.estudio.elementos || []).length) {
        (item.estudio.artesDetalhadas || []).forEach((a, i) => {
          linhas.push(`Arte ${i + 1}: ${a.nome} — ${String(a.posicao).toLowerCase()}, ${a.lado}`);
        });
      }
    }
    linhas.push(`Preço por ${item.unidade || 'peça'}: ${brl(item.unitario)}`);
    linhas.push(`Subtotal deste item: ${brl(item.subtotal)}`);
    linhas.push('');
  });
  linhas.push(`Subtotal do carrinho: ${brl(totais.subtotal)}`);
  linhas.push(`Frete: ${totais.frete === 0 ? 'grátis (pedido acima de R$ 499)'
    : totais.frete === null ? 'a calcular pelo CEP' : brl(totais.frete) + ' (estimativa da página)'}`);
  linhas.push(`Total estimado: ${brl(totais.total)}${totais.frete === null ? ' + frete' : ''}`);
  linhas.push(`Pagamento: ${pagamento}`);
  linhas.push('Prazo: produção em 10 dias úteis após aprovação da arte e confirmação do pagamento.');
  if (lista.some((i) => i.estudio)) {
    linhas.push('Vou anexar aqui na conversa o pacote artes-meu-pedido-mys.zip com as artes originais e a imagem da camiseta criada (frente e costas).');
  }
  if (d.nome) linhas.push(`Nome: ${d.nome}`);
  if (d.cidade || d.cep) linhas.push(`Entrega: ${[d.cidade, d.cep].filter(Boolean).join(' — CEP ')}`);
  if (d.obs) linhas.push(`Observações: ${d.obs}`);
  return linhas.join('\n');
}

/* ---------------- Navegação por abas (função pura, testável) ----------------
   Telas: inicio, catalogo, estudio, pedido, ajuda. Hash canônico: #/rota.
   Âncoras legadas da página única antiga continuam funcionando e são
   normalizadas para o hash canônico pelo roteador. */
const ROTAS = ['inicio', 'catalogo', 'estudio', 'pedido', 'ajuda', 'suporte', 'privacidade'];
const ROTAS_LEGADAS = {
  inicio: 'inicio', catalogo: 'catalogo', estudio: 'estudio',
  montar: 'pedido', pedido: 'pedido',
  medidas: 'ajuda', duvidas: 'ajuda', ajuda: 'ajuda', suporte: 'suporte', privacidade: 'privacidade', termos: 'privacidade',
};

function resolverRota(hash) {
  const bruto = String(hash == null ? '' : hash).trim().toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, ''); // sem acentos: #início -> inicio
  const limpo = bruto.replace(/^#\/?/, '').replace(/\/+$/, '').split(/[/?]/)[0];
  if (!limpo) return 'inicio';
  if (ROTAS.includes(limpo)) return limpo;
  return ROTAS_LEGADAS[limpo] || 'inicio';
}


/* Suporte: monta a mensagem e o link do WhatsApp oficial (função pura,
   testável). Nada é guardado no servidor: a dúvida vai direto para a
   conversa, e a pessoa só aperta enviar no WhatsApp. */
function mensagemSuporte(dados) {
  const d = dados || {};
  const linhas = ['Olá! Vim pelo Suporte do site da MYS Estampa.'];
  if (d.nome) linhas.push(`Meu nome: ${d.nome}`);
  if (d.whatsapp) linhas.push(`Meu WhatsApp: ${d.whatsapp}`);
  linhas.push(`Assunto: ${d.assunto || 'Dúvida sobre pedido'}`);
  linhas.push(`Minha dúvida: ${d.duvida || ''}`);
  return linhas.join('\n');
}
function linkSuporteWhatsApp(numeroLoja, dados) {
  return `https://wa.me/${numeroLoja}?text=${encodeURIComponent(mensagemSuporte(dados))}`;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { CATALOGO, CORES, FAIXAS_QUANTIDADE, faixaQuantidade, precoUnitario, estimarFrete, regraPagamento, caminhoTexto, MINIMO, FRETE_GRATIS_ACIMA, ROTAS, resolverRota, normalizarItemCarrinho, adicionarItemCarrinho, removerItemCarrinho, totalCarrinho, mensagemWhatsAppCarrinho, dataProntaEstimada, gradeLinhas, minimoModelo, parseJogadores, jogadorTemNome, kitTemNomeIndividual, extraNomeKit, mensagemSuporte, linkSuporteWhatsApp };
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
    quantidadesBaby: Object.fromEntries(TAMANHOS.map((t) => [t, 0])),
    whatsappLoja: '5531975582244', // WhatsApp oficial MYS: TIM (31) 97558-2244 (decisão 26/12/2026, WhatsApp já montado nele); /api/config (WHATSAPP_NUMBER no Render) pode atualizar — manter os dois iguais
    estudio: null, // resumo do mockup montado no Estúdio de Criação (estudio.js)
    kit: {
      tamanhosShort: Object.fromEntries(TAMANHOS.map((t) => [t, 0])),
      shortMesmoTamanho: true,
      corMeiao: 'Preto',
      jogadoresTexto: '',
    },
  };
  estado.quantidades.M = 5; estado.quantidades.G = 5; // exemplo inicial já no mínimo

  /* ---------------- Roteador por abas ----------------
     Views: <section class="view" data-view="...">, visível só a .ativa.
     Links: [data-rota] href="#/rota" (tabbar no celular, menu no desktop),
     item ativo com .ativo. Trocar de aba ativa a view, marca a navegação,
     rola para o topo e atualiza o hash sem disparar loop de hashchange. */
  const temWindow = typeof window !== 'undefined';
  let rotaAtual = resolverRota(temWindow && window.location ? window.location.hash : '');
  const somaGradeAtual = () => TAMANHOS.reduce((s, t) => s + estado.quantidades[t]
    + (estado.modelo && estado.modelo.kit ? 0 : estado.quantidadesBaby[t]), 0);
  let totalPecasAtual = somaGradeAtual();
  let ignorarHashchange = false;

  /* Barra mobile de total: só na aba Pedido e com peças > 0. */
  function atualizarBarraMobile() {
    const barra = $('#barra-mobile');
    if (barra) barra.hidden = !(rotaAtual === 'pedido' && totalPecasAtual > 0);
  }

  function ativarRota(rota, opcoes) {
    const { modoHash = 'push', rolar = true } = opcoes || {};
    rotaAtual = resolverRota(rota);
    document.querySelectorAll('.view[data-view]').forEach((view) => {
      const ativa = view.dataset.view === rotaAtual;
      view.classList.toggle('ativa', ativa);
      view.setAttribute('aria-hidden', ativa ? 'false' : 'true');
    });
    document.querySelectorAll('[data-rota]').forEach((link) => {
      const destino = link.dataset.rota || resolverRota(link.getAttribute && link.getAttribute('href'));
      const ativo = destino === rotaAtual;
      link.classList.toggle('ativo', ativo);
      if (ativo) link.setAttribute('aria-current', 'page');
      else if (link.removeAttribute) link.removeAttribute('aria-current');
    });
    if (document.body && document.body.dataset) document.body.dataset.rota = rotaAtual;
    atualizarBarraMobile();

    const hashCanonico = '#/' + rotaAtual;
    if (temWindow && window.location && window.location.hash !== hashCanonico && modoHash !== 'nenhum') {
      let gravou = false;
      try {
        if (window.history && typeof window.history.pushState === 'function') {
          // pushState/replaceState não disparam hashchange: sem loop e sem
          // o salto de rolagem que atribuir location.hash causaria.
          if (modoHash === 'replace' && typeof window.history.replaceState === 'function') {
            window.history.replaceState(null, '', hashCanonico);
          } else {
            window.history.pushState(null, '', hashCanonico);
          }
          gravou = true;
        }
      } catch (e) { gravou = false; }
      if (!gravou) {
        ignorarHashchange = true; // o hashchange daqui é nosso, não do usuário
        window.location.hash = hashCanonico;
      }
    }
    if (rolar && temWindow && typeof window.scrollTo === 'function') window.scrollTo(0, 0);
    return rotaAtual;
  }

  function irPara(rota) { return ativarRota(rota, { modoHash: 'push', rolar: true }); }
  if (temWindow) window.irPara = irPara;

  /* Clique nos links de navegação: intercepta para rolar ao topo mesmo
     tocando na aba já ativa (href igual não dispararia hashchange). */
  document.querySelectorAll('[data-rota]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const destino = link.dataset.rota || resolverRota(link.getAttribute && link.getAttribute('href'));
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      irPara(destino);
    });
  });

  /* Cartões de ocasião da página inicial: abrem o Estúdio já com o
     modelo da ocasião montado (chá de bebê, formatura, homenagem). */
  document.querySelectorAll('[data-preset-link]').forEach((link) => {
    link.addEventListener('click', () => {
      const preset = link.dataset.presetLink;
      setTimeout(() => {
        const botao = document.querySelector('[data-preset="' + preset + '"]');
        if (botao) botao.click();
      }, 60);
    });
  });

  /* Voltar/avançar do navegador e links legados (#estudio, #montar...):
     ativa a tela e normaliza o hash sem empilhar nova entrada no histórico. */
  if (temWindow && typeof window.addEventListener === 'function') {
    window.addEventListener('hashchange', () => {
      if (ignorarHashchange) { ignorarHashchange = false; return; }
      ativarRota(resolverRota(window.location ? window.location.hash : ''), { modoHash: 'replace', rolar: true });
    });
  }

  /* Rota inicial (padrão: inicio; legado é normalizado com replace). */
  ativarRota(rotaAtual, { modoHash: 'replace', rolar: true });

  /* Catálogo */
  function rotuloCategoria(c) {
    return { algodao: 'Algodão', esportivo: 'Dry Fit e esporte', uv: 'Proteção UV50+', empresa: 'Empresa e uniforme' }[c] || c;
  }
  let filtroCatalogo = 'todos';
  function renderCatalogo(filtro) {
    if (filtro) filtroCatalogo = filtro;
    const grade = $('#grade-produtos');
    grade.innerHTML = '';
    const buscaEl = document.getElementById('busca-catalogo');
    const termo = buscaEl ? buscaEl.value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') : '';
    const achados = CATALOGO.filter((p) => (filtroCatalogo === 'todos' || p.categoria === filtroCatalogo)
      && (!termo || (p.nome + ' ' + p.desc + ' ' + p.tag + ' ' + (p.busca || '')).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(termo)));
    if (termo && /suporte|ajuda|duvida|atendimento|whatsapp/.test(termo)) {
      grade.innerHTML = '<article class="produto"><span class="tag">Suporte</span><h3>Fale com a nossa equipe</h3><p>Preencha sua dúvida e caia direto no nosso WhatsApp. A gente também monta o pedido com você, passo a passo.</p><a class="btn btn-primario" href="#/suporte">Abrir o Suporte</a></article>';
      return;
    }
    if (termo && /privacidade|termos|dados|lgpd/.test(termo)) {
      grade.innerHTML = '<article class="produto"><span class="tag">Privacidade</span><h3>Privacidade e termos</h3><p>Quais dados coletamos, para quê, pagamento pelo Mercado Pago e seus direitos, em português simples.</p><a class="btn btn-primario" href="#/privacidade">Ler privacidade e termos</a></article>';
      return;
    }
    if (!achados.length) {
      grade.innerHTML = '<p class="carrinho-vazio">Nenhum modelo com esse nome. Tente “polo”, “UV” ou “algodão” — ou chame no <a href="#/suporte">Suporte</a> que a gente indica o melhor tecido.</p>';
      return;
    }
    achados.forEach((p) => {
      const el = document.createElement('article');
      el.className = 'produto';
      el.style.setProperty('--foto', `url("img/${({'algodao-301':'catalogo-algodao','algodao-penteado':'catalogo-algodao-premium','algodao-pima':'catalogo-estampa-grande','pv-lisa':'empresa-equipe','pv-estampada':'catalogo-pv-estampada','oversized':'catalogo-oversized','piquet-polo':'catalogo-polo','dry-basico':'catalogo-dry-fit','dry-dtf-pequeno':'catalogo-preta-logo','dry-estampa-maior':'catalogo-sublimada-total','kit-time-promocional':'time-vestindo','kit-time-ouro':'time-vestindo','kit-time-ouro-mais':'time-vestindo','kit-time-premium':'time-vestindo','uv-regata':'catalogo-uv-regata','uv-personalizada':'catalogo-preta-sublimada','uv-manga-longa':'catalogo-uv-manga-longa','uv-outro-fornecedor':'catalogo-preta-colorida'}[p.id] || 'catalogo-pv-estampada')}.jpg")`);
      const precoTxt = p.precoMax
        ? `<small>a partir de</small> ${brl(p.preco)} <small>até ${brl(p.precoMax)}</small>`
        : `${brl(p.preco)}`;
      el.innerHTML = `
        <span class="tag">${p.tag} · ${rotuloCategoria(p.categoria)}</span>
        <h3>${p.nome}</h3>
        <p>${p.desc}</p>
        <div class="preco">${precoTxt} <small>/ ${p.unidade || 'peça'} (${minimoModelo(p)}+)</small></div>
        <div class="volume"><strong>Quanto mais, menos por ${p.unidade || 'peça'}:</strong><br>${minimoModelo(p)}+: ${brl(precoUnitario(p.preco, minimoModelo(p)))} · 20+: ${brl(precoUnitario(p.preco, 20))} · 50+: ${brl(precoUnitario(p.preco, 50))}<br>100+: ${brl(precoUnitario(p.preco, 100))} · 200+: ${brl(precoUnitario(p.preco, 200))} · 500+: ${brl(precoUnitario(p.preco, 500))} por ${p.unidade || 'peça'}</div>
        <button class="btn btn-primario" type="button">${p.kit ? 'Montar o kit do meu time' : 'Montar com este modelo'}</button>`;
      el.querySelector('button').addEventListener('click', () => {
        $('#cfg-modelo').value = p.id;
        trocarModelo(p.id);
        irPara('pedido');
      });
      grade.appendChild(el);
    });
  }
  document.querySelectorAll('.filtro').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('.filtro').forEach((x) => { x.classList.remove('ativo'); x.setAttribute('aria-selected', 'false'); });
    b.classList.add('ativo'); b.setAttribute('aria-selected', 'true');
    renderCatalogo(b.dataset.filtro);
  }));
  const buscaCatalogoEl = document.getElementById('busca-catalogo');
  if (buscaCatalogoEl) buscaCatalogoEl.addEventListener('input', () => renderCatalogo());

  /* Suporte: formulário abre o WhatsApp oficial com a dúvida preenchida.
     Nada é enviado nem guardado pelo site. */
  const formSuporte = document.getElementById('form-suporte');
  if (formSuporte) formSuporte.addEventListener('submit', (e) => {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    const nome = (document.getElementById('sup-nome') || {}).value || '';
    const whatsapp = (document.getElementById('sup-whats') || {}).value || '';
    const assunto = (document.getElementById('sup-assunto') || {}).value || 'Dúvida sobre pedido';
    const duvidaEl = document.getElementById('sup-duvida');
    const duvida = duvidaEl ? duvidaEl.value.trim() : '';
    const aviso = document.getElementById('suporte-aviso');
    if (!duvida) {
      if (aviso) aviso.textContent = 'Escreva sua dúvida rapidinho aqui em cima, que a gente já abre o WhatsApp com ela pronta.';
      if (duvidaEl && duvidaEl.focus) duvidaEl.focus();
      return;
    }
    if (aviso) aviso.textContent = 'Abrindo o WhatsApp com a sua dúvida pronta. É só apertar enviar lá.';
    const url = linkSuporteWhatsApp(estado.whatsappLoja, { nome: nome.trim(), whatsapp: whatsapp.trim(), assunto, duvida });
    if (typeof window !== 'undefined' && window.open) window.open(url, '_blank', 'noopener');
  });

  /* Configurador: modelo */
  const selModelo = $('#cfg-modelo');
  CATALOGO.forEach((p) => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = `${p.nome} — ${p.precoMax ? 'a partir de ' : ''}${brl(p.preco)}/${p.unidade || 'peça'}`;
    selModelo.appendChild(opt);
  });
  selModelo.value = estado.modelo.id;
  function trocarModelo(id) {
    estado.modelo = CATALOGO.find((p) => p.id === id);
    $('#cfg-modelo-desc').textContent = estado.modelo.desc +
      (estado.modelo.precoMax ? ' O preço varia com tecido, cor e tamanho da estampa; o cálculo usa o valor inicial e o final é confirmado no WhatsApp.' : '');
    const ehKit = Boolean(estado.modelo.kit);
    const blocoKit = $('#bloco-kit');
    if (blocoKit) blocoKit.hidden = !ehKit;
    if (grupoBabyEl) grupoBabyEl.hidden = ehKit; // kit é grade Normal, sem baby look
    const tituloGrade = $('#grade-titulo-normal');
    if (tituloGrade) tituloGrade.textContent = ehKit ? 'Tamanhos da camisa' : 'Normal';
    if (ehKit) {
      estado.personalizada = true; // kit sempre com a arte do time
      document.querySelectorAll('input[name="estampa"]').forEach((r) => {
        r.checked = r.value === 'personalizada';
        r.disabled = r.value === 'lisa';
      });
      $('#bloco-arte').hidden = false;
      const notaNome = $('#kit-nota-nome');
      if (notaNome) {
        notaNome.textContent = estado.modelo.nomeExtra
          ? `Escudo, número e patrocinador já estão no preço. Se escrever o nome de cada jogador na lista, soma ${brl(estado.modelo.nomeExtra)} por kit, igual à tabela da linha. Sem nome, não soma nada.`
          : 'Nesta linha o kit vem com escudo e número, sem nome individual. Quer nome de cada jogador? Escolha a linha Ouro, Ouro + ou Premium.';
      }
    } else {
      document.querySelectorAll('input[name="estampa"]').forEach((r) => { r.disabled = false; });
    }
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

  /* Tamanhos e estilo: grade Normal e grade Baby look, botões grandes.
     O total soma as duas e o desconto vale pelo total de peças. */
  const tamEl = $('#cfg-tamanhos');
  let grupoBabyEl = null;
  function montarGrupoGrade(titulo, explicacao, grade, destino) {
    const grupo = document.createElement('div');
    grupo.className = 'grade-grupo';
    grupo.innerHTML = `<h4${titulo === 'Normal' ? ' id="grade-titulo-normal"' : ''}>${titulo}</h4><p class="dica">${explicacao}</p><div class="grade-tamanhos"></div>`;
    const caixa = grupo.querySelector('.grade-tamanhos');
    TAMANHOS.forEach((t) => {
      const div = document.createElement('div');
      div.className = 'tamanho';
      div.innerHTML = `<strong>${t}</strong><div class="stepper">
        <button type="button" data-acao="menos" aria-label="Diminuir ${titulo} tamanho ${t}">−</button>
        <input type="number" min="0" max="999" value="${grade[t]}" inputmode="numeric" data-estilo="${titulo}" data-tamanho="${t}" aria-label="Quantidade ${titulo} tamanho ${t}">
        <button type="button" data-acao="mais" aria-label="Aumentar ${titulo} tamanho ${t}">+</button></div>`;
      const input = div.querySelector('input');
      div.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
        const delta = b.dataset.acao === 'mais' ? 1 : -1;
        grade[t] = Math.max(0, Math.min(999, grade[t] + delta));
        input.value = grade[t];
        atualizar();
      }));
      input.addEventListener('input', () => {
        grade[t] = Math.max(0, Math.min(999, parseInt(input.value, 10) || 0));
        atualizar();
      });
      caixa.appendChild(div);
    });
    (destino || tamEl).appendChild(grupo);
    return grupo;
  }
  montarGrupoGrade('Normal', 'Modelagem tradicional, reta. Toque no + para dizer quantas de cada tamanho.', estado.quantidades);
  grupoBabyEl = montarGrupoGrade('Baby look', 'Modelagem feminina, mais ajustada ao corpo. Pode misturar com a Normal no mesmo pedido.', estado.quantidadesBaby);

  /* Kit completo de time: tamanhos do short, cor do meião e lista de
     jogadores. Short e meião só existem dentro do kit. */
  const gradeShortEl = $('#cfg-tamanhos-short');
  if (gradeShortEl) {
    montarGrupoGrade('Tamanhos do short', 'Só preencha se o short for de tamanho diferente da camisa.', estado.kit.tamanhosShort, gradeShortEl);
  }
  const selMeiao = $('#cfg-cor-meiao');
  if (selMeiao) {
    CORES.forEach((cor) => {
      const opt = document.createElement('option');
      opt.value = cor.nome; opt.textContent = cor.nome;
      selMeiao.appendChild(opt);
    });
    selMeiao.value = estado.kit.corMeiao;
    selMeiao.addEventListener('change', () => { estado.kit.corMeiao = selMeiao.value; atualizar(); });
  }
  const chkShortMesmo = $('#cfg-short-mesmo');
  if (chkShortMesmo) {
    chkShortMesmo.addEventListener('change', () => {
      estado.kit.shortMesmoTamanho = chkShortMesmo.checked;
      if (gradeShortEl) gradeShortEl.hidden = chkShortMesmo.checked;
      atualizar();
    });
    if (gradeShortEl) gradeShortEl.hidden = true;
  }
  const txtJogadores = $('#cfg-jogadores');
  if (txtJogadores) {
    txtJogadores.addEventListener('input', () => { estado.kit.jogadoresTexto = txtJogadores.value; atualizar(); });
  }
  function sincronizarInputsGrade() {
    document.querySelectorAll('#cfg-tamanhos input').forEach((input) => {
      const grade = input.dataset.estilo === 'Baby look' ? estado.quantidadesBaby : estado.quantidades;
      input.value = grade[input.dataset.tamanho];
    });
  }

  ['cfg-nome', 'cfg-whats', 'cfg-cidade', 'cfg-cep', 'cfg-obs'].forEach((id) =>
    document.getElementById(id).addEventListener('input', atualizar));
  $('#cfg-cep').addEventListener('input', (e) => {
    const d = e.target.value.replace(/\D/g, '').slice(0, 8);
    e.target.value = d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d;
  });

  function pedidoAtual() {
    const totalPecas = somaGradeAtual();
    const ehKit = Boolean(estado.modelo.kit);
    const jogadores = ehKit ? parseJogadores(estado.kit.jogadoresTexto) : [];
    const kit = ehKit ? {
      tamanhosShort: estado.kit.shortMesmoTamanho
        ? { ...estado.quantidades } : { ...estado.kit.tamanhosShort },
      shortMesmoTamanho: estado.kit.shortMesmoTamanho,
      corMeiao: estado.kit.corMeiao,
      jogadores,
      observacao: estado.kit.jogadoresTexto,
      nomeIndividual: kitTemNomeIndividual(jogadores),
    } : null;
    const unitario = Math.round((precoUnitario(estado.modelo.preco, totalPecas)
      + extraNomeKit(estado.modelo, kit)) * 100) / 100;
    const subtotal = Math.round(unitario * totalPecas * 100) / 100;
    const cep = $('#cfg-cep').value;
    const frete = estimarFrete(cep, subtotal);
    const cidade = $('#cfg-cidade').value.trim();
    return {
      modelo: estado.modelo, cor: estado.cor.nome, personalizada: estado.personalizada,
      arteNome: estado.arteNome, arteDoEstudio: Boolean(estado.arteDoEstudio),
      quantidades: Object.fromEntries(TAMANHOS.map((t) => [t, estado.quantidades[t] + (ehKit ? 0 : estado.quantidadesBaby[t])])),
      quantidadesNormal: { ...estado.quantidades },
      quantidadesBaby: ehKit ? Object.fromEntries(TAMANHOS.map((t) => [t, 0])) : { ...estado.quantidadesBaby },
      kit,
      minimo: minimoModelo(estado.modelo),
      unidade: estado.modelo.unidade || 'peça',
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
    const gradeTxt = gradeLinhas(p.quantidadesNormal, p.quantidadesBaby, ' · ').join('<br>') || 'nenhum tamanho ainda';
    const minimoAtual = minimoModelo(p.modelo);
    const unidadeAtual = p.modelo.unidade || 'peça';
    const gradeTotalEl = $('#grade-total');
    if (gradeTotalEl) {
      gradeTotalEl.textContent = p.totalPecas >= minimoAtual
        ? `Total: ${p.totalPecas} ${unidadeAtual === 'kit' ? 'kits' : 'peças'}. Pedido mínimo de ${minimoAtual} atingido.`
        : `Total: ${p.totalPecas} ${unidadeAtual}(s). Faltam ${minimoAtual - p.totalPecas} para o mínimo de ${minimoAtual} ${unidadeAtual === 'kit' ? 'kits' : 'peças'} deste modelo.`;
    }
    const faixaAtual = faixaQuantidade(p.totalPecas);
    const desconto = faixaAtual.minimo > MINIMO
      ? ` (preço da faixa de ${faixaAtual.minimo}+ peças, aplicado sozinho)` : '';
    const freteTxt = p.frete === 0 ? 'Grátis (acima de R$ 499)'
      : p.frete === null ? 'Informe o CEP para estimar' : `${brl(p.frete)} (estimativa)`;
    $('#resumo-linhas').innerHTML = `
      <div><dt>Modelo</dt><dd>${p.modelo.nome}</dd></div>
      <div><dt>Cor</dt><dd>${p.cor}</dd></div>
      <div><dt>Estampa</dt><dd>${p.personalizada ? (p.arteNome ? 'Personalizada, arte enviada' : 'Personalizada, arte a enviar') : 'Lisa, sem estampa'}</dd></div>
      ${p.estudio ? `<div><dt>Mockup do estúdio</dt><dd>${p.estudio.golaNome} · ${p.estudio.tecnicaNome}</dd></div>` : ''}
      <div><dt>Tamanhos${p.kit ? ' da camisa' : ''}</dt><dd>${gradeTxt}</dd></div>
      ${p.kit ? `<div><dt>Kit completo</dt><dd>Camisa + short + meião por jogador. Short e meião só no kit completo.</dd></div>
      <div><dt>Tamanhos do short</dt><dd>${TAMANHOS.filter((t) => p.kit.tamanhosShort[t] > 0).map((t) => `${t}: ${p.kit.tamanhosShort[t]}`).join(' · ') || 'iguais aos da camisa'}</dd></div>
      <div><dt>Cor do meião</dt><dd>${p.kit.corMeiao}</dd></div>
      <div><dt>Jogadores</dt><dd>${p.kit.jogadores.length ? `${p.kit.jogadores.length} na lista${p.kit.nomeIndividual ? ', com nome de cada um' : ', só número'}` : 'lista a combinar no WhatsApp, sem travar o pedido'}</dd></div>
      ${p.kit.jogadores.length ? `<div><dt>Observação</dt><dd>${p.kit.jogadores.map((j) => j.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')).join('<br>')}</dd></div>` : ''}` : ''}
      <div><dt>Quantidade</dt><dd>${p.totalPecas} ${unidadeAtual === 'kit' ? 'kits' : 'peças'}</dd></div>
      <div><dt>Preço por ${unidadeAtual}</dt><dd>${brl(p.unitario)}${desconto}${p.kit && p.kit.nomeIndividual && p.modelo.nomeExtra ? ` (já com o nome de cada jogador)` : ''}</dd></div>
      <div><dt>Subtotal</dt><dd>${brl(p.subtotal)}</dd></div>
      <div><dt>Frete</dt><dd>${freteTxt}</dd></div>
      <div><dt>Pronta por volta de</dt><dd>${dataProntaEstimada()} (estimativa de 10 dias úteis, confirma no WhatsApp)</dd></div>`;
    $('#resumo-total').textContent = brl(p.total) + (p.frete === null ? ' + frete' : '');
    $('#resumo-pagamento').textContent = 'Pagamento: ' + p.pagamento + '. Produção em 10 dias úteis após aprovação da arte e confirmação do pagamento.';
    const alerta = $('#resumo-alerta');
    const btn = $('#btn-fechar');
    if (p.totalPecas < minimoAtual) {
      alerta.textContent = `Faltam ${minimoAtual - p.totalPecas} ${unidadeAtual}(s) para o pedido mínimo de ${minimoAtual} deste modelo.`;
      btn.disabled = true;
    } else if (!estado.whatsappLoja) {
      alerta.textContent = 'O fechamento pelo WhatsApp está sendo configurado. Volte em instantes ou fale com a fábrica pelos canais do perfil.';
      btn.disabled = true;
    } else {
      alerta.textContent = '';
      btn.disabled = false;
    }
    $('#barra-qtd').textContent = `${p.totalPecas} ${unidadeAtual}(s)`;
    $('#barra-total').textContent = brl(p.total);
    totalPecasAtual = p.totalPecas;
    atualizarBarraMobile(); // só visível na aba Pedido, com peças > 0
    renderCarrinho(); // frete do carrinho acompanha o CEP digitado
  }

  /* WhatsApp obrigatório para fechar (correção 28/12: pedido entrou sem
     contato nenhum). Ver preço continua livre; fechar, não. */
  function whatsappClienteValido(valor) {
    const d = String(valor || '').replace(/\D/g, '');
    return d.length >= 10 && d.length <= 13;
  }
  function exigirWhatsappCliente() {
    const campoWhats = $('#cfg-whats');
    if (whatsappClienteValido(campoWhats && campoWhats.value)) return true;
    const mensagem = 'Falta só o seu WhatsApp com DDD para fechar o pedido: é por ele que confirmamos a arte e o prazo.';
    const alerta = $('#resumo-alerta');
    if (alerta) alerta.textContent = mensagem;
    avisarCarrinho(mensagem);
    if (campoWhats) {
      campoWhats.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => campoWhats.focus({ preventScroll: true }), 350);
    }
    return false;
  }

  function mensagemWhatsApp(p) {
    const gradeTxt = gradeLinhas(p.quantidadesNormal, p.quantidadesBaby);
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
        'Vou anexar aqui na conversa o arquivo artes-meu-pedido-mys.zip que baixou no meu celular: mockup frente e costas e cada arte em arquivo separado pra imprimir.',
        '',
      ] : []),
      p.kit ? 'Kit completo por jogador: camisa todo sublimada + short + meião (short e meião só no kit completo).' : null,
      p.kit ? `Tamanhos da camisa:` : 'Tamanhos e estilo:',
      ...gradeTxt.map((l) => `- ${l}`),
      p.kit ? `Tamanhos do short: ${TAMANHOS.filter((t) => p.kit.tamanhosShort[t] > 0).map((t) => `${t}: ${p.kit.tamanhosShort[t]}`).join(', ') || 'iguais aos da camisa'}` : null,
      p.kit ? `Cor do meião: ${p.kit.corMeiao}` : null,
      p.kit ? (p.kit.nomeIndividual
        ? 'Nome de cada jogador: sim, já somado no preço por kit.'
        : 'Nome de cada jogador: não (só número, escudo e patrocinador na arte).') : null,
      ...(p.kit && p.kit.jogadores.length
        ? ['OBSERVAÇÃO — nomes, números e tamanho de cada kit:', ...p.kit.jogadores.map((j) => `- ${j}`)]
        : p.kit ? ['OBSERVAÇÃO: ainda não tenho a lista de nomes, números e tamanhos. Combino aqui pelo WhatsApp.'] : []),
      `Quantidade total: ${p.totalPecas} ${p.unidade === 'kit' ? 'kits' : 'peças'}`,
      `Preço por ${p.unidade || 'peça'}: ${brl(p.unitario)}`,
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

  /* ---------------- Carrinho na tela ----------------
     Guardado no aparelho (localStorage): se a cliente fechar e voltar,
     os itens continuam aqui. Frases curtas e próximo passo sempre dito. */
  const CHAVE_CARRINHO = 'mys-estampa-carrinho-v1';
  function carregarCarrinho() {
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE_CARRINHO) || '[]');
      return Array.isArray(salvo)
        ? salvo.map(normalizarItemCarrinho).filter((i) => i.quantidade > 0 && i.modeloId)
        : [];
    } catch (e) { return []; }
  }
  let carrinho = carregarCarrinho();
  let sequenciaCarrinho = 0;
  function salvarCarrinho() {
    try { localStorage.setItem(CHAVE_CARRINHO, JSON.stringify(carrinho)); } catch (e) { /* sem espaço/permissão: segue sem guardar */ }
  }
  function avisarCarrinho(mensagem) {
    const aviso = $('#carrinho-aviso') || $('#resumo-alerta');
    if (aviso) aviso.textContent = mensagem;
  }

  function renderCarrinho() {
    const badge = $('#carrinho-badge');
    if (badge) {
      badge.textContent = String(carrinho.length);
      badge.hidden = carrinho.length === 0;
    }
    const vazio = $('#carrinho-vazio');
    if (vazio) vazio.hidden = carrinho.length > 0;
    const caixa = $('#carrinho-itens');
    if (caixa) {
      caixa.innerHTML = '';
      carrinho.forEach((item, indice) => {
        const el = document.createElement('article');
        el.className = 'carrinho-item';
        const grade = gradeLinhas(item.quantidadesNormal, item.quantidadesBaby, ' · ').join(' | ');
        const titulo = document.createElement('h3');
        titulo.textContent = `${indice + 1}. ${item.modeloNome} — cor ${item.cor}`;
        el.appendChild(titulo);
        const detalhes = [
          grade ? `Tamanhos: ${grade} (${item.quantidade} peças)` : `${item.quantidade} ${item.unidade === 'kit' ? 'kits' : 'peças'} — tamanhos a escolher`,
          item.personalizada ? 'Com estampa personalizada' : 'Lisa, sem estampa',
          item.estudio && item.estudio.golaNome ? `Gola: ${item.estudio.golaNome}` : null,
          item.estudio && item.estudio.tecnicaNome ? `Técnica: ${item.estudio.tecnicaNome}` : null,
          item.estudio && item.estudio.frente.length ? `Frente: ${item.estudio.frente.join('; ')}` : null,
          item.estudio && item.estudio.costas.length ? `Costas: ${item.estudio.costas.join('; ')}` : null,
          `${brl(item.unitario)} por ${item.unidade || 'peça'} · Subtotal: ${brl(item.subtotal)}`,
          item.kit ? `Kit completo: camisa + short + meião. Short: ${TAMANHOS.filter((t) => item.kit.tamanhosShort[t] > 0).map((t) => `${t}: ${item.kit.tamanhosShort[t]}`).join(' · ') || 'mesmo tamanho da camisa'} · Meião: ${item.kit.corMeiao}` : null,
          item.kit && item.kit.jogadores.length ? `Jogadores na lista: ${item.kit.jogadores.length}${item.kit.nomeIndividual ? ' (com nome)' : ''}` : null,
          item.quantidade < (item.minimo || MINIMO) ? `Atenção: faltam ${(item.minimo || MINIMO) - item.quantidade} ${item.unidade || 'peça'}(s). O mínimo é ${item.minimo || MINIMO} ${item.unidade === 'kit' ? 'kits' : 'peças'} deste modelo.` : null,
        ].filter(Boolean);
        detalhes.forEach((texto) => {
          const p = document.createElement('p');
          p.textContent = texto;
          el.appendChild(p);
        });
        const btnEditar = document.createElement('button');
        btnEditar.type = 'button';
        btnEditar.className = 'btn btn-claro btn-grande';
        btnEditar.textContent = 'Editar este item';
        btnEditar.addEventListener('click', () => editarItemCarrinho(item.id));
        el.appendChild(btnEditar);
        const btnRemover = document.createElement('button');
        btnRemover.type = 'button';
        btnRemover.className = 'btn btn-claro btn-grande';
        btnRemover.textContent = 'Tirar do carrinho';
        btnRemover.addEventListener('click', () => {
          const confirma = typeof window !== 'undefined' && typeof window.confirm === 'function'
            ? window.confirm(`Tirar "${item.modeloNome}" do carrinho?`)
            : true;
          if (!confirma) return;
          carrinho = removerItemCarrinho(carrinho, item.id);
          salvarCarrinho();
          renderCarrinho();
          avisarCarrinho(carrinho.length
            ? 'Pronto, item tirado. Confira o carrinho e feche o pedido quando quiser.'
            : 'Pronto, item tirado. Seu carrinho ficou vazio. Escolha um modelo para começar de novo.');
        });
        el.appendChild(btnRemover);
        caixa.appendChild(el);
      });
    }
    const resumo = $('#carrinho-resumo');
    const btnFecharCarrinho = $('#btn-fechar-carrinho');
    if (resumo) {
      if (!carrinho.length) {
        resumo.textContent = '';
      } else {
        const cepEl = $('#cfg-cep');
        const totais = totalCarrinho(carrinho, cepEl ? cepEl.value : '');
        const freteTxt = totais.frete === 0 ? 'Grátis (pedido acima de R$ 499)'
          : totais.frete === null ? 'Informe seu CEP no formulário aqui em cima para estimar'
            : `${brl(totais.frete)} (estimativa)`;
        resumo.innerHTML = '';
        [
          `Itens no carrinho: ${totais.quantidadeItens} (${totais.totalPecas} peças no total)`,
          `Subtotal: ${brl(totais.subtotal)}`,
          `Frete: ${freteTxt}`,
          `Total estimado: ${brl(totais.total)}${totais.frete === null ? ' + frete' : ''}`,
          'Confira os itens aqui em cima. Quando estiver tudo certo, pague aqui na página, logo abaixo do carrinho, ou toque no botão verde para fechar pelo WhatsApp.',
        ].forEach((texto) => {
          const p = document.createElement('p');
          p.textContent = texto;
          resumo.appendChild(p);
        });
      }
    }
    if (btnFecharCarrinho) {
      const totais = totalCarrinho(carrinho, '');
      btnFecharCarrinho.disabled = !carrinho.length || totais.itensAbaixoMinimo.length > 0 || !estado.whatsappLoja;
    }
  }

  /* Coloca um item no carrinho. Devolve {ok} e diz o próximo passo. */
  function adicionarAoCarrinho(dados) {
    const item = normalizarItemCarrinho(dados);
    if (!item.modeloId) {
      const mensagem = 'Escolha primeiro o modelo da camiseta. Depois toque em "Colocar no carrinho".';
      avisarCarrinho(mensagem);
      return { ok: false, mensagem };
    }
    if (item.quantidade < (item.minimo || MINIMO)) {
      const mensagem = `Faltam ${(item.minimo || MINIMO) - item.quantidade} ${item.unidade || 'peça'}(s). O mínimo é ${item.minimo || MINIMO} ${item.unidade === 'kit' ? 'kits' : 'peças'} deste modelo. Aumente a quantidade e toque de novo.`;
      avisarCarrinho(mensagem);
      return { ok: false, mensagem };
    }
    carrinho = adicionarItemCarrinho(carrinho, { ...dados, id: 'item-' + Date.now() + '-' + (++sequenciaCarrinho) });
    salvarCarrinho();
    renderCarrinho();
    const mensagem = 'Pronto! Item guardado no carrinho, logo abaixo. Confira e, quando terminar, pague aqui na página, logo abaixo do carrinho, ou feche pelo botão verde do WhatsApp.';
    avisarCarrinho(mensagem);
    return { ok: true, mensagem, quantidadeItens: carrinho.length };
  }

  /* Editar: o item volta para o formulário e sai do carrinho, para não
     duplicar. A cliente mexe e coloca no carrinho de novo. */
  function editarItemCarrinho(id) {
    const item = carrinho.find((i) => i.id === id);
    if (!item) return;
    carrinho = removerItemCarrinho(carrinho, id);
    salvarCarrinho();
    if (item.modeloId && CATALOGO.some((p) => p.id === item.modeloId)) {
      selModelo.value = item.modeloId;
      trocarModelo(item.modeloId);
    }
    const cor = CORES.find((c) => c.nome === item.cor);
    if (cor) estado.cor = cor;
    estado.personalizada = item.personalizada;
    document.querySelectorAll('input[name="estampa"]').forEach((r) => {
      r.checked = r.value === (item.personalizada ? 'personalizada' : 'lisa');
    });
    $('#bloco-arte').hidden = !item.personalizada;
    estado.arteNome = item.arteNome;
    estado.arteDoEstudio = item.arteDoEstudio;
    if (item.arteNome) {
      $('#arte-nome').textContent = item.arteNome;
      $('#arte-info').hidden = false;
    } else {
      $('#arte-info').hidden = true;
    }
    estado.estudio = item.estudio;
    if (item.kit) {
      estado.kit.tamanhosShort = { ...item.kit.tamanhosShort };
      estado.kit.shortMesmoTamanho = item.kit.shortMesmoTamanho;
      estado.kit.corMeiao = item.kit.corMeiao;
      estado.kit.jogadoresTexto = item.kit.observacao || item.kit.jogadores.join('\n');
      const chk = $('#cfg-short-mesmo');
      if (chk) chk.checked = estado.kit.shortMesmoTamanho;
      const gShort = $('#cfg-tamanhos-short');
      if (gShort) gShort.hidden = estado.kit.shortMesmoTamanho;
      const selM = $('#cfg-cor-meiao');
      if (selM) selM.value = estado.kit.corMeiao;
      const txtJ = $('#cfg-jogadores');
      if (txtJ) txtJ.value = estado.kit.jogadoresTexto;
      document.querySelectorAll('#cfg-tamanhos-short input').forEach((input) => {
        input.value = estado.kit.tamanhosShort[input.dataset.tamanho];
      });
    }
    TAMANHOS.forEach((t) => {
      estado.quantidades[t] = item.quantidadesNormal[t];
      estado.quantidadesBaby[t] = item.quantidadesBaby[t];
    });
    sincronizarInputsGrade();
    selecionarCor(estado.cor); // atualiza amostras, resumo e carrinho
    irPara('pedido');
    const form = $('#montar'); if (form && form.scrollIntoView) form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    avisarCarrinho('O item voltou para o formulário aqui em cima. Mude o que quiser e toque em "Colocar no carrinho" de novo.');
  }

  const btnAdicionarCarrinho = $('#btn-adicionar-carrinho');
  if (btnAdicionarCarrinho) {
    btnAdicionarCarrinho.addEventListener('click', () => {
      const p = pedidoAtual();
      const resultado = adicionarAoCarrinho(p);
      if (resultado.ok) { const c = $('#carrinho'); if (c && c.scrollIntoView) c.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    });
  }

  const btnFecharCarrinho = $('#btn-fechar-carrinho');
  if (btnFecharCarrinho) {
    btnFecharCarrinho.addEventListener('click', () => {
      if (!carrinho.length) {
        avisarCarrinho('Seu carrinho está vazio. Escolha um modelo e toque em "Colocar no carrinho" primeiro.');
        return;
      }
      const abaixo = carrinho.find((i) => i.quantidade < (i.minimo || MINIMO));
      if (abaixo) {
        avisarCarrinho(`O item "${abaixo.modeloNome}" tem ${abaixo.quantidade} ${abaixo.unidade || 'peça'}(s). O mínimo é ${abaixo.minimo || MINIMO} ${abaixo.unidade === 'kit' ? 'kits' : 'peças'} deste modelo. Toque em "Editar este item" e aumente a quantidade.`);
        return;
      }
      if (!estado.whatsappLoja) {
        avisarCarrinho('O fechamento pelo WhatsApp está sendo configurado. Volte em instantes, por favor.');
        return;
      }
      if (!exigirWhatsappCliente()) return;
      const dados = {
        nome: $('#cfg-nome').value.trim(), whats: $('#cfg-whats').value.trim(),
        cidade: $('#cfg-cidade').value.trim(), cep: $('#cfg-cep').value,
        obs: $('#cfg-obs').value.trim(),
      };
      const totais = totalCarrinho(carrinho, dados.cep);
      fetch('/api/pedidos', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nome: dados.nome, whatsapp: dados.whats, resumo: { carrinho, ...totais } }),
      }).catch(() => {});
      const textoPedido = mensagemWhatsAppCarrinho(carrinho, dados);
      const url = `https://wa.me/${estado.whatsappLoja}?text=${encodeURIComponent(textoPedido)}`;
      window.open(url, '_blank', 'noopener');
      baixarPacoteSeTiverArte(carrinho.some((i) => i.estudio));
      enviarPedidoEquipe(textoPedido, dados, carrinho.some((i) => i.estudio),
        { itens: carrinho, ...totais });
      avisarCarrinho('Abrimos o WhatsApp com o resumo do pedido pronto. Toque em enviar para confirmar. Se baixou o arquivo artes-meu-pedido-mys.zip, anexe ele na conversa: é o mockup e as artes pra fábrica imprimir.');
    });
  }

  const btnBarraFechar = $('#barra-fechar');
  if (btnBarraFechar) btnBarraFechar.addEventListener('click', () => {
    const r = $('#resumo');
    if (r && r.scrollIntoView) r.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  $('#btn-fechar').addEventListener('click', () => {
    const p = pedidoAtual();
    if (p.totalPecas < minimoModelo(p.modelo) || !estado.whatsappLoja) return;
    if (!exigirWhatsappCliente()) return;
    // Registra o pedido no servidor (apoio). Não bloqueia o WhatsApp se falhar.
    fetch('/api/pedidos', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nome: p.nome, whatsapp: p.whats, resumo: { ...p, modelo: p.modelo.nome } }),
    }).catch(() => {});
    const textoPedido = mensagemWhatsApp(p);
    const url = `https://wa.me/${estado.whatsappLoja}?text=${encodeURIComponent(textoPedido)}`;
    window.open(url, '_blank', 'noopener');
    baixarPacoteSeTiverArte(Boolean(p.estudio));
    enviarPedidoEquipe(textoPedido, p, Boolean(p.estudio), {
      itens: [normalizarItemCarrinho(p)],
      totalPecas: p.totalPecas, subtotal: p.subtotal, frete: p.frete, total: p.total,
    });
  });

  /* Resumo vai pré-preenchido no WhatsApp oficial; o arquivo da arte
     não anexa sozinho pelo link, então o pacote (mockup frente/costas
     + impressões separadas) baixa no celular ao fechar, pra cliente
     anexar na conversa já aberta. Sem arte do estúdio, nada baixa. */
  function baixarPacoteSeTiverArte(temArteEstudio) {
    if (!temArteEstudio || typeof window.baixarPacoteArtesMys !== 'function') return;
    try { window.baixarPacoteArtesMys(); } catch (e) { /* botão do estúdio continua como caminho manual */ }
  }

  /* Ordem do Flavio 28/12/2026: o resumo do pedido chega à equipe num
     anexo só, pronto para virar ordem de fabricação, sem depender do
     toque do cliente. Ao fechar, a página manda ao servidor da loja o
     texto completo do pedido + mockup frente/costas + cada arte em
     arquivo separado; a equipe coleta assinado nas rodadas e entrega
     um único arquivo no chat. O fechamento com o cliente continua no
     WhatsApp oficial. Falha aqui nunca trava o WhatsApp. */
  function enviarPedidoEquipe(textoPedido, dados, temArteEstudio, resumo) {
    (async () => {
      try {
        const pedidoId = 'mys-' + Date.now().toString(36) + '-' +
          Math.random().toString(36).slice(2, 8);
        let arquivos = [];
        if (temArteEstudio && typeof window.pacoteArtesMys === 'function') {
          const pacote = await window.pacoteArtesMys();
          if (Array.isArray(pacote)) {
            const paraBase64 = (bytes) => {
              let bin = '';
              for (let i = 0; i < bytes.length; i += 32768) {
                bin += String.fromCharCode(...bytes.subarray(i, i + 32768));
              }
              return btoa(bin);
            };
            const totalBytes = pacote.reduce((s, x) => s + x.dados.length, 0);
            if (totalBytes < 15 * 1024 * 1024) {
              arquivos = pacote.map((x) => ({ nome: x.nome, dadosBase64: paraBase64(x.dados) }));
            }
          }
        }
        await fetch('/api/pedido-equipe', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify({
            pedidoId,
            textoPedido,
            nome: dados.nome || '',
            contato: dados.whats || '',
            cidade: dados.cidade || '',
            resumo: resumo || null,
            arquivos,
          }),
        });
      } catch (e) { /* apoio à equipe; o pedido oficial segue no WhatsApp */ }
    })();
  }

  /* Configuração da MYS Estampa (número de WhatsApp vem do servidor) */
  fetch('/api/config').then((r) => r.json()).then((cfg) => {
    estado.whatsappLoja = cfg.whatsappNumber || estado.whatsappLoja;
    atualizar();
  }).catch(() => atualizar());

  /* Ponte com o Estúdio de Criação (estudio.js): o estúdio lê catálogo/cores/
     preços daqui e devolve as escolhas para este configurador fechar o pedido. */
  window.Loja = {
    CATALOGO, CORES, FAIXAS_QUANTIDADE, faixaQuantidade, precoUnitario, brl, MINIMO, FRETE_GRATIS_ACIMA, irPara, resolverRota,
    aplicarEstudio({ modeloId, corNome, arteNome, resumo, quantidade }) {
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
      if (quantidade) {
        TAMANHOS.forEach((t) => { estado.quantidades[t] = 0; estado.quantidadesBaby[t] = 0; });
        sincronizarInputsGrade();
        estado.quantidadeAlvo = quantidade;
      }
      selecionarCor(estado.cor); // atualiza amostras + resumo
      irPara('pedido');
      if (quantidade) avisarCarrinho(`Sua camisa veio do Estúdio com ${quantidade} peças estimadas. Agora escolha quantas de cada tamanho e estilo, Normal ou Baby look, somando ${quantidade}, no passo 2 do formulário, logo aqui em cima.`);
    },
    /* Estúdio -> carrinho: aceita o mesmo formato do aplicarEstudio
       ({modeloId, corNome, arteNome, resumo}) mais quantidades/quantidade.
       Sem grade nem quantidade, usa a grade atual do formulário. */
    adicionarAoCarrinho(dadosDoEstudio) {
      const d = dadosDoEstudio || {};
      const resultado = adicionarAoCarrinho({
        modeloId: d.modeloId || estado.modelo.id,
        corNome: d.corNome || d.cor || estado.cor.nome,
        personalizada: true,
        arteNome: d.arteNome || estado.arteNome,
        arteDoEstudio: true,
        estudio: d.resumo || d.estudio || estado.estudio,
        quantidades: d.quantidades || (d.quantidade || d.totalPecas ? undefined : { ...estado.quantidades }),
        quantidadesNormal: d.quantidadesNormal || (d.quantidade || d.totalPecas ? undefined : { ...estado.quantidades }),
        quantidadesBaby: d.quantidadesBaby || (d.quantidade || d.totalPecas ? undefined : { ...estado.quantidadesBaby }),
        quantidade: d.quantidade || d.totalPecas,
      });
      if (resultado.ok) irPara('pedido'); // mostra o carrinho para conferir e fechar
      else if (typeof window !== 'undefined' && typeof window.alert === 'function') {
        window.alert(resultado.mensagem); // aviso claro, sem sair do estúdio
      }
      return resultado;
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
