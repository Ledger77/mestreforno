# Mestre Forno

Site da Mestre Forno, salgados e pizzas em Manaus/AM. Página estática (`index.html`, CSS e um JavaScript pequeno), sem etapa de build, para o GitHub Pages servir da raiz do branch padrão.

Os caminhos de imagem, CSS e JS são relativos. O endereço público de hoje é `https://ledger77.github.io/mestreforno/`. O domínio `mestreforno.com.br` entra depois, pelo [checklist de DNS e HTTPS](docs/checklist-dominio.md). Não há arquivo `CNAME` nesta fase.

## Ver no computador

Na pasta do projeto:

```bash
python3 -m http.server 8000
```

Abra `http://localhost:8000/`. Para ver como no GitHub Pages, sirva a pasta pai e abra `/mestreforno/`.

## Editar o cardápio

A lista editável é **`js/cardapio.js`**. Com JavaScript, a página monta os cartões e os filtros (Salgados, Pizzas) a partir dela.

- Preço é texto, no formato `"R$ 8,00"`. Enquanto não houver preço, deixe `"R$ --,--"`.
- `exemplo: true` mostra a etiqueta “Exemplo”. No item oficial, use `exemplo: false`.
- Para um produto novo, copie um bloco `{ ... }` para dentro de `itens`. Um grupo novo, com `id` e `titulo`, também ganha filtro.

A mesma lista está escrita na seção Cardápio do **`index.html`**, para quem abre o site sem JavaScript. Se mudar um item no arquivo JS, mude o cartão correspondente no HTML.

## Editar o WhatsApp

Número e mensagem ficam em **`js/config.js`**, na constante `SITE`.

- `whatsapp`: DDI + DDD + número, só dígitos. `5592992487642` é um marcador.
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

## Versão de teste

Os itens e os preços do cardápio nesta versão são exemplos fictícios, só para o endereço de teste. As fotos e os vídeos também são encenações, não imagens oficiais da casa.

## Pedido, retirada e entrega

Com JavaScript, o visitante monta o pedido no cardápio (vários itens e quantidades), abre a lista do pedido para ajustar ou remover itens, escolhe retirada ou entrega e abre o WhatsApp com a mensagem pronta. A mensagem não menciona Pix. O pagamento é somente Pix, combinado no WhatsApp. A entrega é feita por aplicativo, com entregador parceiro.

O endereço da casa fica em `js/config.js` (`RETIRADA`). No delivery, o cliente informa rua, número, bairro e referência, e o checkout também mostra de onde a entrega sai (esse endereço da casa não entra na mensagem do WhatsApp). Em retirada e entrega há um campo opcional de observação; se preenchido, entra na mensagem como `Observação: …`. O carrinho vale por cerca de 2 horas na mesma visita e é limpo depois de enviar para o WhatsApp; uma visita nova começa vazia. Fora do horário a loja fica marcada como fechada, mas o pedido continua liberado e vai no WhatsApp como encomenda. Os horários ficam em `js/config.js` (`HORARIOS`); enquanto `exemplo` for verdadeiro, o site avisa que são horários de exemplo.

## Teste dos campos obrigatórios

`tests/campos-obrigatorios.mjs` confere o asterisco nos campos exigidos (retirada: primeiro nome; entrega: primeiro nome, rua, número e bairro), a legenda «* Campos obrigatórios», o aviso «Falta preencher: …» na barra do checkout quando o envio está bloqueado, e o foco no primeiro campo faltante ao tocar no botão. Uso: `MF_URL=http://127.0.0.1:8765/ node tests/campos-obrigatorios.mjs`.

## Teste da taxa de entrega e da localização

`tests/entrega-localizacao.mjs` cobre as 11 faixas, a localização atual (perto da casa, Teatro Amazonas e Aeroporto, em 360/390/412/1280), a permissão negada com fallback para digitar, o carro obrigatório em pedido grande e a ausência de overflow horizontal. Uso: `MF_URL=http://127.0.0.1:8765/ node tests/entrega-localizacao.mjs` (precisa do Playwright e do Chrome).

## Teste de largura no celular

`tests/overflow-mobile.mjs` abre a página em telas de 320 a 768 px (Chrome Android e Samsung Internet emulados), com o carrinho vazio, com 3 itens e com o checkout aberto, e falha se a página ficar mais larga que a tela (`scrollWidth > clientWidth`). Uso: `MF_URL=http://127.0.0.1:8765/ node tests/overflow-mobile.mjs` (precisa do Playwright e do Chrome).

## Taxa de entrega

Na opção Entrega, o cliente digita o endereço e toca em **Calcular entrega**, ou toca em **Usar minha localização atual**. O cálculo fica em `js/entrega.js` (`EntregaServico`):

- Endereço digitado: busca em cascata no Nominatim e no Photon (só no recorte urbano de Manaus), com confirmação do bairro e escolha quando a rua existe em mais de um.
- Localização atual: só é pedida no clique do botão. O ponto passa pela geocodificação reversa (Nominatim, com Photon de reserva) para preencher rua e bairro; número e referência ficam com o cliente. A taxa usa as coordenadas do aparelho. Nada é guardado (nem no navegador), e a mensagem leva um link do Google Maps com o ponto.
- Distância: rota do OSRM a partir de `ENTREGA.origem`. Se a rota falhar, linha reta × `fatorLinhaReta`.

As faixas ficam em **`js/config.js`**, em `ENTREGA.faixas`: uma por km, limite inclusivo (`ateKm`), valores de moto e carro **em centavos** (`1290` = R$ 12,90). Os valores vêm da planilha `taxa_entrega_mestreforno_v5.xlsx` e são a taxa fixa da entrega. A lista “Se o mapa não achar, escolha a faixa” do checkout é montada a partir dessa tabela, então basta editar o config.

No checkout e na mensagem do WhatsApp aparecem o subtotal dos produtos, a entrega (moto ou carro, com a faixa) e o total a pagar. Na retirada não há taxa: o total é o subtotal. Pedidos com volume acima de `ENTREGA.LIMITE_VOLUME_MOTO` (16; salgado = 1, pizza = 8, cento = 20) vão só de carro. Se o mapa falhar, o cliente escolhe a faixa à mão ou segue e a taxa é confirmada no WhatsApp; o envio nunca fica preso ao cálculo, e nenhum valor de entrega é inventado.
