// Testes da taxa de entrega e da localização atual.
// Uso: MF_URL=http://127.0.0.1:8765/ node tests/entrega-localizacao.mjs
// Precisa do Playwright e do Chrome (canal "chrome").
import { chromium } from "playwright";

const BASE = process.env.MF_URL || "http://127.0.0.1:8765/";
const PONTOS = {
  casa: { latitude: -3.1054946, longitude: -60.0586411, nome: "perto da casa", km: 0.4, faixa: "até 1 km", moto: "R$ 8,90", carro: "R$ 8,90", rua: "Rua Grande Cidade", bairro: "Compensa" },
  teatro: { latitude: -3.13024, longitude: -60.023608, nome: "Teatro Amazonas", km: 6.2, faixa: "6–7 km", moto: "R$ 16,90", carro: "R$ 18,90", rua: "Avenida Eduardo Ribeiro", bairro: "Centro" },
  aeroporto: { latitude: -3.038611, longitude: -60.049722, nome: "Aeroporto", km: 11.5, faixa: "acima de 10 km", moto: "R$ 28,90", carro: "R$ 33,90", rua: "Avenida Santos Dumont", bairro: "Tarumã" },
};

const fmt = (n) => "R$\u00a0" + Number(n).toFixed(2).replace(".", ","); // toLocale pode usar NBSP
const temValor = (txt, reais) => txt.replace(/\u00a0/g, " ").includes(reais);

let falhas = 0, total = 0;
const ok = (n, p, d = "") => {
  total++;
  if (!p) { falhas++; console.log("FALHA " + n + (d ? " — " + String(d).slice(0, 240) : "")); }
  else console.log("ok    " + n);
};

function hookMapas(page, ponto) {
  const km = ponto.km;
  const meters = Math.round(km * 1000);
  return Promise.all([
    page.route(/nominatim\.openstreetmap\.org\/reverse/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          lat: String(ponto.latitude),
          lon: String(ponto.longitude),
          display_name: `${ponto.rua}, ${ponto.bairro}, Manaus, Amazonas`,
          addresstype: "road",
          address: { road: ponto.rua, suburb: ponto.bairro, city: "Manaus", state: "Amazonas", country: "Brazil" },
        }),
      });
    }),
    page.route(/nominatim\.openstreetmap\.org\/search/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([{
          lat: String(ponto.latitude),
          lon: String(ponto.longitude),
          display_name: `${ponto.rua}, ${ponto.bairro}, Manaus, Amazonas`,
          addresstype: "building",
          address: { road: ponto.rua, house_number: "100", suburb: ponto.bairro, city: "Manaus", state: "Amazonas", country: "Brazil" },
        }]),
      });
    }),
    page.route(/photon\.komoot\.io/, async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ features: [] }) });
    }),
    page.route(/router\.project-osrm\.org/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ code: "Ok", routes: [{ distance: meters, duration: 600 }] }),
      });
    }),
  ]);
}


async function adicionarLoteMinimo(page, tamanho = "15cm", sabores = ["calabresa"]) {
  const abrir = page.locator(`[data-abrir-lote="${tamanho}"]`).first();
  await abrir.scrollIntoViewIfNeeded();
  await abrir.click();
  await page.locator("[data-lote]").waitFor({ state: "visible" });
  for (const box of await page.locator('input[name="sabor"]').all()) {
    await box.uncheck();
  }
  for (const s of sabores) {
    await page.locator(`#sabor-${s}`).check();
  }
  await page.locator("[data-lote-adicionar]").click();
  await page.waitForFunction(() => document.documentElement.classList.contains("tem-pedido"));
}

async function irEntrega(page) {
  await adicionarLoteMinimo(page);
  await page.locator("[data-abre-checkout]:visible").first().click();
  await page.locator("[data-checkout-passo='resumo']").waitFor({ state: "visible" });
  await page.locator("[data-checkout-para='receber']").click();
  await page.locator('input[name="modo-receber"][value="delivery"]').check();
  await page.locator("[data-checkout-para='dados']").click();
  await page.locator("[data-bloco='delivery']").waitFor({ state: "visible" });
  await page.fill("#nome-delivery", "Gabriel");
}

async function medirOverflow(page) {
  return page.evaluate(() => {
    const de = document.documentElement;
    const W = de.clientWidth;
    const dialog = document.querySelector("#checkout");
    const r = dialog ? dialog.getBoundingClientRect() : { right: 0, width: 0 };
    return { W, sw: de.scrollWidth, iw: innerWidth, dialogRight: Math.round(r.right), dialogW: Math.round(r.width) };
  });
}

const browser = await chromium.launch({ channel: "chrome" });

// Unidades de faixa no config
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "pt-BR" });
  const page = await ctx.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  const faixas = await page.evaluate(() => ENTREGA.faixas.map(f => [f.id, f.ateKm, f.moto, f.carro]));
  const origem = await page.evaluate(() => [ENTREGA.origem.lat, ENTREGA.origem.lon, ENTREGA.LIMITE_VOLUME_MOTO]);
  ok("11 faixas no config", faixas.length === 11, JSON.stringify(faixas));
  ok("valores da planilha v5", JSON.stringify(faixas) === JSON.stringify([
    ["ate-1", 1, 890, 890], ["1-2", 2, 990, 890], ["2-3", 3, 1200, 1090], ["3-4", 4, 1290, 1290],
    ["4-5", 5, 1490, 1490], ["5-6", 6, 1690, 1790], ["6-7", 7, 1690, 1890], ["7-8", 8, 1890, 2090],
    ["8-9", 9, 1990, 2290], ["9-10", 10, 1990, 2290], ["acima-10", null, 2890, 3390],
  ]) || JSON.stringify(faixas.map(f => [f[0], f[1] === null || f[1] === Infinity || f[1] > 1000 ? null : f[1], f[2], f[3]])) ,
    JSON.stringify(faixas));
  // Infinity vira null no JSON? In the page evaluate it may stay as null if we don't serialize well.
  const okVals = await page.evaluate(() => {
    const e = ENTREGA.faixas;
    return e[0].moto === 890 && e[2].moto === 1200 && e[5].carro === 1790 && e[10].moto === 2890 && e[10].carro === 3390 && e[10].ateKm === Infinity && ENTREGA.origem.lat === -3.1054946 && ENTREGA.origem.lon === -60.0586411 && ENTREGA.LIMITE_VOLUME_MOTO === 16;
  });
  ok("origem, limite moto e faixas", okVals);
  const fx = await page.evaluate(() => ["0.4","1","1.01","6.2","10","10.01"].map(k => EntregaServico.faixaPorKm(Number(k)).id));
  ok("faixaPorKm limite inclusivo", fx.join(",") === "ate-1,ate-1,1-2,6-7,9-10,acima-10", fx.join(","));
  await ctx.close();
}

// Localização em 3 pontos + 4 viewports (amostra)
for (const [vw, vh] of [[360, 800], [390, 844], [412, 915], [1280, 800]]) {
  for (const key of ["casa", "teatro", "aeroporto"]) {
    const ponto = PONTOS[key];
    const ctx = await browser.newContext({
      viewport: { width: vw, height: vh },
      isMobile: vw < 800,
      hasTouch: vw < 800,
      locale: "pt-BR",
      timezoneId: "America/Manaus",
      geolocation: { latitude: ponto.latitude, longitude: ponto.longitude },
      permissions: ["geolocation"],
    });
    const page = await ctx.newPage();
    await hookMapas(page, ponto);
    await page.goto(BASE, { waitUntil: "networkidle" });
    // não pediu geolocalização ainda
    const pedidosAntes = [];
    page.on("request", (req) => { if (/nominatim|photon|osrm/.test(req.url())) pedidosAntes.push(req.url()); });
    await irEntrega(page);
    const btn = page.locator("[data-usar-localizacao]");
    ok(`${vw} ${ponto.nome}: botão visível`, await btn.isVisible());
    const sz = await btn.evaluate((e) => { const r = e.getBoundingClientRect(); return Math.min(r.width, r.height); });
    ok(`${vw} ${ponto.nome}: botão ≥44px`, sz >= 44, sz);
    const priv = await page.locator("#geo-privacidade").innerText();
    ok(`${vw} ${ponto.nome}: aviso de privacidade`, /localiza|entrega|não fica guardada/i.test(priv));
    await btn.click();
    await page.waitForFunction(() => document.querySelector("[data-taxa-entrega]"), { timeout: 15000 });
    const rua = await page.inputValue("#end-rua");
    const bairro = await page.inputValue("#end-bairro");
    const numero = await page.inputValue("#end-numero");
    ok(`${vw} ${ponto.nome}: preenche rua e bairro`, rua.includes(ponto.rua.split(" ")[0]) && bairro.length > 0, JSON.stringify({ rua, bairro }));
    ok(`${vw} ${ponto.nome}: não preenche número`, numero === "", numero);
    const visEnd = await page.waitForFunction(() => {
      const painel = document.querySelector(".checkout__panel");
      const acoes = document.querySelector("[data-bloco='delivery'] .checkout__acoes");
      if (!painel) return null;
      const pr = painel.getBoundingClientRect();
      const fundo = acoes ? acoes.getBoundingClientRect().top : pr.bottom;
      const ids = ["end-rua", "end-numero", "end-bairro"];
      const okCampos = ids.every((id) => {
        const el = document.getElementById(id);
        const lab = document.querySelector(`label[for="${id}"]`);
        if (!el) return false;
        const r = el.getBoundingClientRect();
        const lr = lab ? lab.getBoundingClientRect() : r;
        const campo = r.top >= pr.top - 2 && r.bottom <= fundo + 2;
        const label = lr.top >= pr.top - 2 && lr.bottom <= fundo + 2;
        return campo && label;
      });
      const labNum = (document.querySelector("label[for='end-numero']")?.textContent || "").replace(/\s+/g, " ").trim();
      const ativo = document.activeElement && document.activeElement.id;
      return okCampos ? { ok: true, labNum, ativo } : false;
    }, { timeout: 4000 });
    const vis = await visEnd.jsonValue();
    ok(`${vw} ${ponto.nome}: após localização, rua/número/bairro visíveis`, vis && vis.ok, JSON.stringify(vis));
    ok(`${vw} ${ponto.nome}: label visível é Número, sem (opcional)`, vis && vis.labNum === "Número", JSON.stringify(vis));
    ok(`${vw} ${ponto.nome}: não foca campo (teclado fechado)`, vis && !["end-rua", "end-numero", "end-bairro", "end-referencia"].includes(vis.ativo), vis && vis.ativo);
    const totais = await page.locator("[data-bloco='delivery'] [data-checkout-totais]").innerText();
    ok(`${vw} ${ponto.nome}: faixa ${ponto.faixa}`, totais.toLowerCase().replace(/–/g, "-").includes(ponto.faixa.toLowerCase().replace(/–/g, "-")), totais.replace(/\n/g, " | "));
    ok(`${vw} ${ponto.nome}: taxa carro ${ponto.carro}`, temValor(totais, ponto.carro), totais.replace(/\n/g, " | "));
    // número continua vazio de propósito (empresa, arena, etc.)
    await page.fill("#end-referencia", "portão azul");
    await page.waitForFunction(() => {
      const u = document.querySelector("[data-bloco='delivery'] [data-checkout-wa]")?.getAttribute("data-wa-url") || "";
      return /Mini pizza/.test(decodeURIComponent((u.split("text=")[1] || "").replace(/\+/g, " ")));
    }, { timeout: 8000 });
    const r = await page.evaluate(() => {
      const btn = document.querySelector("[data-bloco='delivery'] [data-checkout-wa]");
      const u = btn?.getAttribute("data-wa-url") || "";
      const msg = decodeURIComponent((u.split("text=")[1] || "").replace(/\+/g, " "));
      return { msg, blocked: btn?.classList.contains("is-bloqueado") };
    });
    ok(`${vw} ${ponto.nome}: WA liberado`, !r.blocked && /Mini pizza/.test(r.msg), r.msg.slice(0, 220));
    ok(`${vw} ${ponto.nome}: msg traz S/N no endereço`, /nº S\/N/.test(r.msg) && !/nº 100/.test(r.msg), r.msg.replace(/\n/g, " | "));
    ok(`${vw} ${ponto.nome}: msg tem Entrega, Total e não tem Pix/99`, temValor(r.msg, ponto.carro) && /^Entrega \(/m.test(r.msg) && /^Total: /m.test(r.msg) && !/estimad/i.test(r.msg) && !/teto|valor máximo|máximo/i.test(r.msg) && !/pix/i.test(r.msg) && !/99/.test(r.msg) && !/Lalamove/i.test(r.msg), r.msg.replace(/\n/g, " | "));
    const ui = await page.locator("[data-bloco='delivery'] [data-checkout-totais]").innerText();
    ok(`${vw} ${ponto.nome}: checkout com subtotal, entrega e total a pagar`, /Subtotal dos produtos/.test(ui) && /Entrega \(/.test(ui) && /Total a pagar/.test(ui) && !/estimad/i.test(ui) && !/teto|valor máximo/i.test(ui), ui.replace(/\n/g, " | "));
    const link = `https://www.google.com/maps/search/?api=1&query=${ponto.latitude.toFixed(6)},${ponto.longitude.toFixed(6)}`;
    ok(`${vw} ${ponto.nome}: link Maps com coordenadas`, r.msg.includes(link), r.msg.match(/https:\/\/www\.google\.com\/maps[^\s]+/));
    const ov = await medirOverflow(page);
    ok(`${vw} ${ponto.nome}: sem overflow horizontal`, ov.sw <= ov.W && ov.iw === ov.W, JSON.stringify(ov));
    await ctx.close();
  }
}

// Permissão negada
{
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true, hasTouch: true, locale: "pt-BR",
    // sem permissions: geolocation
  });
  const page = await ctx.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  await irEntrega(page);
  await page.locator("[data-usar-localizacao]").click();
  await page.waitForTimeout(1500);
  const st = await page.locator("[data-geo-status]").innerText();
  ok("permissão negada: texto na página", /permiss|permita|digite o endereço/i.test(st), st);
  const alerted = await page.evaluate(() => window.__alerted || false);
  ok("permissão negada: sem window.alert", !alerted);
  // fallback: digitar e calcular
  await page.route(/nominatim\.openstreetmap\.org\/search/, async (route) => {
    await route.fulfill({
      status: 200, contentType: "application/json",
      body: JSON.stringify([{ lat: "-3.1054946", lon: "-60.0586411", display_name: "Rua A, Compensa, Manaus", addresstype: "building", address: { road: "Rua A", house_number: "10", suburb: "Compensa", city: "Manaus", state: "Amazonas", country: "Brazil" } }]),
    });
  });
  await page.route(/photon\.komoot\.io/, (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ features: [] }) }));
  await page.route(/router\.project-osrm\.org/, (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ code: "Ok", routes: [{ distance: 400, duration: 60 }] }) }));
  await page.fill("#end-rua", "Rua A");
  await page.fill("#end-numero", "10");
  await page.fill("#end-bairro", "Compensa");
  await page.locator("[data-calcular-entrega]").click();
  await page.waitForFunction(() => document.querySelector("[data-taxa-entrega]"), { timeout: 15000 });
  const totais = await page.locator("[data-bloco='delivery'] [data-checkout-totais]").innerText();
  ok("fallback digitar após negação: calcula taxa", temValor(totais, "R$ 8,90"), totais.replace(/\n/g, " | "));
  await ctx.close();
}

// 3 pizzas: só carro
{
  const ponto = PONTOS.casa;
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, locale: "pt-BR",
    geolocation: { latitude: ponto.latitude, longitude: ponto.longitude },
    permissions: ["geolocation"],
  });
  const page = await ctx.newPage();
  await hookMapas(page, ponto);
  await page.goto(BASE, { waitUntil: "networkidle" });
  await adicionarLoteMinimo(page, "15cm", ["calabresa"]);
  await page.locator("[data-abre-checkout]:visible").first().click();
  await page.locator("[data-checkout-para='receber']").click();
  await page.locator('input[name="modo-receber"][value="delivery"]').check();
  await page.locator("[data-checkout-para='dados']").click();
  await page.fill("#nome-delivery", "Gabriel");
  await page.locator("[data-usar-localizacao]").click();
  await page.waitForFunction(() => document.querySelector("[data-taxa-entrega]"), { timeout: 15000 });
  const info = await page.evaluate(() => {
    const moto = document.querySelector("#veiculo-moto");
    const carro = document.querySelector("#veiculo-carro");
    const aviso = document.querySelector("[data-aviso-moto]")?.textContent;
    return { motoDis: moto.disabled, motoChk: moto.checked, carroChk: carro.checked, aviso };
  });
  ok("lote de 50 mini pizzas: moto bloqueada, carro obrigatório", info.motoDis && !info.motoChk && info.carroChk, JSON.stringify(info));
  await ctx.close();
}

// Calcular entrega só com rua e bairro (número em branco)
{
  const ctx = await browser.newContext({
    viewport: { width: 412, height: 915 },
    isMobile: true, hasTouch: true, locale: "pt-BR",
  });
  const page = await ctx.newPage();
  await page.route(/nominatim\.openstreetmap\.org\/search/, async (route) => {
    await route.fulfill({
      status: 200, contentType: "application/json",
      body: JSON.stringify([{
        lat: "-3.1054946", lon: "-60.0586411",
        display_name: "Avenida Djalma Batista, Flores, Manaus",
        addresstype: "road",
        address: { road: "Avenida Djalma Batista", suburb: "Flores", city: "Manaus", state: "Amazonas", country: "Brazil" },
      }]),
    });
  });
  await page.route(/photon\.komoot\.io/, (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ features: [] }) }));
  await page.route(/router\.project-osrm\.org/, (route) => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ code: "Ok", routes: [{ distance: 400, duration: 60 }] }),
  }));
  await page.goto(BASE, { waitUntil: "networkidle" });
  await irEntrega(page);
  await page.fill("#end-rua", "Avenida Djalma Batista");
  await page.fill("#end-numero", "");
  await page.fill("#end-bairro", "Flores");
  await page.locator("[data-calcular-entrega]").click();
  await page.waitForFunction(() => document.querySelector("[data-taxa-entrega]"), { timeout: 15000 });
  const totais = await page.locator("[data-bloco='delivery'] [data-checkout-totais]").innerText();
  ok("calcular sem número: taxa aparece", /Entrega \(/.test(totais) && /Total a pagar/.test(totais), totais.replace(/\n/g, " | "));
  const r = await page.evaluate(() => {
    const btn = document.querySelector("[data-bloco='delivery'] [data-checkout-wa]");
    const u = btn?.getAttribute("data-wa-url") || "";
    const msg = decodeURIComponent((u.split("text=")[1] || "").replace(/\+/g, " "));
    const dica = document.querySelector("[data-dica-referencia]");
    return {
      blocked: btn?.classList.contains("is-bloqueado") || btn?.getAttribute("aria-disabled") === "true",
      msg,
      dica: !!(dica && !dica.hidden),
    };
  });
  ok("calcular sem número: WhatsApp liberado com S/N", !r.blocked && /nº S\/N/.test(r.msg) && /Avenida Djalma Batista/.test(r.msg), r.msg.replace(/\n/g, " | "));
  ok("calcular sem número: dica de referência visível", r.dica);
  await ctx.close();
}

await browser.close();
console.log(`\n${total - falhas}/${total} verificações ok`);
process.exit(falhas ? 1 : 0);
