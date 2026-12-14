// server.js — MYS Estampa (Make Your Self), loja de camisetas
// personalizadas do Flavio e da Rosane (Contagem, MG).
//
// Mesmo padrão do TT Training: um único serviço Node/Express no Render Free
// serve o frontend estático (../public) e uma API mínima:
//   GET  /api/health   -> saúde do serviço
//   GET  /api/config   -> número de WhatsApp da MYS (variável WHATSAPP_NUMBER)
//   POST /api/pedidos  -> registra o pedido enviado (nome, WhatsApp, resumo)
//
// Custo zero até o primeiro cliente: sem banco pago. O registro de pedidos vai
// para um arquivo local (data/pedidos.jsonl). Atenção honesta: no Render Free
// o disco é efêmero — o arquivo some a cada deploy/reinício. Ele serve como
// apoio; o canal oficial do pedido é a mensagem de WhatsApp que o cliente envia.

const express = require('express');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const DATA_DIR = path.join(__dirname, 'data');
const PEDIDOS_FILE = path.join(DATA_DIR, 'pedidos.jsonl');

// Número de WhatsApp da MYS Estampa, só dígitos com DDI+DDD (ex.: 5531999999999).
// Ainda não definido: enquanto a variável não existir, o frontend avisa que o
// fechamento pelo WhatsApp está sendo configurado. Nunca inventar número real.
const WHATSAPP_NUMBER = (process.env.WHATSAPP_NUMBER || '').replace(/\D/g, '');

const app = express();
app.use(express.json({ limit: '25mb' }));

app.get('/api/health', (req, res) => {
  res.json({ ok: true, servico: 'mys-estampa', whatsappConfigurado: Boolean(WHATSAPP_NUMBER) });
});

app.get('/api/config', (req, res) => {
  res.json({ whatsappNumber: WHATSAPP_NUMBER || null });
});

app.post('/api/pedidos', (req, res) => {
  const { nome, whatsapp, resumo } = req.body || {};
  if (!resumo || typeof resumo !== 'object') {
    return res.status(400).json({ error: 'RESUMO_OBRIGATORIO', message: 'Envie o resumo do pedido.' });
  }
  const registro = {
    recebidoEm: new Date().toISOString(),
    nome: String(nome || '').slice(0, 120),
    whatsapp: String(whatsapp || '').replace(/\D/g, '').slice(0, 15),
    resumo,
  };
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.appendFileSync(PEDIDOS_FILE, JSON.stringify(registro) + '\n');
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
    const dir = path.join(DATA_DIR, 'artes', id);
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
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'), (err) => {
    if (err) res.status(404).json({ error: 'NOT_FOUND', message: 'Rota não encontrada.' });
  });
});

app.listen(PORT, () => {
  console.log(`MYS Estampa no ar na porta ${PORT} (WhatsApp ${WHATSAPP_NUMBER ? 'configurado' : 'NÃO configurado — defina WHATSAPP_NUMBER'})`);
});
