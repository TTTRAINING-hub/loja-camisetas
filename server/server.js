// server.js — MYS Estampa (Make Your Self), loja de camisetas
// personalizadas do Flavio e da Rosane (Contagem, MG).
//
// Mesmo padrão do TT Training: um único serviço Node/Express no Render Free
// serve o frontend estático (../public) e uma API mínima:
//   GET  /api/health   -> saúde do serviço
//   GET  /api/config   -> número de WhatsApp da MYS (variável WHATSAPP_NUMBER)
//   POST /api/pedidos  -> registra o pedido enviado (nome, WhatsApp, resumo)
//
// Pagamento dentro da página (Pix/cartão Mercado Pago, sem link e sem
// cobrança automática) fica ATRÁS DE CHAVE, desligado por padrão:
// só liga com MYS_PAGAMENTO_SITE=1 no Render (e MERCADO_PAGO_PUBLIC_KEY
// para o formulário de cartão). Desligado, a loja é exatamente a de
// hoje: fechamento pelo WhatsApp. Nenhuma chave secreta do Mercado Pago
// mora aqui — a rodada da Muse cria/confere a cobrança com a chave do
// cofre dela e manda ordens assinadas (ver pagamentos.js).
//   POST /api/pagamento/pedidos        -> cria pedido com valor do servidor
//   GET  /api/pagamento/pedidos/:id    -> estado (token de acesso)
//   POST /api/muse/payments/sync       -> rodada assinada Ed25519
//
// Custo zero até o primeiro cliente: sem banco pago. O registro de pedidos vai
// para um arquivo local (data/pedidos.jsonl). Atenção honesta: no Render Free
// o disco é efêmero — o arquivo some a cada deploy/reinício. Ele serve como
// apoio; o canal oficial do pedido é a mensagem de WhatsApp que o cliente envia.

const express = require('express');
const fs = require('fs');
const path = require('path');
const { LojaPagamentos } = require('./pagamentos');
const musePayments = require('./muse_payments');
const { criarPainel } = require('./painel');

const PUBLIC_DIR = path.join(__dirname, '..', 'public');

function criarApp(opcoes = {}) {
  const whatsappNumber = String(
    opcoes.whatsappNumber ?? process.env.WHATSAPP_NUMBER ?? '',
  ).replace(/\D/g, '');
  // Chave do pagamento no site: DESLIGADO por padrão (véspera de
  // lançamento não se mexe na loja que vende pelo WhatsApp).
  const pagamentoSite = opcoes.pagamentoSite ??
    (process.env.MYS_PAGAMENTO_SITE === '1');
  // Public Key do Mercado Pago: é pública (vai para o navegador gerar o
  // token do cartão), mesma conta do TT. Sem ela, Pix funciona e o
  // cartão mostra aviso honesto em vez de fingir funcionar.
  const mercadoPagoPublicKey = String(
    opcoes.mercadoPagoPublicKey ?? process.env.MERCADO_PAGO_PUBLIC_KEY ?? '',
  ).trim();
  const dataDir = opcoes.dataDir || path.join(__dirname, 'data');
  const pedidosFile = path.join(dataDir, 'pedidos.jsonl');
  const lojaPagamentos = pagamentoSite ? new LojaPagamentos(dataDir) : null;
  // Painel do dono (/painel, sem link na loja): pedidos do dia no
  // próprio app, senha criada pelo Flavio no primeiro acesso.
  const painel = criarPainel({
    dataDir,
    senhaHash: opcoes.painelSenhaHash,
    codigoPrimeiroAcesso: opcoes.painelCodigo,
  });

  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (req, res) => {
    res.json({
      ok: true, servico: 'mys-estampa',
      whatsappConfigurado: Boolean(whatsappNumber),
      pagamentoSite: Boolean(pagamentoSite),
    });
  });

  app.get('/api/config', (req, res) => {
    res.json({
      whatsappNumber: whatsappNumber || null,
      pagamentoSite: Boolean(pagamentoSite),
      mercadoPagoPublicKey: pagamentoSite && mercadoPagoPublicKey
        ? mercadoPagoPublicKey : null,
    });
  });

  app.post('/api/pedidos', (req, res) => {
    const { nome, whatsapp, resumo } = req.body || {};
    if (!resumo || typeof resumo !== 'object') {
      return res.status(400).json({ error: 'RESUMO_OBRIGATORIO', message: 'Envie o resumo do pedido.' });
    }
    const whatsDigitos = String(whatsapp || '').replace(/\D/g, '');
    if (whatsDigitos.length < 10 || whatsDigitos.length > 13) {
      return res.status(400).json({ error: 'WHATSAPP_OBRIGATORIO', message: 'Informe seu WhatsApp com DDD: é por ele que confirmamos a arte e o prazo.' });
    }
    const registro = {
      recebidoEm: new Date().toISOString(),
      nome: String(nome || '').slice(0, 120),
      whatsapp: String(whatsapp || '').replace(/\D/g, '').slice(0, 15),
      resumo,
    };
    try {
      fs.mkdirSync(dataDir, { recursive: true });
      fs.appendFileSync(pedidosFile, JSON.stringify(registro) + '\n');
    } catch (err) {
      // Registro é apoio, não pode travar o fechamento pelo WhatsApp.
      console.error('Falha ao registrar pedido:', err.message);
    }
    res.status(201).json({ ok: true });
  });

  // Reforço: cópia das artes do pedido no servidor. ATENÇÃO: disco efêmero no
  // Render Free (some em deploy/reinício) — o canal oficial é o cliente anexar
  // o pacote original na conversa do WhatsApp.
  app.post('/api/artes', (req, res) => {
    const { pedidoId, arquivos } = req.body || {};
    const id = String(pedidoId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60);
    if (!id || !Array.isArray(arquivos) || !arquivos.length || arquivos.length > 12) {
      return res.status(400).json({ error: 'PACOTE_INVALIDO' });
    }
    try {
      const dir = path.join(dataDir, 'artes', id);
      fs.mkdirSync(dir, { recursive: true });
      let salvos = 0;
      for (const arq of arquivos) {
        const nome = path.basename(String(arq.nome || 'arte')).replace(/[^\w.\- ]/g, '-').slice(0, 120);
        const dados = Buffer.from(String(arq.dadosBase64 || ''), 'base64');
        if (!nome || !dados.length || dados.length > 15 * 1024 * 1024) continue;
        fs.writeFileSync(path.join(dir, nome), dados);
        salvos++;
      }
      res.status(201).json({ ok: true, pedidoId: id, salvos });
    } catch (err) {
      console.error('Falha ao salvar artes:', err.message);
      res.status(500).json({ error: 'FALHA_SALVAR' });
    }
  });

  /* -------- Pedido para a equipe: um anexo só, ordem de fabricação ----
     Ordem do Flavio 28/12/2026: não precisa ser WhatsApp; o resumo tem
     que chegar à equipe num canal simples e gratuito, num anexo só com
     tudo que o cliente escolheu, sem depender do toque dele. Canal:
     o chat da Muse. Ao fechar, a página grava aqui o texto completo +
     mockup + artes separadas; a rodada da equipe coleta com ordem
     assinada Ed25519 (mesma chave dos pagamentos), monta UM arquivo
     ordem-de-fabricacao.zip e entrega no chat, depois confirma (ack)
     e o servidor apaga a cópia. Nenhuma senha mora aqui. Disco efêmero
     no Free: a coleta roda a cada rodada (10 min) e a mensagem do
     cliente no WhatsApp continua sendo o registro de reserva. */
  const pedidosEquipeDir = path.join(dataDir, 'pedidos-equipe');
  const noncesPedidos = new Set();

  app.post('/api/pedido-equipe', (req, res) => {
    const { pedidoId, textoPedido, nome, contato, cidade, arquivos, resumo } = req.body || {};
    const id = String(pedidoId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60);
    const texto = String(textoPedido || '').slice(0, 20000);
    if (!id || !texto) {
      return res.status(400).json({ error: 'PEDIDO_INVALIDO' });
    }
    const contatoDigitos = String(contato || '').replace(/\D/g, '');
    if (contatoDigitos.length < 10 || contatoDigitos.length > 13) {
      return res.status(400).json({ error: 'WHATSAPP_OBRIGATORIO', message: 'Informe seu WhatsApp com DDD: é por ele que confirmamos a arte e o prazo.' });
    }
    const lista = Array.isArray(arquivos) ? arquivos.slice(0, 12) : [];
    try {
      const dir = path.join(pedidosEquipeDir, id);
      if (fs.existsSync(path.join(dir, 'manifest.json'))) {
        return res.status(200).json({ ok: true, repetido: true });
      }
      fs.mkdirSync(dir, { recursive: true });
      let totalBytes = 0;
      const salvos = [];
      const arquivosPainel = [];
      for (const arq of lista) {
        const nomeArq = path.basename(String(arq.nome || 'arte'))
          .replace(/[^\w.\- ]/g, '-').slice(0, 120);
        const dados = Buffer.from(String(arq.dadosBase64 || ''), 'base64');
        if (!nomeArq || !dados.length) continue;
        totalBytes += dados.length;
        if (totalBytes > 18 * 1024 * 1024) break;
        fs.writeFileSync(path.join(dir, nomeArq), dados);
        salvos.push(nomeArq);
        arquivosPainel.push({ nome: nomeArq, dadosBuffer: dados });
      }
      const recebidoEm = new Date().toISOString();
      fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({
        pedidoId: id,
        recebidoEm,
        nome: String(nome || '').slice(0, 120),
        contato: String(contato || '').replace(/\D/g, '').slice(0, 15),
        cidade: String(cidade || '').slice(0, 120),
        textoPedido: texto,
        arquivos: salvos,
      }));
      // Cópia própria do painel do dono: a coleta da equipe apaga a
      // cópia dela depois de entregar no chat; a do painel fica para
      // o Flavio trabalhar o pedido do dia (disco efêmero no Free).
      try {
        painel.guardarPedido({
          pedidoId: id, recebidoEm, nome, contato, cidade,
          textoPedido: texto, resumo, arquivos: arquivosPainel,
        });
      } catch (err) {
        console.error('Falha ao guardar pedido no painel:', err.message);
      }
      res.status(201).json({ ok: true, pedidoId: id, arquivos: salvos.length });
    } catch (err) {
      console.error('Falha ao guardar pedido da equipe:', err.message);
      res.status(500).json({ error: 'FALHA_SALVAR' });
    }
  });

  // Coleta da equipe: só ordem assinada. Devolve os pedidos pendentes
  // com os arquivos e apaga os confirmados (ack) na mesma chamada.
  app.post('/api/muse/pedidos/sync', (req, res) => {
    const { payload, signature } = req.body || {};
    if (!musePayments.verifySignedPayload(payload, signature, Date.now(), opcoes.musePublicKeyPem)) {
      return res.status(401).json({ error: 'ASSINATURA_INVALIDA' });
    }
    if (noncesPedidos.has(String(payload.nonce))) {
      return res.status(409).json({ error: 'NONCE_REPETIDO' });
    }
    noncesPedidos.add(String(payload.nonce));
    const confirmados = [];
    for (const cmd of payload.commands || []) {
      if (cmd && cmd.type === 'ack') {
        const id = String(cmd.pedidoId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60);
        const dir = path.join(pedidosEquipeDir, id);
        if (id && fs.existsSync(dir)) {
          fs.rmSync(dir, { recursive: true, force: true });
          confirmados.push(id);
        }
      }
    }
    const pendentes = [];
    try {
      for (const id of fs.readdirSync(pedidosEquipeDir).sort()) {
        const dir = path.join(pedidosEquipeDir, id);
        const manifestPath = path.join(dir, 'manifest.json');
        if (!fs.existsSync(manifestPath)) continue;
        const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
        pendentes.push({
          ...manifest,
          arquivos: (manifest.arquivos || []).map((nomeArq) => ({
            nome: nomeArq,
            dadosBase64: fs.readFileSync(path.join(dir, nomeArq)).toString('base64'),
          })),
        });
        if (pendentes.length >= 5) break;
      }
    } catch (err) {
      if (err.code !== 'ENOENT') console.error('Falha na coleta de pedidos:', err.message);
    }
    res.json({ ok: true, confirmados, pendentes });
  });

  /* -------- Pagamento dentro da página (só com a chave ligada) -------- */
  if (pagamentoSite) {
    app.post('/api/pagamento/pedidos', (req, res) => {
      try {
        const { pedido, tokenAcesso, repetido } = lojaPagamentos.criarPedido(req.body || {});
        res.status(repetido ? 200 : 201).json({
          ok: true,
          repetido: Boolean(repetido),
          pedido: lojaPagamentos.visaoPublica(pedido.id, tokenAcesso) || {
            id: pedido.id, status: pedido.status, total: pedido.total,
          },
          // Token só na criação; clique repetido não recebe token novo
          // (a página guarda o primeiro e consulta o estado com ele).
          tokenAcesso: tokenAcesso || undefined,
        });
      } catch (err) {
        res.status(err.statusHttp || 400).json({
          error: err.codigo || 'PEDIDO_INVALIDO',
          message: err.message || 'Confira o pedido e tente de novo.',
        });
      }
    });

    app.get('/api/pagamento/pedidos/:id', (req, res) => {
      const visao = lojaPagamentos.visaoPublica(
        String(req.params.id || ''), String(req.query.token || ''),
      );
      if (!visao) return res.status(404).json({ error: 'PEDIDO_NAO_ENCONTRADO' });
      res.json({ ok: true, pedido: visao });
    });

    // Rodada da Muse: ordem assinada Ed25519, validade de 5 minutos,
    // nonce de uso único. Devolve os pedidos que precisam de ação.
    app.post('/api/muse/payments/sync', (req, res) => {
      const { payload, signature } = req.body || {};
      // opcoes.musePublicKeyPem existe só para teste local com chave
      // descartável; em produção vale a chave pública fixa do módulo.
      if (!musePayments.verifySignedPayload(payload, signature, Date.now(), opcoes.musePublicKeyPem)) {
        return res.status(401).json({ error: 'ASSINATURA_INVALIDA' });
      }
      if (!lojaPagamentos.registrarNonce(String(payload.nonce))) {
        return res.status(409).json({ error: 'NONCE_REPETIDO' });
      }
      const results = lojaPagamentos.aplicarComandos(payload.commands);
      res.json({
        ok: true,
        results,
        attempts: lojaPagamentos.pendentesParaRodada(),
      });
    });
  }

  /* -------- Painel do dono (exclusivo, sem link na loja) -------- */
  painel.registrarRotas(app);
  app.get('/painel', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.sendFile(path.join(PUBLIC_DIR, 'painel.html'));
  });

  // Frontend estático + fallback para a página única.
  // PWA: manifest com o content-type certo e sw.js/index/manifest sem cache
  // longo, para a atualização da loja chegar na hora (o service worker em si
  // já usa network-first para HTML/JS/CSS).
  app.use(express.static(PUBLIC_DIR, {
    maxAge: '1h',
    setHeaders(res, caminho) {
      if (caminho.endsWith('manifest.webmanifest')) {
        res.setHeader('Content-Type', 'application/manifest+json');
      }
      if (/(sw\.js|index\.html|manifest\.webmanifest)$/.test(caminho)) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  }));
  app.use((req, res) => {
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Rota não encontrada.' });
    }
    res.sendFile(path.join(PUBLIC_DIR, 'index.html'), (err) => {
      if (err) res.status(404).json({ error: 'NOT_FOUND', message: 'Rota não encontrada.' });
    });
  });

  app.locals.pagamentoSite = Boolean(pagamentoSite);
  app.locals.whatsappConfigurado = Boolean(whatsappNumber);
  return app;
}

if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  const app = criarApp();
  app.listen(PORT, () => {
    console.log(`MYS Estampa no ar na porta ${PORT} (WhatsApp ${app.locals.whatsappConfigurado ? 'configurado' : 'NÃO configurado — defina WHATSAPP_NUMBER'}; pagamento no site ${app.locals.pagamentoSite ? 'LIGADO' : 'desligado'})`);
  });
}

module.exports = { criarApp };
