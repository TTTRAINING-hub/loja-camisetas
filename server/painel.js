// painel.js — Painel do dono da MYS Estampa (ordem do Flavio 28/12/2026).
//
// O Flavio quer ver os pedidos do dia no próprio app, num painel
// exclusivo dele, igual ao painel do dono do TT Training. A página
// fica em /painel, sem link nenhum na loja (cliente comum não vê).
//
// Entrada: senha do dono. No primeiro acesso ele cria a senha ali
// mesmo (nunca pelo chat); guardamos só o resumo embaralhado
// (scrypt + sal), nunca a senha. Se a variável MYS_PAINEL_SENHA_HASH
// estiver definida no Render, ela vale como senha durável e a troca
// pelo painel grava por cima no arquivo local. Se
// MYS_PAINEL_CODIGO estiver definida, o primeiro acesso também pede
// esse código (protege a criação da senha depois de um reinício).
//
// Pedidos: cada pedido fechado no site ganha uma cópia própria em
// data/painel-pedidos/<id>/ (texto completo + resumo estruturado +
// mockup/artes). Essa cópia NÃO é apagada pela coleta da equipe.
// Limite honesto: no Render Free o disco é efêmero — deploy/reinício
// apaga a cópia e a senha criada. O aviso no chat com o anexo único
// continua sendo a reserva; o painel é a tela de trabalho do dia.

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ANDAMENTOS = ['novo', 'em-producao', 'pronto', 'entregue'];
const TAMANHOS = ['P', 'M', 'G', 'GG', 'XG'];

function hashSenha(senha, sal) {
  const s = sal || crypto.randomBytes(16).toString('hex');
  const h = crypto.scryptSync(String(senha), s, 32).toString('hex');
  return `scrypt:${s}:${h}`;
}

function conferirSenha(senha, guardado) {
  const partes = String(guardado || '').split(':');
  if (partes.length !== 3 || partes[0] !== 'scrypt') return false;
  const esperado = Buffer.from(partes[2], 'hex');
  const calculado = crypto.scryptSync(String(senha), partes[1], 32);
  return esperado.length === calculado.length &&
    crypto.timingSafeEqual(esperado, calculado);
}

function numero(v, teto) {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, teto || 1e7);
}

function texto(v, teto) {
  return String(v == null ? '' : v).slice(0, teto || 200);
}

function gradeLimpa(fonte) {
  const g = {};
  TAMANHOS.forEach((t) => {
    const q = fonte ? parseInt(fonte[t], 10) : 0;
    g[t] = Number.isFinite(q) ? Math.max(0, Math.min(9999, q)) : 0;
  });
  return g;
}

// Resumo estruturado que a página manda junto do texto do pedido.
// Só campos conhecidos, números conferidos: o painel nunca mostra
// dado cru sem limite vindo do navegador.
function limparResumo(resumo) {
  if (!resumo || typeof resumo !== 'object') return null;
  const itens = (Array.isArray(resumo.itens) ? resumo.itens : []).slice(0, 20)
    .map((i) => ({
      modeloNome: texto(i && i.modeloNome, 120) || 'Camiseta',
      cor: texto(i && i.cor, 60),
      personalizada: Boolean(i && i.personalizada),
      quantidadesNormal: gradeLimpa(i && i.quantidadesNormal),
      quantidadesBaby: gradeLimpa(i && i.quantidadesBaby),
      quantidade: Math.round(numero(i && i.quantidade, 100000)),
      unitario: Math.round(numero(i && i.unitario, 100000) * 100) / 100,
      subtotal: Math.round(numero(i && i.subtotal, 1e7) * 100) / 100,
      kit: i && i.kit && typeof i.kit === 'object' ? {
        tamanhosShort: gradeLimpa(i.kit.tamanhosShort),
        corMeiao: texto(i.kit.corMeiao, 60),
        jogadores: (Array.isArray(i.kit.jogadores) ? i.kit.jogadores : [])
          .slice(0, 200).map((j) => texto(j, 120)),
        observacao: texto(i.kit.observacao, 5000),
        nomeIndividual: Boolean(i.kit.nomeIndividual),
      } : null,
      estudio: i && i.estudio && typeof i.estudio === 'object' ? {
        golaNome: texto(i.estudio.golaNome, 60) || null,
        tecnicaNome: texto(i.estudio.tecnicaNome, 60) || null,
        frente: (Array.isArray(i.estudio.frente) ? i.estudio.frente : [])
          .slice(0, 20).map((x) => texto(x, 300)),
        costas: (Array.isArray(i.estudio.costas) ? i.estudio.costas : [])
          .slice(0, 20).map((x) => texto(x, 300)),
      } : null,
    }));
  const pecasItens = itens.reduce((s, i) => s + i.quantidade, 0);
  return {
    itens,
    totalPecas: Math.round(numero(resumo.totalPecas, 100000)) || pecasItens,
    subtotal: Math.round(numero(resumo.subtotal, 1e7) * 100) / 100,
    frete: resumo.frete === null || resumo.frete === undefined
      ? null : Math.round(numero(resumo.frete, 1e6) * 100) / 100,
    total: Math.round(numero(resumo.total, 1e7) * 100) / 100,
  };
}

/* Zip simples (sem compressão, método "stored"): um anexo só com a
   ordem de fabricação + mockup + artes separadas, sem biblioteca. */
const TABELA_CRC = (() => {
  const tabela = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tabela[n] = c;
  }
  return tabela;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = TABELA_CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function criarZip(arquivos) {
  const partes = [];
  const central = [];
  let deslocamento = 0;
  for (const arq of arquivos) {
    const nome = Buffer.from(String(arq.nome), 'utf8');
    const dados = Buffer.isBuffer(arq.dados) ? arq.dados : Buffer.from(arq.dados);
    const crc = crc32(dados);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // nome em UTF-8
    local.writeUInt16LE(0, 8); // stored
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(dados.length, 18);
    local.writeUInt32LE(dados.length, 22);
    local.writeUInt16LE(nome.length, 26);
    partes.push(local, nome, dados);
    const dir = Buffer.alloc(46);
    dir.writeUInt32LE(0x02014b50, 0);
    dir.writeUInt16LE(20, 4);
    dir.writeUInt16LE(20, 6);
    dir.writeUInt16LE(0x0800, 8);
    dir.writeUInt32LE(crc, 16);
    dir.writeUInt32LE(dados.length, 20);
    dir.writeUInt32LE(dados.length, 24);
    dir.writeUInt16LE(nome.length, 28);
    dir.writeUInt32LE(deslocamento, 42);
    central.push(dir, nome);
    deslocamento += 30 + nome.length + dados.length;
  }
  const fim = Buffer.alloc(22);
  fim.writeUInt32LE(0x06054b50, 0);
  fim.writeUInt16LE(arquivos.length, 8);
  fim.writeUInt16LE(arquivos.length, 10);
  fim.writeUInt32LE(central.reduce((s, b) => s + b.length, 0), 12);
  fim.writeUInt32LE(deslocamento, 16);
  return Buffer.concat([...partes, ...central, fim]);
}

function criarPainel(opcoes = {}) {
  const dataDir = opcoes.dataDir || path.join(__dirname, 'data');
  const pedidosDir = path.join(dataDir, 'painel-pedidos');
  const senhaFile = path.join(dataDir, 'painel-senha.json');
  const hashAmbiente = String(
    opcoes.senhaHash ?? process.env.MYS_PAINEL_SENHA_HASH ?? '',
  ).trim();
  const codigoPrimeiroAcesso = String(
    opcoes.codigoPrimeiroAcesso ?? process.env.MYS_PAINEL_CODIGO ?? '',
  ).trim();
  const tentativas = new Map(); // ip -> {n, ate}

  function hashAtual() {
    try {
      const salvo = JSON.parse(fs.readFileSync(senhaFile, 'utf8'));
      if (salvo && salvo.hash) return String(salvo.hash);
    } catch (e) { /* sem arquivo: vale o ambiente */ }
    return hashAmbiente || null;
  }

  function gravarHash(hash) {
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(senhaFile, JSON.stringify({ hash }));
  }

  // Sessão: cookie assinado com chave derivada do hash da senha.
  // Trocar a senha derruba as sessões antigas. Vale 7 dias.
  function assinarSessao() {
    const hash = hashAtual();
    if (!hash) return null;
    const expira = Date.now() + 7 * 24 * 3600 * 1000;
    const corpo = `dono.${expira}`;
    const assinatura = crypto.createHmac('sha256', hash)
      .update(corpo).digest('hex');
    return `${corpo}.${assinatura}`;
  }

  function sessaoValida(req) {
    const hash = hashAtual();
    if (!hash) return false;
    const cookie = String(req.headers.cookie || '');
    const achado = cookie.split(';').map((p) => p.trim())
      .find((p) => p.startsWith('mys_painel='));
    if (!achado) return false;
    const valor = decodeURIComponent(achado.slice('mys_painel='.length));
    const partes = valor.split('.');
    if (partes.length !== 3 || partes[0] !== 'dono') return false;
    if (Number(partes[1]) < Date.now()) return false;
    const esperada = crypto.createHmac('sha256', hash)
      .update(`dono.${partes[1]}`).digest('hex');
    const a = Buffer.from(partes[2]);
    const b = Buffer.from(esperada);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  function cookieSessao(res) {
    const valor = assinarSessao();
    if (!valor) return;
    res.setHeader('Set-Cookie',
      `mys_painel=${encodeURIComponent(valor)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${7 * 24 * 3600}`);
  }

  function exigirDono(req, res, next) {
    if (!sessaoValida(req)) {
      return res.status(401).json({ error: 'NAO_AUTORIZADO', message: 'Entre com a senha do dono.' });
    }
    return next();
  }

  function freioTentativas(req, res) {
    const ip = String(req.ip || req.socket.remoteAddress || 'sem-ip');
    const agora = Date.now();
    const registro = tentativas.get(ip);
    if (registro && registro.ate > agora && registro.n >= 10) {
      res.status(429).json({ error: 'MUITAS_TENTATIVAS', message: 'Muitas tentativas. Espere 10 minutos e tente de novo.' });
      return true;
    }
    return false;
  }

  function anotarFalha(req) {
    const ip = String(req.ip || req.socket.remoteAddress || 'sem-ip');
    const registro = tentativas.get(ip) || { n: 0, ate: 0 };
    registro.n += 1;
    registro.ate = Date.now() + 10 * 60 * 1000;
    tentativas.set(ip, registro);
  }

  /* Cópia do pedido para o painel. Chamada no fechamento, junto da
     cópia da equipe. Nunca trava o fechamento: quem chama trata erro. */
  function guardarPedido(pedido) {
    const id = String(pedido.pedidoId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60);
    if (!id) return null;
    const dir = path.join(pedidosDir, id);
    if (fs.existsSync(path.join(dir, 'manifest.json'))) return id;
    fs.mkdirSync(dir, { recursive: true });
    const salvos = [];
    let totalBytes = 0;
    for (const arq of (pedido.arquivos || []).slice(0, 12)) {
      const nome = path.basename(String(arq.nome || 'arte'))
        .replace(/[^\w.\- ]/g, '-').slice(0, 120);
      const dados = arq.dadosBuffer || Buffer.from(String(arq.dadosBase64 || ''), 'base64');
      if (!nome || !dados.length) continue;
      totalBytes += dados.length;
      if (totalBytes > 18 * 1024 * 1024) break;
      fs.writeFileSync(path.join(dir, nome), dados);
      salvos.push(nome);
    }
    fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({
      pedidoId: id,
      recebidoEm: pedido.recebidoEm || new Date().toISOString(),
      nome: texto(pedido.nome, 120),
      contato: String(pedido.contato || '').replace(/\D/g, '').slice(0, 15),
      cidade: texto(pedido.cidade, 120),
      textoPedido: texto(pedido.textoPedido, 20000),
      resumo: limparResumo(pedido.resumo),
      arquivos: salvos,
      andamento: 'novo',
    }));
    return id;
  }

  function lerPedidos() {
    const pedidos = [];
    let ids = [];
    try { ids = fs.readdirSync(pedidosDir); } catch (e) { return pedidos; }
    for (const id of ids.sort()) {
      try {
        const manifest = JSON.parse(
          fs.readFileSync(path.join(pedidosDir, id, 'manifest.json'), 'utf8'));
        pedidos.push(manifest);
      } catch (e) { /* pasta incompleta: ignora */ }
    }
    pedidos.sort((a, b) => String(b.recebidoEm).localeCompare(String(a.recebidoEm)));
    return pedidos;
  }

  function diaSaoPaulo(iso) {
    try {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
      }).format(new Date(iso));
    } catch (e) { return String(iso || '').slice(0, 10); }
  }

  function registrarRotas(app) {
    app.get('/api/painel/estado', (req, res) => {
      res.json({
        ok: true,
        temSenha: Boolean(hashAtual()),
        pedeCodigo: !hashAtual() && Boolean(codigoPrimeiroAcesso),
        logado: sessaoValida(req),
      });
    });

    // Primeiro acesso: o dono cria a senha aqui mesmo.
    app.post('/api/painel/criar-senha', (req, res) => {
      if (hashAtual()) {
        return res.status(409).json({ error: 'SENHA_JA_EXISTE', message: 'A senha já foi criada. Entre com ela.' });
      }
      if (freioTentativas(req, res)) return;
      const { senha, codigo } = req.body || {};
      if (codigoPrimeiroAcesso && String(codigo || '') !== codigoPrimeiroAcesso) {
        anotarFalha(req);
        return res.status(403).json({ error: 'CODIGO_ERRADO', message: 'Código de primeiro acesso errado.' });
      }
      if (String(senha || '').length < 6) {
        return res.status(400).json({ error: 'SENHA_CURTA', message: 'A senha precisa de pelo menos 6 caracteres.' });
      }
      gravarHash(hashSenha(senha));
      cookieSessao(res);
      res.status(201).json({ ok: true });
    });

    app.post('/api/painel/entrar', (req, res) => {
      if (freioTentativas(req, res)) return;
      const hash = hashAtual();
      if (!hash) {
        return res.status(409).json({ error: 'SEM_SENHA', message: 'Primeiro acesso: crie a senha do painel.' });
      }
      if (!conferirSenha(String((req.body || {}).senha || ''), hash)) {
        anotarFalha(req);
        return res.status(401).json({ error: 'SENHA_ERRADA', message: 'Senha errada. Confira e tente de novo.' });
      }
      tentativas.delete(String(req.ip || ''));
      cookieSessao(res);
      res.json({ ok: true });
    });

    app.post('/api/painel/sair', (req, res) => {
      res.setHeader('Set-Cookie', 'mys_painel=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
      res.json({ ok: true });
    });

    app.post('/api/painel/trocar-senha', exigirDono, (req, res) => {
      const { senhaAtual, senhaNova } = req.body || {};
      if (!conferirSenha(String(senhaAtual || ''), hashAtual())) {
        return res.status(401).json({ error: 'SENHA_ERRADA', message: 'A senha atual está errada.' });
      }
      if (String(senhaNova || '').length < 6) {
        return res.status(400).json({ error: 'SENHA_CURTA', message: 'A senha nova precisa de pelo menos 6 caracteres.' });
      }
      gravarHash(hashSenha(senhaNova));
      cookieSessao(res);
      res.json({ ok: true });
    });

    app.get('/api/painel/pedidos', exigirDono, (req, res) => {
      const pedidos = lerPedidos();
      const hoje = diaSaoPaulo(new Date().toISOString());
      const doDia = pedidos.filter((p) => diaSaoPaulo(p.recebidoEm) === hoje);
      const somar = (lista) => ({
        pedidos: lista.length,
        pecas: lista.reduce((s, p) => s + ((p.resumo && p.resumo.totalPecas) || 0), 0),
        valor: Math.round(lista.reduce(
          (s, p) => s + ((p.resumo && p.resumo.total) || 0), 0) * 100) / 100,
      });
      res.json({
        ok: true,
        hoje,
        totaisHoje: somar(doDia),
        pedidos: pedidos.map((p) => ({ ...p, dia: diaSaoPaulo(p.recebidoEm) })),
      });
    });

    app.post('/api/painel/pedidos/:id/andamento', exigirDono, (req, res) => {
      const id = String(req.params.id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60);
      const andamento = String((req.body || {}).andamento || '');
      if (!ANDAMENTOS.includes(andamento)) {
        return res.status(400).json({ error: 'ANDAMENTO_INVALIDO' });
      }
      const manifestPath = path.join(pedidosDir, id, 'manifest.json');
      if (!id || !fs.existsSync(manifestPath)) {
        return res.status(404).json({ error: 'PEDIDO_NAO_ENCONTRADO' });
      }
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      manifest.andamento = andamento;
      fs.writeFileSync(manifestPath, JSON.stringify(manifest));
      res.json({ ok: true, pedidoId: id, andamento });
    });

    // Arquivo individual (mockup/artes) para ver na tela.
    app.get('/api/painel/pedidos/:id/arquivo/:nome', exigirDono, (req, res) => {
      const id = String(req.params.id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60);
      const nome = path.basename(String(req.params.nome || ''));
      const caminho = path.join(pedidosDir, id, nome);
      if (!id || !nome || nome === 'manifest.json' || !fs.existsSync(caminho)) {
        return res.status(404).json({ error: 'ARQUIVO_NAO_ENCONTRADO' });
      }
      res.sendFile(caminho);
    });

    // Anexo único: ordem de fabricação + mockup + artes separadas.
    app.get('/api/painel/pedidos/:id/anexo', exigirDono, (req, res) => {
      const id = String(req.params.id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60);
      const dir = path.join(pedidosDir, id);
      const manifestPath = path.join(dir, 'manifest.json');
      if (!id || !fs.existsSync(manifestPath)) {
        return res.status(404).json({ error: 'PEDIDO_NAO_ENCONTRADO' });
      }
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      const ordem = [
        'ORDEM DE FABRICAÇÃO — MYS Estampa',
        `Pedido: ${manifest.pedidoId}`,
        `Recebido em: ${manifest.recebidoEm}`,
        `Cliente: ${manifest.nome || '(não informado)'}`,
        `Contato (WhatsApp): ${manifest.contato || '(não informado)'}`,
        `Cidade: ${manifest.cidade || '(não informada)'}`,
        '',
        manifest.textoPedido || '',
        '',
        'Arquivos neste pacote: mockup frente/costas e cada arte em',
        'arquivo de impressão separado, do jeito que a fábrica precisa.',
      ].join('\n');
      const arquivos = [{ nome: 'ordem-de-fabricacao.txt', dados: Buffer.from(ordem, 'utf8') }];
      for (const nome of manifest.arquivos || []) {
        const caminho = path.join(dir, path.basename(nome));
        if (fs.existsSync(caminho)) {
          arquivos.push({ nome: path.basename(nome), dados: fs.readFileSync(caminho) });
        }
      }
      const zip = criarZip(arquivos);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition',
        `attachment; filename="ordem-de-fabricacao-${id}.zip"`);
      res.send(zip);
    });
  }

  return { registrarRotas, guardarPedido, lerPedidos, ANDAMENTOS };
}

module.exports = { criarPainel, criarZip, hashSenha, conferirSenha, limparResumo };
