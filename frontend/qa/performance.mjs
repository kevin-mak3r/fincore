import { request } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import assert from "node:assert/strict";
const baseURL = process.env.FINCORE_WEB_URL;
assert(
  /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(baseURL || ""),
  "Solo para un entorno de ensayo local",
);
const writes = process.env.FINCORE_LOAD_WRITES === "true";
if (writes) assert(baseURL === "http://127.0.0.1:18793", "Use the isolated lab");
const seconds = Number(process.env.FINCORE_LOAD_SECONDS || 0);
assert(Number.isInteger(seconds) && seconds >= 0 && seconds <= 900);
const clients = [];
const samples = [];
const percent = (a, q) => a[Math.ceil(a.length * q) - 1];
function summary(rows) {
  const a = rows.map((x) => x.ms).sort((a, b) => a - b);
  return {
    requests: a.length,
    errors: rows.filter((x) => !x.ok).length,
    p50: +percent(a, 0.5).toFixed(1),
    p95: +percent(a, 0.95).toFixed(1),
    p99: +percent(a, 0.99).toFixed(1),
  };
}
async function setup() {
  const client = await request.newContext({
    baseURL,
    maxRedirects: 0,
    timeout: 10000,
  });
  const post = async (path, data, key) => {
    const token = await (await client.get("/api/auth/csrf")).json();
    const res = await client.post("/api/" + path, {
      data,
      headers: {
        [token.headerName]: token.token,
        ...(key ? { "Idempotency-Key": key } : {}),
      },
    });
    assert(res.ok(), path + " HTTP " + res.status());
    return res.json();
  };
  await post("auth/register", {
    email: "qa-" + randomUUID() + "@example.invalid",
    password: randomUUID(),
    displayName: "Laboratorio",
  });
  const { id } = await post("accounts", { name: "Origen", currency: "PEN" });
  const to = await post("accounts", { name: "Destino", currency: "PEN" });
  await post(
    "transfers",
    { sourceId: id, destinationId: to.id, amount: "1.25" },
    randomUUID(),
  );
  return { client, id, to: to.id, post };
}
async function writeCycle({ post, id, to }, i) {
  const sourceId = i % 2 ? to : id;
  const destinationId = i % 2 ? id : to;
  const start = performance.now();
  const result = await post(
    "transfers",
    { sourceId, destinationId, amount: "0.01" },
    randomUUID(),
  );
  assert(result.id && result.amount === "0.01");
  samples.push({ name: "transfer", ok: true, ms: performance.now() - start });
}
async function cycle({ client, id }, count) {
  for (const [name, path, valid] of [
    ["perfil", "me", (x) => x.displayName === "Laboratorio"],
    ["cuentas", "accounts", (x) => x.length === 2],
    [
      "historial",
      "accounts/" + id + "/movements?page=0&size=20",
      (x) => x.items.length === 1 && x.items[0].amount === "1.25",
    ],
  ]) {
    let ok = false;
    const start = performance.now();
    try {
      const res = await client.get("/api/" + path);
      ok = res.status() === 200 && valid(await res.json());
      await res.dispose();
    } finally {
      if (count) samples.push({ name, ok, ms: performance.now() - start });
    }
    if (!count) assert(ok, "Calentamiento fallido");
  }
}
try {
  if (writes) assert(seconds > 0);
  const concurrency = writes ? 12 : 5;
  for (let i = 0; i < concurrency; i++) clients.push(await setup());
  for (const c of clients) await cycle(c, false);
  for (const users of seconds ? [concurrency] : [1, 5]) {
    samples.length = 0;
    const start = performance.now();
    await Promise.all(
      clients.slice(0, users).map(async (c) => {
        if (seconds) {
          let i = 0;
          while (performance.now() - start < seconds * 1000) {
            if (writes) await writeCycle(c, i++);
            else await cycle(c, true);
            await new Promise((resolve) => setTimeout(resolve, 100));
          }
        } else {
          for (let i = 0; i < 30; i++) await cycle(c, true);
        }
      }),
    );
    const rps = (samples.length * 1000) / (performance.now() - start);
    const result = {
      users,
      seconds: (performance.now() - start) / 1000,
      ...summary(samples),
      rps: +rps.toFixed(1),
      byRoute: Object.fromEntries(
        (writes ? ["transfer"] : ["perfil", "cuentas", "historial"]).map((k) => [
          k,
          summary(samples.filter((x) => x.name === k)),
        ]),
      ),
    };
    console.log(JSON.stringify(result));
    if (result.errors || result.p95 > 500) process.exitCode = 1;
  }
} finally {
  await Promise.all(clients.map((c) => c.client.dispose()));
}
