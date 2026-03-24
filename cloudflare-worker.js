export default {
  async fetch(request) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const corsHeaders = {
      "Access-Control-Allow-Origin": origin || "*",
      "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400",
      "Vary": "Origin"
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }
    if (url.pathname === "/" || url.pathname === "/health") {
      return new Response("OK", { headers: corsHeaders });
    }
    if (url.pathname === "/translate" && request.method === "POST") {
      try {
        const body = await request.json();
        const q = (body.q || "").toString().trim();
        const source = (body.source || "").toString().trim();
        const target = (body.target || "").toString().trim();
        const format = (body.format || "text").toString();

        if (!q || !source || !target) {
          return new Response(JSON.stringify({ error: "Missing q/source/target" }), {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" }
          });
        }

        const upstream = "https://translate.terraprint.co/translate";
        const upstreamRes = await fetch(upstream, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ q, source, target, format })
        });
        const data = await upstreamRes.json().catch(() => ({}));
        if (!upstreamRes.ok) {
          return new Response(JSON.stringify({
            error: data?.error || `LibreTranslate error (${upstreamRes.status})`
          }), {
            status: 502,
            headers: { ...corsHeaders, "Content-Type": "application/json" }
          });
        }

        return new Response(JSON.stringify({
          translatedText: data?.translatedText || "",
          source: "LibreTranslate (via Worker)"
        }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      } catch (err) {
        return new Response(JSON.stringify({ error: err?.message || "Worker error" }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }
    }
    return new Response(JSON.stringify({ error: "Not found" }), {
      status: 404,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  }
}
