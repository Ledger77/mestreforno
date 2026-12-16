/*
  Liga o WhatsApp, o cardápio com quantidades, os vídeos (com
  botão de pausar) e o menu. O HTML já traz o cardápio e os links
  wa.me, então a página continua utilizável se este arquivo falhar.
  Nenhum conteúdo depende deste arquivo para ficar visível.
*/
(function () {
  "use strict";

  var STORAGE = "mestreforno-pedido";
  var EXPIRA_MS = 2 * 60 * 60 * 1000;

  function urlWhatsApp(texto) {
    if (typeof SITE === "undefined" || !SITE) return "";
    var numero = String(SITE.whatsapp || "").replace(/\D/g, "");
    if (!numero) return "";
    var msg = texto != null ? texto : SITE.mensagem || "";
    return "https://wa.me/" + numero + "?text=" + encodeURIComponent(msg);
  }

  function aplicarLink(el, url) {
    if (!url) {
      el.setAttribute("aria-disabled", "true");
      return;
    }
    el.href = url;
    el.removeAttribute("aria-disabled");
    el.target = "_blank";
    el.rel = "noopener noreferrer";
    if (!el.querySelector(".js-nova-aba")) {
      var nota = document.createElement("span");
      nota.className = "sr-only js-nova-aba";
      nota.textContent = " (abre em nova aba)";
      el.appendChild(nota);
    }
  }

  function aplicarWhatsAppGenerico() {
    var url = urlWhatsApp();
    document.querySelectorAll("[data-whatsapp]").forEach(function (el) {
      aplicarLink(el, url);
    });
  }

  function escapar(valor) {
    return String(valor == null ? "" : valor)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatarReais(centavos) {
    var n = (Number(centavos) || 0) / 100;
    return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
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

  function lotesValidos(lista) {
    var out = [];
    var vistos = {};
    var max = typeof BANDEJA !== "undefined" && BANDEJA ? BANDEJA.quantidadeMaxima : 30;
    var maxCento = typeof CENTO !== "undefined" && CENTO ? CENTO.quantidadeMaxima : 10;
    (lista || []).forEach(function (lote) {
      if (lote && lote.tipo === "cento") {
        var qc = Math.floor(Number(lote.quantidade) || 0);
        if (qc < 1) return;
        if (vistos.cento != null) {
          out[vistos.cento].quantidade = Math.min(out[vistos.cento].quantidade + qc, maxCento);
          return;
        }
        vistos.cento = out.length;
        out.push({ tipo: "cento", quantidade: Math.min(qc, maxCento) });
        return;
      }
      var v = typeof miniPizzaValidar === "function" ? miniPizzaValidar(lote) : null;
      if (!v || !v.ok) return;
      var chave = bandejaChave(v.formato, v.sabor);
      if (vistos[chave] != null) {
        out[vistos[chave]].quantidade = Math.min(out[vistos[chave]].quantidade + v.quantidade, max);
        return;
      }
      vistos[chave] = out.length;
      out.push({ formato: v.formato, sabor: v.sabor, quantidade: v.quantidade });
    });
    return out;
  }

  function lerPedido() {
    try {
      var bruto = localStorage.getItem(STORAGE);
      var dados = bruto ? JSON.parse(bruto) : null;
      if (!dados || typeof dados !== "object" || Array.isArray(dados)) return { lotes: [] };
      if (typeof dados.em !== "number") {
        try { localStorage.removeItem(STORAGE); } catch (e) {}
        return { lotes: [] };
      }
      if (Date.now() - dados.em > EXPIRA_MS) {
        try { localStorage.removeItem(STORAGE); } catch (e) {}
        return { lotes: [] };
      }
      // v2 era lote de 7/15 cm. v3 é bandeja (sabor + formato).
      if (dados.v !== 3 || !Array.isArray(dados.lotes)) {
        try { localStorage.removeItem(STORAGE); } catch (e) {}
        return { lotes: [] };
      }
      return { lotes: lotesValidos(dados.lotes) };
    } catch (e) {
      return { lotes: [] };
    }
  }

  function gravarPedido(pedido) {
    try {
      var lotes = lotesValidos(pedido && pedido.lotes);
      if (!lotes.length) {
        localStorage.removeItem(STORAGE);
        return;
      }
      localStorage.setItem(
        STORAGE,
        JSON.stringify({ v: 3, em: Date.now(), lotes: lotes })
      );
    } catch (e) {}
  }

    function totalUnidades(pedido) {
    return (pedido && pedido.lotes ? pedido.lotes : []).reduce(function (s, l) {
      return s + (Number(l.quantidade) || 0);
    }, 0);
  }

  function rotuloItens(pedido) {
    var bandejas = 0;
    var centos = 0;
    (pedido && pedido.lotes ? pedido.lotes : []).forEach(function (l) {
      var q = Number(l.quantidade) || 0;
      if (l.tipo === "cento") centos += q;
      else bandejas += q;
    });
    var partes = [];
    if (bandejas) partes.push(bandejas + (bandejas === 1 ? " bandeja" : " bandejas"));
    if (centos) partes.push(centos + (centos === 1 ? " cento" : " centos"));
    return partes.join(" e ");
  }

  function resumoPedido(pedido) {
    return typeof linhasDeLotes === "function" ? linhasDeLotes(pedido && pedido.lotes) : { linhas: [], subtotal: null, consultar: true };
  }

  function iniciarPedido() {
    var pedido = lerPedido();
    var bar = document.querySelector("[data-pedido-bar]");
    var rotulo = document.querySelector("[data-pedido-rotulo]");
    var subEl = document.querySelector("[data-pedido-subtotal]");

    function atualizarControles() {
      var resumo = resumoPedido(pedido);
      var n = totalUnidades(pedido);
      var lotesN = pedido.lotes ? pedido.lotes.length : 0;
      document.querySelectorAll("[data-pedido-badge]").forEach(function (el) {
        el.textContent = String(n);
      });
      var textoItens = rotuloItens(pedido);
      document.querySelectorAll("[data-header-pedido]").forEach(function (el) {
        el.hidden = n === 0;
        el.setAttribute("aria-label", textoItens ? "Pedido, " + textoItens : "Pedido");
      });
      if (rotulo) {
        rotulo.textContent = textoItens || "Nenhum item ainda";
      }
      if (subEl) {
        subEl.hidden = n === 0;
        if (!n) subEl.textContent = "";
        else subEl.textContent = "Subtotal " + formatarReais(resumo.subtotal);
      }
      document.querySelectorAll("[data-bandeja-qtd]").forEach(function (el) {
        var id = el.getAttribute("data-bandeja-qtd");
        var q = 0;
        var i;
        for (i = 0; i < pedido.lotes.length; i++) {
          if (bandejaChave(pedido.lotes[i].formato, pedido.lotes[i].sabor) === id) q = pedido.lotes[i].quantidade;
        }
        el.textContent = String(q);
        var card = el.closest && el.closest(".item");
        if (card) card.classList.toggle("is-escolhido", q > 0);
      });
      var qCento = 0;
      var ic;
      for (ic = 0; ic < pedido.lotes.length; ic++) {
        if (pedido.lotes[ic].tipo === "cento") qCento = pedido.lotes[ic].quantidade;
      }
      document.querySelectorAll("[data-cento-qtd]").forEach(function (el) {
        el.textContent = String(qCento);
        var cardC = el.closest && el.closest(".item");
        if (cardC) cardC.classList.toggle("is-escolhido", qCento > 0);
      });
      if (bar) {
        bar.classList.toggle("tem-itens", n > 0);
        bar.hidden = n === 0;
      }
      document.documentElement.classList.toggle("tem-pedido", n > 0);
      document.querySelectorAll(".cta-row [data-abre-checkout]").forEach(function (el) {
        el.hidden = n === 0;
      });
      var peca = document.querySelector("[data-peca]");
      if (peca) {
        peca.setAttribute("aria-label", n ? "Abrir o pedido" : "Peça pelo WhatsApp");
      }

      document.dispatchEvent(
        new CustomEvent("mf:pedido-atualizado", { detail: { pedido: pedido, n: n, lotes: lotesN, subtotal: resumo.subtotal, consultar: resumo.consultar } })
      );
    }

    // Só o badge reage (1 → 1.15 → 1, 200 ms; ver direcao.css). Reinicia a animação a cada "+".
    function animarCarrinho() {
      document.querySelectorAll("[data-carrinho]").forEach(function (el) {
        el.classList.remove("is-anima");
        void el.offsetWidth;
        el.classList.add("is-anima");
      });
    }

    function indiceLote(id) {
      var i;
      for (i = 0; i < pedido.lotes.length; i++) {
        if (id === "cento" && pedido.lotes[i].tipo === "cento") return i;
        if (pedido.lotes[i].tipo === "cento") continue;
        if (bandejaChave(pedido.lotes[i].formato, pedido.lotes[i].sabor) === id) return i;
      }
      return -1;
    }

    function mudar(id, delta) {
      if (id === "cento") {
        var maxC = typeof CENTO !== "undefined" && CENTO ? CENTO.quantidadeMaxima : 10;
        var ic = indiceLote("cento");
        if (ic < 0) {
          if (delta <= 0) return;
          pedido.lotes.push({ tipo: "cento", quantidade: 1 });
        } else {
          var prox = (Number(pedido.lotes[ic].quantidade) || 0) + delta;
          if (prox < 1) pedido.lotes.splice(ic, 1);
          else pedido.lotes[ic].quantidade = Math.min(prox, maxC);
        }
        gravarPedido(pedido);
        atualizarControles();
        if (delta > 0) animarCarrinho();
        return;
      }
      var i = indiceLote(id);
      var passo = typeof BANDEJA !== "undefined" && BANDEJA ? BANDEJA.passo : 1;
      var max = typeof BANDEJA !== "undefined" && BANDEJA ? BANDEJA.quantidadeMaxima : 30;
      if (i < 0) {
        if (delta <= 0) return;
        var partes = String(id).split(":");
        var formato = partes[0].replace(/^bandeja-/, "");
        var sabor = partes[1];
        adicionarLote({ formato: formato, sabor: sabor, quantidade: passo });
        return;
      }
      var atual = (Number(pedido.lotes[i].quantidade) || 0) + delta * passo;
      if (atual < passo) pedido.lotes.splice(i, 1);
      else pedido.lotes[i].quantidade = Math.min(atual, max);
      gravarPedido(pedido);
      atualizarControles();
      if (delta > 0) animarCarrinho();
    }

    function adicionarLote(lote) {
      var v = miniPizzaValidar(lote);
      if (!v.ok) return v;
      var id = bandejaChave(v.formato, v.sabor);
      var i = indiceLote(id);
      var max = typeof BANDEJA !== "undefined" && BANDEJA ? BANDEJA.quantidadeMaxima : 30;
      if (i >= 0) {
        pedido.lotes[i].quantidade = Math.min(pedido.lotes[i].quantidade + v.quantidade, max);
      } else {
        pedido.lotes.push({ formato: v.formato, sabor: v.sabor, quantidade: v.quantidade });
      }
      gravarPedido(pedido);
      atualizarControles();
      animarCarrinho();
      return { ok: true };
    }

    window.addEventListener("storage", function (ev) {
      if (ev.key !== STORAGE) return;
      pedido = lerPedido();
      atualizarControles();
    });

    function sincronizarPedido() {
      pedido = lerPedido();
      atualizarControles();
    }

    // bfcache / voltar do WhatsApp Web (wa.me, api.whatsapp, web.whatsapp)
    // e retorno à aba: relê o storage para não reexibir um carrinho já limpo.
    window.addEventListener("pageshow", sincronizarPedido);
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible") sincronizarPedido();
    });

    window.MF = window.MF || {};
    MF.lerPedido = function () {
      return { lotes: (pedido.lotes || []).map(function (l) {
        if (l.tipo === "cento") return { tipo: "cento", quantidade: l.quantidade };
        return { formato: l.formato, sabor: l.sabor, quantidade: l.quantidade };
      }) };
    };
    MF.alterarItem = function (id, delta) {
      mudar(id, delta);
    };
    MF.removerItem = function (id) {
      var i = indiceLote(id);
      if (i < 0) return;
      pedido.lotes.splice(i, 1);
      gravarPedido(pedido);
      atualizarControles();
    };
    MF.adicionarLote = adicionarLote;
    MF.limparPedido = function () {
      pedido = { lotes: [] };
      gravarPedido(pedido);
      atualizarControles();
    };
    MF.formatarReais = formatarReais;
    MF.precoRotulo = precoRotulo;
    MF.urlWhatsApp = urlWhatsApp;

    var peca = document.querySelector("[data-peca]");
    if (peca) {
      peca.addEventListener("click", function (ev) {
        if (!document.documentElement.classList.contains("tem-pedido")) return;
        ev.preventDefault();
        if (window.MF && typeof MF.abrirCheckout === "function") MF.abrirCheckout(peca);
      });
    }

    atualizarControles();
  }

  function iniciarMenu() {
    var toggle = document.querySelector(".nav-toggle");
    var nav = document.querySelector("#menu-site");
    if (!toggle || !nav) return;

    var desktop = window.matchMedia("(min-width: 860px)");
    var main = document.querySelector("main");
    var footer = document.querySelector(".site-footer");

    function setAberto(aberto, opcoes) {
      var travar = Boolean(aberto) && !desktop.matches;
      var estava = nav.classList.contains("is-open");
      nav.classList.toggle("is-open", travar);
      toggle.setAttribute("aria-expanded", travar ? "true" : "false");
      toggle.setAttribute("aria-label", travar ? "Fechar menu" : "Abrir menu");
      document.documentElement.classList.toggle("nav-open", travar);
      if (main) main.inert = travar;
      if (footer) footer.inert = travar;

      if (travar && !estava) {
        var primeiro = nav.querySelector("a");
        if (primeiro) primeiro.focus();
      }
      if (!travar && estava && !(opcoes && opcoes.manterFoco) && nav.contains(document.activeElement)) {
        toggle.focus();
      }
    }

    toggle.addEventListener("click", function () {
      setAberto(!nav.classList.contains("is-open"));
    });

    nav.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        setAberto(false, { manterFoco: true });
      });
    });

    document.addEventListener("keydown", function (evento) {
      if (evento.key === "Escape") setAberto(false);
    });

    document.addEventListener("click", function (evento) {
      if (!nav.classList.contains("is-open")) return;
      if (evento.target.closest(".site-header")) return;
      setAberto(false);
    });

    if (desktop.addEventListener) {
      desktop.addEventListener("change", function () {
        setAberto(false);
      });
    }

    var links = Array.prototype.slice.call(nav.querySelectorAll('a[href^="#"]'));
    var secoes = links
      .map(function (link) {
        return document.querySelector(link.getAttribute("href"));
      })
      .filter(Boolean);

    if ("IntersectionObserver" in window && secoes.length) {
      var atual = null;
      var observador = new IntersectionObserver(
        function (entradas) {
          var visivel = entradas.some(function (entrada) {
            return entrada.isIntersecting;
          });
          entradas.forEach(function (entrada) {
            if (!entrada.isIntersecting) return;
            atual = entrada.target.id;
          });
          links.forEach(function (link) {
            if (visivel && atual && link.getAttribute("href") === "#" + atual) {
              link.setAttribute("aria-current", "true");
            } else {
              link.removeAttribute("aria-current");
            }
          });
          if (!visivel) atual = null;
        },
        { rootMargin: "-40% 0px -45% 0px", threshold: 0 }
      );
      secoes.forEach(function (secao) {
        observador.observe(secao);
      });
    }
  }

  var reduzMovimento = window.matchMedia("(prefers-reduced-motion: reduce)");

  // exigente: o hero só baixa vídeo em conexão boa (4g ou sem informação).
  function podeVideo(exigente) {
    if (reduzMovimento.matches) return false;
    var c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (c) {
      if (c.saveData) return false;
      var tipo = String(c.effectiveType || "");
      if (tipo === "slow-2g" || tipo === "2g") return false;
      if (exigente && tipo && tipo !== "4g") return false;
    }
    return true;
  }

  function tocar(video) {
    var p = video.play();
    if (p && p.catch) p.catch(function () {});
  }

  /*
    Botão de pausar/reproduzir (WCAG 2.2.2). Fica escondido até o
    vídeo tocar de verdade; é absoluto, então aparecer não mexe no layout.
  */
  function ligarControle(video, botao) {
    if (!botao) return;
    function marcar() {
      var tocando = !video.paused;
      botao.setAttribute("aria-label", tocando ? "Pausar vídeo" : "Reproduzir vídeo");
      botao.setAttribute("data-estado", tocando ? "tocando" : "pausado");
    }
    video.addEventListener("playing", function () {
      botao.hidden = false;
      marcar();
    });
    video.addEventListener("pause", marcar);
    botao.addEventListener("click", function () {
      if (video.paused) tocar(video);
      else video.pause();
      marcar();
    });
  }

  /*
    O vídeo entra por cima da foto só no evento "playing" (classe
    .is-tocando, crossfade de 400 ms em direcao.css). Se o vídeo não
    carregar, a foto continua e o botão não aparece.
  */
  function ligarVideo(video, src, botao, exigente) {
    if (!video || !src || video.getAttribute("src")) return;
    if (!podeVideo(exigente)) return;
    video.addEventListener("playing", function () {
      video.classList.add("is-tocando");
    }, { once: true });
    ligarControle(video, botao);
    video.src = src;
    tocar(video);
  }

  function aoAparecer(alvo, fn) {
    if (!alvo) return;
    if (!("IntersectionObserver" in window)) {
      fn();
      return;
    }
    var obs = new IntersectionObserver(function (entradas) {
      if (!entradas.some(function (e) { return e.isIntersecting; })) return;
      obs.disconnect();
      fn();
    }, { rootMargin: "200px 0px" });
    obs.observe(alvo);
  }

  function iniciarVideos() {
    var hero = document.querySelector(".hero");
    var heroVideo = document.querySelector(".hero__video");
    // Celular: o hero fica só com a foto (LCP). Desktop: o vídeo entra depois do load.
    if (heroVideo && !window.matchMedia("(max-width: 719px)").matches) {
      var ligarHero = function () {
        ligarVideo(heroVideo, "assets/video/hero-queijo.mp4", hero && hero.querySelector("[data-video-toggle]"), true);
      };
      if (document.readyState === "complete") ligarHero();
      else window.addEventListener("load", function () { (window.requestIdleCallback || setTimeout)(ligarHero); });
    }

    var assinatura = document.querySelector(".assinatura");
    var forno = document.querySelector(".assinatura__video");
    if (forno && podeVideo()) {
      aoAparecer(assinatura, function () {
        ligarVideo(forno, "assets/video/forno-abre.mp4", assinatura.querySelector("[data-video-toggle]"));
      });
    }

    var clip = document.querySelector(".historia-clip__video");
    if (clip && clip.getAttribute("data-src") && podeVideo()) {
      var frame = clip.closest(".historia-clip__frame");
      aoAparecer(clip, function () {
        ligarVideo(clip, clip.getAttribute("data-src"), frame && frame.querySelector("[data-video-toggle]"));
      });
    }

    // Se a pessoa ativar "reduzir movimento" com a página aberta, os vídeos param
    // (o CSS também os esconde nesse caso).
    var aoMudar = function () {
      if (!reduzMovimento.matches) return;
      document.querySelectorAll("video").forEach(function (v) {
        if (!v.paused) v.pause();
      });
    };
    if (reduzMovimento.addEventListener) reduzMovimento.addEventListener("change", aoMudar);
    else if (reduzMovimento.addListener) reduzMovimento.addListener(aoMudar);
  }

  function marcarAno() {
    document.querySelectorAll("[data-ano]").forEach(function (el) {
      el.textContent = String(new Date().getFullYear());
    });
  }


  /*
    Aplica FOTOS_FORMATO. O HTML já nasce com prato = assada
    e isopor = pré-assada. Se o objeto mudar, os src acompanham.
  */
  function aplicarFotosFormato() {
    var map = typeof FOTOS_FORMATO !== "undefined" ? FOTOS_FORMATO : null;
    if (!map) return;
    document.querySelectorAll("[data-foto-formato]").forEach(function (pic) {
      var formato = pic.getAttribute("data-foto-formato");
      var recipiente = map[formato];
      if (!recipiente) return;
      var trocar = function (url) {
        return String(url || "").replace(/\/(isopor|prato)-/g, "/" + recipiente + "-");
      };
      pic.querySelectorAll("source").forEach(function (source) {
        var set = source.getAttribute("srcset");
        if (set) source.setAttribute("srcset", trocar(set));
      });
      var img = pic.querySelector("img");
      if (img) {
        img.src = trocar(img.getAttribute("src"));
      }
    });
  }

  function iniciarBandejas() {
    document.addEventListener("click", function (ev) {
      var maisCento = ev.target.closest && ev.target.closest("[data-cento-mais]");
      var menosCento = ev.target.closest && ev.target.closest("[data-cento-menos]");
      if (maisCento || menosCento) {
        if (window.MF && typeof MF.alterarItem === "function") MF.alterarItem("cento", maisCento ? 1 : -1);
        return;
      }
      var mais = ev.target.closest && ev.target.closest("[data-bandeja-mais]");
      var menos = ev.target.closest && ev.target.closest("[data-bandeja-menos]");
      var id = mais ? mais.getAttribute("data-bandeja-mais") : menos ? menos.getAttribute("data-bandeja-menos") : "";
      if (!id || !window.MF || typeof MF.alterarItem !== "function") return;
      MF.alterarItem(id, mais ? 1 : -1);
    });
  }

  aplicarFotosFormato();
  aplicarWhatsAppGenerico();
  iniciarPedido();
  iniciarBandejas();
  iniciarMenu();
  iniciarVideos();
  marcarAno();
})();
