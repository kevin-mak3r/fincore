import { type ReactElement } from "react";
import { it, expect, vi } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Auth } from "../src/auth";
import { Accounts, Dashboard, History, Detail } from "../src/accounts";
import { Profile, Admin, Transfers } from "../src/operations";
import { Report } from "../src/report";

const user = {
  id: crypto.randomUUID(),
  email: "qa@example.invalid",
  displayName: "Prueba",
  role: "USER",
};
const source = {
  id: crypto.randomUUID(),
  currency: "PEN",
  name: "Caja",
  balance: "1000.00",
};
const dest = crypto.randomUUID();
const tx = {
  id: crypto.randomUUID(),
  amount: "25.70",
  sourceId: source.id,
  destinationId: dest,
  createdAt: "2026-01-02T12:00:00Z",
};
const storage = "fincore:transfer:" + user.id;
const order = { sourceId: source.id, destinationId: dest, amount: tx.amount };
const pending = { key: crypto.randomUUID(), order, attempted: true };
const button = (name: string) => screen.getByRole("button", { name });
function view(
  element: ReactElement,
  reply: (path: string, options: RequestInit) => unknown,
  route = "/",
) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false },
    },
  });
  const requests = vi.fn(async (path: string, options: RequestInit) => {
    if (path === "/api/auth/csrf")
      return Response.json({ headerName: "X-CSRF-TOKEN", token: "fixture" });
    const data = reply(path, options);
    return data instanceof Response ? data : Response.json(data);
  });
  vi.stubGlobal("fetch", requests);
  const events = userEvent.setup();
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route
            path={route === "/" ? "/" : "/movimientos/:id"}
            element={element}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { events, requests, client };
}
async function credentials(events: ReturnType<typeof userEvent.setup>) {
  await events.type(screen.getByLabelText(/Correo electrónico/), user.email);
  await events.type(screen.getByLabelText(/Contraseña/), crypto.randomUUID());
}
it("inicia sesión y reemplaza datos de la sesión anterior", async () => {
  const { client, events, requests } = view(<Auth />, () => user);
  client.setQueryData(["accounts"], [source]);
  await credentials(events);
  await events.click(button("Iniciar sesión"));
  await waitFor(() => expect(client.getQueryData(["me"])).toEqual(user));
  expect(client.getQueryData(["accounts"])).toBeUndefined();
  expect(requests.mock.calls.at(-1)?.[0]).toBe("/api/auth/login");
});
it("muestra el error de acceso y permite cambiar de formulario", async () => {
  const { events } = view(<Auth />, () =>
    Response.json({ message: "Acceso rechazado" }, { status: 401 }),
  );
  await credentials(events);
  await events.click(button("Iniciar sesión"));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Acceso rechazado",
  );
  await events.click(button("Registrarme en FinCore"));
  expect(screen.queryByRole("alert")).toBeNull();
  await events.click(button("Crear perfil"));
  expect(await screen.findByText(/Introduce tu nombre/)).toBeVisible();
});
it("registra un perfil completo", async () => {
  const { events, requests } = view(<Auth />, () => user);
  await events.click(button("Registrarme en FinCore"));
  await credentials(events);
  await events.type(screen.getByLabelText(/Nombre visible/), "Prueba");
  await events.click(button("Crear perfil"));
  await waitFor(() =>
    expect(requests.mock.calls.at(-1)?.[0]).toBe("/api/auth/register"),
  );
});
it.each([
  [<Dashboard user={user} />, "Abre tu primera cuenta"],
  [<Report />, "Abre una cuenta para consultar"],
  [<Transfers user={user} />, "Abre una cuenta para realizar"],
  [<History />, "Selecciona una de tus cuentas"],
] as const)(
  "presenta una guía sin cuentas en el caso %#",
  async (element, copy) => {
    view(element, () => []);
    expect(await screen.findByText(new RegExp(copy))).toBeVisible();
  },
);
it("abre una cuenta en PEN sin espacios sobrantes", async () => {
  const { requests, events } = view(<Accounts />, (_, o) =>
    o.method === "POST" ? source : [],
  );
  expect(button("Crear cuenta")).toBeDisabled();
  await events.type(screen.getByPlaceholderText(/Ahorros/), " Caja ");
  await events.click(button("Crear cuenta"));
  expect(await screen.findByText("Cuenta creada.")).toBeVisible();
  expect(
    requests.mock.calls.some(
      ([, o]) => o.body === JSON.stringify({ name: "Caja", currency: "PEN" }),
    ),
  ).toBe(true);
});
it("rechaza un origen y destino iguales antes de confirmar", async () => {
  sessionStorage.setItem(storage, "invalid-json");
  const { events, requests } = view(<Transfers user={user} />, () => [source]);
  await events.selectOptions(await screen.findByRole("combobox"), source.id);
  await events.type(
    screen.getByLabelText(/Identificador de destino/),
    source.id,
  );
  await events.type(screen.getByLabelText(/Importe/), "12.00");
  await events.click(button("Revisar transferencia"));
  expect(await screen.findByText(/Elige una cuenta distinta/)).toBeVisible();
  expect(requests).toHaveBeenCalledTimes(1);
});
it("recupera una transferencia incierta y conserva la clave al reintentar", async () => {
  sessionStorage.setItem(storage, JSON.stringify(pending));
  let tries = 0;
  const { events, requests } = view(<Transfers user={user} />, (p) =>
    p.endsWith("accounts")
      ? [source]
      : ++tries === 1
        ? Response.json({ message: "Reintentar" }, { status: 503 })
        : tx,
  );
  await events.click(
    await screen.findByRole("button", { name: "Confirmar transferencia" }),
  );
  await screen.findByRole("alert");
  expect(button("Editar")).toBeDisabled();
  await events.click(button("Confirmar transferencia"));
  expect(await screen.findByText("Transferencia registrada")).toBeVisible();
  expect(sessionStorage.getItem(storage)).toBeNull();
  const sends = requests.mock.calls.filter(([p]) => p === "/api/transfers");
  expect(sends).toHaveLength(2);
  for (const [, o] of sends) {
    expect(o.headers).toMatchObject({ "Idempotency-Key": pending.key });
    expect(JSON.parse(String(o.body))).toEqual(order);
  }
  await events.click(button("Nueva transferencia"));
  expect(screen.getByText("Datos de la transferencia")).toBeVisible();
});
it("permite corregir una orden rechazada sin cobrar", async () => {
  sessionStorage.setItem(storage, JSON.stringify(pending));
  const { events } = view(<Transfers user={user} />, (p) =>
    p.endsWith("accounts")
      ? [source]
      : Response.json({ message: "Fondos insuficientes" }, { status: 422 }),
  );
  await events.click(
    await screen.findByRole("button", { name: "Confirmar transferencia" }),
  );
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Fondos insuficientes",
  );
  await events.click(button("Editar"));
  expect(sessionStorage.getItem(storage)).toBeNull();
  expect(screen.getByLabelText(/Importe/)).toHaveValue(tx.amount);
});
it("edita el nombre, mantiene el correo y actualiza la caché", async () => {
  const { events, client } = view(<Profile user={user} />, () => ({
    ...user,
    displayName: "Nuevo",
  }));
  expect(screen.getByLabelText(/Correo/)).toHaveAttribute("readonly");
  const name = screen.getByLabelText(/Nombre visible/);
  await events.clear(name);
  await events.type(name, "Nuevo");
  await events.click(button("Guardar cambios"));
  await waitFor(() =>
    expect(client.getQueryData(["me"])).toMatchObject({ displayName: "Nuevo" }),
  );
});
it("distingue auditoría y eventos de seguridad", async () => {
  const { events } = view(<Admin />, (p) =>
    p.endsWith("audit")
      ? []
      : [{ id: 3, action: "LOGIN", createdAt: tx.createdAt }],
  );
  await screen.findByText(/Aún no hay eventos/);
  await events.click(button("Seguridad"));
  expect(await screen.findByText("LOGIN")).toBeVisible();
});
it("pagina el historial sin perder la cuenta", async () => {
  const { events, requests } = view(<History />, (p) =>
    p.endsWith("accounts")
      ? [source]
      : { items: [tx], hasNext: p.includes("page=0") },
  );
  await events.click(
    await screen.findByRole("button", { name: "Página siguiente" }),
  );
  await waitFor(() =>
    expect(requests.mock.calls.at(-1)?.[0]).toContain(
      source.id + "/movements?page=1",
    ),
  );
  expect(
    await screen.findByRole("button", { name: "Página siguiente" }),
  ).toBeDisabled();
  await events.click(button("Página anterior"));
});
it("muestra el comprobante solicitado", async () => {
  view(
    <Detail />,
    (p) => (p.endsWith("accounts") ? [source] : tx),
    "/movimientos/" + tx.id,
  );
  expect(await screen.findByText(dest)).toBeVisible();
});
it("consulta un nuevo período del reporte", async () => {
  const { requests, events } = view(<Report />, (p) =>
    p.endsWith("accounts")
      ? [source]
      : {
          incoming: "0.00",
          outgoing: "25.70",
          incomingCount: 0,
          outgoingCount: 1,
        },
  );
  const field = await screen.findByLabelText("Desde");
  fireEvent.change(field, { target: { value: "2025-01-01" } });
  fireEvent.change(screen.getByLabelText("Hasta"), {
    target: { value: "2025-01-02" },
  });
  await events.click(button("Consultar"));
  await waitFor(() =>
    expect(requests.mock.calls.at(-1)?.[0]).toContain(
      "from=2025-01-01&to=2025-01-02",
    ),
  );
});
it("presenta entradas y salidas del mismo día y cambia la cuenta activa", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const second = { ...source, id: dest, name: "Ahorros" };
  const { events, requests } = view(<Dashboard user={user} />, (path) =>
    path.endsWith("/accounts")
      ? [source, second]
      : {
          items: [
            tx,
            {
              ...tx,
              id: crypto.randomUUID(),
              sourceId: dest,
              destinationId: source.id,
            },
          ],
        },
  );
  await screen.findByText("Transferencia recibida");
  await events.click(button("Por día"));
  expect(screen.getByText(/Operaciones por día/)).toBeVisible();
  await events.click(button("Importes"));
  expect(screen.getByText(/Importes en/)).toBeVisible();
  expect(screen.getByText("Transferencia enviada")).toBeVisible();
  await events.selectOptions(screen.getByRole("combobox"), dest);
  await waitFor(() =>
    expect(requests.mock.calls.at(-1)?.[0]).toContain(dest + "/movements"),
  );
});
it("recupera un fallo de carga de cuentas al reintentar", async () => {
  let attempts = 0;
  const { events } = view(<Dashboard user={user} />, () =>
    ++attempts === 1
      ? Response.json({ message: "Temporal" }, { status: 503 })
      : [],
  );
  await events.click(await screen.findByRole("button", { name: "Reintentar" }));
  expect(await screen.findByText(/Abre tu primera cuenta/)).toBeVisible();
});
it("filtra el historial y descarga el extracto de la cuenta elegida", async () => {
  const { events, requests } = view(<History />, (p) =>
    p.endsWith("accounts")
      ? [source, { ...source, id: dest, name: "Segunda" }]
      : { items: [], hasNext: false },
  );
  await events.selectOptions(await screen.findByRole("combobox"), dest);
  await events.type(screen.getByLabelText(/Buscar movimiento/), "  ref  ");
  await events.click(button("Aplicar búsqueda"));
  await waitFor(() =>
    expect(requests.mock.calls.at(-1)?.[0]).toContain(
      dest + "/movements?page=0&size=20&q=ref",
    ),
  );
  expect(document.querySelector('a[href$="/statement"]')).toHaveAttribute(
    "href",
    "/api/accounts/" + dest + "/statement",
  );
});
it("conserva los datos al editar una orden sin enviar", async () => {
  const { events, requests } = view(<Transfers user={user} />, () => [source]);
  await events.selectOptions(await screen.findByRole("combobox"), source.id);
  await events.type(screen.getByLabelText(/Identificador de destino/), dest);
  await events.type(screen.getByLabelText(/Importe/), "3.45");
  await events.click(button("Revisar transferencia"));
  expect(await screen.findByText("Revisa antes de confirmar")).toBeVisible();
  await events.click(button("Editar"));
  expect(screen.getByLabelText(/Importe/)).toHaveValue("3.45");
  expect(requests).toHaveBeenCalledTimes(1);
});

it("selecciona una cuenta propia compatible y revisa su nombre", async () => {
  const { events } = view(<Transfers user={user} />, () => [
    source,
    { ...source, id: dest, name: "Reserva" },
    { ...source, id: crypto.randomUUID(), currency: "USD", name: "Dólares" },
  ]);
  await events.selectOptions(
    await screen.findByLabelText("Cuenta de origen"),
    source.id,
  );
  await events.click(screen.getByRole("button", { name: /Reserva/ }));
  expect(screen.queryByRole("button", { name: /Dólares/ })).toBeNull();
  expect(screen.getByLabelText("Identificador de destino")).toHaveValue(dest);
  await events.type(screen.getByLabelText(/Importe/), "12.50");
  await events.click(button("Revisar transferencia"));
  expect(await screen.findByText("ENTRE MIS CUENTAS")).toBeVisible();
  expect(screen.getByText("Reserva")).toBeVisible();
  await events.click(button("Editar"));
  expect(screen.getByLabelText("Identificador de destino")).toHaveValue(dest);
});

it("calcula intervalos UTC inclusivos para los reportes", async () => {
  const { events } = view(<Report />, (p) =>
    p.endsWith("accounts")
      ? [source]
      : {
          incoming: "0.00",
          outgoing: "0.00",
          incomingCount: 0,
          outgoingCount: 0,
        },
  );
  const from = (await screen.findByLabelText("Desde")) as HTMLInputElement;
  const to = screen.getByLabelText("Hasta") as HTMLInputElement;
  for (const days of [7, 30, 90]) {
    await events.click(button("Últimos " + days + " días"));
    expect((to.valueAsNumber - from.valueAsNumber) / 86400000).toBe(days - 1);
  }
});

it("distingue cuentas con igual nombre y enlaza cada historial por su ID", async () => {
  view(<Accounts />, () => [source, { ...source, id: dest }]);
  const links = await screen.findAllByRole("link", {
    name: "Consultar movimientos",
  });
  expect(links).toHaveLength(2);
  expect(links[0]).toHaveAttribute("href", "/movimientos?cuenta=" + source.id);
  expect(links[1]).toHaveAttribute("href", "/movimientos?cuenta=" + dest);
});

it("recupera el reporte sin cambiar el intervalo y permite imprimirlo", async () => {
  const print = vi.fn();
  vi.stubGlobal("print", print);
  let failed = false;
  const { events, requests } = view(<Report />, (path) => {
    if (path.endsWith("accounts")) return [source];
    if (!failed) {
      failed = true;
      return Response.json({ message: "Temporal" }, { status: 503 });
    }
    return {
      incoming: "0.00",
      outgoing: "25.70",
      incomingCount: 0,
      outgoingCount: 1,
    };
  });
  await events.click(await screen.findByRole("button", { name: "Reintentar" }));
  await events.click(
    await screen.findByRole("button", { name: "Imprimir reporte" }),
  );
  expect(print).toHaveBeenCalledTimes(1);
  const urls = requests.mock.calls
    .map(([path]) => path)
    .filter((path) => path.includes("/report?"));
  expect(urls).toHaveLength(2);
  expect(urls[1]).toBe(urls[0]);
});

it("reintenta la consulta de movimientos y muestra la transferencia original", async () => {
  let failed = false;
  const { events } = view(<History />, (path) => {
    if (path.endsWith("accounts")) return [source];
    if (!failed) {
      failed = true;
      return Response.json({ message: "Temporal" }, { status: 503 });
    }
    return { items: [tx], page: 0, hasNext: false };
  });
  await events.click(await screen.findByRole("button", { name: "Reintentar" }));
  expect(await screen.findByText("Transferencia enviada")).toBeVisible();
});
