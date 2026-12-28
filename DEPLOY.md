# DEPLOY — MYS Estampa: colocar no ar de graça no Render

> **Custo para colocar no ar: R$ 0.** Mesmo padrão do TT Training: um único
> Web Service no Render Free roda o backend (Node + Express) e serve a loja.
> Nada é pago antes do primeiro cliente. Sem cartão no plano gratuito.

## Pré-requisitos
- Repositório público `loja-camisetas` na conta GitHub **TTTRAINING-hub**
  (código já enviado).
- Conta no Render entrando com o GitHub (a mesma do TT Training).
- Número de WhatsApp real da MYS Estampa, com DDI + DDD, só dígitos.

## Passo a passo (painel do Render)
1. No Render, **New → Web Service** e conecte o repositório `loja-camisetas`.
2. Configure:
   - **Name**: `loja-camisetas` (o endereço fica `loja-camisetas.onrender.com`,
     se estiver livre).
   - **Branch**: `main`
   - **Root Directory**: `server`
   - **Runtime**: Node
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Instance Type**: Free
3. Em **Environment**, adicione a variável:
   - `WHATSAPP_NUMBER` = número real da MYS, só dígitos com DDI+DDD
     (oficial: `5531975582244`, TIM (31) 97558-2244). Sem ela, vale o número de reserva do app.js
     pelo WhatsApp fica desativado com aviso.
4. **Create Web Service** e aguarde o deploy ficar **Live**.
5. Abra o endereço e confira: página carrega, catálogo aparece, configurador
   calcula (teste: 20 Dry Fit básico = R$ 718,00 + frete) e o botão abre o
   WhatsApp com o resumo do pedido.

## Pagamento dentro da página (Pix/cartão) — atrás de chave, desligado
Construído em 27/12/2026 no mesmo padrão do TT Training: nenhuma chave
secreta do Mercado Pago mora no Render. A loja cria o pedido com valor
calculado no servidor (mínimo 10 peças/modelo, frete grátis acima de
R$ 499); a rodada da Muse (`mys_payment_round.py`, no conector
Mercado Pago) cria o Pix/cobra o cartão uma única vez com a chave do
cofre, confere e libera por ordem assinada. Sem link, sem cobrança
automática; WhatsApp continua atendimento (arte/prazo).

Para ligar, nesta ordem:
1. Publicar o código (push + Manual Deploy) — com a chave desligada a
   loja fica idêntica à atual, então pode ir antes do lançamento.
2. No Render da MYS, Environment: `MERCADO_PAGO_PUBLIC_KEY` = Public
   Key da mesma conta do TT (é pública; nunca o Access Token).
3. Agendar a rodada da Muse junto da rodada de 10 minutos do TT.
4. Só então `MYS_PAGAMENTO_SITE=1` e testar no celular: Pix gera QR,
   cartão abre o formulário seguro, WhatsApp segue fechando.
Testes simulados: `cd server && npm test` e
`python3 ~/workspace/custom-connectors/custom.mercado-pago/bin/mys_payment_round_test.py`.
Limite honesto: pedidos pagos ficam em arquivo local (some em
deploy/reinício no Free); o comprovante oficial é o Mercado Pago
(referência `mys-...`) + conversa no WhatsApp.

## Atualizações futuras
O deploy automático do Render nem sempre dispara após push no GitHub
(aprendido no TT Training). Depois de cada push, faça **Manual Deploy →
Deploy latest commit** no painel e confira a loja no ar.

## Limites honestos do plano gratuito
- O serviço **hiberna após 15 minutos sem acesso**: o primeiro acesso depois
  de um tempo parado demora ~30–60 segundos. Depois navega normal.
  Correção definitiva só depois do primeiro cliente pagante: Render Starter
  (~US$ 7/mês), que nunca dorme. Regra do Flavio: gastar nada até lá.
- O registro de pedidos (`POST /api/pedidos`) grava num arquivo local do
  servidor, que **some a cada deploy/reinício** no plano Free. É só apoio:
  o pedido oficial é a mensagem de WhatsApp que o cliente envia.
- Domínio próprio (ex.: `mysestampa.com.br`, ~R$ 40/ano no Registro.br;
  conferir disponibilidade antes)
  só quando a loja estiver vendendo; o subdomínio `onrender.com` basta para
  começar e já pode ir para a bio e os stories.
