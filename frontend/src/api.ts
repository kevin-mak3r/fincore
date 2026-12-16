import { createDemo } from "./demo";
export interface User {
  id: string;
  email: string;
  displayName: string;
  role: string;
}
export interface Account {
  id: string;
  name: string;
  currency: string;
  balance: string;
}
export interface Transfer {
  id: string;
  sourceId: string;
  destinationId: string;
  amount: string;
  createdAt: string;
}
export interface Page {
  items: Transfer[];
  page: number;
  size: number;
  hasNext: boolean;
}
export interface EventRow {
  id: string;
  action: string;
  createdAt: string;
}
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const demo = /^\/demo\/?$/.test(globalThis.location?.pathname ?? "")
  ? createDemo()
  : null;
export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
  key?: string,
): Promise<T> {
  if (demo) return demo.request(path, method, body, key) as T;
  const headers: Record<string, string> = { Accept: "application/json" };
  if (method !== "GET") {
    const csrf = await api<{ token: string; headerName: string }>("/auth/csrf");
    headers[csrf.headerName] = csrf.token;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (key) headers["Idempotency-Key"] = key;
  }
  const response = await fetch("/api" + path, {
    signal:
      path === "/me" && method === "GET"
        ? AbortSignal.timeout(90000)
        : undefined,
    method,
    headers,
    credentials: "same-origin",
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new ApiError(
      response.status,
      error.message || "No se pudo completar la solicitud.",
    );
  }
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  return text ? JSON.parse(text) : (undefined as T);
}
export function money(value: string, currency: string) {
  const [whole, fraction = ""] = String(value).split(".");
  return (
    new Intl.NumberFormat("es-PE", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
    })
      // BigInt("-0") loses the sign for amounts between -1 and 0.
      .formatToParts(whole === "-0" ? -0 : BigInt(whole))
      .map((p) =>
        p.type === "fraction" ? fraction.padEnd(2, "0").slice(0, 2) : p.value,
      )
      .join("")
  );
}
export const date = (value: string) =>
  new Intl.DateTimeFormat("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
