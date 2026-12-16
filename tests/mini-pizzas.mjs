// Cardápio de bandejas: 4 sabores × assada/pré-assada, R$ 6,00 por bandeja.
// Uso: MF_URL=http://127.0.0.1:8765/ node tests/mini-pizzas.mjs
import { chromium } from "playwright";

const BASE = process.env.MF_URL || "http://127.0.0.1:8765/";
let falhas = 0, total = 0;
const ok = (n, p, d = "") => {
  total++;
  if (!p) { falhas++; console.log("FALHA " + n + (d ? " — " + String(d).slice(0, 280) : "")); }
  else console.log("ok    " + n);
};

async function mais(page, formato, sabor, vezes = 1) {
  const btn = page.locator(`[data-bandeja-mais="bandeja-${formato}:${sabor}"]`);
  await btn.scrollIntoViewIfNeeded();
  for (let i = 0; i < vezes; i++) await btn.click();
}

const browser = await chromium.launch({ channel: "chrome" });

{
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, locale: "pt-BR" });
  const page = await ctx.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });

  const txt = await page.locator("[data-mini-pizzas]").innerText();
  ok("regras: bandeja de 5, R$ 6,00, sem tamanho em cm", /5 mini pizzas/.test(txt) && /R\$\s*6,00/.test(txt) && !/7 cm/.test(txt) && !/15 cm/.test(txt) && !/50 unidades/.test(txt));
  ok("quatro sabores e dois formatos", /Calabresa/.test(txt) && /Mussarela/.test(txt) && /Presunto/.test(txt) && /Mista/.test(txt) && /Assada/.test(txt) && /Pré-assada/.test(txt));
  ok("aquecer no forno ou micro-ondas, passando para um prato", /forno ou no micro-ondas/.test(txt) && /passe para um prato/.test(txt) && !/air fryer/i.test(txt) && !/isopor/i.test(txt));
  ok("sem cardápio antigo", await page.locator("#cardapio").getByText("Coxinha", { exact: false }).count() === 0 && await page.locator("#cardapio").getByText("7 cm").count() === 0);
  ok("preço só por bandeja", (await page.locator(".price__unidade").first().innerText()).toLowerCase().includes("bandeja"));

  await mais(page, "assada", "calabresa");
  ok("uma bandeja entra no pedido", await page.evaluate(() => document.documentElement.classList.contains("tem-pedido")));
  const bar = await page.locator("[data-pedido-rotulo]").innerText();
  ok("barra: 1 bandeja", /1 bandeja/.test(bar), bar);
  const sub = await page.locator("[data-pedido-subtotal]").innerText();
  ok("barra: R$ 6,00", /6,00/.test(sub) && !/consultar/i.test(sub), sub);

  await mais(page, "pre-assada", "mista");
  const bar2 = await page.locator("[data-pedido-rotulo]").innerText();
  ok("duas bandejas", /2 bandejas/.test(bar2), bar2);

  await page.locator("[data-abre-checkout]:visible").first().click();
  const resumo = await page.locator("[data-checkout-itens]").innerText();
  ok("checkout lista calabresa assada e mista pré-assada", /Calabresa assada/.test(resumo) && /Mista pré-assada/.test(resumo), resumo.replace(/\n/g, " | "));
  ok("checkout não mostra preço por unidade", !/\/\s*un/.test(resumo) && !/cada pizza/i.test(resumo));
  await page.locator("[data-checkout-para='receber']").click();
  await page.locator('input[name="modo-receber"][value="retirada"]').check();
  await page.locator("[data-checkout-para='dados']").click();
  await page.fill("#nome-retirada", "Gabriel");
  const totais = await page.locator("[data-bloco='retirada'] [data-checkout-totais]").innerText();
  ok("retirada: total R$ 12,00", /12,00/.test(totais) && /Total/.test(totais) && !/Taxa de entrega/.test(totais), totais.replace(/\n/g, " | "));
  const wa = page.locator("[data-bloco='retirada'] [data-checkout-wa]");
  ok("WhatsApp libera com nome", (await wa.getAttribute("aria-disabled")) !== "true");
  const href = await wa.getAttribute("data-wa-url");
  const msg = decodeURIComponent((href || "").split("text=")[1] || "");
  ok("mensagem sem taxa na retirada e com as duas bandejas", /Calabresa assada/.test(msg) && /Mista pré-assada/.test(msg) && /12,00/.test(msg) && !/Taxa de entrega/.test(msg), msg.replace(/\n/g, " | "));

  const ov = await page.evaluate(() => {
    const de = document.documentElement;
    return { W: de.clientWidth, sw: de.scrollWidth, iw: innerWidth };
  });
  ok("sem overflow no checkout 412", ov.sw <= ov.W && ov.iw === ov.W, JSON.stringify(ov));
  await ctx.close();
}

{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "pt-BR" });
  const page = await ctx.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  ok("h1 mini pizzas no desktop", /Mini pizzas/i.test(await page.locator("#titulo-principal").innerText()));
  await mais(page, "assada", "presunto", 2);
  ok("quantidade 2 na ficha", (await page.locator('[data-bandeja-qtd="bandeja-assada:presunto"]').innerText()).trim() === "2");
  await page.locator("[data-abre-checkout]:visible").first().click();
  const qtd = await page.locator("[data-checkout-itens] [data-qty]").innerText();
  ok("checkout mostra 2 bandejas", qtd.trim() === "2", qtd);
  const sub = await page.locator("[data-checkout-subtotal]").innerText();
  ok("subtotal 12,00 no desktop", /12,00/.test(sub), sub);
  const ov = await page.evaluate(() => {
    const de = document.documentElement;
    return { W: de.clientWidth, sw: de.scrollWidth };
  });
  ok("sem overflow no desktop", ov.sw <= ov.W, JSON.stringify(ov));
  await ctx.close();
}

{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "pt-BR" });
  const page = await ctx.newPage();
  await page.goto(BASE + "pedir/", { waitUntil: "networkidle" });
  ok("pedir: logo oficial", await page.locator('img[alt="Mestre Forno"]').count() === 1);
  ok("pedir: botão do site", (await page.getByRole("link", { name: "Fazer pedido pelo site" }).getAttribute("href")).includes("#cardapio"));
  const wa = await page.getByRole("link", { name: "Pedir pelo WhatsApp" }).getAttribute("href");
  ok("pedir: WhatsApp com texto", /wa\.me\/5592992795611/.test(wa) && /text=/.test(wa), wa);
  ok("pedir: redes", await page.getByRole("link", { name: "Instagram" }).count() === 1 && await page.getByRole("link", { name: "TikTok" }).count() === 1);
  await ctx.close();
}

await browser.close();
console.log(`\n${total - falhas}/${total} verificações ok`);
process.exit(falhas ? 1 : 0);
