/*
  Checkout: resumo do pedido (com +/− e remover), retirada ou
  entrega, e mensagem do WhatsApp.
  Entrega: Pix, pago antes, ou cartão de crédito. Retirada: Pix, dinheiro
  ou cartão de crédito. No cartão, enviamos o link de pagamento pelo WhatsApp.
  A taxa de entrega não é calculada. O total é só dos produtos.
  Na entrega, a nota TAXA_ENTREGA_NOTA entra na tela e na mensagem.
  O endereço é digitado. O número da casa é opcional (vazio = S/N)
  Sem JavaScript, a página segue com o link genérico do WhatsApp.
*/
(function () {
  "use strict";

  var estado = {
    passo: "resumo",
    modo: "",
    nome: "",
    rua: "",
    numero: "",
    bairro: "",
    referencia: "",
    observacao: "",
    pagamento: "pix",
  };

  var ultimoFoco = null;

  function $(sel, raiz) {
    return (raiz || document).querySelector(sel);
  }

  function $$(sel, raiz) {
    return Array.prototype.slice.call((raiz || document).querySelectorAll(sel));
  }

  function formatarReais(centavos) {
    var n = (Number(centavos) || 0) / 100;
    return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  }

  function formatarReaisMsg(centavos) {
    var n = (Number(centavos) || 0) / 100;
    return "R$ " + n.toFixed(2).replace(".", ",");
  }

  function textoValor(centavos, consultar) {
    if (consultar || centavos == null || !Number.isFinite(Number(centavos))) {
      return typeof precoRotulo === "function" ? precoRotulo(null) : "Preço a consultar";
    }
    return formatarReais(centavos);
  }

  function textoValorMsg(centavos, consultar) {
    if (consultar || centavos == null || !Number.isFinite(Number(centavos))) {
      return typeof precoRotulo === "function" ? precoRotulo(null) : "Preço a consultar";
    }
    return formatarReaisMsg(centavos);
  }

  function textoTotal(subtotal, taxa, consultar) {
    var ent = taxa != null ? formatarReais(taxa) : null;
    if (consultar || subtotal == null) {
      return ent ? "Preço a consultar + entrega " + ent : "Preço a consultar";
    }
    return formatarReais(subtotal + (taxa || 0));
  }

  function textoTotalMsg(subtotal, taxa, consultar) {
    var ent = taxa != null ? formatarReaisMsg(taxa) : null;
    if (consultar || subtotal == null) {
      return ent ? "Preço a consultar + entrega " + ent : "Preço a consultar";
    }
    return formatarReaisMsg(subtotal + (taxa || 0));
  }

  function urlWhatsApp(texto) {
    if (typeof SITE === "undefined" || !SITE) return "";
    var numero = String(SITE.whatsapp || "").replace(/\D/g, "");
    if (!numero) return "";
    var msg = texto != null ? texto : SITE.mensagem || "";
    return "https://wa.me/" + numero + "?text=" + encodeURIComponent(msg);
  }

  function escapar(valor) {
    return String(valor == null ? "" : valor)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function mapaItens() {
    var mapa = {};
    if (typeof CARDAPIO === "undefined" || !CARDAPIO) return mapa;
    CARDAPIO.forEach(function (grupo) {
      (grupo.itens || []).forEach(function (item) {
        mapa[item.id] = item;
      });
    });
    return mapa;
  }

  function linhasPedido(pedido, itens) {
    if (pedido && Array.isArray(pedido.lotes) && typeof linhasDeLotes === "function") {
      return linhasDeLotes(pedido.lotes);
    }
    var linhas = [];
    var subtotal = 0;
    Object.keys(pedido || {}).forEach(function (id) {
      if (id === "lotes") return;
      var qtd = Number(pedido[id]) || 0;
      var item = itens && itens[id];
      if (!qtd || !item) return;
      var linha = qtd * (Number(item.centavos) || 0);
      subtotal += linha;
      linhas.push({
        id: id,
        nome: item.nome,
        qtd: qtd,
        preco: item.preco,
        linhaCentavos: linha,
      });
    });
    return { linhas: linhas, subtotal: subtotal };
  }

  function validarPrimeiroNome(valor) {
    var n = String(valor || "").trim();
    try {
      n = n.normalize("NFC");
    } catch (e) {}
    n = n.replace(/\s+/g, " ");
    if (!n) return { ok: false, erro: "Digite o nome." };
    if (n.length < 2) {
      return { ok: false, erro: "O nome precisa ter pelo menos duas letras. Ex.: Ana" };
    }
    var okForma = false;
    try {
      okForma = /^\p{L}+(?:['’\-]\p{L}+)*(?:\s+\p{L}+(?:['’\-]\p{L}+)*)*$/u.test(n);
    } catch (e) {
      okForma = /^[A-Za-zÀ-ÖØ-öø-ÿ]+(?:['’\-][A-Za-zÀ-ÖØ-öø-ÿ]+)*(?:\s+[A-Za-zÀ-ÖØ-öø-ÿ]+(?:['’\-][A-Za-zÀ-ÖØ-öø-ÿ]+)*)*$/.test(n);
    }
    if (!okForma) {
      return { ok: false, erro: "Use letras no nome. Ex.: Ana ou José da Silva" };
    }
    return { ok: true, nome: n };
  }

  function setErro(el, msg) {
    if (!el) return;
    el.hidden = !msg;
    el.textContent = msg || "";
  }

  function pedidoAtual() {
    return window.MF && typeof MF.lerPedido === "function" ? MF.lerPedido() : {};
  }

  function reduzMovimento() {
    return Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  function rolarAte(el) {
    if (!el) return;
    var movimento = reduzMovimento() ? "auto" : "smooth";
    var painel = el.closest(".checkout__panel");
    if (!painel) {
      try {
        if (typeof el.scrollIntoView === "function") el.scrollIntoView({ block: "center", behavior: movimento });
      } catch (e) {}
      return;
    }
    var bloco = el.closest("[data-bloco], [data-checkout-passo]");
    var acoes = bloco && bloco.querySelector(".checkout__acoes");
    var folgaBase = ((acoes && acoes.getBoundingClientRect().height) || 80) + 16;
    var erro = el.getAttribute("aria-describedby");
    var extra = 0;
    if (erro) {
      erro.split(/\s+/).forEach(function (id) {
        var no = id && document.getElementById(id);
        if (no && !no.hidden) extra = Math.max(extra, no.getBoundingClientRect().height + 8);
      });
    }
    var er = el.getBoundingClientRect();
    var pr = painel.getBoundingClientRect();
    var altura = er.height + extra;
    var visivel = Math.max(80, pr.height - folgaBase - 12);
    var alvo = painel.scrollTop + (er.top - pr.top) - Math.max(12, (visivel - altura) / 2);
    try {
      painel.scrollTo({ top: Math.max(0, alvo), behavior: movimento });
    } catch (e) {
      painel.scrollTop = Math.max(0, alvo);
    }
  }

  function textoRetirada() {
    if (typeof RETIRADA !== "undefined" && RETIRADA && RETIRADA.texto) return RETIRADA.texto;
    return "Rua Grande Cidade (antiga Rua Vinte e Cinco de Dezembro), nº 110 (antigo 836), Compensa 2, Manaus/AM. Referência: final da rua, portão marrom de ferro com listras brancas.";
  }

  function mapsRetirada() {
    if (typeof RETIRADA !== "undefined" && RETIRADA && RETIRADA.maps) return RETIRADA.maps;
    return "https://www.google.com/maps/search/?api=1&query=R.+Vinte+e+Cinco+de+Dezembro,+140+-+Compensa,+Manaus+-+AM,+69035-540";
  }

  function dialogEl() {
    return document.getElementById("checkout");
  }

  function ordem(passo) {
    return { resumo: 0, receber: 1, dados: 2 }[passo] || 0;
  }

  function mostrarPasso(id) {
    estado.passo = id;
    $$("[data-checkout-passo]").forEach(function (el) {
      el.hidden = el.getAttribute("data-checkout-passo") !== id;
    });
    $$("[data-passo-indicador]").forEach(function (el) {
      var meu = el.getAttribute("data-passo-indicador");
      var atual = meu === id;
      el.classList.toggle("is-atual", atual);
      el.classList.toggle("is-feito", ordem(meu) < ordem(id));
      if (atual) el.setAttribute("aria-current", "step");
      else el.removeAttribute("aria-current");
    });
    var titulo = {
      resumo: "Seu pedido",
      receber: "Como você quer receber?",
      dados: estado.modo === "retirada" ? "Retirada no local" : "Entrega",
    };
    var h = $("#checkout-titulo");
    if (h) h.textContent = titulo[id] || "Finalize seu pedido";
    var primeiro = dialogEl() && dialogEl().querySelector("[data-checkout-passo='" + id + "']");
    var visivel = primeiro && (primeiro.querySelector("[data-bloco]:not([hidden])") || primeiro);
    var foco = visivel && visivel.querySelector("input:not([disabled]), button, select, textarea, a.btn");
    if (foco) {
      try {
        foco.focus();
      } catch (e) {}
    }
  }

  function renderResumo() {
    var itens = mapaItens();
    var dados = linhasPedido(pedidoAtual(), itens);
    var lista = $("[data-checkout-itens]");
    var sub = $("[data-checkout-subtotal]");
    if (lista) {
      if (!dados.linhas.length) {
        lista.innerHTML = "<p>Nenhum item ainda. Escolha no cardápio, com as quantidades que quiser.</p>";
      } else {
        lista.innerHTML =
          "<ul>" +
          dados.linhas
            .map(function (l) {
              return (
                "<li class='checkout__item' data-item-linha='" +
                escapar(l.id) +
                "'>" +
                "<div class='checkout__item-info'>" +
                "<strong>" +
                escapar(l.nome) +
                "</strong>" +
                (l.detalhe ? "<p class='checkout__item-detalhe'>" + escapar(l.detalhe) + "</p>" : "") +
                "<span>" +
                (l.linhaCentavos == null ? escapar(typeof precoRotulo === "function" ? precoRotulo(null) : "Preço a consultar") : formatarReais(l.linhaCentavos)) +
                "</span>" +
                "</div>" +
                "<div class='checkout__item-acoes'>" +
                "<div class='qty'>" +
                "<button type='button' data-menos='" +
                escapar(l.id) +
                "' aria-label='Tirar " +
                escapar(l.nome) +
                "'>−</button>" +
                "<span data-qty aria-live='polite'>" +
                l.qtd +
                "</span>" +
                "<button type='button' data-mais='" +
                escapar(l.id) +
                "' aria-label='Adicionar " +
                escapar(l.nome) +
                "'>+</button>" +
                "</div>" +
                "<button type='button' class='checkout__remover' data-remover='" +
                escapar(l.id) +
                "' aria-label='Remover " +
                escapar(l.nome) +
                " do pedido'>×</button>" +
                "</div>" +
                "</li>"
              );
            })
            .join("") +
          "</ul>";
      }
    }
    if (sub) {
      sub.hidden = !dados.linhas.length;
      sub.textContent = dados.linhas.length
        ? "Subtotal: " + textoValor(dados.subtotal, dados.consultar || dados.subtotal == null)
        : "";
    }
    var seguir = $("[data-checkout-para='receber']");
    if (seguir) {
      seguir.disabled = !dados.linhas.length;
      seguir.hidden = !dados.linhas.length;
    }
  }

  function atualizarBlocoDados() {
    $$("[data-bloco]").forEach(function (el) {
      el.hidden = el.getAttribute("data-bloco") !== estado.modo;
    });
    $$("[data-endereco-retirada], [data-endereco-origem]").forEach(function (el) {
      el.textContent = textoRetirada();
    });
    $$("[data-endereco-maps]").forEach(function (el) {
      el.href = mapsRetirada();
      el.target = "_blank";
      el.rel = "noopener noreferrer";
    });
    atualizarTotais();
    atualizarLinkWhatsApp();
  }

  function atualizarTotais() {
    var itens = mapaItens();
    var dados = linhasPedido(pedidoAtual(), itens);
    var boxes = $$("[data-checkout-totais]");
    if (!boxes.length) return;
    function preencher(html) {
      boxes.forEach(function (box) {
        box.innerHTML = html;
      });
    }
    var consultar = Boolean(dados.consultar || dados.subtotal == null);
    var sub = "<p>Subtotal dos produtos: <strong>" + escapar(textoValor(dados.subtotal, consultar)) + "</strong></p>";
    var totalTxt = textoTotal(dados.subtotal, null, consultar);
    $$("[data-total-botao]").forEach(function (el) {
      el.textContent = totalTxt;
    });
    var total =
      "<p class='checkout__total-final'>Total dos produtos: <strong data-total-pagar>" +
      escapar(totalTxt) +
      "</strong></p>";
    if (estado.modo !== "delivery") {
      preencher(sub + total);
      return;
    }
    var nota = typeof TAXA_ENTREGA_NOTA === "string" && TAXA_ENTREGA_NOTA
      ? TAXA_ENTREGA_NOTA
      : "Taxa de entrega: a combinar pelo WhatsApp (varia conforme a localização e o horário)";
    preencher(
      sub +
        "<p class='checkout__nota' data-taxa-nota>" + escapar(nota) + "</p>" +
        total
    );
  }

  function montarMensagem() {
    var itens = mapaItens();
    var dados = linhasPedido(pedidoAtual(), itens);
    if (!dados.linhas.length) return SITE && SITE.mensagem ? SITE.mensagem : "";

    var linhas = ["Olá, Mestre Forno! Quero fazer um pedido.", ""];
    if (estado.nome) linhas.push("Nome: " + estado.nome);

    if (estado.modo === "retirada") {
      linhas.push("Modo: Retirada no local");
    } else if (estado.modo === "delivery") {
      linhas.push("Modo: Entrega");
      var numTexto = estado.numero.trim() || "S/N";
      var end = [estado.rua.trim(), "nº " + numTexto, estado.bairro.trim(), "Manaus/AM"]
        .filter(Boolean)
        .join(", ");
      if (end) linhas.push("Endereço: " + end);
      if (estado.referencia.trim()) linhas.push("Referência: " + estado.referencia.trim());
    }
    if (estado.observacao && estado.observacao.trim()) {
      linhas.push("Observação: " + estado.observacao.trim());
    }

    linhas.push("");
    linhas.push("Pedido:");
    dados.linhas.forEach(function (l) {
      var preco = l.linhaCentavos == null
        ? (typeof precoRotulo === "function" ? precoRotulo(null) : "Preço a consultar")
        : formatarReaisMsg(l.linhaCentavos);
      linhas.push("* " + l.qtd + "× " + l.nome + " — " + preco);
      if (l.detalhe) linhas.push("  " + l.detalhe);
    });
    linhas.push("");
    linhas.push("Subtotal: " + (dados.consultar || dados.subtotal == null
      ? (typeof precoRotulo === "function" ? precoRotulo(null) : "Preço a consultar")
      : formatarReaisMsg(dados.subtotal)));
    if (estado.modo === "delivery") {
      var nota = typeof TAXA_ENTREGA_NOTA === "string" && TAXA_ENTREGA_NOTA
        ? TAXA_ENTREGA_NOTA
        : "Taxa de entrega: a combinar pelo WhatsApp (varia conforme a localização e o horário)";
      linhas.push(nota);
    }
    linhas.push("Total dos produtos: " + textoTotalMsg(dados.subtotal, null, dados.consultar || dados.subtotal == null));
    var pag = textoPagamentoMensagem();
    if (pag) linhas.push(pag);
    return linhas.join("\n");
  }

  /* Dinheiro só na retirada. Entrega: Pix ou cartão de crédito. */
  function pagamentoEscolhido() {
    if (estado.modo === "delivery") {
      var entrega = $("input[name='pagamento-entrega']:checked");
      return entrega && entrega.value === "cartao" ? "cartao" : "pix";
    }
    if (estado.modo !== "retirada") return "pix";
    var marcado = $("input[name='pagamento-retirada']:checked");
    if (marcado && marcado.value === "dinheiro") return "dinheiro";
    if (marcado && marcado.value === "cartao") return "cartao";
    return "pix";
  }

  function textoPagamentoMensagem() {
    var p = typeof PAGAMENTO !== "undefined" ? PAGAMENTO : null;
    var escolhido = pagamentoEscolhido();
    if (estado.modo === "delivery") {
      if (escolhido === "cartao") {
        return (p && p.entregaCartao) || "Pagamento: cartão de crédito (enviamos o link de pagamento pelo WhatsApp).";
      }
      return (p && p.entrega) || "Pagamento: Pix, pago antes, combinado no WhatsApp.";
    }
    if (estado.modo === "retirada") {
      if (escolhido === "cartao") {
        return (p && p.retiradaCartao) || "Pagamento: cartão de crédito na retirada (enviamos o link de pagamento pelo WhatsApp).";
      }
      if (pagamentoEscolhido() === "dinheiro") {
        return (p && p.retiradaDinheiro) || "Pagamento: dinheiro na retirada.";
      }
      return (p && p.retiradaPix) || "Pagamento: Pix na retirada.";
    }
    return "";
  }

  function podeFinalizar() {
    return pendencias().length === 0 && linhasPedido(pedidoAtual(), mapaItens()).linhas.length > 0;
  }

  function camposObrigatorios() {
    if (estado.modo === "retirada") {
      return [
        { id: "nome-retirada", rotulo: "Nome", tipo: "nome", erroSel: "[data-erro-nome-retirada]" },
      ];
    }
    if (estado.modo === "delivery") {
      return [
        { id: "nome-delivery", rotulo: "Nome", tipo: "nome", erroSel: "[data-erro-nome-delivery]" },
        { id: "end-rua", rotulo: "Rua", tipo: "texto", erroSel: "[data-erro-end-rua]", vazio: "Preencha a rua." },
        { id: "end-bairro", rotulo: "Bairro", tipo: "texto", erroSel: "[data-erro-end-bairro]", vazio: "Preencha o bairro." },
      ];
    }
    return [];
  }

  function pendencias() {
    var lista = [];
    if (!linhasPedido(pedidoAtual(), mapaItens()).linhas.length) return lista;
    camposObrigatorios().forEach(function (c) {
      if (c.tipo === "nome") {
        var v = validarPrimeiroNome(estado.nome);
        if (!v.ok) {
          lista.push({
            campo: c,
            motivo: String(estado.nome || "").trim() ? "corrigir" : "preencher",
            erro: v.erro,
          });
        }
      } else {
        var el = $("#" + c.id);
        var val = el ? String(el.value || "").trim() : "";
        if (!val) lista.push({ campo: c, motivo: "preencher", erro: c.vazio });
      }
    });
    return lista;
  }

  function juntarLista(itens) {
    if (!itens.length) return "";
    if (itens.length === 1) return itens[0];
    if (itens.length === 2) return itens[0] + " e " + itens[1];
    return itens.slice(0, -1).join(", ") + " e " + itens[itens.length - 1];
  }

  function textoPendencias(lista) {
    var preencher = [];
    var corrigir = [];
    lista.forEach(function (p) {
      if (p.motivo === "corrigir") corrigir.push(p.campo.rotulo);
      else preencher.push(p.campo.rotulo);
    });
    var partes = [];
    if (corrigir.length) partes.push("Falta corrigir: " + juntarLista(corrigir));
    if (preencher.length) partes.push("Falta preencher: " + juntarLista(preencher));
    return partes.join(". ");
  }

  function marcarCampo(el, invalido, erroSel, msg) {
    if (el) {
      el.classList.toggle("is-invalido", !!invalido);
      el.setAttribute("aria-invalid", invalido ? "true" : "false");
    }
    if (erroSel) setErro($(erroSel), invalido ? msg || "" : "");
  }

  function destacarPendencias() {
    var lista = pendencias();
    lista.forEach(function (p) {
      marcarCampo($("#" + p.campo.id), true, p.campo.erroSel, p.erro);
    });
    var primeiro = lista[0] && $("#" + lista[0].campo.id);
    if (primeiro) {
      try {
        if (typeof primeiro.focus === "function") primeiro.focus({ preventScroll: true });
      } catch (e) {
        try { primeiro.focus(); } catch (e2) {}
      }
      rolarAte(primeiro);
    }
    return lista;
  }

  function atualizarDicaReferencia() {
    var dica = $("[data-dica-referencia]");
    if (!dica) return;
    dica.hidden = !!String(estado.numero || "").trim();
  }

  function atualizarAvisoFaltando() {
    var lista = pendencias();
    var texto = textoPendencias(lista);
    $$("[data-bloco]").forEach(function (bloco) {
      var aviso = bloco.querySelector("[data-checkout-faltando]");
      if (!aviso) return;
      if (bloco.getAttribute("data-bloco") !== estado.modo) {
        aviso.hidden = true;
        aviso.textContent = "";
        return;
      }
      aviso.textContent = texto;
      aviso.hidden = !texto;
    });
  }

  function atualizarLinkWhatsApp() {
    var ok = podeFinalizar();
    var url = ok ? urlWhatsApp(montarMensagem()) : "";
    $$("[data-checkout-wa]").forEach(function (el) {
      el.classList.toggle("is-bloqueado", !ok);
      if (!url || !ok) {
        el.setAttribute("aria-disabled", "true");
        el.removeAttribute("href");
        el.removeAttribute("data-wa-url");
        return;
      }
      el.setAttribute("data-wa-url", url);
      if (el.tagName === "A") {
        el.href = url;
        el.target = "_blank";
        el.rel = "noopener noreferrer";
      }
      el.removeAttribute("aria-disabled");
    });
    atualizarAvisoFaltando();
    atualizarDicaReferencia();
    return ok;
  }

  function podeAbrir() {
    return linhasPedido(pedidoAtual(), mapaItens()).linhas.length > 0;
  }

  function abrir(origem) {
    if (!podeAbrir()) {
      var cardapio = document.getElementById("cardapio");
      var reduzir = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (cardapio) cardapio.scrollIntoView({ behavior: reduzir ? "auto" : "smooth", block: "start" });
      return;
    }
    ultimoFoco = origem || document.activeElement;
    var d = dialogEl();
    if (!d) return;
    renderResumo();
    if (typeof d.showModal === "function") d.showModal();
    else {
      d.setAttribute("open", "");
      d.classList.add("is-fallback");
    }
    document.documentElement.classList.add("checkout-aberto");
    var painel = $("[data-apos-envio]");
    if (painel) painel.hidden = true;
    mostrarPasso("resumo");
  }

  function fechar() {
    var d = dialogEl();
    if (!d) return;
    if (typeof d.close === "function" && d.open) d.close();
    else {
      d.removeAttribute("open");
      d.classList.remove("is-fallback");
    }
    document.documentElement.classList.remove("checkout-aberto");
    var origem = ultimoFoco && document.contains(ultimoFoco) ? ultimoFoco : $("[data-abre-checkout]");
    if (origem) {
      try {
        origem.focus();
      } catch (e) {}
    }
  }

  function depoisDeEnviarWhatsApp() {
    var painel = $("[data-apos-envio]");
    if (painel) {
      painel.hidden = false;
      var aviso = painel.querySelector("[data-copiado]");
      if (aviso) aviso.hidden = true;
      try {
        painel.scrollIntoView({ block: "nearest" });
      } catch (e) {}
    }
  }

  function textoPedidoAtual() {
    return montarMensagem();
  }

  function abrirWhatsAppDeNovo() {
    var url = urlWhatsApp(textoPedidoAtual());
    if (!url) return;
    var janela = window.open(url, "_blank");
    if (janela) {
      try { janela.opener = null; } catch (e) {}
    }
  }

  function copiarPedido() {
    var texto = textoPedidoAtual();
    var aviso = $("[data-copiado]");
    function ok() {
      if (!aviso) return;
      aviso.hidden = false;
      aviso.textContent = "Pedido copiado.";
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texto).then(ok, function () {
        copiarPedidoFallback(texto);
        ok();
      });
      return;
    }
    copiarPedidoFallback(texto);
    ok();
  }

  function copiarPedidoFallback(texto) {
    var ta = document.createElement("textarea");
    ta.value = texto;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    ta.remove();
  }

  function novoPedido() {
    if (window.MF && typeof MF.limparPedido === "function") MF.limparPedido();
    estado.nome = "";
    estado.rua = "";
    estado.numero = "";
    estado.bairro = "";
    estado.referencia = "";
    estado.observacao = "";
    ["nome-retirada", "nome-delivery", "end-rua", "end-numero", "end-bairro", "end-referencia"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.value = "";
    });
    $$("[data-observacao]").forEach(function (el) { el.value = ""; });
    var painel = $("[data-apos-envio]");
    if (painel) painel.hidden = true;
    fechar();
  }

  function ligarCampos() {
    var nomeRet = $("#nome-retirada");
    var nomeDel = $("#nome-delivery");
    function syncNome(valor, erroSel) {
      var v = validarPrimeiroNome(valor);
      estado.nome = v.ok ? v.nome : String(valor || "").trim();
      var vazio = !String(valor || "").trim();
      setErro($(erroSel), v.ok || vazio ? "" : v.erro);
      var campo = erroSel.indexOf("retirada") >= 0 ? $("#nome-retirada") : $("#nome-delivery");
      if (campo) {
        campo.setAttribute("aria-invalid", v.ok || vazio ? "false" : "true");
        campo.classList.toggle("is-invalido", !(v.ok || vazio));
      }
      atualizarLinkWhatsApp();
    }
    if (nomeRet) {
      nomeRet.addEventListener("input", function () {
        if (nomeDel) nomeDel.value = nomeRet.value;
        syncNome(nomeRet.value, "[data-erro-nome-retirada]");
      });
    }
    if (nomeDel) {
      nomeDel.addEventListener("input", function () {
        if (nomeRet) nomeRet.value = nomeDel.value;
        syncNome(nomeDel.value, "[data-erro-nome-delivery]");
      });
    }

    ["rua", "numero", "bairro", "referencia"].forEach(function (campo) {
      var el = $("#end-" + campo);
      if (!el) return;
      el.addEventListener("input", function () {
        estado[campo] = el.value;
        setErro($("[data-erro-endereco]"), "");
        if (campo === "rua" || campo === "numero" || campo === "bairro") {
          marcarCampo(el, false, "[data-erro-end-" + campo + "]", "");
        }
        atualizarLinkWhatsApp();
      });
    });

    var obsCampos = $$("[data-observacao]");
    obsCampos.forEach(function (el) {
      el.addEventListener("input", function () {
        estado.observacao = el.value;
        obsCampos.forEach(function (outro) {
          if (outro !== el) outro.value = el.value;
        });
        atualizarLinkWhatsApp();
      });
    });

    $$("input[name='modo-receber']").forEach(function (el) {
      el.addEventListener("change", function () {
        estado.modo = el.value;
        estado.pagamento = pagamentoEscolhido();
        atualizarLinkWhatsApp();
      });
    });

    $$("input[name='pagamento-retirada'], input[name='pagamento-entrega']").forEach(function (el) {
      el.addEventListener("change", function () {
        estado.pagamento = pagamentoEscolhido();
        atualizarLinkWhatsApp();
      });
    });
  }

  function iniciar() {
    var d = dialogEl();
    if (!d) return;

    ligarCampos();

    var lista = $("[data-checkout-itens]");
    if (lista) {
      lista.addEventListener("click", function (ev) {
        var mais = ev.target.closest && ev.target.closest("[data-mais]");
        var menos = ev.target.closest && ev.target.closest("[data-menos]");
        var remover = ev.target.closest && ev.target.closest("[data-remover]");
        if (mais && window.MF && MF.alterarItem) MF.alterarItem(mais.getAttribute("data-mais"), 1);
        else if (menos && window.MF && MF.alterarItem) MF.alterarItem(menos.getAttribute("data-menos"), -1);
        else if (remover && window.MF && MF.removerItem) MF.removerItem(remover.getAttribute("data-remover"));
      });
    }

    document.addEventListener("click", function (ev) {
      var abre = ev.target.closest && ev.target.closest("[data-abre-checkout]");
      if (abre) {
        ev.preventDefault();
        abrir(abre);
      }
    });

    $$("[data-checkout-fechar]").forEach(function (el) {
      el.addEventListener("click", fechar);
    });

    d.addEventListener("cancel", function () {
      document.documentElement.classList.remove("checkout-aberto");
    });
    d.addEventListener("close", function () {
      document.documentElement.classList.remove("checkout-aberto");
    });

    $("[data-checkout-para='receber']") &&
      $("[data-checkout-para='receber']").addEventListener("click", function () {
        if (!podeAbrir()) return;
        mostrarPasso("receber");
      });

    $("[data-checkout-para='dados']") &&
      $("[data-checkout-para='dados']").addEventListener("click", function () {
        var escolhido = $("input[name='modo-receber']:checked");
        var erro = $("[data-erro-modo]");
        if (!escolhido) {
          setErro(erro, "Escolha retirada no local ou entrega para continuar.");
          return;
        }
        setErro(erro, "");
        estado.modo = escolhido.value;
        estado.pagamento = pagamentoEscolhido();
        atualizarBlocoDados();
        mostrarPasso("dados");
      });

    var deNovo = $("[data-wa-de-novo]");
    if (deNovo) deNovo.addEventListener("click", abrirWhatsAppDeNovo);
    var copiar = $("[data-copiar-pedido]");
    if (copiar) copiar.addEventListener("click", copiarPedido);
    var novo = $("[data-novo-pedido]");
    if (novo) novo.addEventListener("click", novoPedido);

    $$("[data-checkout-voltar]").forEach(function (el) {
      el.addEventListener("click", function () {
        mostrarPasso(el.getAttribute("data-checkout-voltar") || "resumo");
      });
    });

    $$("[data-checkout-wa]").forEach(function (el) {
      el.addEventListener("click", function (ev) {
        var bloqueado = el.getAttribute("aria-disabled") === "true" || el.classList.contains("is-bloqueado");
        var url = el.getAttribute("data-wa-url") || el.getAttribute("href") || "";
        if (!bloqueado && url) {
          ev.preventDefault();
          // window.open com "noopener" devolve null mesmo quando a aba abre,
          // então não dá para usar o retorno como prova de popup bloqueado.
          // Limpa memória e storage no clique, independente da navegação
          // (o WhatsApp abre em nova aba; esta aba continua com o estado).
          var janela = window.open(url, "_blank");
          if (janela) {
            try {
              janela.opener = null;
            } catch (e) {}
          }
          depoisDeEnviarWhatsApp();
          return;
        }
        ev.preventDefault();
        destacarPendencias();
        atualizarAvisoFaltando();
      });
    });

    document.addEventListener("keydown", function (ev) {
      var d = dialogEl();
      if (ev.key !== "Escape" || !d) return;
      if (d.open || d.hasAttribute("open")) fechar();
    });

    document.addEventListener("mf:pedido-atualizado", function (ev) {
      if (d.open || d.hasAttribute("open")) {
        var foco = document.activeElement;
        var focoAcao = "";
        var focoId = "";
        if (foco && lista && lista.contains(foco)) {
          focoAcao = foco.hasAttribute("data-mais")
            ? "mais"
            : foco.hasAttribute("data-menos")
              ? "menos"
              : foco.hasAttribute("data-remover")
                ? "remover"
                : "";
          focoId = foco.getAttribute("data-mais") || foco.getAttribute("data-menos") || foco.getAttribute("data-remover") || "";
        }
        renderResumo();
        atualizarTotais();
        atualizarLinkWhatsApp();
        if (!podeAbrir()) {
          fechar();
          return;
        }
        if (focoAcao && focoId) {
          var sel = focoAcao === "mais" ? "[data-mais='" + focoId + "']" : focoAcao === "menos" ? "[data-menos='" + focoId + "']" : "[data-remover='" + focoId + "']";
          var novo = lista && lista.querySelector(sel);
          if (novo) {
            try { novo.focus(); } catch (e) {}
          }
        }
      }
    });

    window.MF = window.MF || {};
    MF.abrirCheckout = abrir;
    MF.fecharCheckout = fechar;
    MF.montarMensagemCheckout = montarMensagem;
    MF.urlWhatsApp = urlWhatsApp;
    MF.pendenciasCheckout = pendencias;
    MF.textoPendenciasCheckout = textoPendencias;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
