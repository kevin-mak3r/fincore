import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const axeSource = readFileSync(
  createRequire(import.meta.url).resolve("axe-core/axe.min.js"),
  "utf8",
);
const origin = process.env.FINCORE_WEB_URL || "http://127.0.0.1:8184";
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin))
  throw Error("Usar solo un origen de ensayo local");
async function audit(page: Page, view: string) {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.evaluate(axeSource);
  const result = await page.evaluate(async () => {
    const { violations, incomplete } = await (
      window as Window & typeof globalThis & { axe: typeof import("axe-core") }
    ).axe.run(document, {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
      },
    });
    return {
      issues: violations.map((v) => ({
        rule: v.id,
        targets: v.nodes.map((n) => n.target),
        description: v.nodes[0].failureSummary,
      })),
      review: incomplete.map((v) => v.id),
    };
  });
  console.log(JSON.stringify({ view, ...result }));
  expect.soft(result.issues, view).toEqual([]);
  expect
    .soft(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth,
      ),
      view + " sin desbordamiento",
    )
    .toBe(true);
}
test("Accesibilidad de las vistas y navegación por teclado", async ({
  page,
  isMobile,
}) => {
  test.setTimeout(150000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const email = page.getByLabel("Correo electrónico");
  await email.waitFor();
  await page.keyboard.press("Tab");
  await expect(email).toBeFocused();
  await audit(page, "Acceso");
  await page.getByText("Registrarme en FinCore").click();
  await audit(page, "Registro");
  await page.getByText("Ya tengo una cuenta").click();
  await email.fill("demo@fincore.example");
  await page.getByLabel("Contraseña").fill(process.env.FINCORE_DEMO_PASSWORD!);
  await page.keyboard.press("Enter");
  await page.locator(".bankcard").waitFor();
  await page.locator(".chart svg").first().waitFor();
  const avatar = page.locator(".avatar");
  const initial = (await avatar.innerText()).trim();
  expect(initial).toBeTruthy();
  await expect(avatar).toHaveAccessibleName(
    new RegExp(
      "^" + initial.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + " \u00b7 Ver perfil de .+",
    ),
  );
  await audit(page, "Resumen");
  await page.getByTitle("Ocultar saldos").click();
  await expect(page.locator(".cardbalance h2")).toHaveText("••••••");
  await page.getByTitle("Mostrar saldos").click();
  await page.getByTitle("Tema claro").click();
  await audit(page, "Resumen claro");
  await page.getByTitle("Tema oscuro").click();
  if (isMobile) {
    const trigger = page.getByRole("button", { name: "Abrir menú" });
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator(".mobile-close")).toBeFocused();
    await audit(page, "Menú");
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
    await expect(page.getByRole("navigation")).toHaveCount(0);
  }
  for (const name of [
    "Mis cuentas",
    "Transferencias",
    "Movimientos",
    "Reportes",
    "Mi perfil",
  ]) {
    if (isMobile)
      await page.getByRole("button", { name: "Abrir menú" }).click();
    await page
      .getByRole("navigation")
      .getByText(name, { exact: true })
      .press("Enter");
    await expect(page.locator("main")).toBeFocused();
    await page.locator("main .panel").first().waitFor();
    await page
      .locator("main [role=status]")
      .first()
      .waitFor({ state: "hidden", timeout: 4000 });
    await audit(page, name);
  }
});
