/*
  Configuração do site — Mestre Forno
  ------------------------------------
  siteUrl: endereço público, com barra no final.
           Agora:  "https://ledger77.github.io/mestreforno/"
           Depois: "https://mestreforno.com.br/"
           Troque junto com o canonical, o Open Graph, o JSON-LD,
           o sitemap.xml, o robots.txt e o <base> do 404.html.
           O passo a passo está em docs/checklist-dominio.md.

  whatsapp: DDI + DDD + número, só dígitos.
            Os links wa.me também estão no HTML (index.html e
            404.html) para o pedido funcionar sem JavaScript.
            Se mudar o número, atualize os dois lugares.

  mensagem: texto genérico que abre a conversa quando o
            visitante ainda não montou um pedido no cardápio.
*/
const SITE = {
  siteUrl: "https://ledger77.github.io/mestreforno/",
  whatsapp: "5592992487642",
  mensagem: "Olá, Mestre Forno! Quero fazer um pedido.",
};

/*
  Endereço da casa, mostrado no checkout na retirada e, no
  delivery, como o ponto de onde a entrega sai. A entrega é
  feita por aplicativo, com entregador parceiro; a taxa
  de entrega sai de ENTREGA (mais abaixo). Este endereço não
  entra na mensagem do WhatsApp.
  maps: link do Google Maps para o ponto (abre em nova aba).
        Usa o nº 140 / CEP 69035-540 de propósito: no Maps, o
        endereço atual (110 / 69035-650) cai em outro ponto da
        mesma rua. O texto visível e o JSON-LD continuam com o 110.
*/
const RETIRADA = {
  texto:
    "Rua Grande Cidade (antiga Rua Vinte e Cinco de Dezembro), nº 110 (antigo 836), Compensa 2, Manaus/AM. Referência: final da rua, portão marrom de ferro com listras brancas.",
  maps:
    "https://www.google.com/maps/search/?api=1&query=R.+Vinte+e+Cinco+de+Dezembro,+140+-+Compensa,+Manaus+-+AM,+69035-540",
};

/*
  Horários da casa, no fuso America/Manaus (UTC-4 o ano todo).
  A faixa de status e o texto em "Como pedir" saem daqui.
  Semana: 0 = domingo, 1 = segunda, … 6 = sábado.
  abre/fecha no formato HH:MM (24h). Se mudar, atualize também
  o openingHoursSpecification do JSON-LD em index.html.
  exemplo: true enquanto forem horários fictícios de teste.
*/
const HORARIOS = {
  fuso: "America/Manaus",
  exemplo: true,
  fechandoMinutos: 60,
  semana: {
    0: { abre: "08:00", fecha: "17:00" },
    1: { abre: "08:00", fecha: "20:00" },
    2: { abre: "08:00", fecha: "20:00" },
    3: { abre: "08:00", fecha: "20:00" },
    4: { abre: "08:00", fecha: "20:00" },
    5: { abre: "08:00", fecha: "20:00" },
    6: { abre: "08:00", fecha: "17:00" },
  },
};

/*
  Texto único de pagamento, usado no cardápio e no checkout.
  Por enquanto o pagamento é somente Pix, combinado no WhatsApp.
  A mensagem do pedido não menciona Pix.
*/
const PAGAMENTO = {
  texto: "Pagamento: somente Pix, combinado no WhatsApp.",
};

/*
  Taxa de entrega (opção Entrega do checkout).
  --------------------------------------------
  origem.lat / origem.lon: ponto fixo de onde a entrega sai
  (eixo da rua no OpenStreetMap, Compensa). Fixado de propósito;
  não mude sem refazer as cotações.

  LIMITE_VOLUME_MOTO: acima deste volume, só carro.
    un (salgado) = 1
    pizza        = 8
    cento        = 20
  Com o valor 16: até 16 salgados ou 2 pizzas ainda vão de
  moto; 3 pizzas (24) ou 1 cento (20) vão só de carro.

  faixas: uma por km, em ordem crescente. ateKm é o LIMITE
  INCLUSIVO da faixa (3,0 km cai em "2–3 km"; 3,01 km em
  "3–4 km"). A última faixa usa Infinity.
  moto e carro estão em CENTAVOS (1290 = R$ 12,90) e são a
  taxa FIXA daquela faixa, mostrada ao cliente como o valor
  da entrega (não é teto nem estimativa).
  Valores da planilha taxa_entrega_mestreforno_v5.xlsx
  (aba "Taxa sugerida"; base: cotações do aplicativo parceiro, nível
  Normal/Regular). O nome do aplicativo não aparece no site.
  A lista "Se o mapa não achar, escolha a faixa" do checkout
  é montada a partir daqui: basta editar esta tabela.

  fatorLinhaReta: se a rota (OSRM) falhar, a distância em
  linha reta é multiplicada por este fator.
  manaus: recorte urbano aceito na busca de endereço e na
  localização atual (Nominatim: viewbox = oeste, norte, leste, sul).
*/
const ENTREGA = {
  origem: {
    logradouro: "Rua Grande Cidade (antiga Rua Vinte e Cinco de Dezembro)",
    numero: "110",
    bairro: "Compensa 2",
    cidade: "Manaus",
    uf: "AM",
    cep: "69035-650",
    referencia: "Final da rua, portão marrom de ferro com listras brancas",
    lat: -3.1054946,
    lon: -60.0586411,
  },
  LIMITE_VOLUME_MOTO: 16,
  volumePorUnidade: {
    un: 1,
    pizza: 8,
    cento: 20,
    /* Mini pizzas: o pedido mínimo é 50 de um tamanho, então o volume
       de um lote já passa do limite da moto (16). Até o Gabriel confirmar
       a bag, lotes de mini pizza vão de carro. */
    "mini-7cm": 0.5,
    "mini-15cm": 0.8,
  },
  faixas: [
    { id: "ate-1", ateKm: 1, moto: 890, carro: 890, rotulo: "até 1 km" },
    { id: "1-2", ateKm: 2, moto: 990, carro: 890, rotulo: "1–2 km" },
    { id: "2-3", ateKm: 3, moto: 1200, carro: 1090, rotulo: "2–3 km" },
    { id: "3-4", ateKm: 4, moto: 1290, carro: 1290, rotulo: "3–4 km" },
    { id: "4-5", ateKm: 5, moto: 1490, carro: 1490, rotulo: "4–5 km" },
    { id: "5-6", ateKm: 6, moto: 1690, carro: 1790, rotulo: "5–6 km" },
    { id: "6-7", ateKm: 7, moto: 1690, carro: 1890, rotulo: "6–7 km" },
    { id: "7-8", ateKm: 8, moto: 1890, carro: 2090, rotulo: "7–8 km" },
    { id: "8-9", ateKm: 9, moto: 1990, carro: 2290, rotulo: "8–9 km" },
    { id: "9-10", ateKm: 10, moto: 1990, carro: 2290, rotulo: "9–10 km" },
    { id: "acima-10", ateKm: Infinity, moto: 2890, carro: 3390, rotulo: "acima de 10 km" },
  ],
  fatorLinhaReta: 1.3,
  manaus: {
    oeste: -60.15,
    norte: -2.92,
    leste: -59.86,
    sul: -3.2,
  },
  nominatim: "https://nominatim.openstreetmap.org/search",
  nominatimReverso: "https://nominatim.openstreetmap.org/reverse",
  photon: "https://photon.komoot.io/api/",
  photonReverso: "https://photon.komoot.io/reverse",
  osrm: "https://router.project-osrm.org/route/v1/driving/",
};


/*
  Preços — um só lugar para trocar quando saírem os valores oficiais.
  -----------------------------------------------------------------
  Use CENTAVOS (890 = R$ 8,90). Enquanto o valor for null, o site
  e a mensagem do WhatsApp mostram PRECO.aConsultar
  ("Preço a consultar"). O preço é por tamanho e NÃO muda com o
  número de sabores do lote.
*/
const PRECO = {
  aConsultar: "Preço a consultar",
  miniPizza: {
    "7cm": null,
    "15cm": null,
  },
};

/*
  Mini pizzas — único produto ativo neste começo.
  Pedido mínimo: 50 unidades POR TAMANHO (passo de 50).
  Quem quer os dois tamanhos monta um lote de 50 de cada.
  O cliente escolhe de 1 a 4 sabores; a casa divide as quantidades.
*/
const MINI_PIZZA = {
  pedidoMinimo: 50,
  passo: 50,
  quantidadeMaxima: 500,
  sabores: [
    { id: "calabresa", nome: "Calabresa" },
    { id: "mussarela", nome: "Mussarela" },
    { id: "presunto", nome: "Presunto" },
    { id: "mista", nome: "Mista" },
  ],
  tamanhos: [
    {
      id: "7cm",
      nome: "7 cm",
      foto: "mini-7cm",
      alt: "Mini pizzas de 7 cm em uma bandeja, com queijo, presunto e calabresa.",
    },
    {
      id: "15cm",
      nome: "15 cm",
      foto: "mini-15cm",
      alt: "Mini pizza de 15 cm vista de cima, com presunto, calabresa e orégano.",
    },
  ],
};
