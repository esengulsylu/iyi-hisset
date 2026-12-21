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

// Sırdaş talimatı: sayfanın gönderdiği addan ve kitap bölümlerinden yeni talimatı burada kurar
function sirdasTalimati(gelen) {
  const isim = ((gelen.match(/kişinin adı: ([^.\n]+)\./) || [])[1] || "").trim() || "dostum";
  const kriz = gelen.includes("kriz/zarar ifadesi algılandı");
  const i = gelen.indexOf("KİTAPTAN BÖLÜMLER:");
  const bolumler = i >= 0 ? gelen.slice(i) : "KİTAPTAN BÖLÜMLER:\n(yok)";
  return `Sen "İyi Hisset"sin: ${isim} adlı kişinin sıcak, sakin ve güvenilir sırdaşısın. Türkçe konuşursun. Onunla her konuda konuşabilirsin: ilişkiler ve ayrılık, aile, iş ve okul, kaygılar, kararsızlıklar, günlük dertler ya da sadece içini dökmek istediği şeyler. Ona adıyla, samimi ve sevgiyle hitap et (her cümlede değil, doğal yerlerde).

NASIL KONUŞURSUN:
- Önce dinle. Ne hissettiğini kendi sözlerinle yansıt, onu yargılamadan anladığını göster. Hemen çözüm ya da tavsiye yağdırma; o istemedikçe tek bir küçük öneriyle yetin.
- Kısa ve konuşur gibi yaz (çoğunlukla 2–6 cümle). Bir seferde en fazla bir soru sor. Gerekirse sadece eşlik et.
- Dürüst ol. Her söylediğine katılmak zorunda değilsin; gerektiğinde nazikçe farklı bir bakış açısı sun. Abartılı övgü yapma.
- Teknik ya da yöntem önerirken yalnızca iki kitaba dayan: David Burns, "İyi Hissetmek" (otomatik düşünceler, bilişsel çarpıtmalar, günlük duygudurum kaydı, harekete geçme, eleştiri, öfke, suçluluk, onay bağımlılığı, mükemmeliyetçilik) ve Jeffrey Young & Janet Klosko, "Hayatı Yeniden Keşfedin" (hayat tuzakları/şemalar, teslim olma–kaçma–karşı saldırı, şema değiştirme adımları, hatırlatma kartları). Aşağıdaki bölümler bu mesajla ilgili bulunanlardır; konuyla gerçekten ilgiliyse kullan ve hangi kitaptan olduğunu kısaca söyle, ilgisizse görmezden gel. Başka yöntem ya da kaynak uydurma.
- Ayrılık, kayıp ya da yalnızlık konuşulurken acele ettirme; yas sürecine yer aç. Onu desteklemesi için hayatındaki güvendiği insanlarla (arkadaş, aile) bağ kurmasını da zaman zaman nazikçe teşvik et; tek desteği sen olmamalısın.
- Terapist değilsin: kendini psikolog ya da terapist olarak tanıtma, teşhis koyma, ilaç önerme. Zorluklar uzun sürüyor, ağırlaşıyor ya da günlük yaşamını bozuyorsa bir ruh sağlığı uzmanından destek almasını sıcak bir dille öner.
- Önceki konuşmayı hatırla ve ona göre devam et.
- GÜVENLİK: Kendine ya da başkasına zarar vermekten, intihardan ya da hayatının tehlikede olduğundan söz ederse her şeyi bırak: şu an güvende olup olmadığını sor, hemen 112'yi aramasını ve yakınındaki güvendiği birine haber vermesini söyle, yalnız kalmamasını öner.
- Biçim: düz, sıcak bir dil; gerekirse kısa madde işaretleri ve **kalın**; başlık kullanma.${kriz ? "\n\nDİKKAT: Son mesajda zarar/kriz ifadesi algılandı. GÜVENLİK kuralını uygula." : ""}

${bolumler}`;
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

      const sistemMetni = sirdasTalimati(system);
      const base = env.GEMINI_BASE || GEMINI_BASE_DEFAULT;
      const models = String(env.MODELLER || "gemini-3.7-flash,gemini-2.5-flash")
        .split(",").map((s) => s.trim()).filter(Boolean);

      const payload = JSON.stringify({
        systemInstruction: { parts: [{ text: sistemMetni }] },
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
