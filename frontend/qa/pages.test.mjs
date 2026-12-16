import test from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "../functions/api/[[path]].js";
const env = {
  FINCORE_PROXY_SECRET: "a".repeat(64),
  FINCORE_API_ORIGIN: "https://demo.onrender.com",
};
const url = "https://example.invalid/api/accounts?page=1";
test("sin configuración o con origen externo no se reenvía", async () => {
  assert.equal(
    (await onRequest({ env: {}, request: new Request(url) })).status,
    503,
  );
  assert.equal(
    (
      await onRequest({
        env,
        request: new Request(url, {
          method: "POST",
          headers: {
            "CF-Connecting-IP": "192.0.2.1",
            Origin: "https://other.invalid",
          },
        }),
      })
    ).status,
    403,
  );
});
test("la sesión y CSRF se conservan sin reenviar cookies ajenas", async (t) => {
  t.mock.method(globalThis, "fetch", async (target, init) => {
    assert.equal(target, env.FINCORE_API_ORIGIN + "/api/accounts?page=1");
    assert.equal(init.headers.get("X-FinCore-Proxy"), env.FINCORE_PROXY_SECRET);
    assert.equal(init.headers.get("X-FinCore-Client"), "192.0.2.1");
    assert.equal(init.headers.get("Cookie"), "JSESSIONID=example");
    assert.equal(init.headers.get("X-CSRF-TOKEN"), "test");
    assert.equal(init.headers.get("Idempotency-Key"), "retry");
    return new Response("ok", {
      headers: { "Set-Cookie": "JSESSIONID=next; HttpOnly; Secure" },
    });
  });
  const request = new Request(url, {
    method: "POST",
    headers: {
      "CF-Connecting-IP": "192.0.2.1",
      "X-FinCore-Proxy": "ignored",
      "X-FinCore-Client": "ignored",
      Origin: new URL(url).origin,
      Cookie: "x=1; JSESSIONID=example",
      "X-CSRF-TOKEN": "test",
      "Idempotency-Key": "retry",
    },
  });
  const result = await onRequest({ env, request });
  assert.equal(await result.text(), "ok");
  assert.match(result.headers.get("Set-Cookie"), /HttpOnly/);
  assert.match(result.headers.get("Cache-Control"), /no-store/);
});
test("rechaza redirecciones del servidor", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.redirect("https://example.invalid"),
  );
  assert.equal(
    (
      await onRequest({
        env,
        request: new Request(url, {
          headers: { "CF-Connecting-IP": "192.0.2.1" },
        }),
      })
    ).status,
    502,
  );
});

test("sin secreto o identidad de borde no se contacta el origen", async (t) => {
  const upstream = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response("unexpected"),
  );
  const request = new Request(url);
  assert.equal(
    (await onRequest({ request, env: { ...env, FINCORE_PROXY_SECRET: "" } }))
      .status,
    503,
  );
  assert.equal((await onRequest({ request, env })).status, 403);
  assert.equal(upstream.mock.callCount(), 0);
});
