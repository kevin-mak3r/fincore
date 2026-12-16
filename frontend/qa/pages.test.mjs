import test from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "../functions/api/[[path]].js";
const env = { FINCORE_API_ORIGIN: "https://demo.onrender.com" };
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
          headers: { Origin: "https://other.invalid" },
        }),
      })
    ).status,
    403,
  );
});
test("la sesión y CSRF se conservan sin reenviar cookies ajenas", async (t) => {
  t.mock.method(globalThis, "fetch", async (target, init) => {
    assert.equal(target, env.FINCORE_API_ORIGIN + "/api/accounts?page=1");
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
    (await onRequest({ env, request: new Request(url) })).status,
    502,
  );
});
