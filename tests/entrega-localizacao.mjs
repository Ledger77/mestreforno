// Entrega sem tabela por km e sem localização do aparelho.
// Uso: MF_URL=http://127.0.0.1:8765/ node tests/entrega-localizacao.mjs
import { chromium } from "playwright";

const BASE = process.env.MF_URL || "http://127.0.0.1:8765/";
const NOTA = "Taxa de entrega: a combinar pelo WhatsApp (varia conforme a localização e o horário)";

let falhas = 0, total = 0;
const ok = (n, p, d = "") => {
  total++;
  if (!p) { falhas++; console.log("FALHA " + n + (d ? " — " + String(d).slice(0, 280) : "")); }
  else console.log("ok    " + n);
};

async function mais(page) {
  const btn = page.locator('[data-bandeja-mais="bandeja-assada:calabresa"]');
  await btn.scrollIntoViewIfNeeded();
  await btn.click();
  await page.waitForFunction(() => document.documentElement.classList.contains("tem-pedido"));
}

async function abrirEntrega(page) {
  await mais(page);
  await page.locator("[data-abre-checkout]:visible").first().click();
  await page.locator("[data-checkout-para='receber']").click();
  await page.locator('input[name="modo-receber"][value="delivery"]').check();
  await page.locator("[data-checkout-para='dados']").click();
  await page.locator("[data-bloco='delivery']").waitFor({ state: "visible" });
}

const browser = await chromium.launch({ channel: "chrome" });

for (const [vw, vh] of [[390, 844], [1280, 800]]) {
  const ctx = await browser.newContext({
    viewport: { width: vw, height: vh },
    isMobile: vw < 800,
    hasTouch: vw < 800,
    locale: "pt-BR",
  });
  const page = await ctx.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  if (vw === 390) {
    const semTabela = await page.evaluate(() => typeof ENTREGA.faixas === "undefined" && typeof ENTREGA.LIMITE_VOLUME_MOTO === "undefined" && ENTREGA.nota.includes("a combinar") && typeof ENTREGA.nominatim === "undefined");
    ok("config sem faixas por km e sem mapa de localização", semTabela);
  }
  await abrirEntrega(page);
  const bloco = page.locator("[data-bloco='delivery']");
  ok(`${vw}: sem botão de localização`, await bloco.locator("[data-usar-localizacao], #geo-privacidade").count() === 0);
  ok(`${vw}: sem calcular, faixa ou veículo`, await bloco.locator("[data-calcular-entrega], #faixa-manual, #veiculo-moto, #veiculo-carro").count() === 0);
  ok(`${vw}: formulário de endereço visível`, await page.locator("#end-rua").isVisible() && await page.locator("#end-bairro").isVisible() && await page.locator("#end-numero").isVisible());
  const totais = await bloco.locator("[data-checkout-totais]").innerText();
  ok(`${vw}: nota a combinar e total só dos produtos`, totais.includes(NOTA) && /6,00/.test(totais) && !/8,90/.test(totais) && !/km/.test(totais.toLowerCase()), totais.replace(/\n/g, " | "));
  await page.fill("#nome-delivery", "Gabriel");
  await page.fill("#end-rua", "Rua Basilicata");
  await page.fill("#end-bairro", "São Geraldo");
  const wa = bloco.locator("[data-checkout-wa]");
  ok(`${vw}: WhatsApp libera sem número da casa`, (await wa.getAttribute("aria-disabled")) !== "true");
  const msg = decodeURIComponent((await wa.getAttribute("data-wa-url") || "").split("text=")[1] || "").replace(/\u00a0/g, " ");
  ok(`${vw}: mensagem com S/N, taxa a combinar e sem link do mapa`, /nº S\/N/.test(msg) && msg.includes(NOTA) && /6,00/.test(msg) && !/Endereço digitado no mapa/.test(msg) && !/google\.com\/maps/.test(msg) && !/Localização atual no mapa/.test(msg) && !/km/.test(msg), msg.replace(/\n/g, " | "));
  const ov = await page.evaluate(() => ({ W: document.documentElement.clientWidth, sw: document.documentElement.scrollWidth, iw: innerWidth }));
  ok(`${vw}: sem overflow no checkout`, ov.sw <= ov.W && ov.iw === ov.W, JSON.stringify(ov));
  await ctx.close();
}

await browser.close();
console.log(`\n${total - falhas}/${total} verificações ok`);
process.exit(falhas ? 1 : 0);
