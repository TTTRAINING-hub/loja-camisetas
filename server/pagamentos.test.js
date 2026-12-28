// Testes simulados do pagamento na página (nenhuma cobrança real).
// Rodar: npm test  (node --test)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { criarApp } = require('./server');
const { calcularPedido, CATALOGO } = require('./catalogo');
const { cpfValido } = require('./pagamentos');
const musePayments = require('./muse_payments');

const CPF_OK = '52998224725'; // CPF de exemplo com dígitos válidos
const cliente = {
  nome: 'Maria Teste', email: 'maria@exemplo.com', cpf: CPF_OK,
  whatsapp: '31999998888', cidade: 'Contagem, MG', cep: '32000-000',
};
// 20 Dry Fit básico: unitário R$ 35,90 -> subtotal R$ 718,00, frete grátis.
const itens20 = [{ modeloId: 'dry-basico', cor: 'Preto', personalizada: false, quantidades: { M: 10, G: 10 } }];

async function subir(opcoes = {}) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mys-pag-'));
  const app = criarApp({ whatsappNumber: '5531975582244', dataDir, ...opcoes });
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  return { base: `http://127.0.0.1:${server.address().port}`, server, dataDir };
}
async function post(base, rota, corpo) {
  const r = await fetch(base + rota, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo),
  });
  return { status: r.status, dados: await r.json().catch(() => ({})) };
}

test('catálogo do servidor espelha o da página (sem divergência de preço)', () => {
  const pagina = require('../public/app.js');
  assert.equal(CATALOGO.length, pagina.CATALOGO.length);
  for (const p of pagina.CATALOGO) {
    const s = CATALOGO.find((x) => x.id === p.id);
    assert.ok(s, `modelo ${p.id} falta no servidor`);
    assert.equal(s.preco, p.preco, `preço divergente em ${p.id}`);
    assert.equal(s.nome, p.nome);
  }
});

test('cálculo no servidor: mínimo, volume, frete grátis e preço do cliente ignorado', () => {
  const c = calcularPedido([{ ...itens20[0], precoBase: 0.01, unitario: 0.01 }], '32000-000');
  assert.equal(c.subtotal, 718);
  assert.equal(c.frete, 0);
  assert.equal(c.totalCents, 71800);
  assert.throws(
    () => calcularPedido([{ modeloId: 'pv-estampada', quantidades: { M: 9 } }], '32000-000'),
    (e) => e.codigo === 'ABAIXO_MINIMO',
  );
  assert.throws(
    () => calcularPedido([{ modeloId: 'nao-existe', quantidades: { M: 10 } }], '32000-000'),
    (e) => e.codigo === 'MODELO_INVALIDO',
  );
  // 10 PV estampada = R$ 400 + frete MG R$ 19,90; sem CEP não cobra.
  const c2 = calcularPedido([{ modeloId: 'pv-estampada', quantidades: { M: 10 } }], '32000-000');
  assert.equal(c2.total, 419.90);
  assert.throws(
    () => calcularPedido([{ modeloId: 'pv-estampada', quantidades: { M: 10 } }], ''),
    (e) => e.codigo === 'FRETE_SEM_CEP',
  );
});

test('CPF válido/inválido', () => {
  assert.equal(cpfValido(CPF_OK), true);
  assert.equal(cpfValido('11111111111'), false);
  assert.equal(cpfValido('52998224726'), false);
});

test('chave desligada (padrão): loja intacta, pagamento não existe', async (t) => {
  const { base, server } = await subir();
  t.after(() => server.close());
  const cfg = await (await fetch(base + '/api/config')).json();
  assert.equal(cfg.pagamentoSite, false);
  assert.equal(cfg.mercadoPagoPublicKey, null);
  assert.equal(cfg.whatsappNumber, '5531975582244');
  const r = await post(base, '/api/pagamento/pedidos', { metodo: 'pix', itens: itens20, ...cliente });
  assert.equal(r.status, 404);
  const sync = await post(base, '/api/muse/payments/sync', { payload: {}, signature: 'x' });
  assert.equal(sync.status, 404);
  const home = await fetch(base + '/');
  assert.equal(home.status, 200);
  assert.match(await home.text(), /MYS Estampa/);
});

test('fluxo Pix completo simulado: criar, anexar QR, aprovar, repetir, estornar', async (t) => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const pem = publicKey.export({ type: 'spki', format: 'pem' });
  const { base, server } = await subir({ pagamentoSite: true, musePublicKeyPem: pem });
  t.after(() => server.close());

  const cfg = await (await fetch(base + '/api/config')).json();
  assert.equal(cfg.pagamentoSite, true);
  assert.equal(cfg.mercadoPagoPublicKey, null); // sem Public Key: Pix ok, cartão avisa

  const corpo = { metodo: 'pix', itens: itens20, clienteRequestId: 'teste-1', ...cliente };
  const criado = await post(base, '/api/pagamento/pedidos', corpo);
  assert.equal(criado.status, 201);
  assert.equal(criado.dados.pedido.status, 'aguardando_criacao');
  assert.equal(criado.dados.pedido.total, 718);
  const { id } = criado.dados.pedido;
  const token = criado.dados.tokenAcesso;
  assert.ok(token);

  // Clique repetido com a mesma chave: mesmo pedido, sem duplicar.
  const repetido = await post(base, '/api/pagamento/pedidos', corpo);
  assert.equal(repetido.status, 200);
  assert.equal(repetido.dados.pedido.id, id);
  assert.equal(repetido.dados.tokenAcesso, undefined);

  // Sem token de acesso, ninguém lê o pedido.
  assert.equal((await fetch(`${base}/api/pagamento/pedidos/${id}`)).status, 404);
  const visao = await (await fetch(`${base}/api/pagamento/pedidos/${id}?token=${token}`)).json();
  assert.equal(visao.pedido.status, 'aguardando_criacao');

  const assinar = (commands, nonce) => {
    const payload = { version: 1, issuedAt: new Date().toISOString(), nonce, commands };
    const signature = crypto.sign(null, Buffer.from(musePayments.canonical(payload)), privateKey).toString('base64');
    return { payload, signature };
  };

  // Assinatura falsa não entra.
  const falso = await post(base, '/api/muse/payments/sync', {
    payload: { version: 1, issuedAt: new Date().toISOString(), nonce: 'n0', commands: [] },
    signature: Buffer.from('fake').toString('base64'),
  });
  assert.equal(falso.status, 401);

  // Rodada lê pendentes.
  const leitura = await post(base, '/api/muse/payments/sync', assinar([], 'n1'));
  assert.equal(leitura.status, 200);
  assert.equal(leitura.dados.attempts.length, 1);
  assert.equal(leitura.dados.attempts[0].totalCents, 71800);
  assert.equal(leitura.dados.attempts[0].cardToken, null);

  // Nonce repetido é recusado.
  assert.equal((await post(base, '/api/muse/payments/sync', assinar([], 'n1'))).status, 409);

  // Anexa Pix (QR simulado) — repetir não duplica.
  const pixCmd = [{
    type: 'attach_pix', externalReference: id,
    payment: {
      id: 123, status: 'pending', external_reference: id,
      transaction_amount: 718, currency_id: 'BRL',
      date_of_expiration: '2026-12-29T00:00:00Z',
      point_of_interaction: { transaction_data: { qr_code: '000201pix-simulado', qr_code_base64: 'iVBORw0KGgo=' } },
    },
  }];
  const anexado = await post(base, '/api/muse/payments/sync', assinar(pixCmd, 'n2'));
  assert.equal(anexado.dados.results[0].detalhe, 'pix_anexado');
  const anexado2 = await post(base, '/api/muse/payments/sync', assinar(pixCmd, 'n3'));
  assert.equal(anexado2.dados.results[0].detalhe, 'pix_ja_anexado');
  const comQr = await (await fetch(`${base}/api/pagamento/pedidos/${id}?token=${token}`)).json();
  assert.equal(comQr.pedido.status, 'pix_gerado');
  assert.equal(comQr.pedido.pix.qrCode, '000201pix-simulado');

  // Valor divergente nunca aprova.
  const divergente = await post(base, '/api/muse/payments/sync', assinar([{
    type: 'process_payment',
    payment: { id: 123, status: 'approved', external_reference: id, transaction_amount: 1, currency_id: 'BRL' },
  }], 'n4'));
  assert.equal(divergente.dados.results[0].ok, false);

  // Aprova; repetir não libera duas vezes; estorno marca estornado.
  const aprova = [{
    type: 'process_payment',
    payment: { id: 123, status: 'approved', external_reference: id, transaction_amount: 718, currency_id: 'BRL' },
  }];
  assert.equal((await post(base, '/api/muse/payments/sync', assinar(aprova, 'n5'))).dados.results[0].detalhe, 'aprovado');
  assert.equal((await post(base, '/api/muse/payments/sync', assinar(aprova, 'n6'))).dados.results[0].detalhe, 'ja_aprovado');
  const estorno = [{
    type: 'process_payment',
    payment: { id: 123, status: 'refunded', external_reference: id, transaction_amount: 718, currency_id: 'BRL' },
  }];
  assert.equal((await post(base, '/api/muse/payments/sync', assinar(estorno, 'n7'))).dados.results[0].detalhe, 'estornado');
  const final = await (await fetch(`${base}/api/pagamento/pedidos/${id}?token=${token}`)).json();
  assert.equal(final.pedido.status, 'estornado');
});

test('cartão simulado: aprovado e recusado; token apagado depois', async (t) => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const pem = publicKey.export({ type: 'spki', format: 'pem' });
  const { base, server, dataDir } = await subir({
    pagamentoSite: true, musePublicKeyPem: pem, mercadoPagoPublicKey: 'APP_USR-teste-publica',
  });
  t.after(() => server.close());
  const cfg = await (await fetch(base + '/api/config')).json();
  assert.equal(cfg.mercadoPagoPublicKey, 'APP_USR-teste-publica');

  const assinar = (commands, nonce) => {
    const payload = { version: 1, issuedAt: new Date().toISOString(), nonce, commands };
    return { payload, signature: crypto.sign(null, Buffer.from(musePayments.canonical(payload)), privateKey).toString('base64') };
  };

  for (const [rotulo, statusMp, esperado] of [
    ['aprovado', 'approved', 'aprovado'],
    ['recusado', 'rejected', 'recusado'],
  ]) {
    const criado = await post(base, '/api/pagamento/pedidos', {
      metodo: 'cartao', itens: itens20, clienteRequestId: 'cartao-' + rotulo,
      cardToken: 'token-simulado-' + rotulo, paymentMethodId: 'visa', ...cliente,
    });
    assert.equal(criado.status, 201, rotulo);
    const { id } = criado.dados.pedido;
    const leitura = await post(base, '/api/muse/payments/sync', assinar([], 'ler-' + rotulo));
    const tentativa = leitura.dados.attempts.find((a) => a.externalReference === id);
    assert.equal(tentativa.cardToken, 'token-simulado-' + rotulo);
    assert.equal(tentativa.parcelas, 1);
    const proc = await post(base, '/api/muse/payments/sync', assinar([{
      type: 'process_payment',
      payment: {
        id: 456, status: statusMp, status_detail: 'cc_rejected_other_reason',
        external_reference: id, transaction_amount: 718, currency_id: 'BRL',
      },
    }], 'proc-' + rotulo));
    assert.equal(proc.dados.results[0].detalhe, esperado);
    const visao = await (await fetch(`${base}/api/pagamento/pedidos/${id}?token=${criado.dados.tokenAcesso}`)).json();
    assert.equal(visao.pedido.status, esperado);
  }
  // Nenhum token de cartão fica guardado depois de processado.
  const guardado = fs.readFileSync(path.join(dataDir, 'pagamentos.json'), 'utf8');
  assert.ok(!guardado.includes('token-simulado'));
});

test('validações: abaixo do mínimo, CPF ruim, sem CEP, cartão sem token', async (t) => {
  const { base, server } = await subir({ pagamentoSite: true });
  t.after(() => server.close());
  const casos = [
    [{ metodo: 'pix', itens: [{ modeloId: 'pv-estampada', quantidades: { M: 5 } }], ...cliente }, 'ABAIXO_MINIMO'],
    [{ metodo: 'pix', itens: itens20, ...cliente, cpf: '11111111111' }, 'CPF_INVALIDO'],
    [{ metodo: 'pix', itens: [{ modeloId: 'pv-estampada', quantidades: { M: 10 } }], ...cliente, cep: '' }, 'FRETE_SEM_CEP'],
    [{ metodo: 'cartao', itens: itens20, ...cliente }, 'CARTAO_SEM_TOKEN'],
    [{ metodo: 'boleto', itens: itens20, ...cliente }, 'METODO_INVALIDO'],
    [{ metodo: 'pix', itens: itens20, ...cliente, whatsapp: '' }, 'WHATSAPP_OBRIGATORIO'],
  ];
  for (const [corpo, codigo] of casos) {
    const r = await post(base, '/api/pagamento/pedidos', corpo);
    assert.equal(r.status, 400, codigo);
    assert.equal(r.dados.error, codigo);
    assert.ok(r.dados.message.length > 10, 'mensagem clara para a cliente');
  }
});

test('WhatsApp continua funcionando com pagamento ligado', async (t) => {
  const { base, server } = await subir({ pagamentoSite: true });
  t.after(() => server.close());
  const r = await post(base, '/api/pedidos', { nome: 'Maria', whatsapp: '31999998888', resumo: { total: 718 } });
  assert.equal(r.status, 201);
  const home = await (await fetch(base + '/')).text();
  assert.match(home, /btn-fechar-carrinho/);
  assert.match(home, /pagamento-site/);
});

test('parcelamento com taxa embutida: MYS recebe o valor cheio em cada faixa', () => {
  const { calcularParcelamento } = require('./pagamentos');
  for (const n of [2, 3, 4, 5, 6]) {
    const r = calcularParcelamento(60000, n);
    const liquido = r.totalCents * (1 - r.taxaPercentual / 100);
    assert.ok(liquido >= 60000, `${n}x líquido ${liquido} abaixo do valor cheio`);
    assert.ok(liquido < 60002, `${n}x arredondamento exagerado`);
    assert.ok(r.valorParcelaCents * n >= r.totalCents);
  }
  assert.equal(calcularParcelamento(60000, 1).totalCents, 60000);
  assert.throws(() => calcularParcelamento(60000, 7), (e) => e.codigo === 'PARCELAS_INVALIDAS');
  assert.throws(() => calcularParcelamento(20000, 6), (e) => e.codigo === 'PARCELA_MUITO_PEQUENA');
});

test('pedido parcelado guarda parcelas e total com taxa; Pix intacto', async () => {
  const { base, server } = await subir({ pagamentoSite: true, mercadoPagoPublicKey: 'TEST' });
  try {
    const cartao = await post(base, '/api/pagamento/pedidos', {
      ...cliente, metodo: 'cartao', itens: itens20, cardToken: 'tok', parcelas: 3,
    });
    assert.equal(cartao.status, 201);
    assert.equal(cartao.dados.pedido.parcelas, 3);
    assert.equal(cartao.dados.pedido.valorBase, 718);
    assert.ok(cartao.dados.pedido.total > 718);
    const pix = await post(base, '/api/pagamento/pedidos', {
      ...cliente, metodo: 'pix', itens: itens20, clienteRequestId: 'pix-1',
    });
    assert.equal(pix.dados.pedido.total, 718);
    assert.equal(pix.dados.pedido.parcelas, 1);
  } finally { server.close(); }
});

test('faixas por quantidade: referência fecha R$25 em 500 e nunca abaixo do custo', () => {
  const { precoUnitario, CATALOGO: catalogoServidor } = require('./catalogo');
  const pagina = require('../public/app.js');
  const esperadoPv = [[10,40],[19,40],[20,36.9],[49,36.9],[50,32.9],[99,32.9],[100,30.9],[199,30.9],[200,27.9],[499,27.9],[500,25],[999,25]];
  for (const [qtd, preco] of esperadoPv) {
    assert.equal(precoUnitario(40, qtd), preco, `servidor PV ${qtd}`);
    assert.equal(pagina.precoUnitario(40, qtd), preco, `página PV ${qtd}`);
  }
  for (const modelo of catalogoServidor) {
    let anterior = Infinity;
    for (const qtd of [10,20,50,100,200,500]) {
      const unitario = precoUnitario(modelo.preco, qtd);
      assert.ok(unitario + 1e-9 >= modelo.preco / 1.6, `${modelo.id} ${qtd} abaixo do custo`);
      assert.ok(unitario <= anterior, `${modelo.id} ${qtd} não caiu/manteve`);
      assert.equal(unitario, pagina.precoUnitario(modelo.preco, qtd), `${modelo.id} divergente`);
      anterior = unitario;
    }
  }
  const pedido500 = calcularPedido([{ modeloId: 'pv-estampada', quantidades: { M: 250, G: 250 } }], '32000-000');
  assert.equal(pedido500.itens[0].unitario, 25);
  assert.equal(pedido500.subtotal, 12500);
  assert.equal(pedido500.frete, 0);
});

test('kit completo de time: preços da Lider, mínimo por linha e nome individual', () => {
  // 15 kits Ouro com nome: (150 + 5) x 15 = 2325, frete grátis.
  const c = calcularPedido([{
    modeloId: 'kit-time-ouro', cor: 'Azul royal', personalizada: true,
    quantidades: { M: 8, G: 7 },
    kit: { corMeiao: 'Preto', jogadores: ['10 - João', '9 - Pedro'], nomeIndividual: true },
  }], '32000-000');
  assert.equal(c.itens[0].unitario, 155);
  assert.equal(c.subtotal, 2325);
  assert.equal(c.frete, 0);
  assert.deepEqual(c.itens[0].kit.tamanhosShort, { P: 0, M: 8, G: 7, GG: 0, XG: 0 });
  // 20 kits Ouro sem nome: desconto da casa 150 x 0,9225 = 138,40/kit.
  const c2 = calcularPedido([{ modeloId: 'kit-time-ouro', quantidades: { M: 20 }, kit: { nomeIndividual: false } }], '32000-000');
  assert.equal(c2.itens[0].unitario, 138.4);
  // Promocional: mínimo de 30 kits e sem nome individual.
  assert.throws(
    () => calcularPedido([{ modeloId: 'kit-time-promocional', quantidades: { M: 15 } }], '32000-000'),
    (e) => e.codigo === 'ABAIXO_MINIMO',
  );
  assert.throws(
    () => calcularPedido([{ modeloId: 'kit-time-promocional', quantidades: { M: 30 }, kit: { nomeIndividual: true } }], '32000-000'),
    (e) => e.codigo === 'NOME_INDISPONIVEL',
  );
  // Página: carrinho e mensagem do WhatsApp carregam o kit inteiro.
  const pagina = require('../public/app.js');
  const item = pagina.normalizarItemCarrinho({
    modeloId: 'kit-time-ouro', cor: 'Azul royal', personalizada: true,
    quantidadesNormal: { M: 8, G: 7 },
    kit: { corMeiao: 'Preto', jogadores: ['10 - João', '9 - Pedro'], nomeIndividual: true },
  });
  assert.equal(item.quantidade, 15);
  assert.equal(item.unitario, 155);
  assert.equal(item.subtotal, 2325);
  const msg = pagina.mensagemWhatsAppCarrinho([item], { cep: '32000-000' });
  assert.match(msg, /short e meião só no kit completo/);
  assert.match(msg, /10 - João/);
  assert.match(msg, /Cor do meião: Preto/);
});
