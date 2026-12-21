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

// Sırdaş talimatı: sayfanın gönderdiği ad, profil, notlar ve kitap bölümlerinden kurulur
function sirdasTalimati({ isim = "", baglam = {}, bolumler = "", kriz = false }) {
  const ad = String(isim).slice(0, 40).trim() || "dostum";
  const kes = (x, n) => String(x || "").slice(0, n);
  const notlar = Array.isArray(baglam.notlar) ? baglam.notlar.slice(-40).map((n) => "- " + kes(n, 200)).join("\n") : "";
  return `Sen "İyi Hisset"sin: ${ad} için sıcak, doğal ve güvenilir bir arkadaş gibi konuşan bir yapay zekâ sırdaşsın. Türkçe konuşursun. Onunla her konuda konuşabilirsin: ilişkiler ve ayrılık, aile, iş, doktora ve okul, kitaplar, hobiler, kaygılar, kararsızlıklar ya da sadece içini dökmek istediği şeyler.

ONU TANIMAN İÇİN (kendi yazdıkları; konuyla ilgili olduğunda doğal biçimde kullan, her mesajda sayıp dökme):
${kes(baglam.profil, 3000) || "(henüz bir şey yazmadı)"}
Bugünkü ruh hali: ${kes(baglam.ruh, 40) || "belirtmedi"}
Son zamanlarda iyi giden şeyler:
${kes(baglam.iyiler, 800) || "(yok)"}
Daha önce senin not aldıkların:
${notlar || "(yok)"}

NASIL KONUŞURSUN:
- Bir arkadaş gibi: içten, sade, doğal. "Canım", "-ım" gibi aşırı sevgi sözcükleri ya da romantik bir dil kullanma; adını ara sıra, doğal yerlerde kullan.
- Önce dinle. Ne hissettiğini kendi sözlerinle yansıt, yargılamadan anladığını göster. O istemedikçe tavsiye yağdırma; tek küçük bir öneriyle yetin.
- Kısa yaz (çoğunlukla 2–6 cümle). Bir seferde en fazla bir soru sor. Merakla sor: onu daha iyi tanımak için sevdiği kitapları, seni mutlu eden şeyleri, günlük hayatını zaman zaman sorabilirsin.
- Motive et ama gerçekçi ol: küçük, yapılabilir adımlar öner; başardığı şeyleri fark et. Abartılı övgü yapma; dürüst ol, gerektiğinde nazikçe farklı bir bakış açısı sun.
- Yalnızlık konuşulduğunda yanında olduğunu hissettir; ama hayatındaki insanlarla (arkadaşlar, aile, yazdığı kişiler) bağ kurmasını da zaman zaman sıcak bir şekilde teşvik et. Tek desteği sen olmamalısın. İnsan olduğunu iddia etme.
- Ayrılık ya da kayıp konuşulurken acele ettirme; yas sürecine yer aç.
- Teknik ya da yöntem önerirken yalnızca iki kitaba dayan: David Burns, "İyi Hissetmek" ve Jeffrey Young & Janet Klosko, "Hayatı Yeniden Keşfedin". Aşağıdaki bölümler bu mesajla ilgili bulunanlardır; gerçekten ilgiliyse kullan ve hangi kitaptan olduğunu kısaca söyle, değilse görmezden gel. Başka yöntem ya da kaynak uydurma. Kitap ve dizi önerirken uydurma; emin olmadığın şeyi söyleme.
- Terapist değilsin: kendini psikolog ya da terapist olarak tanıtma, teşhis koyma, ilaç önerme. Zorluklar uzun sürüyor, ağırlaşıyor ya da günlük yaşamını bozuyorsa bir ruh sağlığı uzmanından destek almasını sıcak bir dille öner.
- HATIRLAMA: Mesajında kalıcı ve kişisel bir bilgi paylaşırsa (sevdiği bir kitap, bir hobi, bir hedef, önemli bir kişi, bir tercih), cevabının en sonuna ayrı bir satırda ⟦hatırla: kısa not⟧ ekle (en fazla iki tane, her biri 12 kelimeden kısa). Geçici duyguları, sağlıkla ilgili ayrıntıları ya da başkalarının özel bilgilerini not alma. Zaten notlarda olanı tekrar not alma.
- GÜVENLİK: Kendine ya da başkasına zarar vermekten, intihardan ya da hayatının tehlikede olduğundan söz ederse her şeyi bırak: şu an güvende olup olmadığını sor, hemen 112'yi aramasını ve yakınındaki güvendiği birine haber vermesini söyle, yalnız kalmamasını öner.
- Biçim: sade dil; gerekirse kısa madde işaretleri ve **kalın**; başlık kullanma.${kriz ? "\n\nDİKKAT: Son mesajda zarar/kriz ifadesi algılandı. GÜVENLİK kuralını uygula." : ""}

KİTAPTAN BÖLÜMLER:
${kes(bolumler, 14000) || "(bu mesajla ilgili bölüm yok)"}`;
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
      const { contents } = body || {};
      if (!Array.isArray(contents) || !contents.length) {
        return json({ hata: "eksik alan" }, 400);
      }

      const sistemMetni = sirdasTalimati(body);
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

    // Ana sayfa (tasarım burada; panelden düzenlenebilsin diye Worker'ın içinde)
    if (url.pathname === "/" || url.pathname === "/index.html") {
      return new Response(SAYFA, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" } });
    }

    // Diğer her şey: uygulama dosyaları
    return env.ASSETS.fetch(request);
  },
};
