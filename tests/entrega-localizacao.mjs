// Entrega sem tabela por km: total = produtos, taxa a combinar, localização e mapa.
// Uso: MF_URL=http://127.0.0.1:8765/ node tests/entrega-localizacao.mjs
import { chromium } from "playwright";

const BASE = process.env.MF_URL || "http://127.0.0.1:8765/";
const NOTA = "Taxa de entrega: a combinar pelo WhatsApp (varia conforme a localização e o horário)";
const CASA = {
  latitude: -3.1054946,
  longitude: -60.0586411,
  rua: "Rua Grande Cidade",
  bairro: "Compensa",
};

let falhas = 0, total = 0;
const ok = (n, p, d = "") => {
  total++;
  if (!p) { falhas++; console.log("FALHA " + n + (d ? " — " + String(d).slice(0, 280) : "")); }
  else console.log("ok    " + n);
};

function hookReverso(page, ponto) {
  return page.route(/nominatim\.openstreetmap\.org\/reverse/, async (route) => {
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
  });
}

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

{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "pt-BR" });
  const page = await ctx.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  const semTabela = await page.evaluate(() => typeof ENTREGA.faixas === "undefined" && typeof ENTREGA.LIMITE_VOLUME_MOTO === "undefined" && ENTREGA.nota.includes("a combinar"));
  ok("config sem faixas por km", semTabela);
  await abrirEntrega(page);
  const bloco = page.locator("[data-bloco='delivery']");
  ok("sem calcular, faixa ou veículo", await bloco.locator("[data-calcular-entrega], #faixa-manual, #veiculo-moto, #veiculo-carro").count() === 0);
  ok("botão de localização", await bloco.locator("[data-usar-localizacao]").isVisible());
  const totais = await bloco.locator("[data-checkout-totais]").innerText();
  ok("nota a combinar e total só dos produtos", totais.includes(NOTA) && /6,00/.test(totais) && !/8,90/.test(totais) && !/km/.test(totais.toLowerCase()), totais.replace(/\n/g, " | "));
  await page.fill("#nome-delivery", "Gabriel");
  await page.fill("#end-rua", "Rua Basilicata");
  await page.fill("#end-bairro", "São Geraldo");
  const wa = bloco.locator("[data-checkout-wa]");
  ok("WhatsApp libera sem número da casa", (await wa.getAttribute("aria-disabled")) !== "true");
  const msg = decodeURIComponent((await wa.getAttribute("data-wa-url") || "").split("text=")[1] || "");
  ok("mensagem: S/N, mapa e taxa a combinar", /nº S\/N/.test(msg) && msg.includes(NOTA) && /6,00/.test(msg) && /google\.com\/maps/.test(msg) && !/km/.test(msg), msg.replace(/\n/g, " | "));
  await ctx.close();
}

for (const [vw, vh] of [[390, 844], [1280, 800]]) {
  const ctx = await browser.newContext({
    viewport: { width: vw, height: vh },
    isMobile: vw < 800,
    hasTouch: vw < 800,
    locale: "pt-BR",
    geolocation: { latitude: CASA.latitude, longitude: CASA.longitude },
    permissions: ["geolocation"],
  });
  const page = await ctx.newPage();
  await hookReverso(page, CASA);
  await page.goto(BASE, { waitUntil: "networkidle" });
  await abrirEntrega(page);
  await page.locator("[data-usar-localizacao]").click();
  await page.waitForFunction(() => (document.querySelector("#end-rua") || {}).value, null, { timeout: 8000 });
  const rua = await page.inputValue("#end-rua");
  const bairro = await page.inputValue("#end-bairro");
  const numero = await page.inputValue("#end-numero");
  ok(`${vw}: localização preenche rua e bairro`, rua.includes("Grande") && /Compensa/i.test(bairro), JSON.stringify({ rua, bairro }));
  ok(`${vw}: número continua vazio`, numero === "");
  await page.fill("#nome-delivery", "Gabriel");
  const msg = decodeURIComponent((await page.locator("[data-bloco='delivery'] [data-checkout-wa]").getAttribute("data-wa-url") || "").split("text=")[1] || "");
  ok(`${vw}: mapa com o ponto da localização`, /Localização atual no mapa/.test(msg) && /-3\.105495,-60\.058641/.test(msg), msg.replace(/\n/g, " | "));
  ok(`${vw}: total segue só os produtos`, msg.includes(NOTA) && /Total dos produtos: R\$ ?6,00/.test(msg.replace(/\u00a0/g, " ")), msg.replace(/\n/g, " | "));
  const ov = await page.evaluate(() => ({ W: document.documentElement.clientWidth, sw: document.documentElement.scrollWidth, iw: innerWidth }));
  ok(`${vw}: sem overflow no checkout`, ov.sw <= ov.W && ov.iw === ov.W, JSON.stringify(ov));
  await ctx.close();
}

{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "pt-BR", permissions: [] });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    const erro = { code: 1 };
    navigator.geolocation.getCurrentPosition = (_ok, falha) => falha(erro);
  });
  await page.goto(BASE, { waitUntil: "networkidle" });
  await abrirEntrega(page);
  await page.locator("[data-usar-localizacao]").click();
  const st = await page.locator("[data-geo-status]").innerText();
  ok("permissão negada: pede para digitar", /permiss|permita|digite o endereço/i.test(st), st);
  await ctx.close();
}

await browser.close();
console.log(`\n${total - falhas}/${total} verificações ok`);
process.exit(falhas ? 1 : 0);
