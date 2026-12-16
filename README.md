# Mestre Forno

Site da Mestre Forno, mini pizzas em Manaus/AM. Página estática (`index.html`, CSS e um JavaScript pequeno), sem etapa de build, para o GitHub Pages servir da raiz do branch padrão.

Os caminhos de imagem, CSS e JS são relativos. O endereço público de hoje é `https://ledger77.github.io/mestreforno/`. O domínio `mestreforno.com.br` entra depois, pelo [checklist de DNS e HTTPS](docs/checklist-dominio.md). Não há arquivo `CNAME` nesta fase.

## Ver no computador

Na pasta do projeto:

```bash
python3 -m http.server 8000
```

Abra `http://localhost:8000/`. Para ver como no GitHub Pages, sirva a pasta pai e abra `/mestreforno/`.

## Editar o cardápio (bandejas)

O único produto é a bandeja de mini pizza: 5 unidades, um sabor só, R$ 6,00. Sabores, formatos e o preço ficam em **`js/config.js`**, na constante `BANDEJA` (`centavos: 600`). O preço é sempre por bandeja.

Formatos: assada (pronta para comer) e pré-assada (aquecer no forno ou no micro-ondas; no micro-ondas, passar para um prato).

O par foto/formato fica só em `FOTOS_FORMATO` (`assada: "prato"`, `"pre-assada": "isopor"`). Troque esses dois valores para inverter.

## Teste das mini pizzas

`tests/mini-pizzas.mjs` confere a bandeja (R$ 6,00, quatro sabores, assada e pré-assada) e o checkout. Uso: `MF_URL=http://127.0.0.1:8765/ node tests/mini-pizzas.mjs`.

## Editar o WhatsApp

Número e mensagem ficam em **`js/config.js`**, na constante `SITE`.

- `whatsapp`: DDI + DDD + número, só dígitos. O número da casa é `5592992795611`.
- `mensagem`: o texto que já abre na conversa. O padrão é `Olá, Mestre Forno! Quero fazer um pedido.`

Os botões já nascem com o link `wa.me` no HTML (`index.html` e `404.html`), então o pedido abre sem JavaScript. Se trocar o número ou a mensagem, atualize `SITE` e também esses `href`.

## Editar o endereço público

`SITE.siteUrl` em `js/config.js` guarda o endereço. Canonical, Open Graph, JSON-LD, `sitemap.xml`, `robots.txt` e o `404.html` repetem a mesma URL para os buscadores. A lista completa está no checklist do domínio.

## Editar os textos

Hero, aviso do cardápio, como pedir, entrega, horário, retirada, sobre e rodapé estão no **`index.html`**. O Instagram do rodapé é `https://instagram.com/mestreforno`.

## Marca

- Preto `#000000`, amarelo `#FFC629`, branco `#FFFFFF`.
- Texto amarelo só em fundo preto. Em fundo claro, o texto fica preto.
- Papel `#f4f2ee` e texto `#1a1a1a` são neutros de apoio, não cor de marca.
- Títulos em Montserrat ExtraBold, hospedada em `assets/fonts/` (pesos 500, 700 e 800).
- Acento em Instrument Serif Italic (`assets/fonts/instrument-serif-italic.woff2`, licença OFL em `assets/fonts/OFL-instrument-serif.txt`), no máximo uma expressão por seção.
- Movimento contido em `css/direcao.css` (entrada do hero, toque nos botões, barra do pedido, badge, abertura do checkout, troca foto → vídeo), com versão reduzida para quem prefere menos movimento. Os vídeos em loop têm botão de pausar.
- Logos oficiais em `assets/`. Não estique nem mude as cores. O viewBox do logo horizontal só corta a margem transparente, sem alterar o desenho.

## Pedido, retirada e entrega

Com JavaScript, o visitante escolhe sabor e formato (assada ou pré-assada), a quantidade de bandejas, escolhe retirada ou entrega e abre o WhatsApp com a mensagem pronta. Na entrega o pagamento é somente Pix, pago antes. Na retirada, Pix ou dinheiro (o escolhido entra na mensagem). Entrega e retirada são em Compensa, Manaus/AM.

O endereço da casa fica em `js/config.js` (`RETIRADA`). No delivery, o cliente informa rua, bairro e, se quiser, número e referência. O número é opcional (empresa, estádio e outros locais amplos podem não ter); se ficar em branco, a mensagem do WhatsApp mostra «S/N». O checkout também mostra de onde a entrega sai (esse endereço da casa não entra na mensagem do WhatsApp). Em retirada e entrega há um campo opcional de observação; se preenchido, entra na mensagem como `Observação: …`. O carrinho vale por cerca de 2 horas na mesma visita e é limpo depois de enviar para o WhatsApp; uma visita nova começa vazia. Fora do horário a loja fica marcada como fechada, mas o pedido continua liberado e vai no WhatsApp como encomenda. Os horários ficam em `js/config.js` (`HORARIOS`); enquanto `exemplo` for verdadeiro, o site avisa que são horários de exemplo.

## Teste dos campos obrigatórios

`tests/campos-obrigatorios.mjs` confere o asterisco nos campos exigidos (retirada: primeiro nome; entrega: primeiro nome, rua e bairro — o número é opcional e, vazio, vai como S/N na mensagem), a legenda «* Campos obrigatórios», o aviso «Falta preencher: …» na barra do checkout quando o envio está bloqueado, e o foco no primeiro campo faltante ao tocar no botão. Uso: `MF_URL=http://127.0.0.1:8765/ node tests/campos-obrigatorios.mjs`.

## Teste da entrega e da localização

`tests/entrega-localizacao.mjs` confere que não há tabela de taxa por km, que o total é só das bandejas, que a nota “a combinar” entra no checkout e na mensagem, e que “Usar minha localização atual” ainda preenche rua e bairro e põe o link do Google Maps. Uso: `MF_URL=http://127.0.0.1:8765/ node tests/entrega-localizacao.mjs` (precisa do Playwright e do Chrome).

## Teste de largura no celular

`tests/overflow-mobile.mjs` abre a página em telas de 320 a 768 px (Chrome Android e Samsung Internet emulados), com o carrinho vazio, com 3 itens e com o checkout aberto, e falha se a página ficar mais larga que a tela (`scrollWidth > clientWidth`). Uso: `MF_URL=http://127.0.0.1:8765/ node tests/overflow-mobile.mjs` (precisa do Playwright e do Chrome).

## Taxa de entrega

Não há tabela por km. Na entrega, o checkout mostra o total só das bandejas e a nota `Taxa de entrega: a combinar pelo WhatsApp (varia conforme a localização e o horário)`. A mesma frase entra na mensagem do WhatsApp. Na retirada não há essa nota: o total é o das bandejas.

O botão **Usar minha localização atual** continua preenchendo rua e bairro (geocodificação reversa no OpenStreetMap) e colocando um link do Google Maps com o ponto na mensagem. O endereço digitado, sem localização, ganha um link de busca do Google Maps. O número da casa segue opcional e, vazio, vai como S/N.
