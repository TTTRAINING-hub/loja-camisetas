// painel.test.js — Painel do dono MYS: senha no primeiro acesso,
// pedidos do dia com totais, andamento, anexo único e proteção.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { criarApp } = require('./server');
const { criarZip } = require('./painel');

async function subir(opcoes = {}) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mys-painel-'));
  const app = criarApp({ whatsappNumber: '5531975582244', dataDir, ...opcoes });
  const servidor = app.listen(0);
  await new Promise((r) => servidor.once('listening', r));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  return { base, dataDir, fechar: () => servidor.close() };
}

async function chamar(base, rota, { metodo = 'GET', corpo, cookie } = {}) {
  const res = await fetch(base + rota, {
    method: metodo,
    headers: {
      'Content-Type': 'application/json',
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const texto = await res.text();
  let json = null;
  try { json = JSON.parse(texto); } catch (e) { /* zip/html */ }
  return { status: res.status, json, texto, headers: res.headers };
}

function cookieDe(resposta) {
  const bruto = resposta.headers.get('set-cookie') || '';
  return bruto.split(';')[0];
}

const PEDIDO = {
  pedidoId: 'mys-teste-1',
  textoPedido: 'Olá, MYS Estampa! Quero fechar meu pedido.\nItem 1: Malha PV estampada — cor Azul marinho',
  nome: 'Maria',
  contato: '31999990000',
  cidade: 'Belo Horizonte',
  resumo: {
    itens: [{
      modeloNome: 'Malha PV estampada', cor: 'Azul marinho', personalizada: true,
      quantidadesNormal: { P: 5, M: 10, G: 5, GG: 0, XG: 0 },
      quantidadesBaby: { P: 3, M: 2, G: 0, GG: 0, XG: 0 },
      quantidade: 25, unitario: 36.9, subtotal: 922.5,
      estudio: { golaNome: 'Careca', tecnicaNome: 'DTF', frente: ['logo no peito'], costas: [] },
    }],
    totalPecas: 25, subtotal: 922.5, frete: 0, total: 922.5,
  },
  arquivos: [
    { nome: 'camiseta-montada-frente-costas.png', dadosBase64: Buffer.from('PNG-MOCKUP').toString('base64') },
    { nome: 'arte-frente.png', dadosBase64: Buffer.from('PNG-ARTE').toString('base64') },
  ],
};

test('pedido sem WhatsApp não fecha (correção 28/12)', async () => {
  const { base, fechar } = await subir();
  try {
    let r = await chamar(base, '/api/pedido-equipe', {
      metodo: 'POST', corpo: { ...PEDIDO, pedidoId: 'mys-sem-contato', contato: '' },
    });
    assert.strictEqual(r.status, 400);
    assert.strictEqual(r.json.error, 'WHATSAPP_OBRIGATORIO');
    r = await chamar(base, '/api/pedidos', {
      metodo: 'POST', corpo: { nome: 'Sem contato', whatsapp: '', resumo: { total: 400 } },
    });
    assert.strictEqual(r.status, 400);
    assert.strictEqual(r.json.error, 'WHATSAPP_OBRIGATORIO');
  } finally { fechar(); }
});

test('painel: primeiro acesso cria senha, entra e vê o pedido do dia', async () => {
  const { base, fechar } = await subir();
  try {
    let r = await chamar(base, '/api/painel/estado');
    assert.strictEqual(r.json.temSenha, false);
    assert.strictEqual(r.json.logado, false);

    // Sem senha, pedidos não abrem.
    r = await chamar(base, '/api/painel/pedidos');
    assert.strictEqual(r.status, 401);

    // Senha curta não passa.
    r = await chamar(base, '/api/painel/criar-senha', { metodo: 'POST', corpo: { senha: '123' } });
    assert.strictEqual(r.status, 400);

    r = await chamar(base, '/api/painel/criar-senha', { metodo: 'POST', corpo: { senha: 'senha-do-dono' } });
    assert.strictEqual(r.status, 201);
    const cookie = cookieDe(r);
    assert.ok(cookie.startsWith('mys_painel='));

    // Criar de novo não pode.
    r = await chamar(base, '/api/painel/criar-senha', { metodo: 'POST', corpo: { senha: 'outra-senha' } });
    assert.strictEqual(r.status, 409);

    // Pedido fechado no site aparece no painel com totais do dia.
    r = await chamar(base, '/api/pedido-equipe', { metodo: 'POST', corpo: PEDIDO });
    assert.strictEqual(r.status, 201);
    r = await chamar(base, '/api/painel/pedidos', { cookie });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.json.totaisHoje.pedidos, 1);
    assert.strictEqual(r.json.totaisHoje.pecas, 25);
    assert.strictEqual(r.json.totaisHoje.valor, 922.5);
    const pedido = r.json.pedidos[0];
    assert.strictEqual(pedido.nome, 'Maria');
    assert.strictEqual(pedido.andamento, 'novo');
    assert.strictEqual(pedido.resumo.itens[0].quantidadesBaby.P, 3);
    assert.deepStrictEqual(pedido.arquivos,
      ['camiseta-montada-frente-costas.png', 'arte-frente.png']);

    // Andamento muda e fica.
    r = await chamar(base, '/api/painel/pedidos/mys-teste-1/andamento',
      { metodo: 'POST', corpo: { andamento: 'em-producao' }, cookie });
    assert.strictEqual(r.status, 200);
    r = await chamar(base, '/api/painel/pedidos', { cookie });
    assert.strictEqual(r.json.pedidos[0].andamento, 'em-producao');
    r = await chamar(base, '/api/painel/pedidos/mys-teste-1/andamento',
      { metodo: 'POST', corpo: { andamento: 'voando' }, cookie });
    assert.strictEqual(r.status, 400);

    // Mockup abre; manifest não.
    r = await chamar(base, '/api/painel/pedidos/mys-teste-1/arquivo/camiseta-montada-frente-costas.png', { cookie });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.texto, 'PNG-MOCKUP');
    r = await chamar(base, '/api/painel/pedidos/mys-teste-1/arquivo/manifest.json', { cookie });
    assert.strictEqual(r.status, 404);

    // Anexo único: zip com ordem + mockup + arte.
    const resZip = await fetch(base + '/api/painel/pedidos/mys-teste-1/anexo',
      { headers: { Cookie: cookie } });
    assert.strictEqual(resZip.status, 200);
    const zip = Buffer.from(await resZip.arrayBuffer());
    assert.strictEqual(zip.readUInt32LE(0), 0x04034b50);
    assert.ok(zip.includes(Buffer.from('ordem-de-fabricacao.txt')));
    assert.ok(zip.includes(Buffer.from('camiseta-montada-frente-costas.png')));
    assert.ok(zip.includes(Buffer.from('ORDEM DE FABRICAÇÃO')));
    assert.ok(zip.includes(Buffer.from('Maria')));

    // Senha errada não entra; certa entra.
    r = await chamar(base, '/api/painel/entrar', { metodo: 'POST', corpo: { senha: 'errada' } });
    assert.strictEqual(r.status, 401);
    r = await chamar(base, '/api/painel/entrar', { metodo: 'POST', corpo: { senha: 'senha-do-dono' } });
    assert.strictEqual(r.status, 200);

    // Trocar senha derruba a sessão antiga.
    r = await chamar(base, '/api/painel/trocar-senha',
      { metodo: 'POST', corpo: { senhaAtual: 'senha-do-dono', senhaNova: 'nova-senha-boa' }, cookie });
    assert.strictEqual(r.status, 200);
    r = await chamar(base, '/api/painel/pedidos', { cookie });
    assert.strictEqual(r.status, 401);
  } finally { fechar(); }
});

test('painel: coleta da equipe não apaga a cópia do painel', async () => {
  const { base, dataDir, fechar } = await subir();
  try {
    await chamar(base, '/api/pedido-equipe', { metodo: 'POST', corpo: PEDIDO });
    // Simula a coleta confirmando (ack) e apagando a cópia da equipe.
    fs.rmSync(path.join(dataDir, 'pedidos-equipe', 'mys-teste-1'),
      { recursive: true, force: true });
    const r0 = await chamar(base, '/api/painel/criar-senha',
      { metodo: 'POST', corpo: { senha: 'senha-do-dono' } });
    const r = await chamar(base, '/api/painel/pedidos', { cookie: cookieDe(r0) });
    assert.strictEqual(r.json.pedidos.length, 1);
    assert.strictEqual(r.json.pedidos[0].pedidoId, 'mys-teste-1');
  } finally { fechar(); }
});

test('painel: código de primeiro acesso protege a criação da senha', async () => {
  const { base, fechar } = await subir({ painelCodigo: 'codigo-secreto' });
  try {
    let r = await chamar(base, '/api/painel/estado');
    assert.strictEqual(r.json.pedeCodigo, true);
    r = await chamar(base, '/api/painel/criar-senha',
      { metodo: 'POST', corpo: { senha: 'senha-do-dono', codigo: 'errado' } });
    assert.strictEqual(r.status, 403);
    r = await chamar(base, '/api/painel/criar-senha',
      { metodo: 'POST', corpo: { senha: 'senha-do-dono', codigo: 'codigo-secreto' } });
    assert.strictEqual(r.status, 201);
  } finally { fechar(); }
});

test('criarZip gera zip válido com os arquivos', () => {
  const zip = criarZip([
    { nome: 'a.txt', dados: Buffer.from('ola') },
    { nome: 'b.png', dados: Buffer.from([1, 2, 3]) },
  ]);
  assert.strictEqual(zip.readUInt32LE(0), 0x04034b50);
  assert.strictEqual(zip.readUInt32LE(zip.length - 22), 0x06054b50);
  assert.ok(zip.includes(Buffer.from('ola')));
});
