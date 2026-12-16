import { it, expect, vi } from "vitest";
import { api, money } from "../src/api";
it.each([
  ["0", "0.00"],
  ["2.5", "2.50"],
  ["-0.45", "-0.45"],
  ["9007199254740993.01", "9007199254740993.01"],
])("conserva los centavos de %s", (value, expected) => {
  expect(money(value, "PEN").replace(/[^0-9.-]/g, "")).toBe(expected);
});
it("envía CSRF, cookies y clave de idempotencia para operaciones", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ headerName: "X-CSRF-TOKEN", token: "fixture" }),
    )
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetcher);
  expect(
    await api("/transfers", "POST", { amount: "1.01" }, "operation"),
  ).toBeUndefined();
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(fetcher).toHaveBeenLastCalledWith(
    "/api/transfers",
    expect.objectContaining({
      credentials: "same-origin",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "X-CSRF-TOKEN": "fixture",
        "Idempotency-Key": "operation",
      },
    }),
  );
});
it("no procesa el envío si falla el token CSRF", async () => {
  const f = vi
    .fn()
    .mockResolvedValue(new Response("bad gateway", { status: 502 }));
  vi.stubGlobal("fetch", f);
  await expect(api("/accounts", "POST", {})).rejects.toMatchObject({
    status: 502,
    message: "No se pudo completar la solicitud.",
  });
  expect(f).toHaveBeenCalledTimes(1);
});
it("acepta una respuesta vacía", async () => {
  vi.stubGlobal("fetch", async () => new Response(""));
  expect(await api("/accounts")).toBeUndefined();
});
