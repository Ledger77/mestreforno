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
    const ids = ["nome-delivery", "end-rua", "end-bairro"];
    const labNumero = document.querySelector("label[for='end-numero']");
    return {
      aria: ids.every(id => document.getElementById(id)?.getAttribute("aria-required") === "true"),
      asteriscos: ids.every(id => {
        const lab = document.querySelector(`label[for="${id}"]`);
        return lab && lab.querySelector(".obrigatorio") && /\*/.test(lab.textContent);
      }),
      labelNumero: (labNumero?.textContent || "").replace(/\s+/g, " ").trim(),
      temAstNumero: !!labNumero?.querySelector(".obrigatorio"),
      ariaNumero: document.getElementById("end-numero")?.getAttribute("aria-required"),
      placeholderNum: document.getElementById("end-numero")?.getAttribute("placeholder") || "",
      opcRef: /opcional/i.test(document.querySelector("label[for='end-referencia']")?.textContent || "") && !document.querySelector("label[for='end-referencia'] .obrigatorio"),
      opcObs: /opcional/i.test(document.querySelector("label[for='obs-delivery']")?.textContent || "") && !document.querySelector("label[for='obs-delivery'] .obrigatorio"),
    };
  });
  ok(`${tag}: aria-required e * em nome, rua e bairro`, req.aria && req.asteriscos, JSON.stringify(req));
  ok(`${tag}: label do número é "Número", sem * e sem (opcional)`, req.labelNumero === "Número" && !req.temAstNumero && req.ariaNumero !== "true", JSON.stringify(req));
  ok(`${tag}: referência e observação seguem com (opcional), sem *`, req.opcRef && req.opcObs, JSON.stringify(req));
  ok(`${tag}: placeholder do número sugere S/N`, /S\/N/i.test(req.placeholderNum), req.placeholderNum);

  await page.fill("#nome-delivery", "Gabriel");
  await page.fill("#end-rua", "Rua Basilicata");
  await page.fill("#end-bairro", "São Geraldo");
  // número vazio — empresa, arena e locais sem número
  const aviso = entrega.locator("[data-checkout-faltando]");
  const wa = entrega.locator("[data-checkout-wa]");
  await page.waitForTimeout(150);
  const txtAviso = (await aviso.innerText()).trim();
  ok(`${tag}: aviso não lista Número com o campo vazio`, !/Número/i.test(txtAviso) && (txtAviso === "" || await aviso.isHidden()), txtAviso);
  ok(`${tag}: botão libera com número vazio`, (await wa.getAttribute("aria-disabled")) !== "true");

  const msg = await page.evaluate(() => {
    const u = document.querySelector("[data-bloco='delivery'] [data-checkout-wa]")?.getAttribute("data-wa-url") || "";
    return decodeURIComponent((u.split("text=")[1] || "").replace(/\+/g, " "));
  });
  ok(`${tag}: mensagem do WhatsApp traz S/N`, /nº S\/N/.test(msg) && /Rua Basilicata/.test(msg) && /São Geraldo/.test(msg), msg.replace(/\n/g, " | "));

  const dica = await page.evaluate(() => {
    const el = document.querySelector("[data-dica-referencia]");
    if (!el) return { ok: false, motivo: "sem dica" };
    const estilo = getComputedStyle(el);
    const visivel = !el.hidden && estilo.display !== "none" && estilo.visibility !== "hidden" && el.getBoundingClientRect().height > 0;
    return { ok: visivel && /referência/i.test(el.textContent || ""), texto: (el.textContent || "").trim() };
  });
  ok(`${tag}: dica de referência aparece sem número`, dica.ok, JSON.stringify(dica));

  const numLimpo = await page.evaluate(() => ({
    invalido: document.getElementById("end-numero")?.classList.contains("is-invalido"),
    aria: document.getElementById("end-numero")?.getAttribute("aria-invalid"),
    erro: (document.querySelector("[data-erro-end-numero]")?.textContent || "").trim(),
  }));
  ok(`${tag}: número vazio não é marcado como inválido`, !numLimpo.invalido && numLimpo.aria !== "true" && !numLimpo.erro, JSON.stringify(numLimpo));

  const ovOk = await page.evaluate(() => {
    const de = document.documentElement;
    return { W: de.clientWidth, sw: de.scrollWidth, iw: innerWidth };
  });
  ok(`${tag}: sem overflow com número vazio`, ovOk.sw <= ovOk.W && ovOk.iw === ovOk.W, JSON.stringify(ovOk));

  await page.fill("#end-numero", "110");
  await page.waitForTimeout(150);
  const dicaSome = await page.evaluate(() => document.querySelector("[data-dica-referencia]")?.hidden === true);
  ok(`${tag}: dica some ao preencher o número`, dicaSome);
  const msgNum = await page.evaluate(() => {
    const u = document.querySelector("[data-bloco='delivery'] [data-checkout-wa]")?.getAttribute("data-wa-url") || "";
    return decodeURIComponent((u.split("text=")[1] || "").replace(/\+/g, " "));
  });
  ok(`${tag}: mensagem usa o número preenchido`, /nº 110/.test(msgNum) && !/S\/N/.test(msgNum), msgNum.replace(/\n/g, " | "));

  // só o bairro faltando — o número vazio não entra no aviso
  await page.fill("#end-numero", "");
  await page.fill("#end-bairro", "");
  await page.waitForTimeout(100);
  ok(`${tag}: aviso pede só Bairro, não Número`, (await aviso.innerText()).trim() === "Falta preencher: Bairro", await aviso.innerText());
  ok(`${tag}: botão bloqueia só pelo bairro`, await wa.getAttribute("aria-disabled") === "true");

  await wa.click({ force: true });
  await page.waitForTimeout(400);
  const foco = await page.evaluate(() => ({
    id: document.activeElement?.id,
    invalido: document.getElementById("end-bairro")?.classList.contains("is-invalido"),
    numInvalido: document.getElementById("end-numero")?.classList.contains("is-invalido"),
  }));
  ok(`${tag}: toque no botão foca Bairro, não Número`, foco.id === "end-bairro" && foco.invalido && !foco.numInvalido, JSON.stringify(foco));

  const ovAviso = await page.evaluate(() => {
    const de = document.documentElement;
    return { W: de.clientWidth, sw: de.scrollWidth, iw: innerWidth };
  });
  ok(`${tag}: sem overflow com aviso de bairro`, ovAviso.sw <= ovAviso.W && ovAviso.iw === ovAviso.W, JSON.stringify(ovAviso));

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
