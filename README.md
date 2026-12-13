# MYS Estamparia — Make Your Self

Loja online da MYS Estamparia, fábrica de camisetas do Flavio e da Rosane
(Contagem, MG). MYS = Make Your Self: o cliente monta a própria camiseta no
Estúdio de Criação ou envia a arte pronta. Catálogo com
preços, configurador de pedido em grupo (modelo, cor, estampa com upload da
arte e prévia, grade de tamanhos, frete estimado por CEP) e fechamento pelo
WhatsApp com o resumo completo do pedido.

Dois caminhos para a arte, com o mesmo destaque:
1. **Já tenho minha arte/foto pronta** — upload direto no pedido, como sempre.
2. **Estúdio de Criação** (`public/estudio.js`) — o cliente monta a peça na
   loja: modelo/tecido, gola (careca, V, polo), técnica (silk, sublimada,
   DTF), cor, logo posicionada na frente e nas costas (arrastar,
   redimensionar, girar, remover fundo branco), textos (nome, número, frase),
   presets (time/empresa/frase), assistente de montagem por ocasião e
   exportação do mockup em PNG (frente + costas). Sem custo de API: tudo roda
   no navegador. O resumo do WhatsApp diz qual caminho o cliente usou.

Regras do negócio embutidas na loja:
- Pedido mínimo de 10 peças; produção em 10 dias úteis; envio para todo o Brasil.
- Frete grátis acima de R$ 499; abaixo, estimativa por região do CEP,
  confirmada no WhatsApp antes do pagamento.
- Pagamento no Pix: personalizado 100% adiantado; liso em Contagem 50% + 50%
  antes da entrega; fora da cidade 100% antes do envio.
- Desconto de volume: 20+ e 50+ peças pagam menos por unidade
  (conferido: 20 Dry Fit básico = R$ 718,00; PV estampada 20+ = R$ 36,90/peça,
  50+ = R$ 32,90/peça).

## Estrutura (mesmo padrão do TT Training)

```
deploy/
  server/          Node + Express: serve o frontend e a API mínima
    server.js      /api/health, /api/config, POST /api/pedidos
    package.json   start: node server.js
  public/          frontend estático, sem framework
    index.html     página única (hero, catálogo, configurador, medidas, FAQ)
    styles.css     azul-marinho/branco, verde só no WhatsApp, mobile-first
    app.js         catálogo, preços, configurador e mensagem de WhatsApp
    estudio.js     Estúdio de Criação (mockup frente/costas, assistente, PNG)
    logo-mys-clara.svg / logo-mys-escura.svg / favicon.svg
                  logo MYS (monograma + MAKE YOUR SELF); clara p/ fundo
                  escuro (cabeçalho/rodapé), escura p/ fundo claro
  DEPLOY.md        passo a passo para colocar no ar no Render (grátis)
```

## Rodar local

```bash
cd server
npm install
WHATSAPP_NUMBER=5531999999999 npm start   # use o número real da MYS
# abra http://localhost:3000
```

Sem `WHATSAPP_NUMBER`, a loja abre normalmente, mas o botão de fechar avisa
que o WhatsApp está sendo configurado. Nunca coloque número inventado.

## Variáveis de ambiente

| Variável | Obrigatória | Descrição |
|---|---|---|
| `WHATSAPP_NUMBER` | Sim, para vender | WhatsApp da MYS Estamparia, só dígitos com DDI+DDD (ex.: `5531999999999`) |
| `PORT` | Não | Porta do servidor (o Render define sozinho) |
