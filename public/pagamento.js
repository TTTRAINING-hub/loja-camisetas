'use strict';
/* Pagamento dentro da página da MYS Estampa: Pix e cartão (Visa,
   Mastercard, Elo, Amex) via Mercado Pago, sem link externo e sem
   cobrança automática. Só aparece se o servidor ligar a chave
   (MYS_PAGAMENTO_SITE=1); desligado, a loja fecha pelo WhatsApp como
   sempre e esta seção nem aparece.
   O valor cobrado é calculado no servidor a partir do carrinho; o total
   mostrado aqui é só a prévia. O número do cartão nunca passa pela MYS:
   o campo seguro do MercadoPago.js gera um token no navegador. */
(function () {
  if (typeof document === 'undefined') return;
  const $ = (s) => document.querySelector(s);
  const secao = $('#pagamento-site');
  if (!secao) return;

  let config = null;
  let pedidoAtual = null; // {id, tokenAcesso}
  let pollTimer = null;
  let cardForm = null;
  let sdkPromise = null;

  function brl(v) {
    return Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }
  function carrinho() {
    try {
      const salvo = JSON.parse(localStorage.getItem('mys-estampa-carrinho-v1') || '[]');
      return Array.isArray(salvo) ? salvo.filter((i) => i && i.modeloId && i.quantidade > 0) : [];
    } catch (e) { return []; }
  }
  function campo(id) {
    const el = $(id);
    return el ? el.value.trim() : '';
  }
  function dadosCliente() {
    return {
      nome: campo('#cfg-nome'),
      whatsapp: campo('#cfg-whats'),
      cidade: campo('#cfg-cidade'),
      cep: campo('#cfg-cep'),
      obs: campo('#cfg-obs'),
      email: campo('#pag-email'),
      cpf: campo('#pag-cpf'),
    };
  }
  function totalPrevia(itens) {
    // Prévia com os preços que a própria página já calculou por item;
    // quem manda no valor cobrado é o servidor.
    const subtotal = itens.reduce((s, i) => s + (Number(i.subtotal) || 0), 0);
    return Math.round(subtotal * 100) / 100;
  }
  function estado(html) {
    const caixa = $('#pagamento-estado');
    if (caixa) caixa.innerHTML = html;
  }
  function botaoWhats(texto) {
    const numero = (config && config.whatsappNumber) || '5531975582244';
    const msg = encodeURIComponent(texto || 'Olá, MYS Estampa! Quero fechar meu pedido e confirmar a arte e o prazo.');
    return `<p><a class="btn btn-whats btn-grande" href="https://wa.me/${numero}?text=${msg}" target="_blank" rel="noopener">Falar com a MYS no WhatsApp</a></p>`;
  }
  /* Parcelas com a taxa do Mercado Pago já embutida no preço: a loja
     recebe o valor cheio na hora. Prévia pelo subtotal; o valor exato
     (com frete) quem calcula é o servidor. */
  const TAXAS_PARCELA = { 2: 7.51, 3: 9.60, 4: 11.67, 5: 13.64, 6: 14.94 };
  function opcoesParcelas(base) {
    const opcoes = [{ n: 1, total: base, parcela: base }];
    for (let n = 2; n <= 6; n++) {
      const total = Math.ceil(base * 100 / (1 - TAXAS_PARCELA[n] / 100)) / 100;
      if (total / n >= 50) opcoes.push({ n, total, parcela: Math.ceil(total * 100 / n) / 100 });
    }
    return opcoes;
  }
  function renderParcelas() {
    const sel = $('#pag-parcelas');
    if (!sel) return;
    const base = totalPrevia(carrinho());
    const atual = sel.value || '1';
    sel.innerHTML = opcoesParcelas(base).map((o) => o.n === 1
      ? `<option value="1">À vista no cartão: ${brl(o.total)}</option>`
      : `<option value="${o.n}">${o.n}x de ${brl(o.parcela)} (total ${brl(o.total)})</option>`).join('');
    if ([...sel.options].some((o) => o.value === atual)) sel.value = atual;
    const nota = $('#pag-parcelas-nota');
    if (nota) nota.textContent = 'Dividindo no cartão, o total sai um pouco maior porque a taxa do Mercado Pago já vai embutida no preço. No Pix e à vista, você paga só o valor do pedido.';
  }
  function renderResumo() {
    const caixa = $('#pagamento-resumo');
    if (!caixa || pedidoAtual) return;
    const itens = carrinho();
    if (!itens.length) {
      caixa.innerHTML = '<p>Seu carrinho está vazio. Coloque um modelo no carrinho (mínimo de 10 peças por modelo) e volte aqui para pagar, ou feche pelo WhatsApp.</p>';
      return;
    }
    const pecas = itens.reduce((s, i) => s + i.quantidade, 0);
    caixa.innerHTML = `<p><strong>${itens.length} item(ns), ${pecas} peças.</strong> Subtotal dos itens: <strong>${brl(totalPrevia(itens))}</strong> + frete (grátis acima de R$ 499; informe o CEP no formulário para calcularmos). O total exato aparece na confirmação do pagamento, calculado pela loja.</p>`;
  }

  function chaveTentativa(metodo, itens) {
    // Clique repetido / página recarregada não cria pedido duplicado.
    const assinatura = metodo + ':' + JSON.stringify(itens.map((i) => [i.modeloId, i.quantidade, i.cor, Boolean(i.kit && i.kit.nomeIndividual)]));
    try {
      const salva = JSON.parse(sessionStorage.getItem('mys-pagamento-tentativa') || 'null');
      if (salva && salva.assinatura === assinatura) return salva.chave;
      const chave = 'web-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
      sessionStorage.setItem('mys-pagamento-tentativa', JSON.stringify({ assinatura, chave }));
      return chave;
    } catch (e) {
      return 'web-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
    }
  }
  function limparTentativa() {
    try { sessionStorage.removeItem('mys-pagamento-tentativa'); } catch (e) { /* segue */ }
  }

  function exigirWhatsapp() {
    const el = $('#cfg-whats');
    const d = el ? el.value.replace(/\D/g, '') : '';
    if (d.length >= 10 && d.length <= 13) return;
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => el.focus({ preventScroll: true }), 350);
    }
    throw new Error('Falta só o seu WhatsApp com DDD para fechar o pedido: é por ele que confirmamos a arte e o prazo. Preencha no formulário aqui em cima e toque em pagar de novo.');
  }

  async function criarPedido(metodo, extra) {
    exigirWhatsapp();
    const itens = carrinho();
    if (!itens.length) throw new Error('Seu carrinho está vazio. Coloque um modelo no carrinho primeiro.');
    const resp = await fetch('/api/pagamento/pedidos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        metodo,
        itens,
        ...dadosCliente(),
        ...(extra || {}),
        clienteRequestId: chaveTentativa(metodo + ':' + ((extra && extra.parcelas) || 1), itens),
      }),
    });
    const dados = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(dados.message || 'Não consegui criar o pagamento. Confira os dados ou feche pelo WhatsApp.');
    if (!dados.tokenAcesso) {
      throw new Error('Este pagamento já foi criado nesta página. Aguarde a confirmação aqui ou fale com a gente no WhatsApp.');
    }
    pedidoAtual = { id: dados.pedido.id, tokenAcesso: dados.tokenAcesso };
    mostrarPedido(dados.pedido);
    iniciarPoll();
    return dados.pedido;
  }

  function mostrarPedido(p) {
    if (!p) return;
    if (p.status === 'aprovado') {
      limparTentativa();
      estado(`<p><strong>Pagamento aprovado! Obrigado.</strong> Pedido ${p.id}, total ${brl(p.total)}${p.parcelas > 1 ? ` em ${p.parcelas}x de ${brl(p.valorParcela)}` : ''}.</p>
        <p>Agora confirme a arte e o prazo com a gente no WhatsApp (produção em 10 dias úteis após a aprovação da arte). Se criou no Estúdio, anexe lá o pacote das suas artes.</p>
        ${botaoWhats(`Olá, MYS Estampa! Paguei meu pedido ${p.id} aqui na página (${brl(p.total)}). Quero confirmar a arte e o prazo.`)}`);
      return;
    }
    if (p.status === 'recusado' || p.status === 'falhou') {
      limparTentativa();
      pedidoAtual = null;
      estado(`<p><strong>O pagamento não foi aprovado.</strong> Nada foi cobrado. Confira os dados e tente de novo, pague com Pix aqui na página, ou feche pelo WhatsApp como preferir.</p>${botaoWhats()}`);
      renderResumo();
      return;
    }
    if (p.status === 'estornado') {
      estado(`<p><strong>Este pagamento foi estornado</strong> pelo Mercado Pago. Se precisar de ajuda, fale com a gente no WhatsApp.</p>${botaoWhats()}`);
      return;
    }
    if (p.status === 'pix_gerado' && p.pix) {
      estado(`<p><strong>Pix gerado: ${brl(p.total)}.</strong> Escaneie o QR Code no aplicativo do seu banco ou copie o código abaixo. Assim que o banco confirmar, esta página avisa sozinha.</p>
        ${p.pix.qrCodeBase64 ? `<p><img class="pag-qr" alt="QR Code do Pix" src="data:image/png;base64,${p.pix.qrCodeBase64}"></p>` : ''}
        <label class="campo"><span>Pix copia e cola</span><textarea id="pag-pix-codigo" rows="3" readonly>${p.pix.qrCode}</textarea></label>
        <p><button class="btn btn-claro btn-grande" type="button" id="btn-copiar-pix">Copiar código Pix</button></p>
        <p>Depois de pagar, confirme a arte e o prazo no nosso WhatsApp.</p>`);
      const btn = $('#btn-copiar-pix');
      if (btn) btn.addEventListener('click', async () => {
        const codigo = $('#pag-pix-codigo');
        try { await navigator.clipboard.writeText(codigo.value); btn.textContent = 'Código copiado!'; }
        catch (e) { codigo.select(); document.execCommand('copy'); btn.textContent = 'Código copiado!'; }
      });
      return;
    }
    estado(`<p><strong>Pedido ${p.id} criado: ${brl(p.total)}.</strong> Estamos gerando seu ${p.metodo === 'pix' ? 'Pix' : 'pagamento no cartão'} com o Mercado Pago — leva até alguns minutos e esta página atualiza sozinha. Não feche a página; se precisar, o atendimento continua no WhatsApp.</p>${botaoWhats(`Olá, MYS Estampa! Criei o pedido ${p.id} na página e estou aguardando o pagamento.`)}`);
  }

  function iniciarPoll() {
    if (pollTimer) clearInterval(pollTimer);
    let tentativas = 0;
    pollTimer = setInterval(async () => {
      tentativas++;
      if (!pedidoAtual || tentativas > 180) { clearInterval(pollTimer); return; } // ~15 min
      try {
        const r = await fetch(`/api/pagamento/pedidos/${encodeURIComponent(pedidoAtual.id)}?token=${encodeURIComponent(pedidoAtual.tokenAcesso)}`);
        const d = await r.json().catch(() => ({}));
        if (r.ok && d.pedido) {
          mostrarPedido(d.pedido);
          if (['aprovado', 'recusado', 'falhou', 'estornado'].includes(d.pedido.status)) clearInterval(pollTimer);
        }
      } catch (e) { /* internet oscilou: tenta de novo no próximo ciclo */ }
    }, 5000);
  }

  function carregarSdk() {
    if (window.MercadoPago) return Promise.resolve(window.MercadoPago);
    if (!sdkPromise) {
      sdkPromise = new Promise((resolve, reject) => {
        const sc = document.createElement('script');
        sc.src = 'https://sdk.mercadopago.com/js/v2';
        sc.onload = () => resolve(window.MercadoPago);
        sc.onerror = () => reject(new Error('Não consegui carregar o pagamento seguro do cartão. Confira a internet, pague com Pix aqui na página ou feche pelo WhatsApp.'));
        document.head.appendChild(sc);
      });
    }
    return sdkPromise;
  }

  async function abrirCartao() {
    const form = $('#pag-card-form');
    if (!config.mercadoPagoPublicKey) {
      estado('<p><strong>O pagamento com cartão aqui na página ainda está sendo ligado.</strong> Você já pode pagar com Pix aqui na página ou fechar pelo WhatsApp.</p>' + botaoWhats());
      return;
    }
    try { exigirWhatsapp(); } catch (e) { estado(`<p><strong>${e.message}</strong></p>`); return; }
    const itens = carrinho();
    if (!itens.length) {
      estado('<p>Seu carrinho está vazio. Coloque um modelo no carrinho (mínimo de 10 peças por modelo) primeiro.</p>');
      return;
    }
    form.hidden = false;
    if (cardForm) return;
    try {
      const MercadoPago = await carregarSdk();
      const mp = new MercadoPago(config.mercadoPagoPublicKey, { locale: 'pt-BR' });
      cardForm = mp.cardForm({
        amount: String(Math.max(totalPrevia(itens), 1)),
        iframe: true,
        form: {
          id: 'pag-card-form',
          cardNumber: { id: 'pag-card-number', placeholder: '0000 0000 0000 0000' },
          expirationDate: { id: 'pag-card-exp', placeholder: 'MM/AA' },
          securityCode: { id: 'pag-card-cvv', placeholder: 'CVV' },
          cardholderName: { id: 'pag-card-name', placeholder: 'Nome impresso no cartão' },
          issuer: { id: 'pag-card-issuer' },
          installments: { id: 'pag-card-installments' },
          identificationType: { id: 'pag-card-doc-type' },
          identificationNumber: { id: 'pag-card-doc', placeholder: 'CPF' },
          cardholderEmail: { id: 'pag-card-email', placeholder: 'voce@email.com' },
        },
        callbacks: {
          onFormMounted: (err) => { if (err) estado('<p>Confira os dados do cartão e tente de novo.</p>'); },
          onSubmit: async (event) => {
            event.preventDefault();
            const btn = $('#btn-pagar-cartao');
            btn.disabled = true;
            btn.textContent = 'Enviando pagamento…';
            try {
              const dados = cardForm.getCardFormData();
              if (!dados.token) throw new Error('Confira os dados do cartão e toque em pagar de novo.');
              // E-mail/CPF do cartão valem para o comprovante se os de cima estiverem vazios.
              const emailEl = $('#pag-email'); if (emailEl && !emailEl.value) emailEl.value = dados.cardholderEmail || '';
              const cpfEl = $('#pag-cpf'); if (cpfEl && !cpfEl.value) cpfEl.value = dados.identificationNumber || '';
              await criarPedido('cartao', {
                parcelas: Number(($('#pag-parcelas') || {}).value || 1),
                cardToken: dados.token,
                paymentMethodId: dados.paymentMethodId || null,
                issuerId: dados.issuerId || null,
              });
            } catch (e) {
              estado(`<p><strong>${e.message}</strong></p>` + botaoWhats());
            } finally {
              btn.disabled = false;
              btn.textContent = 'Pagar com cartão agora';
            }
          },
        },
      });
    } catch (e) {
      estado(`<p><strong>${e.message}</strong></p>` + botaoWhats());
    }
  }

  fetch('/api/config').then((r) => r.json()).then((cfg) => {
    config = cfg;
    if (!cfg.pagamentoSite) return; // chave desligada: loja como sempre
    secao.hidden = false;
    renderResumo(); renderParcelas();
    setInterval(() => { renderResumo(); renderParcelas(); }, 3000);
    $('#btn-pagar-pix').addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      btn.disabled = true;
      btn.textContent = 'Gerando seu Pix…';
      try { await criarPedido('pix'); }
      catch (e) { estado(`<p><strong>${e.message}</strong></p>` + botaoWhats()); }
      finally { btn.disabled = false; btn.textContent = 'Pagar com Pix aqui na página'; }
    });
    $('#btn-mostrar-cartao').addEventListener('click', abrirCartao);
  }).catch(() => { /* sem config, a loja segue pelo WhatsApp */ });
})();
