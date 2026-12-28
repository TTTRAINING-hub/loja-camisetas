// catalogo.js — preços OFICIAIS no servidor. O pagamento no site nunca
// confia no valor que vem do navegador: o total é recalculado aqui a
// partir do modelo e da quantidade. Espelha o CATALOGO de public/app.js
// (teste em pagamentos.test.js garante que os dois não divergem).
'use strict';

const CATALOGO = [
  { id: 'algodao-301', nome: 'Algodão fio 30.1', preco: 26.90 },
  { id: 'algodao-penteado', nome: 'Algodão penteado', preco: 42.90 },
  { id: 'algodao-pima', nome: 'Algodão Pima', preco: 40.90 },
  { id: 'pv-lisa', nome: 'Malha PV lisa', preco: 30.90 },
  { id: 'pv-estampada', nome: 'Malha PV estampada', preco: 40.00 },
  { id: 'oversized', nome: 'Oversized algodão', preco: 26.90 },
  { id: 'piquet-polo', nome: 'Piquet polo', preco: 71.90 },
  { id: 'dry-basico', nome: 'Dry Fit básico liso', preco: 38.90 },
  { id: 'dry-dtf-pequeno', nome: 'Dry Fit com DTF pequeno', preco: 46.90 },
  { id: 'dry-estampa-maior', nome: 'Dry Fit todo sublimado', preco: 57.90 },
  // Kit completo de time (28/12/2026): preços copiados da Lider Sport.
  // Short e meião só dentro do kit, nunca separados.
  { id: 'kit-time-promocional', nome: 'Kit completo de time — Promocional', preco: 120.00, kit: true, minimo: 30, nomeExtra: null },
  { id: 'kit-time-ouro', nome: 'Kit completo de time — Ouro', preco: 150.00, kit: true, minimo: 10, nomeExtra: 5.00 },
  { id: 'kit-time-ouro-mais', nome: 'Kit completo de time — Ouro +', preco: 160.00, kit: true, minimo: 10, nomeExtra: 5.00 },
  { id: 'kit-time-premium', nome: 'Kit completo de time — Premium', preco: 215.00, kit: true, minimo: 10, nomeExtra: 2.00 },
  { id: 'uv-regata', nome: 'UV50+ regata', preco: 64.90 },
  { id: 'uv-personalizada', nome: 'UV50+ personalizada', preco: 79.90 },
  { id: 'uv-manga-longa', nome: 'Manga longa UV50+ personalizada', preco: 112.90 },
  { id: 'uv-outro-fornecedor', nome: 'UV personalizada premium', preco: 144.90 },
];

const TAMANHOS = ['P', 'M', 'G', 'GG', 'XG'];
const MINIMO = 10;
const FRETE_GRATIS_ACIMA = 499;

/* Mesma régua por quantidade da página, com piso no custo inferido
   (preço-base / 1,6) para nunca vender abaixo do custo. Referência
   PV estampada: 10 R$ 40, 20 R$ 36,90, 50 R$ 32,90, 100 R$ 30,90,
   200 R$ 27,90, 500 R$ 25 por peça. */
const FAIXAS_QUANTIDADE = [
  { minimo: 500, fator: 0.625 },
  { minimo: 200, fator: 0.6975 },
  { minimo: 100, fator: 0.7725 },
  { minimo: 50, fator: 0.8225 },
  { minimo: 20, fator: 0.9225 },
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

/* Mesma estimativa de frete da página. Sem CEP e abaixo do frete grátis
   devolve null: aí não dá para cobrar no site (total desconhecido) e o
   fechamento segue pelo WhatsApp, como hoje. */
function estimarFrete(cep, subtotal) {
  if (subtotal >= FRETE_GRATIS_ACIMA) return 0;
  const digitos = String(cep || '').replace(/\D/g, '');
  if (digitos.length < 5) return null;
  const tabela = { '3': 19.90, '0': 24.90, '1': 24.90, '2': 24.90, '8': 29.90, '9': 29.90, '4': 34.90, '5': 34.90, '6': 44.90, '7': 44.90 };
  return tabela[digitos[0]] ?? 34.90;
}

function erro(codigo, mensagem) {
  const e = new Error(mensagem);
  e.codigo = codigo;
  return e;
}

/* Recalcula o pedido no servidor. Entrada: itens do carrinho
   ({modeloId, cor, personalizada, quantidades|quantidade, arteNome,
   estudio}) + CEP. Preço vindo do cliente é ignorado por completo.
   Lança erro com .codigo quando o pedido não pode ser cobrado. */
function calcularPedido(itensBrutos, cep) {
  if (!Array.isArray(itensBrutos) || !itensBrutos.length || itensBrutos.length > 20) {
    throw erro('CARRINHO_VAZIO', 'Seu carrinho está vazio. Coloque um modelo no carrinho primeiro.');
  }
  const itens = itensBrutos.map((bruto) => {
    const d = bruto || {};
    const modelo = CATALOGO.find((p) => p.id === d.modeloId);
    if (!modelo) throw erro('MODELO_INVALIDO', 'Um modelo do carrinho não foi reconhecido. Confira o carrinho e tente de novo.');
    const quantidades = {};
    TAMANHOS.forEach((t) => {
      const q = d.quantidades ? parseInt(d.quantidades[t], 10) : 0;
      quantidades[t] = Number.isFinite(q) ? Math.max(0, Math.min(999, q)) : 0;
    });
    const somaGrade = TAMANHOS.reduce((s, t) => s + quantidades[t], 0);
    const quantidade = somaGrade > 0 ? somaGrade
      : Math.max(0, Math.min(999, parseInt(d.quantidade ?? d.totalPecas, 10) || 0));
    const minimoModelo = modelo.minimo || MINIMO;
    if (quantidade < minimoModelo) {
      throw erro('ABAIXO_MINIMO', `O modelo "${modelo.nome}" tem ${quantidade} ${modelo.kit ? 'kit(s)' : 'peça(s)'}. O mínimo é ${minimoModelo} ${modelo.kit ? 'kits' : 'peças'} deste modelo.`);
    }
    // Kit completo: short/meião só dentro do kit; nome individual soma
    // o acréscimo da linha (Promocional não tem nome individual).
    let kit = null;
    if (modelo.kit) {
      const kb = d.kit && typeof d.kit === 'object' ? d.kit : {};
      const tamanhosShort = {};
      TAMANHOS.forEach((t) => {
        const q = kb.tamanhosShort ? parseInt(kb.tamanhosShort[t], 10) : 0;
        tamanhosShort[t] = Number.isFinite(q) ? Math.max(0, Math.min(999, q)) : 0;
      });
      if (kb.shortMesmoTamanho !== false) {
        TAMANHOS.forEach((t) => { tamanhosShort[t] = quantidades[t]; });
      }
      kit = {
        tamanhosShort,
        shortMesmoTamanho: kb.shortMesmoTamanho !== false,
        corMeiao: String(kb.corMeiao || 'Preto').slice(0, 40),
        jogadores: Array.isArray(kb.jogadores)
          ? kb.jogadores.slice(0, 200).map((j) => String(j).slice(0, 120)) : [],
        observacao: String(kb.observacao || '').slice(0, 5000),
        nomeIndividual: Boolean(kb.nomeIndividual),
      };
      if (kit.nomeIndividual && !modelo.nomeExtra) {
        throw erro('NOME_INDISPONIVEL', 'Na linha Promocional o kit vem sem nome individual. Para nome de cada jogador, escolha a linha Ouro, Ouro + ou Premium.');
      }
    }
    const unitario = Math.round((precoUnitario(modelo.preco, quantidade)
      + (kit && kit.nomeIndividual ? (Number(modelo.nomeExtra) || 0) : 0)) * 100) / 100;
    return {
      modeloId: modelo.id,
      modeloNome: modelo.nome,
      cor: String(d.cor || 'Branco').slice(0, 40),
      personalizada: Boolean(d.personalizada),
      arteNome: d.arteNome ? String(d.arteNome).slice(0, 160) : null,
      estudio: d.estudio && typeof d.estudio === 'object' ? {
        golaNome: d.estudio.golaNome ? String(d.estudio.golaNome).slice(0, 60) : null,
        tecnicaNome: d.estudio.tecnicaNome ? String(d.estudio.tecnicaNome).slice(0, 60) : null,
        frente: Array.isArray(d.estudio.frente) ? d.estudio.frente.slice(0, 10).map((x) => String(x).slice(0, 200)) : [],
        costas: Array.isArray(d.estudio.costas) ? d.estudio.costas.slice(0, 10).map((x) => String(x).slice(0, 200)) : [],
      } : null,
      quantidades,
      kit,
      quantidade,
      unitario,
      subtotal: Math.round(unitario * quantidade * 100) / 100,
    };
  });
  const subtotal = Math.round(itens.reduce((s, i) => s + i.subtotal, 0) * 100) / 100;
  const totalPecas = itens.reduce((s, i) => s + i.quantidade, 0);
  const frete = estimarFrete(cep, subtotal);
  if (frete === null) {
    throw erro('FRETE_SEM_CEP', 'Informe seu CEP no formulário para calcularmos o frete e liberar o pagamento aqui na página. Ou feche pelo WhatsApp, como preferir.');
  }
  const total = Math.round((subtotal + frete) * 100) / 100;
  return {
    itens, totalPecas, subtotal, frete,
    freteGratis: frete === 0,
    total,
    totalCents: Math.round(total * 100),
  };
}

module.exports = { CATALOGO, TAMANHOS, MINIMO, FRETE_GRATIS_ACIMA, FAIXAS_QUANTIDADE, faixaQuantidade, precoUnitario, estimarFrete, calcularPedido };
