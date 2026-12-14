const allowed = path => /^(?:games\/[0-9]+(?:\/(?:live|days|updates|charts))?|series)$/.test(path);

export async function onRequest({ request, env, params, waitUntil }) {
  if (request.method !== "GET") return new Response("Method not allowed", { status: 405 });
  const segments = Array.isArray(params.path) ? params.path : String(params.path || "").split("/");
  const path = segments.filter(Boolean).join("/");
  if (!allowed(path)) return new Response("Not found", { status: 404 });

  const incoming = new URL(request.url);
  const upstream = new URL("https://roterminal.co/api/v1/" + path);
  upstream.search = incoming.search;

  const cacheKey = new Request(incoming.toString(), { method: "GET" });
  const cache = caches.default;
  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  const headers = new Headers({ Accept: "application/json" });
  if (env.ROTERMINAL_API_KEY) headers.set("Authorization", "Bearer " + env.ROTERMINAL_API_KEY);

  const response = await fetch(upstream.toString(), { headers });
  const outputHeaders = new Headers(response.headers);
  outputHeaders.set("Content-Type", "application/json; charset=utf-8");
  outputHeaders.set("Cache-Control", "public, max-age=0, s-maxage=" + (path.endsWith("/live") ? "10" : path.endsWith("/updates") || path.endsWith("/charts") ? "3600" : "1800"));
  outputHeaders.set("X-Analytics-Source", "RoTerminal");

  const output = new Response(response.body, { status: response.status, headers: outputHeaders });
  if (response.ok) waitUntil(cache.put(cacheKey, output.clone()));
  return output;
}
