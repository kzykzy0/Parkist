# Parkist — İstanbul park yeri ayırtma ve kiralama sitesi

Çok sayfalı statik site. Derleme adımı yok; klasörü olduğu gibi GitHub Pages, Netlify, Vercel ya da Cloudflare Pages'e yükleyebilirsin.

- `config.js` boşsa **demo modu**: hesaplar, ilanlar ve rezervasyonlar yalnızca o tarayıcıda tutulur, SMS kodu ekranda görünür, ödeme alınmaz.
- Supabase bilgileri girilince **canlı mod**: gerçek hesaplar (SMS ile giriş), herkesin gördüğü ilanlar, sunucuda fiyat hesabı ve doluluk kontrolü.
- `payments: 'iyzico'` yapıp Edge Function'ları kurunca gerçek ödeme.

Sayfanın altındaki rozet hangi modda olduğunu gösterir: “Demo modu” ya da “Canlı mod”.

## Klasör yapısı

| Dosya | Ne işe yarar |
|---|---|
| `index.html`, `ara.html`, `kirala.html`, `rezervasyonlar.html` | Ana sayfa, arama + harita, ilan verme, rezervasyonlar |
| `panel.html` + `assets/panel.js` | Sahip paneli: ilanlar, talepler, müsaitlik takvimi, kazanç, IBAN, doğrulama, hesap türü, yönetici |
| `nasil-calisir.html`, `garanti.html`, `uygulama.html`, `kurumsal.html`, `sss.html` | Bilgi sayfaları |
| `kvkk.html`, `kullanim-kosullari.html`, `mesafeli-satis.html`, `iptal-iade.html`, `cerez-politikasi.html` | Hukuki metin taslakları |
| `config.js` | Supabase ve ödeme ayarları |
| `assets/app.js` | Tüm site mantığı (veri katmanı, giriş, harita, ödeme, çerez onayı) |
| `assets/data.js` | Demo ilanları, semtler, stadyumlar, havalimanları |
| `assets/site.css` | Stiller |
| `vendor/` | Leaflet (harita) ve supabase-js — CDN'e bağımlı değil |
| `supabase/schema.sql`, `supabase/seed.sql` | Veritabanı şeması, güvenlik kuralları, örnek ilanlar |
| `supabase/functions/` | iyzico ödeme fonksiyonları |
| `src/`, `build.py` | Sayfa kaynakları. Ortak menü/footer ve hukuki metinler buradan üretilir |

### Bir metni değiştirmek
Sayfa gövdeleri `src/` klasöründe. Değiştirdikten sonra:
```bash
python3 build.py
```
Şirket unvanı, adres, MERSİS, e-posta gibi bilgiler `build.py` içindeki `CO` sözlüğünde; hukuki metinlerin hepsi buradan doldurulur. Şu an **örnek değerler** var.

## 1) Yerelde çalıştırma
```bash
cd parkist
python3 -m http.server 8080      # sonra http://localhost:8080
```

## 2) GitHub Pages'e yükleme
1. GitHub'da yeni bir depo aç (ör. `parkist`).
2. Bu klasördeki her şeyi depoya yükle (`.nojekyll` dosyası dahil).
3. **Settings → Pages → Branch: main / root** seç. Birkaç dakika sonra site `https://KULLANICI.github.io/parkist/` adresinde açılır.

## 3) Supabase'i açma (hesaplar ve ortak veritabanı)
1. https://supabase.com → **New project**. Bölge olarak Frankfurt'u seç (KVKK açısından Avrupa önerilir; yurt dışı aktarım için aydınlatma metnindeki m. 9 notunu avukatınla netleştir).
2. **SQL Editor**'de sırayla `supabase/schema.sql` ve `supabase/seed.sql` dosyalarını çalıştır.
3. **Project Settings → API**'den *Project URL* ve **anon public** anahtarı kopyala, `config.js`'e yapıştır.
4. **Authentication → URL Configuration → Site URL**: yayın adresin (ör. `https://KULLANICI.github.io/parkist`).
5. **SMS ile giriş:** Authentication → Sign In / Providers → **Phone**'u aç ve bir SMS sağlayıcısı bağla. Supabase'in hazır desteklediği sağlayıcılar Twilio, MessageBird, Vonage ve Textlocal. Netgsm veya İleti Merkezi gibi yerli bir sağlayıcı kullanmak istersen **Send SMS Hook** ile kendi fonksiyonunu bağlaman gerekir.
6. Sayfayı yenile; footer'daki rozet “Canlı mod” olmalı.

### Veritabanı neyi garanti ediyor
- **Fiyat sunucuda hesaplanır** (`create_booking`). İstemci tutarı değiştiremez; promosyon kodları da sunucuda doğrulanır (`promos` tablosu).
- **Doluluk kontrolü:** Aynı saatlere park yerinin kapasitesinden fazla rezervasyon alınmaz. 20 dakikadan eski ödenmemiş rezervasyonlar yer tutmaz.
- **Adres gizliliği:** İlanın açık adresi, giriş talimatı ve telefonu herkese açık değildir; yalnızca rezervasyon yapan sürücünün kaydına kopyalanır.
- **Satır güvenliği (RLS):** Herkes yalnızca kendi rezervasyonunu görür; ilan sahibi kendi ilanlarına gelen rezervasyonları görür. Rezervasyon tablosuna doğrudan yazılamaz, yalnızca fonksiyonlarla değişir.
- Yeni promosyon kodu: `insert into promos(code,percent) values ('KOD',15);`

Bu kurallar, Supabase'in varsayılan yetkileri taklit edilerek yerel bir PostgreSQL 16 üzerinde test edildi.

## 3B) Park yeri sahibi özellikleri

### Sahip paneli (`panel.html`)
| Sekme | Ne yapar |
|---|---|
| İlanlarım | Tüm ilanlar; yayına alma/kaldırma, anında onay anahtarı, fiyat ve kapasite düzenleme, fotoğraflar (en fazla 6, ilki kapak) |
| Talepler | Onay bekleyen, yaklaşan ve geçmiş rezervasyonlar. Talebi onayla ya da notla reddet. 24 saat içinde yanıtlanmayan talep düşer |
| Müsaitlik takvimi | Haftalık açık günler ve saatler; aylık takvimde günü tek dokunuşla kapatma; belirli saat aralığını kapatma |
| Kazanç | Bu ay hak edilen, aktarım bekleyen, yaklaşan ve aktarılan tutarlar; rezervasyon bazında döküm; CSV indir |
| Ödeme bilgisi | IBAN (TR + mod-97 kontrolü) ve hesap sahibi |
| Doğrulama | Kimlik ve her ilan için tapu / kira sözleşmesi / site yönetimi onay yazısı yükleme |
| Hesap türü | Bireysel, site yönetimi, işletme. Site ve işletme hesaplarında bir ilanın ayarlarıyla toplu park yeri oluşturma (en fazla 50) |
| Yönetici | Yalnızca `admins` tablosundakiler görür: belge onay/ret, aktarım bekleyen sahipler, aktarımı referansla kaydetme |

Demo modunda karşı tarafın işlemleri simülasyon butonlarıyla denenir: “örnek talep gelsin”, “sahip onayladı / reddetti”. Yönetici sekmesi demo modunda herkese açıktır.

### Onay akışı
- **Anında onay:** sürücü öder, rezervasyon kesinleşir.
- **Sahip onaylar:** sürücü talep gönderir, ödeme alınmaz → sahip 24 saat içinde onaylar → sürücü 12 saat içinde öder (iyzico açıksa “Ödemeyi tamamla” butonu) → reddedilirse ya da süre dolarsa ücret alınmaz.
- Bekleyen talepler 24 saat boyunca yer tutar; onay anında doluluk yeniden kontrol edilir.

### Müsaitlik kuralları (sunucuda da kontrol edilir)
- Kapalı günlere ve kapatılan tarihlere rezervasyon alınmaz.
- Saat sınırı olan park yerlerinde giriş ve çıkış aynı gün ve açık saatler içinde olmalı. Saatler İstanbul saatine göre hesaplanır.
- Arama sonuçlarında seçilen saatlerde kapalı olan park yerleri gösterilmez.

### Dosyalar
- `spot-photos` (herkese açık): ilan fotoğrafları. Tarayıcıda 1280 px'e küçültülüp JPEG olarak yüklenir.
- `verification-docs` (gizli): doğrulama belgeleri. Yalnızca sahibi ve yönetici okur; yönetici 5 dakikalık imzalı bağlantıyla açar.
Bucket'lar ve kuralları `schema.sql` içinde oluşturulur.

### Yönetici ekleme
Supabase → Authentication → Users'tan kendi kullanıcı kimliğini (UUID) kopyala, SQL Editor'de:
```sql
insert into public.admins values ('KULLANICI-UUID');
```
Belge onaylandığında: kimlik → profilde `id_verified`, tapu/kira/yönetim → ilanda `verified` (“Belgesi doğrulandı” etiketi).

### Aktarımlar
Sahibe kalan tutar = park ücreti × (1 − %15). İndirimleri platform karşılar. Yönetici sekmesi bitmiş ve ödenmiş rezervasyonları sahip bazında toplar. Bankadan EFT/FAST gönderdikten sonra referansı girip “Aktarıldı” olarak işaretlersin. İyzico Pazaryeri'ne geçince bu adım otomatik olur.

### Önceki sürümden güncelleme
`schema.sql`'i yeniden çalıştırman yeterli; yeni sütunlar ve tablolar eklenir, mevcut veri silinmez. Örnek ilanları yeni alanlarla yeniden yüklemek istersen önce `delete from spots where owner_id is null;` çalıştır (rezervasyonu olan örnek ilanlar silinmez), sonra `seed.sql`.

## 4) iyzico ile gerçek ödeme
1. iyzico'da **sandbox (test) hesabı** aç; API anahtarı ve gizli anahtarı al.
2. Supabase CLI'yi kur (https://supabase.com/docs/guides/cli), sonra bu klasörde:
```bash
supabase init                      # mevcut supabase/ klasörünü korur, config.toml ekler
supabase login
supabase link --project-ref PROJE_REF
supabase secrets set IYZICO_API_KEY=... IYZICO_SECRET_KEY=... \
  IYZICO_BASE_URL=https://sandbox-api.iyzipay.com \
  SITE_URL=https://KULLANICI.github.io/parkist \
  SITE_ORIGIN=https://KULLANICI.github.io
supabase functions deploy iyzico-checkout
supabase functions deploy iyzico-callback --no-verify-jwt
```
3. SQL Editor'de: `update app_settings set value='false' where key='demo_payments';`
4. `config.js` → `payments: 'iyzico'`.
5. iyzico dokümanındaki test kartlarıyla dene. Akış: Öde ve ayırt → iyzico ödeme sayfası → `iyzico-callback` sonucu iyzico'dan tekrar sorgular, tutarı ve sepet kodunu doğrular → rezervasyon “Onaylandı” olur → sürücü Rezervasyonlarım sayfasına döner.
6. Canlıya geçerken `IYZICO_BASE_URL=https://api.iyzipay.com` ve canlı anahtarları gir.

**Gizli anahtarlar** yalnızca `supabase secrets` içinde durur; `config.js`'e veya depoya asla koyma.

### Bilmen gerekenler
- **TC kimlik no:** iyzico alıcı için kimlik numarası istiyor. Fonksiyon şu an sabit `11111111111` gönderiyor; bunun senin üye işyeri sözleşmende kabul edilip edilmediğini iyzico'ya sor.
- **Park yeri sahiplerine ödeme (pazaryeri):** Para şu an tek üye işyerine (sana) gelir. Sahiplere otomatik aktarım için iyzico **Pazaryeri** ürününü açman, her sahibi alt üye işyeri olarak kaydetmen ve `iyzico-checkout` içindeki `subMerchantKey` / `subMerchantPrice` alanlarını doldurman gerekir.
- **İade otomatik değil:** Sürücü iptal ettiğinde rezervasyon “İptal edildi” olur ve kesinti hesaplanır (`cancel_fee`), ama para iadesi henüz iyzico'ya gönderilmiyor. İadeyi iyzico panelinden yap ya da iyzico iade servisini çağıran bir fonksiyon ekle.
- **e-Arşiv fatura:** Bir e-fatura entegratörü (ör. Paraşüt, Logo, Uyumsoft) gerekir. Rezervasyon “paid” olduğunda faturayı kesen bir fonksiyon eklenmeli. Hizmet bedeli ve komisyon faturasının kimin adına kesileceğini mali müşavirinle netleştir.

## 5) Harita
Harita Leaflet + OpenStreetMap karolarıyla çalışır; ek anahtar gerekmez. OpenStreetMap'in ücretsiz karo sunucusu düşük trafik içindir. Ziyaretçi artınca MapTiler, Stadia Maps gibi bir sağlayıcıdan anahtar al ve `config.js` → `tileUrl` / `tileAttribution` alanlarını değiştir.

İlan verirken park yeri sahibi konumu haritada işaretler. Bireysel ilanlarda tam koordinat herkese görünür; ev adresinin anlaşılmasını istemiyorsan konumu yuvarlayarak göstermeyi düşün.

## 6) Hukuki metinler
`kvkk.html`, `kullanim-kosullari.html`, `mesafeli-satis.html`, `iptal-iade.html`, `cerez-politikasi.html` **taslaktır** ve örnek şirket bilgileriyle doldurulmuştur. Yayına almadan önce bir avukata kontrol ettir. SMS/e-posta ile kampanya göndereceksen İYS'ye (İleti Yönetim Sistemi) kayıt olman gerekir; giriş formundaki isteğe bağlı onay kutusu bu izni toplar (şu an tarayıcıda `parkist.iys` olarak tutuluyor, canlıda veritabanına ve İYS'ye aktarılmalı).

Çerez onayı ilk ziyarette sorulur; seçim `parkist.consent` olarak saklanır ve `window.PARKIST_CONSENT.analytics` ile okunabilir. Analitik bir araç eklersen yalnızca bu değer `true` iken yükle.

## Bilinen eksikler
- Site yönetimi hesabına ikinci bir yetkili (ekip üyesi) eklenemiyor; hesap tek telefon numarasıyla yönetiliyor.
- Talep geldiğinde sahibe SMS/e-posta bildirimi gitmiyor; sahip paneli açınca görüyor. Bildirim için Supabase Database Webhook + SMS sağlayıcısı gerekir.
- Süre uzatma, değerlendirmeler ve İngilizce dil seçeneği yok.
- Mobil uygulama yok; “Uygulama” sayfası tanıtım amaçlı.
