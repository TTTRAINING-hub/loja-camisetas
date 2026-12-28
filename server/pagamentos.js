// pagamentos.js — pedidos pagos dentro da página da MYS Estampa
// (Pix e cartão via Mercado Pago, sem link e sem cobrança automática).
//
// Mesmo desenho do TT Training: nenhuma chave do Mercado Pago mora neste
// servidor. O pedido nasce aqui com o valor calculado no servidor
// (catalogo.js); a rodada da Muse (assinada, ver muse_payments.js) cria
// a cobrança no Mercado Pago com a chave do cofre, confere o pagamento e
// manda a ordem de liberação. Ordem repetida não libera duas vezes;
// estorno marca o pedido como estornado.
//
// Armazenamento: arquivo JSON local (data/pagamentos.json), escrita
// atômica. ATENÇÃO honesta: no Render Free o disco é efêmero e some em
// deploy/reinício — por isso o WhatsApp continua sendo o canal de
// atendimento e a confirmação da arte; o pagamento aprovado também
// aparece na conta do Mercado Pago com a referência do pedido.
'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { calcularPedido } = require('./catalogo');

/* Taxas Mercado Pago (tabela pública oficial, checkout online):
   cartão recebimento na hora 4,98% + taxa de parcelamento sem
   acréscimo absorvida pelo vendedor. Fonte: página oficial de
   checkouts do Mercado Pago e Tabela de Taxas e Tarifas oficial
   (mlstatic), conferidas em 01/12/2026 e 27/12/2026. A taxa exata
   pode variar conforme a conta: conferir no painel (Seu negócio >
   Custos > Checkouts) antes de ligar a chave, e a conta precisa
   estar em "parcelado sem acréscimo" para o repasse abaixo valer
   sem cobrança dupla do cliente. */
const TAXA_CARTAO_NA_HORA = 4.98;
const TAXA_PARCELAMENTO = { 2: 2.53, 3: 4.62, 4: 6.69, 5: 8.66, 6: 9.96 };
const MAX_PARCELAS = 6;
const PARCELA_MINIMA_CENTS = 5000; // R$ 50,00

/* Parcelado com taxa embutida: cliente paga total/(1-taxa) e a MYS
   recebe o valor cheio na hora. Arredonda para cima no centavo para
   nunca receber menos que o valor cheio. 1x e Pix: sem acréscimo. */
function calcularParcelamento(totalCents, parcelas) {
  const n = Math.trunc(Number(parcelas) || 1);
  if (n <= 1) return { parcelas: 1, taxaPercentual: 0, totalCents, valorParcelaCents: totalCents };
  if (n > MAX_PARCELAS || !TAXA_PARCELAMENTO[n]) {
    throw erro('PARCELAS_INVALIDAS', `Você pode dividir em até ${MAX_PARCELAS} vezes no cartão.`);
  }
  const taxa = TAXA_CARTAO_NA_HORA + TAXA_PARCELAMENTO[n];
  const totalComTaxa = Math.ceil(totalCents / (1 - taxa / 100));
  const valorParcela = Math.ceil(totalComTaxa / n);
  if (valorParcela < PARCELA_MINIMA_CENTS) {
    throw erro('PARCELA_MUITO_PEQUENA', 'Cada parcela precisa ser de pelo menos R$ 50,00. Escolha menos parcelas ou pague no Pix.');
  }
  return { parcelas: n, taxaPercentual: taxa, totalCents: totalComTaxa, valorParcelaCents: valorParcela };
}

const STATUS = {
  AGUARDANDO_CRIACAO: 'aguardando_criacao', // rodada ainda vai criar no MP
  PIX_GERADO: 'pix_gerado',                 // QR/copia-e-cola na tela
  APROVADO: 'aprovado',
  RECUSADO: 'recusado',
  FALHOU: 'falhou',                         // MP recusou criar a cobrança
  ESTORNADO: 'estornado',
};

function cpfValido(cpf) {
  const d = String(cpf || '').replace(/\D/g, '');
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  for (const pos of [9, 10]) {
    let soma = 0;
    for (let i = 0; i < pos; i++) soma += Number(d[i]) * (pos + 1 - i);
    const digito = (soma * 10) % 11 % 10;
    if (digito !== Number(d[pos])) return false;
  }
  return true;
}

function erro(codigo, mensagem, statusHttp = 400) {
  const e = new Error(mensagem);
  e.codigo = codigo;
  e.statusHttp = statusHttp;
  return e;
}

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

class LojaPagamentos {
  constructor(dataDir) {
    this.arquivo = path.join(dataDir, 'pagamentos.json');
    this.dados = { pedidos: [], nonces: {} };
    try {
      const bruto = JSON.parse(fs.readFileSync(this.arquivo, 'utf8'));
      if (bruto && Array.isArray(bruto.pedidos)) this.dados = bruto;
    } catch (_) { /* primeira vez: começa vazio */ }
  }

  salvar() {
    fs.mkdirSync(path.dirname(this.arquivo), { recursive: true });
    const tmp = this.arquivo + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.dados));
    fs.renameSync(tmp, this.arquivo);
  }

  /* Cria o pedido com valor do servidor. clienteRequestId torna o
     clique repetido idempotente: mesma chave devolve o mesmo pedido. */
  criarPedido(entrada) {
    const d = entrada || {};
    const chaveCliente = String(d.clienteRequestId || '').slice(0, 80);
    if (chaveCliente) {
      const existente = this.dados.pedidos.find((p) => p.clienteRequestId === chaveCliente);
      if (existente) return { pedido: existente, tokenAcesso: null, repetido: true };
    }
    const metodo = d.metodo === 'cartao' ? 'cartao' : d.metodo === 'pix' ? 'pix' : null;
    if (!metodo) throw erro('METODO_INVALIDO', 'Escolha Pix ou cartão para pagar aqui na página.');
    const nome = String(d.nome || '').trim().slice(0, 120);
    const email = String(d.email || '').trim().toLowerCase().slice(0, 160);
    const cpf = String(d.cpf || '').replace(/\D/g, '');
    const whatsapp = String(d.whatsapp || '').replace(/\D/g, '').slice(0, 15);
    if (nome.length < 3) throw erro('NOME_OBRIGATORIO', 'Informe seu nome completo para o pagamento.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw erro('EMAIL_INVALIDO', 'Informe um e-mail válido: é para ele que vai o comprovante.');
    if (!cpfValido(cpf)) throw erro('CPF_INVALIDO', 'Confira o CPF: o Mercado Pago pede um CPF válido para Pix e cartão.');
    if (whatsapp.length < 10) throw erro('WHATSAPP_OBRIGATORIO', 'Informe seu WhatsApp com DDD: é por ele que confirmamos a arte e o prazo.');
    if (metodo === 'cartao' && !String(d.cardToken || '').trim()) {
      throw erro('CARTAO_SEM_TOKEN', 'Confira os dados do cartão e toque em pagar de novo.');
    }
    const calculo = calcularPedido(d.itens, d.cep); // lança com .codigo
    const parcelamento = metodo === 'cartao'
      ? calcularParcelamento(calculo.totalCents, d.parcelas)
      : { parcelas: 1, taxaPercentual: 0, totalCents: calculo.totalCents, valorParcelaCents: calculo.totalCents };
    const id = 'mys-' + crypto.randomBytes(9).toString('hex');
    const tokenAcesso = crypto.randomBytes(24).toString('hex');
    const agora = new Date().toISOString();
    const pedido = {
      id,
      externalReference: id,
      clienteRequestId: chaveCliente || null,
      tokenAcessoHash: hashToken(tokenAcesso),
      status: STATUS.AGUARDANDO_CRIACAO,
      metodo,
      nome, email, cpf, whatsapp,
      cidade: String(d.cidade || '').trim().slice(0, 80),
      cep: String(d.cep || '').replace(/\D/g, '').slice(0, 8),
      obs: String(d.obs || '').trim().slice(0, 500),
      itens: calculo.itens,
      totalPecas: calculo.totalPecas,
      subtotal: calculo.subtotal,
      frete: calculo.frete,
      total: parcelamento.totalCents / 100,
      totalCents: parcelamento.totalCents,
      valorBaseCents: calculo.totalCents,
      taxaParcelamentoPercentual: parcelamento.taxaPercentual,
      valorParcelaCents: parcelamento.valorParcelaCents,
      // Token do cartão (gerado pelo MercadoPago.js no navegador; o
      // número do cartão nunca passa por aqui). Apagado assim que a
      // rodada usa ou a cobrança falha.
      cardToken: metodo === 'cartao' ? String(d.cardToken).slice(0, 200) : null,
      paymentMethodId: metodo === 'cartao' ? String(d.paymentMethodId || '').slice(0, 40) || null : null,
      issuerId: metodo === 'cartao' && d.issuerId ? String(d.issuerId).slice(0, 40) : null,
      parcelas: parcelamento.parcelas, // escolha do cliente; sem cobrança automática, nunca
      pix: null,
      pagamentoMpId: null,
      detalheRecusa: null,
      criadoEm: agora,
      atualizadoEm: agora,
      aprovadoEm: null,
    };
    this.dados.pedidos.push(pedido);
    this.salvar();
    return { pedido, tokenAcesso, repetido: false };
  }

  /* Visão pública do pedido (só com o token de acesso de quem criou). */
  visaoPublica(id, tokenAcesso) {
    const p = this.dados.pedidos.find((x) => x.id === id);
    if (!p || !tokenAcesso || hashToken(tokenAcesso) !== p.tokenAcessoHash) return null;
    return {
      id: p.id,
      status: p.status,
      metodo: p.metodo,
      total: p.total,
      parcelas: p.parcelas || 1,
      valorParcela: p.valorParcelaCents ? p.valorParcelaCents / 100 : p.total,
      valorBase: p.valorBaseCents ? p.valorBaseCents / 100 : p.total,
      totalPecas: p.totalPecas,
      subtotal: p.subtotal,
      frete: p.frete,
      itens: p.itens.map((i) => ({
        modeloNome: i.modeloNome, cor: i.cor, quantidade: i.quantidade,
        unitario: i.unitario, subtotal: i.subtotal, personalizada: i.personalizada,
      })),
      pix: p.pix ? {
        qrCode: p.pix.qrCode,
        qrCodeBase64: p.pix.qrCodeBase64,
        expiraEm: p.pix.expiraEm,
      } : null,
      detalheRecusa: p.detalheRecusa,
      criadoEm: p.criadoEm,
      aprovadoEm: p.aprovadoEm,
    };
  }

  /* O que a rodada assinada precisa ver: pedidos aguardando criação,
     Pix gerado aguardando pagamento e aprovados recentes (conferir
     estorno). Só os campos necessários para cobrar/conferir. */
  pendentesParaRodada(agoraMs = Date.now()) {
    const limiteEstorno = agoraMs - 30 * 24 * 60 * 60 * 1000;
    return this.dados.pedidos
      .filter((p) =>
        p.status === STATUS.AGUARDANDO_CRIACAO ||
        p.status === STATUS.PIX_GERADO ||
        (p.status === STATUS.APROVADO && Date.parse(p.aprovadoEm || p.criadoEm) >= limiteEstorno))
      .map((p) => ({
        externalReference: p.externalReference,
        status: p.status,
        metodo: p.metodo,
        totalCents: p.totalCents,
        payerName: p.nome,
        payerEmail: p.email,
        payerCpf: p.cpf,
        cardToken: p.status === STATUS.AGUARDANDO_CRIACAO ? p.cardToken : null,
        paymentMethodId: p.paymentMethodId,
        issuerId: p.issuerId,
        parcelas: p.parcelas,
        temPix: Boolean(p.pix),
        criadoEm: p.criadoEm,
      }));
  }

  registrarNonce(nonce) {
    const agora = Date.now();
    for (const [n, quando] of Object.entries(this.dados.nonces)) {
      if (agora - quando > 24 * 60 * 60 * 1000) delete this.dados.nonces[n];
    }
    if (this.dados.nonces[nonce]) return false;
    this.dados.nonces[nonce] = agora;
    this.salvar();
    return true;
  }

  /* Aplica as ordens assinadas da rodada. Cada ordem é guardada pelo
     estado atual: repetir não duplica liberação nem cobrança. */
  aplicarComandos(comandos) {
    const resultados = [];
    for (const cmd of comandos || []) {
      resultados.push(this.aplicarComando(cmd || {}));
    }
    this.salvar();
    return resultados;
  }

  aplicarComando(cmd) {
    const ref = String(cmd.externalReference || (cmd.payment && cmd.payment.external_reference) || '');
    const p = this.dados.pedidos.find((x) => x.externalReference === ref);
    if (!p) return { externalReference: ref, ok: false, detalhe: 'pedido_nao_encontrado' };
    const tocar = () => { p.atualizadoEm = new Date().toISOString(); };

    if (cmd.type === 'attach_pix') {
      if (p.metodo !== 'pix') return { externalReference: ref, ok: false, detalhe: 'metodo_nao_e_pix' };
      if (p.status === STATUS.PIX_GERADO && p.pix) return { externalReference: ref, ok: true, detalhe: 'pix_ja_anexado' };
      if (p.status !== STATUS.AGUARDANDO_CRIACAO) return { externalReference: ref, ok: false, detalhe: 'estado_' + p.status };
      const poi = (cmd.payment && cmd.payment.point_of_interaction) || {};
      const tx = poi.transaction_data || {};
      if (!tx.qr_code) return { externalReference: ref, ok: false, detalhe: 'sem_qr_code' };
      p.pix = {
        qrCode: String(tx.qr_code),
        qrCodeBase64: tx.qr_code_base64 ? String(tx.qr_code_base64) : null,
        expiraEm: (cmd.payment && cmd.payment.date_of_expiration) || null,
      };
      p.pagamentoMpId = cmd.payment && cmd.payment.id ? String(cmd.payment.id) : null;
      p.status = STATUS.PIX_GERADO;
      tocar();
      return { externalReference: ref, ok: true, detalhe: 'pix_anexado' };
    }

    if (cmd.type === 'fail_attempt') {
      if (p.status !== STATUS.AGUARDANDO_CRIACAO) return { externalReference: ref, ok: true, detalhe: 'ja_resolvido_' + p.status };
      p.status = STATUS.FALHOU;
      p.detalheRecusa = String(cmd.detail || '').slice(0, 200) || null;
      p.cardToken = null;
      tocar();
      return { externalReference: ref, ok: true, detalhe: 'marcado_falhou' };
    }

    if (cmd.type === 'process_payment') {
      const pay = cmd.payment || {};
      if (String(pay.external_reference || '') !== p.externalReference) {
        return { externalReference: ref, ok: false, detalhe: 'referencia_divergente' };
      }
      const valorCents = Math.round(Number(pay.transaction_amount) * 100);
      if (pay.currency_id !== 'BRL' || valorCents !== p.totalCents) {
        return { externalReference: ref, ok: false, detalhe: 'valor_divergente' };
      }
      const st = String(pay.status || '');
      if (st === 'approved') {
        if (p.status === STATUS.APROVADO) return { externalReference: ref, ok: true, detalhe: 'ja_aprovado' };
        if (p.status === STATUS.ESTORNADO) return { externalReference: ref, ok: false, detalhe: 'ja_estornado' };
        p.status = STATUS.APROVADO;
        p.aprovadoEm = new Date().toISOString();
        p.pagamentoMpId = pay.id ? String(pay.id) : p.pagamentoMpId;
        p.cardToken = null;
        p.detalheRecusa = null;
        tocar();
        return { externalReference: ref, ok: true, detalhe: 'aprovado' };
      }
      if (st === 'refunded' || st === 'charged_back') {
        if (p.status === STATUS.ESTORNADO) return { externalReference: ref, ok: true, detalhe: 'ja_estornado' };
        p.status = STATUS.ESTORNADO;
        p.cardToken = null;
        tocar();
        return { externalReference: ref, ok: true, detalhe: 'estornado' };
      }
      if (st === 'rejected' || st === 'cancelled') {
        if (p.status === STATUS.APROVADO || p.status === STATUS.ESTORNADO) {
          return { externalReference: ref, ok: true, detalhe: 'ignorado_' + p.status };
        }
        p.status = STATUS.RECUSADO;
        p.detalheRecusa = String(pay.status_detail || st).slice(0, 200);
        p.cardToken = null;
        tocar();
        return { externalReference: ref, ok: true, detalhe: 'recusado' };
      }
      // pending / in_process: Pix aguardando ou cartão em análise.
      return { externalReference: ref, ok: true, detalhe: 'aguardando_' + (st || 'desconhecido') };
    }

    return { externalReference: ref, ok: false, detalhe: 'comando_desconhecido' };
  }
}

module.exports = { LojaPagamentos, STATUS, cpfValido, calcularParcelamento, TAXA_CARTAO_NA_HORA, TAXA_PARCELAMENTO, MAX_PARCELAS, PARCELA_MINIMA_CENTS };
