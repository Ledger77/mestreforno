// Testes dos campos obrigatórios do checkout.
// Uso: MF_URL=http://127.0.0.1:8765/ node tests/campos-obrigatorios.mjs
import { chromium } from "playwright";

const BASE = process.env.MF_URL || "http://127.0.0.1:8765/";
let falhas = 0, total = 0;
const ok = (n, p, d = "") => {
  total++;
  if (!p) { falhas++; console.log("FALHA " + n + (d ? " — " + String(d).slice(0, 240) : "")); }
  else console.log("ok    " + n);
};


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

async function abrirModo(page, modo) {
  await adicionarLoteMinimo(page);
  await page.locator("[data-abre-checkout]:visible").first().click();
  await page.locator("[data-checkout-para='receber']").click();
  await page.locator(`input[name="modo-receber"][value="${modo}"]`).check();
  await page.locator("[data-checkout-para='dados']").click();
  await page.locator(`[data-bloco='${modo}']`).waitFor({ state: "visible" });
}

const browser = await chromium.launch({ channel: "chrome" });

for (const [w, h, tag] of [[360, 800, "360"], [390, 844, "390"], [412, 915, "412"], [1280, 800, "1280"]]) {
  const ctx = await browser.newContext({
    viewport: { width: w, height: h },
    isMobile: w < 800, hasTouch: w < 800,
    locale: "pt-BR", timezoneId: "America/Manaus",
  });
  const page = await ctx.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  await abrirModo(page, "delivery");

  const entrega = page.locator("[data-bloco='delivery']");
  ok(`${tag}: legenda * Campos obrigatórios`, await entrega.locator(".checkout__legenda-obrigatorios").innerText().then(t => /\*\s*Campos obrigatórios/.test(t)));

  const req = await page.evaluate(() => {
    const ids = ["nome-delivery", "end-rua", "end-numero", "end-bairro"];
    return {
      aria: ids.every(id => document.getElementById(id)?.getAttribute("aria-required") === "true"),
      asteriscos: ids.every(id => {
        const lab = document.querySelector(`label[for="${id}"]`);
        return lab && lab.querySelector(".obrigatorio") && /\*/.test(lab.textContent);
      }),
      opcRef: /opcional/i.test(document.querySelector("label[for='end-referencia']")?.textContent || "") && !document.querySelector("label[for='end-referencia'] .obrigatorio"),
      opcObs: /opcional/i.test(document.querySelector("label[for='obs-delivery']")?.textContent || "") && !document.querySelector("label[for='obs-delivery'] .obrigatorio"),
    };
  });
  ok(`${tag}: aria-required e * em nome, rua, número e bairro`, req.aria && req.asteriscos, JSON.stringify(req));
  ok(`${tag}: referência e observação opcionais, sem *`, req.opcRef && req.opcObs, JSON.stringify(req));

  await page.fill("#nome-delivery", "Gabriel");
  await page.fill("#end-rua", "Rua Basilicata");
  await page.fill("#end-bairro", "São Geraldo");
  // número vazio — caso do Gabriel
  const aviso = entrega.locator("[data-checkout-faltando]");
  await page.waitForTimeout(150);
  const txtAviso = (await aviso.innerText()).trim();
  ok(`${tag}: aviso "Falta preencher: Número"`, txtAviso === "Falta preencher: Número" && await aviso.isVisible(), txtAviso);

  const wa = entrega.locator("[data-checkout-wa]");
  ok(`${tag}: botão bloqueado com número vazio`, await wa.getAttribute("aria-disabled") === "true");

  await wa.click({ force: true });
  await page.waitForTimeout(600);
  const foco = await page.evaluate(() => ({
    id: document.activeElement?.id,
    invalido: document.getElementById("end-numero")?.classList.contains("is-invalido"),
    aria: document.getElementById("end-numero")?.getAttribute("aria-invalid"),
    erro: document.querySelector("[data-erro-end-numero]")?.textContent,
  }));
  ok(`${tag}: toque no botão foca Número e destaca em vermelho`, foco.id === "end-numero" && foco.invalido && foco.aria === "true" && /número/i.test(foco.erro || ""), JSON.stringify(foco));

  const visivel = await page.evaluate(() => {
    const erro = document.querySelector("[data-erro-end-numero]");
    const acoes = document.querySelector("[data-bloco='delivery'] .checkout__acoes");
    if (!erro || !acoes) return { ok: false, motivo: "faltou nó" };
    const er = erro.getBoundingClientRect();
    const ac = acoes.getBoundingClientRect();
    const estilo = getComputedStyle(erro);
    const cortado = estilo.overflow !== "visible" && (erro.scrollWidth > erro.clientWidth + 1);
    return {
      ok: er.height > 0 && er.bottom <= ac.top + 1 && !cortado && /Preencha o número/i.test(erro.textContent || ""),
      top: Math.round(er.top), bottom: Math.round(er.bottom), acoes: Math.round(ac.top), texto: erro.textContent,
    };
  });
  ok(`${tag}: "Preencha o número." fica visível acima da barra`, visivel.ok, JSON.stringify(visivel));

  const ov = await page.evaluate(() => {
    const de = document.documentElement;
    return { W: de.clientWidth, sw: de.scrollWidth, iw: innerWidth };
  });
  ok(`${tag}: sem overflow com aviso visível`, ov.sw <= ov.W && ov.iw === ov.W, JSON.stringify(ov));

  await page.fill("#end-numero", "110");
  await page.waitForTimeout(150);
  ok(`${tag}: aviso some e botão libera ao preencher`, await aviso.isHidden() && (await wa.getAttribute("aria-disabled")) !== "true");
  const limpo = await page.evaluate(() => !document.getElementById("end-numero")?.classList.contains("is-invalido"));
  ok(`${tag}: destaque vermelho sai ao preencher`, limpo);

  // múltiplos faltando
  await page.fill("#end-numero", "");
  await page.fill("#end-bairro", "");
  await page.waitForTimeout(100);
  ok(`${tag}: aviso com Número e Bairro`, (await aviso.innerText()).trim() === "Falta preencher: Número e Bairro", await aviso.innerText());

  await ctx.close();
}

// Retirada: só o nome é obrigatório
{
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, locale: "pt-BR" });
  const page = await ctx.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  await abrirModo(page, "retirada");
  const bloco = page.locator("[data-bloco='retirada']");
  ok("retirada: legenda presente", /\*\s*Campos obrigatórios/.test(await bloco.locator(".checkout__legenda-obrigatorios").innerText()));
  ok("retirada: só o nome tem *", await page.evaluate(() => {
    const nome = document.querySelector("label[for='nome-retirada'] .obrigatorio");
    const obs = document.querySelector("label[for='obs-retirada'] .obrigatorio");
    return !!nome && !obs && /opcional/i.test(document.querySelector("label[for='obs-retirada']")?.textContent || "");
  }));
  const aviso = bloco.locator("[data-checkout-faltando]");
  const wa = bloco.locator("[data-checkout-wa]");
  ok("retirada: aviso pede Primeiro nome", (await aviso.innerText()).trim() === "Falta preencher: Primeiro nome");
  ok("retirada: botão bloqueado", await wa.getAttribute("aria-disabled") === "true");
  await wa.click({ force: true });
  ok("retirada: foco no nome", await page.evaluate(() => document.activeElement?.id === "nome-retirada"));
  await page.fill("#nome-retirada", "Gabriel Silva");
  await page.waitForTimeout(100);
  ok("retirada: nome com sobrenome pede correção", /Falta corrigir: Primeiro nome/.test(await aviso.innerText()), await aviso.innerText());
  await page.fill("#nome-retirada", "Gabriel");
  await page.waitForTimeout(100);
  ok("retirada: botão libera só com o primeiro nome", (await wa.getAttribute("aria-disabled")) !== "true" && await aviso.isHidden());
  await ctx.close();
}

await browser.close();
console.log(`\n${total - falhas}/${total} verificações ok`);
process.exit(falhas ? 1 : 0);
