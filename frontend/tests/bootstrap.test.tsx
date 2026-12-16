import { it, expect, vi } from "vitest";
import { screen, act } from "@testing-library/react";
import { createRoot } from "react-dom/client";
vi.mock("react-dom/client", async (original) => {
  const actual = await original<typeof import("react-dom/client")>();
  return { ...actual, createRoot: vi.fn(actual.createRoot) };
});
it("monta el formulario en el nodo raíz cuando no hay sesión", async () => {
  const host = document.createElement("div");
  host.id = "root";
  document.body.appendChild(host);
  vi.stubGlobal("fetch", async () =>
    Response.json({ message: "Sin sesión" }, { status: 401 }),
  );
  try {
    await act(async () => {
      await import("../src/main");
    });
    expect(createRoot).toHaveBeenCalledWith(host);
    expect(await screen.findByText("Bienvenido de nuevo")).toBeVisible();
  } finally {
    const root = vi.mocked(createRoot).mock.results[0]?.value;
    if (root) await act(async () => root.unmount());
    host.remove();
  }
});
