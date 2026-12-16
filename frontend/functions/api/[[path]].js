// Same-origin Pages Function. The upstream is a server-side binding, never user input.
export async function onRequest({ request, env }) {
  const origin = env.FINCORE_API_ORIGIN;
  const url = new URL(request.url);
  const fail = (status) =>
    new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  if (!/^https:\/\/[a-z0-9-]+\.onrender\.com$/.test(origin)) return fail(503);
  if (!url.pathname.startsWith("/api/")) return fail(404);
  if (
    !["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"].includes(request.method)
  )
    return fail(405);
  const secret = env.FINCORE_PROXY_SECRET;
  if (typeof secret !== "string" || !/^[0-9a-f]{64}$/.test(secret))
    return fail(503);
  const client = request.headers.get("CF-Connecting-IP");
  if (!client || !/^[0-9a-fA-F:.]{2,45}$/.test(client)) return fail(403);
  const headers = new Headers();
  headers.set("X-FinCore-Proxy", secret);
  headers.set("X-FinCore-Client", client);
  for (const name of [
    "Accept",
    "Content-Type",
    "X-CSRF-TOKEN",
    "Idempotency-Key",
  ]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const session = request.headers
    .get("Cookie")
    ?.split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith("JSESSIONID="));
  if (session) headers.set("Cookie", session);
  if (
    !["GET", "HEAD"].includes(request.method) &&
    request.headers.get("Origin") !== url.origin
  )
    return fail(403);
  try {
    const result = await fetch(origin + url.pathname + url.search, {
      method: request.method,
      headers,
      body: request.body,
      redirect: "manual",
    });
    if (result.status >= 300 && result.status < 400) return fail(502);
    const response = new Response(result.body, result);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch {
    return fail(502);
  }
}
