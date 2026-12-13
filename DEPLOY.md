# DEPLOY — MYS Estamparia: colocar no ar de graça no Render

> **Custo para colocar no ar: R$ 0.** Mesmo padrão do TT Training: um único
> Web Service no Render Free roda o backend (Node + Express) e serve a loja.
> Nada é pago antes do primeiro cliente. Sem cartão no plano gratuito.

## Pré-requisitos
- Repositório público `loja-camisetas` na conta GitHub **TTTRAINING-hub**
  (código já enviado).
- Conta no Render entrando com o GitHub (a mesma do TT Training).
- Número de WhatsApp real da MYS Estamparia, com DDI + DDD, só dígitos.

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
     (formato: `5531999999999`). Sem ela, a loja abre mas o botão de fechar
     pelo WhatsApp fica desativado com aviso.
4. **Create Web Service** e aguarde o deploy ficar **Live**.
5. Abra o endereço e confira: página carrega, catálogo aparece, configurador
   calcula (teste: 20 Dry Fit básico = R$ 718,00 + frete) e o botão abre o
   WhatsApp com o resumo do pedido.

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
- Domínio próprio (ex.: `mysestamparia.com.br`, ~R$ 40/ano no Registro.br;
  conferir disponibilidade antes)
  só quando a loja estiver vendendo; o subdomínio `onrender.com` basta para
  começar e já pode ir para a bio e os stories.
