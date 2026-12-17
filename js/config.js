/*
  Configuração do site — Mestre Forno
  ------------------------------------
  siteUrl: endereço público, com barra no final.
           Agora:  "https://mestreforno.com.br/"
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
  siteUrl: "https://mestreforno.com.br/",
  whatsapp: "5592992795611",
  mensagem: "Olá, Mestre Forno! Quero fazer um pedido.",
  instagram: "https://instagram.com/mestreforno",
  tiktok: "https://www.tiktok.com/@mestreforno",
};

/*
  Endereço da casa, mostrado no checkout na retirada e, no
  delivery, como o ponto de onde a entrega sai. A taxa de
  entrega não é calculada no site: é a combinar pelo WhatsApp.
  Este endereço não entra na mensagem do WhatsApp.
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
  exemplo: false quando os horários são os da casa.
  resumo: frases mostradas no site (o cálculo de aberto/fechado usa semana).
*/
const HORARIOS = {
  fuso: "America/Manaus",
  exemplo: false,
  fechandoMinutos: 60,
  resumo: [
    "Segunda, terça, quinta, sexta e sábado, das 10h às 21h",
    "Quarta e domingo, das 10h às 17h",
  ],
  semana: {
    0: { abre: "10:00", fecha: "17:00" },
    1: { abre: "10:00", fecha: "21:00" },
    2: { abre: "10:00", fecha: "21:00" },
    3: { abre: "10:00", fecha: "17:00" },
    4: { abre: "10:00", fecha: "21:00" },
    5: { abre: "10:00", fecha: "21:00" },
    6: { abre: "10:00", fecha: "21:00" },
  },
};

/*
  Pagamento.
  Entrega: Pix, pago antes, combinado no WhatsApp, ou cartão de crédito.
  Retirada: Pix, dinheiro ou cartão de crédito. Dinheiro não existe na entrega.
  Cartão de crédito: enviamos o link de pagamento pelo WhatsApp.
  texto: frase do cardápio (os dois casos).
  entrega / retirada: notas do checkout.
*/
const PAGAMENTO = {
  texto: "Na entrega, Pix (pago antes) ou cartão de crédito. Na retirada, Pix, dinheiro ou cartão de crédito. No cartão, enviamos o link de pagamento pelo WhatsApp.",
  entrega: "Pagamento: Pix, pago antes, combinado no WhatsApp.",
  entregaCartao: "Pagamento: cartão de crédito (enviamos o link de pagamento pelo WhatsApp).",
  retiradaPix: "Pagamento: Pix na retirada.",
  retiradaDinheiro: "Pagamento: dinheiro na retirada.",
  retiradaCartao: "Pagamento: cartão de crédito na retirada (enviamos o link de pagamento pelo WhatsApp).",
};

/*
  Entrega — sem tabela de taxa e sem localização do aparelho.
  A taxa não é calculada no site. O total do checkout é só dos produtos.
  O texto abaixo entra no checkout e na mensagem do WhatsApp.
*/
const TAXA_ENTREGA_NOTA =
  "Taxa de entrega: a combinar pelo WhatsApp (varia conforme a localização e o horário)";

const ENTREGA = {
  nota: TAXA_ENTREGA_NOTA,
};


/*
  Único produto: bandeja com 5 mini pizzas, um sabor por bandeja.
  Preço em CENTAVOS, sempre por bandeja (600 = R$ 6,00).
  Nunca mostre preço por pizza.
*/
const PRECO = {
  bandeja: 600,
};

/*
  FOTOS — único lugar do par recipiente → formato.
  ------------------------------------------------
  Confirmado pela casa:
    assada     = prato   (prato de papel)
    pre-assada = isopor  (bandeja branca)
  Para inverter, troque só os dois valores abaixo.
  Os arquivos são assets/foto/{isopor|prato}-{sabor}-{600|320}.{jpg|webp}.
  O HTML nasce com este par; o main.js relê este objeto
  e troca o src se os valores mudarem.

  Arquivo de origem (15/12/2026), um por sabor e recipiente:
    isopor-presunto   20261215_204158
    isopor-mussarela  20261215_204139
    isopor-mista      20261215_204111
    isopor-calabresa  20261215_204426
    prato-mussarela   20261215_210514
    prato-mista       20261215_210922
    prato-presunto    20261215_210820
    prato-calabresa   20261215_211156
*/
const FOTOS_FORMATO = {
  assada: "prato",
  "pre-assada": "isopor",
};

/*
  Cento: 100 mini pizzas assadas, só nesse formato, no prato grande.
  Preço em centavos, sempre pelo cento (12000 = R$ 120,00).
  Sem sabor e sem preço por unidade.
*/
const CENTO = {
  id: "cento",
  nome: "Cento de mini pizzas",
  descricao: "100 mini pizzas assadas no prato grande. Ideal para festas e eventos.",
  linha: "Cento de mini pizzas (100 un., assadas)",
  unidades: 100,
  centavos: 12000,
  passo: 1,
  quantidadeMaxima: 10,
};

const BANDEJA = {
  unidades: 5,
  centavos: 600,
  passo: 1,
  quantidadeMaxima: 30,
  acompanha: "Cada bandeja vem com 1 sachê de ketchup e 1 sachê de maionese.",
  sabores: [
    { id: "calabresa", nome: "Calabresa", descricao: "Mini pizzas de calabresa." },
    { id: "mussarela", nome: "Mussarela", descricao: "Mini pizzas de mussarela." },
    { id: "presunto", nome: "Presunto", descricao: "Mini pizzas de presunto." },
    { id: "mista", nome: "Mista", descricao: "Calabresa, mussarela e presunto." },
  ],
  formatos: [
    { id: "assada", nome: "Assada", texto: "Pronta para comer." },
    {
      id: "pre-assada",
      nome: "Pré-assada",
      texto: "Para aquecer em casa no forno ou no micro-ondas.",
    },
  ],
};
