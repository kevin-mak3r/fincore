import { virtual } from "@guidepup/virtual-screen-reader";
import { expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { App } from "../src/app";
const user = {
  id: "qa",
  displayName: "QA",
  email: "qa@example.invalid",
  role: "USER",
};
function start(profile: () => Response) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  const fetcher = vi.fn(async (path: string) => {
    if (path === "/api/me") return profile();
    if (path === "/api/auth/csrf")
      return Response.json({ token: "local", headerName: "X-CSRF-TOKEN" });
    if (path === "/api/auth/logout") return new Response(null, { status: 204 });
    return Response.json([]);
  });
  vi.stubGlobal("fetch", fetcher);
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}
it("presenta el acceso al expirar la sesión", async () => {
  start(() => Response.json({ message: "Sesión expirada" }, { status: 401 }));
  expect(await screen.findByText("Bienvenido de nuevo")).toBeVisible();
});
it("permite reintentar tras un error y cerrar la sesión", async () => {
  let first = true;
  const events = start(() => {
    if (first) {
      first = false;
      return Response.json({ message: "Error de conexión" }, { status: 503 });
    }
    return Response.json(user);
  });
  await screen.findByRole("alert");
  await events.click(screen.getByRole("button"));
  await screen.findByText(/Abre tu primera cuenta/);
  expect(screen.queryByRole("link", { name: "Administración" })).toBeNull();
  await events.click(screen.getByLabelText("Abrir menú"));
  await events.click(screen.getByRole("link", { name: "Mi perfil" }));
  expect(await screen.findByText("Datos personales")).toBeVisible();
  await events.click(screen.getByRole("button", { name: "Cerrar sesión" }));
  expect(await screen.findByText("Bienvenido de nuevo")).toBeVisible();
});
it("permite ver el panel administrativo con rol ADMIN", async () => {
  const events = start(() => Response.json({ ...user, role: "ADMIN" }));
  await events.click(
    await screen.findByRole("link", { name: "Administración" }),
  );
  expect(await screen.findByText(/Aún no hay eventos/)).toBeVisible();
});

it("anuncia el formulario de acceso en orden", async () => {
  start(() => Response.json({}, { status: 401 }));
  await screen.findByText("Bienvenido de nuevo");
  await virtual.start({ container: document.body });
  try {
    for (let i = 0; i < 25; i++) await virtual.next();
    const log = (await virtual.spokenPhraseLog()).join(" ");

    expect(log).toMatch(/Correo electrónico.*Contraseña.*Registrarme/);
  } finally {
    await virtual.stop();
  }
});

it("cambia el tema y la privacidad sin perder la sesión", async () => {
  const events = start(() => Response.json(user));
  await events.click(await screen.findByTitle("Tema claro"));
  expect(document.querySelector(".shell")).toHaveClass("daylight");
  await events.click(screen.getByTitle("Ocultar saldos"));
  expect(screen.getByTitle("Mostrar saldos")).toBeVisible();
  await events.click(screen.getByTitle("Tema oscuro"));
  expect(document.querySelector(".shell")).not.toHaveClass("daylight");
  await events.click(screen.getByTitle("Mostrar saldos"));
  expect(screen.getByTitle("Ocultar saldos")).toBeVisible();
});

it("cierra el menú y devuelve el foco al control con Escape o el botón", async () => {
  const events = start(() => Response.json(user));
  const trigger = await screen.findByLabelText("Abrir menú");
  await events.click(trigger);
  const close = screen.getByLabelText("Cerrar menú");
  expect(close).toHaveFocus();
  await events.keyboard("{Escape}");
  expect(trigger).toHaveFocus();
  expect(trigger).toHaveAttribute("aria-expanded", "false");
  await events.click(trigger);
  await events.click(close);
  expect(trigger).toHaveFocus();
  await events.click(trigger);
  await events.click(document.querySelector(".scrim")!);
  expect(trigger).toHaveFocus();
  await events.click(trigger);
  window.dispatchEvent(new Event("resize"));
  await vi.waitFor(() =>
    expect(trigger).toHaveAttribute("aria-expanded", "false"),
  );
});
