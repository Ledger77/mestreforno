/*
  Cardápio — Mestre Forno
  -----------------------
  Os itens, as descrições e os preços abaixo são EXEMPLOS
  FICTÍCIOS, só para o site de teste. Troque pelos oficiais
  quando a casa fechar o cardápio de verdade.

  preco: texto exibido, no formato brasileiro.
  centavos: valor inteiro usado para somar o pedido.
  destaque: "mais-pedido", "festa", "regional" ou vazio.
  Se mudar um item aqui, atualize também o HTML do cardápio
  em index.html (a página precisa funcionar sem JavaScript).
*/
const CARDAPIO = [
  {
    id: "salgados",
    ativo: false,
    titulo: "Salgados",
    resumo: "Fritos na hora, para o lanche ou para a festa. Valores por unidade, salvo o cento.",
    itens: [
      {
        id: "coxinha",
        nome: "Coxinha de frango",
        descricao: "Massa sequinha e recheio cremoso de frango desfiado.",
        preco: "R$ 8,00",
        centavos: 800,
        unidade: "un",
        foto: "coxinha",
        destaque: "mais-pedido",
        alt: "Coxinhas douradas, uma aberta com recheio de frango e vapor.",
      },
      {
        id: "kibe",
        nome: "Kibe",
        descricao: "Trigo, carne e um toque de hortelã, crocante por fora.",
        preco: "R$ 8,00",
        centavos: 800,
        unidade: "un",
        foto: "kibe",
        destaque: "",
        alt: "Kibes fritos, um cortado mostrando o recheio de carne.",
      },
      {
        id: "risole",
        nome: "Risole de queijo",
        descricao: "Massa leve e queijo derretido no primeiro pedaço.",
        preco: "R$ 7,50",
        centavos: 750,
        unidade: "un",
        foto: "risole",
        destaque: "",
        alt: "Risolis dourados, um aberto com queijo puxando.",
      },
      {
        id: "enroladinho",
        nome: "Enroladinho de salsicha",
        descricao: "O clássico de festa, com massa fininha.",
        preco: "R$ 6,50",
        centavos: 650,
        unidade: "un",
        foto: "enroladinho",
        destaque: "",
        alt: "Enroladinhos de salsicha fritos em uma assadeira.",
      },
      {
        id: "bolinha",
        nome: "Bolinha de queijo",
        descricao: "Bem crocante, com o queijo esticando na hora.",
        preco: "R$ 7,00",
        centavos: 700,
        unidade: "un",
        foto: "bolinha",
        destaque: "",
        alt: "Bolinha de queijo aberta, com o recheio derretido.",
      },
      {
        id: "pastel",
        nome: "Pastel de carne",
        descricao: "Massa fina e carne moída bem temperada.",
        preco: "R$ 9,00",
        centavos: 900,
        unidade: "un",
        foto: "pastel",
        destaque: "",
        alt: "Pastel de carne frito, aberto, com recheio de carne.",
      },
      {
        id: "cento",
        nome: "Cento de salgados",
        descricao: "Cem unidades sortidas para festa. O mix se combina no pedido.",
        preco: "R$ 120,00",
        centavos: 12000,
        unidade: "cento",
        foto: "cento",
        destaque: "festa",
        alt: "Bandeja com cento de salgados sortidos: coxinhas, bolinhas, enroladinhos e kibes.",
      },
    ],
  },
  {
    id: "pizzas",
    ativo: false,
    titulo: "Pizzas",
    resumo: "Pizza grande, com cerca de oito fatias, assada no forno.",
    itens: [
      {
        id: "calabresa",
        nome: "Calabresa",
        descricao: "Pizza grande com calabresa, cebola e mussarela.",
        preco: "R$ 52,00",
        centavos: 5200,
        unidade: "pizza",
        foto: "calabresa",
        destaque: "mais-pedido",
        alt: "Pizza calabresa recém-assada, com cebola e borda bolhada.",
      },
      {
        id: "frango-catupiry",
        nome: "Frango com catupiry",
        descricao: "Pizza grande com frango desfiado e catupiry.",
        preco: "R$ 58,00",
        centavos: 5800,
        unidade: "pizza",
        foto: "frango-catupiry",
        destaque: "mais-pedido",
        alt: "Pizza de frango com catupiry, queijo dourado e borda assada.",
      },
      {
        id: "marguerita",
        nome: "Marguerita",
        descricao: "Pizza grande com mussarela, tomate e manjericão.",
        preco: "R$ 48,00",
        centavos: 4800,
        unidade: "pizza",
        foto: "marguerita",
        destaque: "",
        alt: "Pizza marguerita com manjericão fresco e borda bem assada.",
      },
      {
        id: "portuguesa",
        nome: "Portuguesa",
        descricao: "Pizza grande com presunto, ovo, cebola, azeitona e ervilha.",
        preco: "R$ 56,00",
        centavos: 5600,
        unidade: "pizza",
        foto: "portuguesa",
        destaque: "",
        alt: "Pizza portuguesa com presunto, ovo, azeitona e ervilha.",
      },
      {
        id: "tucuma",
        nome: "Tucumã com queijo coalho",
        descricao: "Pizza grande com tucumã e queijo coalho, um sabor da região.",
        preco: "R$ 62,00",
        centavos: 6200,
        unidade: "pizza",
        foto: "tucuma",
        destaque: "regional",
        alt: "Pizza de tucumã com tiras de queijo coalho grelhado.",
      },
    ],
  },
];


/* Helpers do cardápio ativo (mini pizzas). */
function precoRotulo(centavos) {
  var texto = typeof PRECO !== "undefined" && PRECO && PRECO.aConsultar ? PRECO.aConsultar : "Preço a consultar";
  if (centavos == null || !Number.isFinite(Number(centavos))) return texto;
  var n = Number(centavos) / 100;
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function precoDoTamanho(tamanhoId) {
  if (typeof PRECO === "undefined" || !PRECO || !PRECO.miniPizza) return null;
  var v = PRECO.miniPizza[tamanhoId];
  return v == null || !Number.isFinite(Number(v)) ? null : Number(v);
}

function miniPizzaTamanho(id) {
  var lista = typeof MINI_PIZZA !== "undefined" && MINI_PIZZA ? MINI_PIZZA.tamanhos : [];
  var i;
  for (i = 0; i < lista.length; i++) if (lista[i].id === id) return lista[i];
  return null;
}

function miniPizzaSabor(id) {
  var lista = typeof MINI_PIZZA !== "undefined" && MINI_PIZZA ? MINI_PIZZA.sabores : [];
  var i;
  for (i = 0; i < lista.length; i++) if (lista[i].id === id) return lista[i];
  return null;
}

function normalizarSabores(lista) {
  var ids = (typeof MINI_PIZZA !== "undefined" && MINI_PIZZA ? MINI_PIZZA.sabores : []).map(function (s) { return s.id; });
  var vistos = {};
  var out = [];
  (lista || []).forEach(function (id) {
    if (ids.indexOf(id) === -1 || vistos[id]) return;
    vistos[id] = true;
    out.push(id);
  });
  return out;
}

function juntarNomes(nomes) {
  if (!nomes || !nomes.length) return "";
  if (nomes.length === 1) return nomes[0];
  if (nomes.length === 2) return nomes[0] + " e " + nomes[1];
  return nomes.slice(0, -1).join(", ") + " e " + nomes[nomes.length - 1];
}

function miniPizzaChave(tamanho, sabores) {
  return "mini-" + tamanho + ":" + normalizarSabores(sabores).join(",");
}

function miniPizzaNome(tamanho) {
  var t = miniPizzaTamanho(tamanho);
  return t ? "Mini pizza " + t.nome : "Mini pizza";
}

function miniPizzaSaboresTexto(sabores) {
  var nomes = normalizarSabores(sabores).map(function (id) {
    var s = miniPizzaSabor(id);
    return s ? s.nome : id;
  });
  return juntarNomes(nomes);
}

function miniPizzaValidar(lote) {
  var min = typeof MINI_PIZZA !== "undefined" && MINI_PIZZA ? MINI_PIZZA.pedidoMinimo : 50;
  var passo = typeof MINI_PIZZA !== "undefined" && MINI_PIZZA ? MINI_PIZZA.passo : 50;
  var max = typeof MINI_PIZZA !== "undefined" && MINI_PIZZA ? MINI_PIZZA.quantidadeMaxima : 500;
  if (!lote || !miniPizzaTamanho(lote.tamanho)) return { ok: false, erro: "Escolha o tamanho: 7 cm ou 15 cm." };
  var sabores = normalizarSabores(lote.sabores);
  if (!sabores.length) return { ok: false, erro: "Escolha de 1 a 4 sabores." };
  if (sabores.length > 4) return { ok: false, erro: "Dá para escolher no máximo 4 sabores." };
  var q = Math.floor(Number(lote.quantidade) || 0);
  if (q < min) return { ok: false, erro: "O pedido mínimo é " + min + " unidades deste tamanho." };
  if (q % passo !== 0) return { ok: false, erro: "A quantidade vai de " + passo + " em " + passo + "." };
  if (q > max) return { ok: false, erro: "A quantidade máxima neste pedido é " + max + " unidades deste tamanho." };
  return { ok: true, tamanho: lote.tamanho, sabores: sabores, quantidade: q };
}

function linhasDeLotes(lotes) {
  var linhas = [];
  var subtotal = 0;
  var consultar = false;
  (lotes || []).forEach(function (lote) {
    var v = miniPizzaValidar(lote);
    if (!v.ok) return;
    var unit = precoDoTamanho(v.tamanho);
    var linhaCentavos = unit == null ? null : unit * v.quantidade;
    if (linhaCentavos == null) consultar = true;
    else subtotal += linhaCentavos;
    linhas.push({
      id: miniPizzaChave(v.tamanho, v.sabores),
      tamanho: v.tamanho,
      sabores: v.sabores,
      nome: miniPizzaNome(v.tamanho),
      detalhe: "Sabores: " + miniPizzaSaboresTexto(v.sabores) + " (a casa divide as quantidades)",
      qtd: v.quantidade,
      preco: precoRotulo(unit),
      linhaCentavos: linhaCentavos,
      passo: typeof MINI_PIZZA !== "undefined" && MINI_PIZZA ? MINI_PIZZA.passo : 50,
      unidade: "mini-" + v.tamanho,
    });
  });
  return { linhas: linhas, subtotal: consultar ? null : subtotal, consultar: consultar };
}
