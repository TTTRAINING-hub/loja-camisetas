// muse_payments.js — a Muse cria a cobrança no Mercado Pago com a chave
// guardada no cofre dela, confere nas rodadas de trabalho e manda ordens
// assinadas (Ed25519) para esta loja. Só a chave PÚBLICA de conferência
// mora aqui (a mesma do TT Training); a chave privada fica fora do
// Render e do repositório, e nenhuma chave do Mercado Pago mora aqui.
const crypto = require('crypto');
const PUBLIC_KEY_PEM = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEA0Vtcl/Eu8X2dwGR9mdE+nu+oH61K/yyLz9un0+YqtyQ=
-----END PUBLIC KEY-----`;
function canonical(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  return `{${Object.keys(value).sort().map(k=>`${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
}
function verifySignedPayload(payload, signatureB64, nowMs=Date.now(), publicKeyPem=PUBLIC_KEY_PEM) {
  if (!payload || payload.version !== 1 || !payload.nonce || !Array.isArray(payload.commands)) return false;
  const issued = Date.parse(payload.issuedAt || '');
  if (!Number.isFinite(issued) || Math.abs(nowMs-issued) > 5*60*1000) return false;
  try { return crypto.verify(null, Buffer.from(canonical(payload)), publicKeyPem, Buffer.from(String(signatureB64||''),'base64')); }
  catch (_) { return false; }
}
module.exports={PUBLIC_KEY_PEM,canonical,verifySignedPayload};
