import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { money, type Account, type Transfer } from "../src/api";
const cents = (v: string) => {
  const [whole, fraction = ""] = v.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
};
async function nav(page: Page, label: string) {
  const menu = page.getByRole("button", { name: "Abrir menú" });
  if (await menu.isVisible()) await menu.click();
  await page
    .getByRole("navigation")
    .getByRole("link", { name: label, exact: true })
    .click();
}
test.beforeEach(async ({ baseURL }) => {
  if (
    !baseURL ||
    !["127.0.0.1", "localhost", "[::1]"].includes(new URL(baseURL).hostname)
  )
    throw new Error(
      "Las pruebas solo pueden modificar una instancia local de FinCore.",
    );
});
test("Acceso, transferencia idempotente, saldos, historial y reporte", async ({
  page,
}) => {
  const password = process.env.FINCORE_DEMO_PASSWORD;
  if (!password)
    throw new Error(
      "Configura FINCORE_DEMO_PASSWORD con la contraseña local del demo.",
    );
  await page.goto("/");
  await page.getByLabel("Correo electrónico").fill("demo@fincore.example");
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(
    page.getByRole("heading", { name: "Resumen financiero" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true);
  await expect(page.locator(".bankcard")).toBeVisible();
  await expect(page.locator(".chart svg").first()).toBeVisible();
  await expect
    .poll(() =>
      page
        .locator(".recharts-bar-rectangle path")
        .evaluateAll((nodes) =>
          nodes.some((node) => node.getBoundingClientRect().height > 20),
        ),
    )
    .toBe(true);
  await page.screenshot({
    path: test.info().outputPath("resumen.png"),
    fullPage: true,
  });
  const before = (await (
    await page.request.get("/api/accounts")
  ).json()) as Account[];
  const source = before.find((a) => a.name === "Cuenta principal")!,
    destination = before.find((a) => a.name === "Fondo de reserva")!;
  expect(source).toBeDefined();
  expect(destination).toBeDefined();
  await page.getByRole("link", { name: "Transferir", exact: true }).click();
  await page.getByLabel("Cuenta de origen").selectOption(source.id);
  await page.getByLabel("Identificador de destino").fill(destination.id);
  await page.getByLabel("Importe").fill("0.01");
  await page.getByRole("button", { name: "Revisar transferencia" }).click();
  let committed: Transfer | undefined;
  const keys: string[] = [];
  // La API confirma en PostgreSQL y se pierde únicamente la primera respuesta al navegador.
  await page.route("**/api/transfers", async (route) => {
    keys.push(route.request().headers()["idempotency-key"]);
    if (committed) {
      await route.continue();
      return;
    }
    const response = await route.fetch();
    expect(response.ok()).toBeTruthy();
    committed = (await response.json()) as Transfer;
    await route.abort("failed");
  });
  await page.getByRole("button", { name: "Confirmar transferencia" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await page.getByRole("button", { name: "Confirmar transferencia" }).click();
  await expect(
    page.getByRole("heading", { name: "Transferencia registrada" }),
  ).toBeVisible();
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBeTruthy();
  expect(keys[1]).toBe(keys[0]);
  await page.getByRole("link", { name: "Ver comprobante" }).click();
  await expect(page.getByText(committed!.id, { exact: true })).toBeVisible();
  const after = (await (
    await page.request.get("/api/accounts")
  ).json()) as Account[];
  const newSource = after.find((a) => a.id === source.id)!,
    newDestination = after.find((a) => a.id === destination.id)!;
  expect(cents(newSource.balance)).toBe(cents(source.balance) - 1n);
  expect(cents(newDestination.balance)).toBe(cents(destination.balance) + 1n);
  await nav(page, "Mis cuentas");
  await expect(
    page.getByRole("heading", {
      name: money(newSource.balance, source.currency),
      exact: true,
    }),
  ).toBeVisible();
  await nav(page, "Movimientos");
  await page
    .getByRole("combobox", { name: "Cuenta", exact: true })
    .selectOption(source.id);
  await page.getByLabel("Buscar movimiento").fill(committed!.id);
  await page.getByRole("button", { name: "Aplicar búsqueda" }).click();
  await expect(page.locator(".rows .row")).toHaveCount(1);
  await expect(page.locator(".rows .row")).toContainText(
    "Transferencia enviada",
  );
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Extracto CSV" }).click(),
  ]);
  const stream = await download.createReadStream();
  expect(stream).toBeTruthy();
  let csv = "";
  for await (const chunk of stream!) csv += chunk.toString();
  expect(csv).toContain("importe_firmado");
  expect(csv).toContain(committed!.id);
  // Historial y reportes comparten el selector Cuenta. Esperar la nueva vista.
  const menu = page.getByRole("button", { name: "Abrir menú" });
  if (await menu.isVisible()) await menu.click();
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Reportes", exact: true })
    .press("Enter");
  await expect(page).toHaveURL(/\/reportes$/);
  await expect(
    page.getByRole("heading", { name: "Reporte de transferencias" }),
  ).toBeVisible();
  const selector = page.getByRole("combobox", { name: "Cuenta", exact: true });
  await selector.selectOption(source.id);
  await expect(selector).toHaveValue(source.id);
  await expect(page.getByText("Enviado", { exact: true })).toBeVisible({
    timeout: 15000,
  });
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true);
  const today = new Date().toISOString().slice(0, 10),
    start = today.slice(0, -2) + "01";
  const report = await (
    await page.request.get(
      "/api/accounts/" + source.id + "/report?from=" + start + "&to=" + today,
    )
  ).json();
  await expect(
    page.locator(".report-card").filter({ hasText: "Enviado" }),
  ).toContainText(money(report.outgoing, source.currency));
});
test("Registro, apertura de cuenta, perfil y cierre de sesión", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Registrarme en FinCore" }).click();
  await page.getByLabel("Nombre visible").fill("Prueba de navegación");
  await page
    .getByLabel("Correo electrónico")
    .fill("qa-" + randomUUID() + "@fincore.example");
  await page.getByLabel("Contraseña").fill(randomUUID());
  await page.getByRole("button", { name: "Crear perfil" }).click();
  await expect(
    page.getByRole("heading", { name: "Resumen financiero" }),
  ).toBeVisible();
  await nav(page, "Mis cuentas");
  await page.getByLabel("Nombre de la cuenta").fill("Ahorro de prueba");
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.getByRole("status")).toContainText("Cuenta creada.");
  await expect(page.locator(".bankcard")).toContainText("Ahorro de prueba");
  await nav(page, "Mi perfil");
  await page.getByLabel("Nombre visible").fill("Perfil actualizado E2E");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("status")).toContainText("Perfil actualizado.");
  const menu = page.getByRole("button", { name: "Abrir menú" });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(
    page.getByRole("button", { name: "Iniciar sesión" }),
  ).toBeVisible();
});

test("Administración muestra auditoría y eventos de seguridad", async ({
  page,
}) => {
  const password = process.env.FINCORE_ADMIN_PASSWORD;
  if (!password)
    throw new Error(
      "Configura FINCORE_ADMIN_PASSWORD para la revisión del panel administrativo.",
    );
  await page.goto("/");
  await page.getByLabel("Correo electrónico").fill("admin@fincore.example");
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(
    page.getByRole("heading", { name: "Resumen financiero" }),
  ).toBeVisible();
  await nav(page, "Administración");
  await expect(page.locator(".row").first()).toBeVisible();
  await page.getByRole("button", { name: "Seguridad", exact: true }).click();
  await expect(
    page.locator(".row").filter({ hasText: "LOGIN" }).first(),
  ).toBeVisible();
});
