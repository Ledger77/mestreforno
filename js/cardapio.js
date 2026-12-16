/*
  Cardápio — Mestre Forno
  -----------------------
  O único produto é a bandeja de mini pizza (js/config.js, BANDEJA).
  Preço só por bandeja. CARDAPIO fica vazio de propósito: o cardápio
  antigo de salgados e pizzas grandes saiu do site.
*/
const CARDAPIO = [];

function precoRotulo(centavos) {
  if (centavos == null || !Number.isFinite(Number(centavos))) return "";
  var n = Number(centavos) / 100;
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function bandejaCentavos() {
  if (typeof BANDEJA !== "undefined" && BANDEJA && Number.isFinite(Number(BANDEJA.centavos))) {
    return Number(BANDEJA.centavos);
  }
  if (typeof PRECO !== "undefined" && PRECO && Number.isFinite(Number(PRECO.bandeja))) {
    return Number(PRECO.bandeja);
  }
  return 600;
}

function bandejaSabor(id) {
  var lista = typeof BANDEJA !== "undefined" && BANDEJA ? BANDEJA.sabores : [];
  var i;
  for (i = 0; i < lista.length; i++) if (lista[i].id === id) return lista[i];
  return null;
}

function bandejaFormato(id) {
  var lista = typeof BANDEJA !== "undefined" && BANDEJA ? BANDEJA.formatos : [];
  var i;
  for (i = 0; i < lista.length; i++) if (lista[i].id === id) return lista[i];
  return null;
}

function bandejaChave(formato, sabor) {
  return "bandeja-" + formato + ":" + sabor;
}

function bandejaNome(formato, sabor) {
  var s = bandejaSabor(sabor);
  var f = bandejaFormato(formato);
  var nomeSabor = s ? s.nome : sabor;
  var nomeFormato = f ? f.nome.toLowerCase() : formato;
  return nomeSabor + " " + nomeFormato;
}

function bandejaDetalhe() {
  var n = typeof BANDEJA !== "undefined" && BANDEJA ? BANDEJA.unidades : 5;
  return n + " mini pizzas por bandeja. Com 1 sachê de ketchup e 1 de maionese.";
}

function miniPizzaValidar(lote) {
  var passo = typeof BANDEJA !== "undefined" && BANDEJA ? BANDEJA.passo : 1;
  var max = typeof BANDEJA !== "undefined" && BANDEJA ? BANDEJA.quantidadeMaxima : 30;
  if (!lote || !bandejaFormato(lote.formato)) return { ok: false, erro: "Escolha assada ou pré-assada." };
  if (!bandejaSabor(lote.sabor)) return { ok: false, erro: "Escolha um sabor. Cada bandeja é de um sabor só." };
  var q = Math.floor(Number(lote.quantidade) || 0);
  if (q < 1) return { ok: false, erro: "Escolha pelo menos 1 bandeja." };
  if (q > max) return { ok: false, erro: "O máximo neste pedido é " + max + " bandejas deste sabor." };
  return { ok: true, formato: lote.formato, sabor: lote.sabor, quantidade: q, passo: passo };
}

function centoCfg() {
  return typeof CENTO !== "undefined" && CENTO ? CENTO : { centavos: 12000, quantidadeMaxima: 10, passo: 1, linha: "Cento de mini pizzas (100 un., assadas)" };
}

function centoValidar(lote) {
  if (!lote || lote.tipo !== "cento") return { ok: false };
  var cfg = centoCfg();
  var max = cfg.quantidadeMaxima || 10;
  var q = Math.floor(Number(lote.quantidade) || 0);
  if (q < 1) return { ok: false };
  if (q > max) q = max;
  return { ok: true, quantidade: q, passo: cfg.passo || 1 };
}

function linhasDeLotes(lotes) {
  var linhas = [];
  var subtotal = 0;
  var unit = bandejaCentavos();
  var vistos = {};
  var centoVisto = null;
  (lotes || []).forEach(function (lote) {
    if (lote && lote.tipo === "cento") {
      var c = centoValidar(lote);
      if (!c.ok) return;
      var cfg = centoCfg();
      var precoCento = Number(cfg.centavos) || 12000;
      if (centoVisto != null) {
        linhas[centoVisto].qtd = Math.min(linhas[centoVisto].qtd + c.quantidade, cfg.quantidadeMaxima || 10);
        linhas[centoVisto].linhaCentavos = precoCento * linhas[centoVisto].qtd;
        return;
      }
      centoVisto = linhas.length;
      linhas.push({
        id: "cento",
        nome: cfg.linha || "Cento de mini pizzas (100 un., assadas)",
        detalhe: "",
        qtd: c.quantidade,
        preco: precoRotulo(precoCento),
        linhaCentavos: precoCento * c.quantidade,
        passo: c.passo,
        unidade: "cento",
      });
      return;
    }
    var v = miniPizzaValidar(lote);
    if (!v.ok) return;
    var id = bandejaChave(v.formato, v.sabor);
    if (vistos[id] != null) {
      linhas[vistos[id]].qtd += v.quantidade;
      var max = typeof BANDEJA !== "undefined" && BANDEJA ? BANDEJA.quantidadeMaxima : 30;
      if (linhas[vistos[id]].qtd > max) linhas[vistos[id]].qtd = max;
      linhas[vistos[id]].linhaCentavos = unit * linhas[vistos[id]].qtd;
      return;
    }
    vistos[id] = linhas.length;
    linhas.push({
      id: id,
      formato: v.formato,
      sabor: v.sabor,
      nome: bandejaNome(v.formato, v.sabor),
      detalhe: bandejaDetalhe(),
      qtd: v.quantidade,
      preco: precoRotulo(unit),
      linhaCentavos: unit * v.quantidade,
      passo: v.passo,
      unidade: "bandeja",
    });
  });
  linhas.forEach(function (l) {
    subtotal += l.linhaCentavos;
  });
  return { linhas: linhas, subtotal: linhas.length ? subtotal : null, consultar: false };
}
