// Prueba de entrada: crea una cuenta de prueba en la base de prueba y captura la interfaz.
// Solo corre en CI contra el servidor compilado local; no usa datos reales.
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
const require = createRequire("/tmp/pw/");
const { chromium } = require("playwright");

const base = "http://localhost:3000";
const email = `ci-${Date.now()}@example.com`;
const password = `Ci-${Math.random().toString(36).slice(2)}-Prueba-2026`;
const out = { email, pasos: [], respuestasMalas: [], errores: [] };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.on("response", (r) => { if (r.status() >= 400) out.respuestasMalas.push(`${r.status()} ${r.request().method()} ${new URL(r.url()).pathname}`); });
page.on("pageerror", (e) => out.errores.push(String(e).slice(0, 200)));

try {
  await page.goto(`${base}/sign-in`, { waitUntil: "networkidle", timeout: 30000 });
  out.pasos.push("abrio /sign-in");
  const create = page.getByRole("button", { name: /create account/i }).first();
  await create.click().catch(() => {});
  await page.locator('input[type="email"]:visible').first().fill(email);
  const pw = page.locator('input[type="password"]:visible');
  const n = await pw.count();
  for (let i = 0; i < n; i++) await pw.nth(i).fill(password);
  out.pasos.push(`relleno formulario (${n} campos de contraseña)`);
  await page.locator('button[type="submit"]:visible').first().click();
  await page.waitForTimeout(10000);
  out.pasos.push("envio formulario");
  out.url = page.url();
  out.titulo = await page.title();
  out.texto = (await page.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 400);
  await page.screenshot({ path: "shot-after-login.png" });
} catch (e) {
  out.fallo = String(e).slice(0, 300);
  await page.screenshot({ path: "shot-after-login.png" }).catch(() => {});
}
await browser.close();
writeFileSync("e2e-login.json", JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
