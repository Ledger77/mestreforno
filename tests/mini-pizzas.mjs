// Teste do cardápio de mini pizzas (tamanho, sabores, mínimo 50).
// Uso: MF_URL=http://127.0.0.1:8765/ node tests/mini-pizzas.mjs
import { chromium } from "playwright";

const BASE = process.env.MF_URL || "http://127.0.0.1:8765/";
let falhas = 0, total = 0;
const ok = (n, p, d = "") => {
  total++;
  if (!p) { falhas++; console.log("FALHA " + n + (d ? " — " + String(d).slice(0, 280) : "")); }
  else console.log("ok    " + n);
};

const browser = await chromium.launch({ channel: "chrome" });

{
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, locale: "pt-BR" });
  const page = await ctx.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });

  const txt = await page.locator("[data-mini-pizzas]").innerText();
  ok("regras: só mini pizzas, 7 e 15 cm", /7 cm/.test(txt) && /15 cm/.test(txt) && /50 unidades/.test(txt));
  ok("preço a consultar nos dois tamanhos", (await page.locator("[data-preco-tamanho='7cm']").innerText()).includes("Preço a consultar") && (await page.locator("[data-preco-tamanho='15cm']").innerText()).includes("Preço a consultar"));
  ok("cardápio antigo escondido", await page.locator("[data-cardapio-legado]").isHidden());
  ok("sem coxinha visível no cardápio ativo", await page.locator("[data-mini-pizzas]").getByText("Coxinha", { exact: false }).count() === 0);

  // botão bloqueado até escolher sabor
  await page.locator('[data-abrir-lote="15cm"]').scrollIntoViewIfNeeded();
  await page.locator('[data-abrir-lote="15cm"]').click();
  await page.locator("[data-lote]").waitFor({ state: "visible" });
  ok("foto da mão no lote de 15 cm", await page.locator('[data-lote-figura="15cm"]').isVisible());
  await page.locator("[data-lote-adicionar]").click();
  ok("exige sabor", /sabor/i.test(await page.locator("[data-lote-erro]").innerText()), await page.locator("[data-lote-erro]").innerText());

  await page.locator("#sabor-calabresa").check();
  await page.locator("#sabor-mussarela").check();
  const qtd = await page.locator("[data-lote-qtd]").innerText();
  ok("quantidade inicial 50", qtd.trim().startsWith("50"), qtd);
  await page.locator("[data-lote-adicionar]").click();
  ok("lote entra no pedido", await page.evaluate(() => document.documentElement.classList.contains("tem-pedido")));
  const bar = await page.locator("[data-pedido-rotulo]").innerText();
  ok("barra: 50 unidades", /50 unidades/.test(bar), bar);
  const sub = await page.locator("[data-pedido-subtotal]").innerText();
  ok("barra: preço a consultar", /consultar|definir/i.test(sub), sub);

  // segundo tamanho, lote separado
  await page.locator('[data-abrir-lote="7cm"]').click();
  await page.locator('[data-lote-figura="7cm"]').waitFor({ state: "visible" });
  for (const box of await page.locator('input[name="sabor"]').all()) await box.uncheck();
  await page.locator("#sabor-mista").check();
  await page.locator("[data-lote-adicionar]").click();
  const bar2 = await page.locator("[data-pedido-rotulo]").innerText();
  ok("dois tamanhos somam 100 unidades", /100 unidades/.test(bar2), bar2);

  await page.locator("[data-abre-checkout]:visible").first().click();
  const resumo = await page.locator("[data-checkout-itens]").innerText();
  ok("checkout lista 15 cm e 7 cm", /Mini pizza 15 cm/.test(resumo) && /Mini pizza 7 cm/.test(resumo), resumo.replace(/\n/g, " | "));
  ok("checkout cita sabores e divisão", /Calabresa/.test(resumo) && /Mussarela/.test(resumo) && /Mista/.test(resumo) && /divide/.test(resumo), resumo.replace(/\n/g, " | "));
  await page.locator("[data-checkout-para='receber']").click();
  await page.locator('input[name="modo-receber"][value="retirada"]').check();
  await page.locator("[data-checkout-para='dados']").click();
  await page.fill("#nome-retirada", "Gabriel");
  const totais = await page.locator("[data-bloco='retirada'] [data-checkout-totais]").innerText();
  ok("total a consultar na retirada", /Preço a consultar/.test(totais) && /Total a pagar/.test(totais), totais.replace(/\n/g, " | "));
  const wa = page.locator("[data-bloco='retirada'] [data-checkout-wa]");
  ok("WhatsApp libera com nome e lote", (await wa.getAttribute("aria-disabled")) !== "true");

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
  await page.locator('[data-abrir-lote="7cm"]').click();
  await page.locator("#sabor-presunto").check();
  await page.locator("[data-lote-mais]").click();
  ok("passo de 50: 50 → 100", (await page.locator("[data-lote-qtd]").innerText()).trim().startsWith("100"));
  await page.locator("[data-lote-adicionar]").click();
  await page.locator("[data-abre-checkout]:visible").first().click();
  const qtd = await page.locator("[data-checkout-itens] [data-qty]").innerText();
  ok("checkout mostra 100 unidades", qtd.trim() === "100", qtd);
  const ov = await page.evaluate(() => {
    const de = document.documentElement;
    return { W: de.clientWidth, sw: de.scrollWidth };
  });
  ok("sem overflow no desktop", ov.sw <= ov.W, JSON.stringify(ov));
  await ctx.close();
}

await browser.close();
console.log(`\n${total - falhas}/${total} verificações ok`);
process.exit(falhas ? 1 : 0);
