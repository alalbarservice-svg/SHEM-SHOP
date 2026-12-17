import { api } from "./api.js";
// Browser cache policy for static files. Code files that Vite names with a content hash never change under the same
// name, so they are cached for a year; fixed-name images get a day plus background refresh; HTML stays revalidated.
const HASHED_CODE = /^\/(assets|admin-private)\/[\w.-]+-[A-Za-z0-9_-]{8}\.(js|css|wasm|woff2?)$/;
const STATIC_IMAGE = /^\/assets\/[\w./-]+\.(png|jpe?g|webp|avif|svg|gif|ico)$/;
function cachePolicy(pathname, method, response) {
  if (response.status !== 200 || !["GET", "HEAD"].includes(method)) return response;
  const value = HASHED_CODE.test(pathname)
    ? "public, max-age=31536000, immutable"
    : STATIC_IMAGE.test(pathname)
      ? "public, max-age=86400, stale-while-revalidate=604800"
      : null;
  if (!value) return response;
  const headers = new Headers(response.headers);
  headers.set("cache-control", value);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/payment/")) return api(request, env);
    if (url.pathname.startsWith("/media/")) {
      const key = url.pathname.slice(7);
      if (
        !/^products\/[a-zA-Z0-9.-]+$/.test(key) ||
        !["GET", "HEAD"].includes(request.method)
      )
        return new Response("Not found", { status: 404 });
      const object = await env.BUCKET?.get(key);
      if (!object) return new Response("Not found", { status: 404 });
      return new Response(request.method === "HEAD" ? null : object.body, {
        headers: {
          "content-type":
            object.httpMetadata?.contentType || "application/octet-stream",
          // WebP variants have unique, never-rewritten names (products/<uuid>-<w>.webp).
          "cache-control": /^products\/[a-zA-Z0-9-]+-\d{2,4}\.webp$/.test(key)
            ? "public,max-age=31536000,immutable"
            : "public,max-age=86400",
          "x-content-type-options": "nosniff",
        },
      });
    }
    const response = await env.ASSETS.fetch(request);
    const acceptsHtml = request.headers.get("accept")?.includes("text/html");

    if (
      response.status !== 404 ||
      !acceptsHtml ||
      !["GET", "HEAD"].includes(request.method)
    ) {
      return cachePolicy(url.pathname, request.method, response);
    }

    const indexUrl = new URL(request.url);
    indexUrl.pathname = "/index.html";
    indexUrl.search = "";
    return env.ASSETS.fetch(new Request(indexUrl, request));
  },
};
