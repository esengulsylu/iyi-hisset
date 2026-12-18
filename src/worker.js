// İyi Hisset — özel kullanım için Cloudflare Worker
// Görevleri: 1) gizli anahtarı kontrol etmek, 2) kitap verisini sadece anahtarla vermek,
// 3) Gemini'ye giden isteği API anahtarını gizleyerek iletmek.

const GEMINI_BASE_DEFAULT = "https://generativelanguage.googleapis.com/v1beta";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

function keyOk(request, env) {
  const k = request.headers.get("x-erisim") || new URL(request.url).searchParams.get("k");
  return !!env.ERISIM_ANAHTARI && k === env.ERISIM_ANAHTARI;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Kitap verisi: sadece doğru anahtarla
    if (url.pathname === "/veri/kitaplar.json") {
      if (!keyOk(request, env)) return json({ hata: "erişim yok" }, 403);
      return env.ASSETS.fetch(new Request(new URL("/_k/kitaplar.json", url), request));
    }
    if (url.pathname.startsWith("/_k/")) return json({ hata: "bulunamadı" }, 404);

    if (url.pathname === "/manifest.webmanifest") {
      const k = keyOk(request, env) ? url.searchParams.get("k") : "";
      return new Response(JSON.stringify({
        name: "İyi Hisset", short_name: "İyi Hisset", lang: "tr",
        start_url: k ? "/?k=" + encodeURIComponent(k) : "/",
        display: "standalone", background_color: "#F4EFE8", theme_color: "#F4EFE8",
        icons: [
          { src: "/ikon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/ikon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
        ],
      }), { headers: { "content-type": "application/manifest+json; charset=utf-8" } });
    }

    if (url.pathname === "/api/kontrol") {
      return json({ ok: keyOk(request, env) }, keyOk(request, env) ? 200 : 403);
    }

    if (url.pathname === "/api/sohbet" && request.method === "POST") {
      if (!keyOk(request, env)) return json({ hata: "erişim yok" }, 403);
      if (!env.GEMINI_API_KEY) return json({ hata: "GEMINI_API_KEY tanımlı değil" }, 500);

      let body;
      try { body = await request.json(); } catch { return json({ hata: "geçersiz istek" }, 400); }
      const { system, contents } = body || {};
      if (!Array.isArray(contents) || !contents.length || typeof system !== "string") {
        return json({ hata: "eksik alan" }, 400);
      }

      const base = env.GEMINI_BASE || GEMINI_BASE_DEFAULT;
      const models = String(env.MODELLER || "gemini-3.7-flash,gemini-2.5-flash")
        .split(",").map((s) => s.trim()).filter(Boolean);

      const payload = JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        generationConfig: { temperature: 0.7, maxOutputTokens: 2048 },
      });

      let last = null;
      for (const model of models) {
        // Model yanıt vermeye 20 sn içinde başlamazsa sıradakine geç
        const ac = new AbortController();
        const zaman = setTimeout(() => ac.abort(), 20000);
        let r;
        try {
          r = await fetch(`${base}/models/${model}:streamGenerateContent?alt=sse`, {
            method: "POST",
            headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
            body: payload,
            signal: ac.signal,
          });
        } catch (e) {
          clearTimeout(zaman);
          last = { status: 504, text: "zaman aşımı", model };
          continue;
        }
        clearTimeout(zaman);
        if (r.ok) {
          return new Response(r.body, {
            headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store", "x-model": model },
          });
        }
        last = { status: r.status, text: (await r.text()).slice(0, 500), model };
        // Model yoksa, yoğunsa ya da kota dolduysa sıradaki modeli dene; anahtar hatasında dur
        if (r.status === 401 || r.status === 403) break;
      }
      const status = last?.status === 429 ? 429 : 502;
      return json({ hata: status === 429 ? "kota" : "model", ayrinti: last }, status);
    }

    // Diğer her şey: uygulama dosyaları
    return env.ASSETS.fetch(request);
  },
};
