# İyi Hisset — kurulum (yaklaşık 15 dakika, ücretsiz)

Sadece sen ve erkek arkadaşın için, Burns'ün *İyi Hissetmek* ve Young & Klosko'nun *Hayatı Yeniden Keşfedin* kitaplarından yararlanan sohbet uygulaması.
Link ile açılır, ilk açılışta adı sorar, sohbetler her kişinin kendi telefonunda kalır.

## 1. Gemini API anahtarı al (ücretsiz)
1. https://aistudio.google.com adresine Google hesabınla gir.
2. **Get API key → Create API key** ile bir anahtar oluştur ve kopyala.
3. **Faturalandırma (billing) açma.** Açarsan ücretsiz katman ücretliye döner.

## 2. Cloudflare'a bağla (terminalsiz)
1. Cloudflare panelinde **Workers & Pages → Create → Import a repository**.
2. GitHub'dan `iyi-hisset` deposunu seç. Ayarları değiştirmeden **Deploy** de.
3. Deploy bitince Worker'ın sayfasında **Settings → Variables and Secrets → Add**:
   - Type **Secret**, adı `GEMINI_API_KEY`, değeri Gemini anahtarın.
   - Type **Secret**, adı `ERISIM_ANAHTARI`, değeri linkteki gizli kelime.
   - **Deploy** ile kaydet.
4. Worker'ın adresi `https://iyi-hisset.HESABIN.workers.dev` biçimindedir.

## 3. Linki paylaş
WhatsApp'tan şu biçimde gönder:

```
https://iyi-hisset.HESABIN.workers.dev/?k=yg6p9utkXKOkvGvM2iMlM6Gx
```

Linke tıklayınca uygulama açılır ve adını sorar. Telefonda **Paylaş → Ana Ekrana Ekle** (iPhone) ya da **⋮ → Ana ekrana ekle** (Android) ile uygulama gibi kullanabilirsiniz.

## Bilmen gerekenler
- **Mahremiyet:** Sohbetler yalnızca telefonda saklanır. Ancak her mesaj cevap için Gemini'ye gider. Ücretsiz katmanda Google bu içerikleri ürün geliştirmek için kullanabilir ve insanlar okuyabilir.
- **Link gizli kalmalı:** Linki alan herkes girebilir. Biri ele geçirirse `npx wrangler secret put ERISIM_ANAHTARI` ile yeni bir kelime koy ve yeni linki gönder.
- **Kota:** Ücretsiz katmanın dakikalık ve günlük sınırları var. Dolarsa uygulama "biraz bekle" der.
- **Model:** `wrangler.toml` içindeki `MODELLER` satırından değiştirilebilir. İlk model bulunamazsa sıradaki denenir.
- **Güvenlik:** Kriz ifadelerinde uygulama alıştırmayı bırakır ve 112'yi gösterir. Üstteki **Acil** düğmesi her zaman oradadır. Bu bir terapi değildir.
- Kitap metinleri `public/_k/kitaplar.json` içinde. Sadece doğru anahtarla açılırlar. Bu yüzden projeyi herkese açık bir GitHub deposuna koyma.

## Bilgisayarda denemek için
`.dev.vars` dosyası oluştur (içine `GEMINI_API_KEY=...` ve `ERISIM_ANAHTARI=...`) ve `npx wrangler dev` çalıştır.
