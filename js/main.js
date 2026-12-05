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
    (lista || []).forEach(function (lote) {
      var v = typeof miniPizzaValidar === "function" ? miniPizzaValidar(lote) : null;
      if (!v || !v.ok) return;
      var chave = miniPizzaChave(v.tamanho, v.sabores);
      if (vistos[chave] != null) {
        out[vistos[chave]].quantidade += v.quantidade;
        var max = typeof MINI_PIZZA !== "undefined" && MINI_PIZZA ? MINI_PIZZA.quantidadeMaxima : 500;
        if (out[vistos[chave]].quantidade > max) out[vistos[chave]].quantidade = max;
        return;
      }
      vistos[chave] = out.length;
      out.push({ tamanho: v.tamanho, sabores: v.sabores.slice(), quantidade: v.quantidade });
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
      // Formato antigo (mapa de salgados/pizzas): não reabre no cardápio novo.
      if (dados.v !== 2 || !Array.isArray(dados.lotes)) {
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
        JSON.stringify({ v: 2, em: Date.now(), lotes: lotes })
      );
    } catch (e) {}
  }

  function totalUnidades(pedido) {
    return (pedido && pedido.lotes ? pedido.lotes : []).reduce(function (s, l) {
      return s + (Number(l.quantidade) || 0);
    }, 0);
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
      document.querySelectorAll("[data-header-pedido]").forEach(function (el) {
        el.hidden = n === 0;
        el.setAttribute("aria-label", n ? ("Pedido, " + n + (n === 1 ? " unidade" : " unidades")) : "Pedido");
      });
      if (rotulo) {
        rotulo.textContent = n
          ? n + (n === 1 ? " unidade escolhida" : " unidades escolhidas")
          : "Nenhum item ainda";
      }
      if (subEl) {
        subEl.hidden = n === 0;
        if (!n) subEl.textContent = "";
        else if (resumo.consultar) subEl.textContent = precoRotulo(null);
        else subEl.textContent = "Subtotal " + formatarReais(resumo.subtotal);
      }
      if (bar) {
        bar.classList.toggle("tem-itens", n > 0);
        bar.hidden = n === 0;
      }
      document.documentElement.classList.toggle("tem-pedido", n > 0);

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
        if (miniPizzaChave(pedido.lotes[i].tamanho, pedido.lotes[i].sabores) === id) return i;
      }
      return -1;
    }

    function mudar(id, delta) {
      var i = indiceLote(id);
      if (i < 0) return;
      var passo = typeof MINI_PIZZA !== "undefined" && MINI_PIZZA ? MINI_PIZZA.passo : 50;
      var max = typeof MINI_PIZZA !== "undefined" && MINI_PIZZA ? MINI_PIZZA.quantidadeMaxima : 500;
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
      var id = miniPizzaChave(v.tamanho, v.sabores);
      var i = indiceLote(id);
      var max = typeof MINI_PIZZA !== "undefined" && MINI_PIZZA ? MINI_PIZZA.quantidadeMaxima : 500;
      if (i >= 0) {
        pedido.lotes[i].quantidade = Math.min(pedido.lotes[i].quantidade + v.quantidade, max);
      } else {
        pedido.lotes.push({ tamanho: v.tamanho, sabores: v.sabores.slice(), quantidade: v.quantidade });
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
        return { tamanho: l.tamanho, sabores: l.sabores.slice(), quantidade: l.quantidade };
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


  function iniciarLote() {
    var form = document.querySelector("[data-lote]");
    if (!form || typeof MINI_PIZZA === "undefined" || !MINI_PIZZA) return;
    var passo = MINI_PIZZA.passo || 50;
    var min = MINI_PIZZA.pedidoMinimo || 50;
    var max = MINI_PIZZA.quantidadeMaxima || 500;
    var estado = { tamanho: "", quantidade: min };
    var qEl = form.querySelector("[data-lote-qtd]");
    var erroEl = form.querySelector("[data-lote-erro]");
    var passoEl = form.querySelector("[data-lote-passo]");

    function setErro(msg) {
      if (!erroEl) return;
      erroEl.hidden = !msg;
      erroEl.textContent = msg || "";
    }

    function saboresEscolhidos() {
      return Array.prototype.map.call(form.querySelectorAll('input[name="sabor"]:checked'), function (el) {
        return el.value;
      });
    }

    function pintar() {
      document.querySelectorAll("[data-tamanho]").forEach(function (card) {
        card.classList.toggle("is-ativo", card.getAttribute("data-tamanho") === estado.tamanho);
      });
      if (qEl) qEl.textContent = String(estado.quantidade);
      document.querySelectorAll("[data-lote-figura]").forEach(function (fig) {
        fig.hidden = fig.getAttribute("data-lote-figura") !== estado.tamanho;
      });
      if (passoEl && estado.tamanho) {
        var t = miniPizzaTamanho(estado.tamanho);
        passoEl.textContent = "Lote de mini pizza " + (t ? t.nome : estado.tamanho) + ": sabores e quantidade";
      }
    }

    function abrir(tamanho) {
      if (!miniPizzaTamanho(tamanho)) return;
      estado.tamanho = tamanho;
      if (estado.quantidade < min) estado.quantidade = min;
      form.hidden = false;
      setErro("");
      pintar();
      try {
        form.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      } catch (e) {}
      var primeiro = form.querySelector('input[name="sabor"]');
      if (primeiro) primeiro.focus();
    }

    document.querySelectorAll("[data-abrir-lote]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        abrir(btn.getAttribute("data-abrir-lote"));
      });
    });

    var menos = form.querySelector("[data-lote-menos]");
    var mais = form.querySelector("[data-lote-mais]");
    if (menos) menos.addEventListener("click", function () {
      estado.quantidade = Math.max(min, estado.quantidade - passo);
      pintar();
    });
    if (mais) mais.addEventListener("click", function () {
      estado.quantidade = Math.min(max, estado.quantidade + passo);
      pintar();
    });

    var add = form.querySelector("[data-lote-adicionar]");
    if (add) add.addEventListener("click", function () {
      var v = miniPizzaValidar({ tamanho: estado.tamanho, sabores: saboresEscolhidos(), quantidade: estado.quantidade });
      if (!v.ok) {
        setErro(v.erro);
        return;
      }
      if (!window.MF || typeof MF.adicionarLote !== "function") {
        setErro("Não foi possível adicionar. Recarregue a página e tente de novo.");
        return;
      }
      var ok = MF.adicionarLote(v);
      if (!ok || !ok.ok) {
        setErro((ok && ok.erro) || "Não foi possível adicionar este lote.");
        return;
      }
      setErro("");
    });

    form.addEventListener("change", function (ev) {
      if (ev.target && ev.target.name === "sabor") setErro("");
    });

    document.querySelectorAll("[data-preco-tamanho]").forEach(function (el) {
      var id = el.getAttribute("data-preco-tamanho");
      var visivel = el.querySelector(".sr-only");
      var texto = precoRotulo(precoDoTamanho(id));
      el.innerHTML = (visivel ? '<span class="sr-only">Preço: </span>' : "") + texto;
    });
  }

  aplicarWhatsAppGenerico();
  iniciarPedido();
  iniciarLote();
  iniciarMenu();
  iniciarVideos();
  marcarAno();
})();
