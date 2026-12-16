import { ApiError, type User, type Account, type Transfer } from "./api";

// One ledger per document. No storage, no fetch and no server identity.
export function createDemo() {
  const user: User = {
    id: crypto.randomUUID(),
    displayName: "Valeria Mendoza",
    email: "valeria@example.com",
    role: "USER",
  };
  const accounts: Account[] = [
    "Cuenta principal",
    "Fondo de reserva",
    "Viajes",
  ].map((name, i) => ({
    id: crypto.randomUUID(),
    name,
    currency: "PEN",
    balance: ["5400.00", "2300.00", "960.00"][i],
  }));
  const transfers: Transfer[] = [];
  const receipts = new Map<string, Transfer>();
  function cents(amount: string) {
    if (!/^\d{1,16}(\.\d{1,2})?$/.test(amount))
      throw new ApiError(400, "Importe inválido.");
    const [w, d = ""] = amount.split(".");
    return BigInt(w) * 100n + BigInt(d.padEnd(2, "0"));
  }
  const decimal = (n: bigint) =>
    String(n / 100n) + "." + String(n % 100n).padStart(2, "0");
  function account(id: string) {
    const a = accounts.find((a) => a.id === id);
    if (!a) throw new ApiError(404, "Selecciona una cuenta de la demo.");
    return a;
  }
  function post(
    order: Pick<Transfer, "sourceId" | "destinationId" | "amount">,
    key: string,
    when = new Date(),
  ) {
    const { sourceId, destinationId, amount } = order;
    const previous = receipts.get(key);
    if (previous) {
      if (
        previous.sourceId !== sourceId ||
        previous.destinationId !== destinationId ||
        cents(previous.amount) !== cents(amount)
      )
        throw new ApiError(409, "La operación anterior tiene otros datos.");
      return previous;
    }
    const from = account(sourceId),
      to = account(destinationId),
      value = cents(amount);
    if (
      !key ||
      from === to ||
      from.currency !== to.currency ||
      value <= 0n ||
      value > cents(from.balance)
    )
      throw new ApiError(
        400,
        "Revisa el saldo, el importe y las cuentas de destino y origen.",
      );
    from.balance = decimal(cents(from.balance) - value);
    to.balance = decimal(cents(to.balance) + value);
    const t = {
      sourceId,
      destinationId,
      amount: decimal(value),
      id: crypto.randomUUID(),
      createdAt: when.toISOString(),
    };
    transfers.unshift(t);
    receipts.set(key, t);
    return t;
  }
  const amounts = [
    -220, 350, -110, -460, 190, -125, 75, -320, 260, -180, 95, -240,
  ];
  const now = Date.now();
  amounts.forEach((v, i) => {
    const other = accounts[1 + (i % 2)],
      main = accounts[0];
    post(
      {
        sourceId: (v < 0 ? main : other).id,
        destinationId: (v < 0 ? other : main).id,
        amount: String(Math.abs(v)),
      },
      crypto.randomUUID(),
      new Date(now - (amounts.length - 1 - i) * 86400000),
    );
  });
  function request(path: string, method = "GET", body?: unknown, key = "") {
    const [route, params] = path.split("?"),
      q = new URLSearchParams(params);
    const data = body as Record<string, string>;
    if (route === "/me" && method === "PATCH") {
      if (!data.displayName.trim())
        throw new ApiError(400, "Escribe un nombre.");
      user.displayName = data.displayName.trim();
      return { ...user };
    }
    if (route === "/accounts" && method === "POST") {
      const a = {
        id: crypto.randomUUID(),
        name: data.name.trim(),
        currency: data.currency,
        balance: "1000.00",
      };
      if (!a.name) throw new ApiError(400, "Escribe un nombre.");
      accounts.push(a);
      return { ...a };
    }
    if (route === "/transfers" && method === "POST")
      return post(body as Transfer, key);
    if (method !== "GET")
      throw new ApiError(405, "Operación no disponible en la demo.");
    if (route === "/me") return { ...user };
    if (route === "/accounts") return accounts.map((a) => ({ ...a }));
    const [, kind, id, action] = route.split("/");
    if (kind === "transfers") {
      const t = transfers.find((t) => t.id === id);
      if (t) return { ...t };
    }
    if (kind === "accounts") {
      account(id);
      const rows = transfers.filter(
        (t) => t.sourceId === id || t.destinationId === id,
      );
      if (action === "movements") {
        const page = Number(q.get("page") || 0),
          size = Number(q.get("size") || 20);
        const matches = rows.filter((t) =>
          t.id.includes(q.get("q")?.trim().toLowerCase() || ""),
        );
        return {
          items: matches.slice(page * size, (page + 1) * size),
          page,
          size,
          hasNext: matches.length > (page + 1) * size,
        };
      }
      if (action === "report") {
        const from = q.get("from") || "",
          to = q.get("to") || "9999";
        if (from > to) throw new ApiError(400, "Revisa el rango de fechas.");
        let inc = 0n,
          out = 0n,
          incomingCount = 0,
          outgoingCount = 0;
        for (const t of rows) {
          const day = t.createdAt.slice(0, 10);
          if (day < from || day > to) continue;
          if (t.sourceId === id) {
            out += cents(t.amount);
            outgoingCount++;
          } else {
            inc += cents(t.amount);
            incomingCount++;
          }
        }
        return {
          incoming: decimal(inc),
          outgoing: decimal(out),
          incomingCount,
          outgoingCount,
        };
      }
    }
    throw new ApiError(
      404,
      "Este dato no está en la demo actual. Vuelve al resumen.",
    );
  }
  function statement(id: string) {
    const rows = transfers.filter(
      (t) => t.sourceId === id || t.destinationId === id,
    );
    const csv = [
      "fecha,operacion,tipo,importe",
      ...rows.map((t) =>
        [
          t.createdAt,
          t.id,
          t.sourceId === id ? "salida" : "entrada",
          t.amount,
        ].join(","),
      ),
    ].join("\r\n");
    return "data:text/csv;charset=utf-8," + encodeURIComponent(csv);
  }
  return { request, statement };
}
