import { test, expect } from "@playwright/test";
test("Demo sin servidor, transferencia, reporte y reinicio", async ({
  page,
}) => {
  const calls: string[] = [];
  page.on("request", (r) => {
    if (new URL(r.url()).pathname.startsWith("/api/")) calls.push(r.url());
  });
  await page.goto("/demo");
  await expect(
    page.getByRole("heading", { name: "Resumen financiero" }),
  ).toBeVisible();
  const first = await page.locator(".bankcard").innerText();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("link", { name: "Transferir", exact: true }).click();
  await page.getByLabel("Cuenta de origen").selectOption({ index: 1 });
  await page.getByRole("button", { name: /Fondo de reserva/ }).click();
  await page.getByLabel("Importe").fill("10.25");
  await page.getByRole("button", { name: "Revisar transferencia" }).click();
  await page.getByRole("button", { name: "Confirmar transferencia" }).click();
  await expect(
    page.getByRole("heading", { name: "Transferencia registrada" }),
  ).toBeVisible();
  const menu = page.getByRole("button", { name: "Abrir menú" });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("link", { name: "Reportes", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Reporte de transferencias" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Reiniciar" }).click();
  await expect(page.locator(".bankcard")).toBeVisible();
  expect(
    (await page.locator(".bankcard").innerText()).match(/\d[\d,]*\.\d\d/)?.[0],
  ).toEqual(first.match(/\d[\d,]*\.\d\d/)?.[0]);
  expect(calls).toEqual([]);
});
