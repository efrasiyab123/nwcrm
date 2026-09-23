# Personel hatırlatmaları

Üst çubuktaki saat simgesi **Görev hatırlatmaları** ekranını açar. Personel kendisine atanmış, tarih ve saati belirli görevler için 5/15/30/60 dakika önceden ve görev zamanı geldiğinde uyarı alır. Varsayılan 15 dakikadır. Takvim ve iş panosu aynı görev deposunu kullanır.

## Kullanıcı tarafı

1. Hatırlatma ekranından **Bu cihazda bildirimleri aç** seçilir ve tarayıcının bildirim izni onaylanır. Her cihaz ayrı kaydedilir.
2. **Yaklaşan görevlerde ses çal** açılır; **Sesi dene** ile panel sesi denenebilir. Ses tercihi bu cihazdaki kullanıcıya özeldir ve diğer sekmelerle eşitlenir.
3. Bildirime tıklayınca ilgili görev takvimde açılır. Görev tamamlandığında veya atama/tarih değiştiğinde yeni gönderimden önce güncel kayıt kontrol edilir.

CRM sekmesinin açık olması Web Push gönderimi için gerekli değildir. Bilgisayar/telefon ve tarayıcı arka plan desteği gerekir; tamamen sonlandırılan tarayıcı, kapalı cihaz, internet kesintisi, sessiz mod veya işletim sistemi ayarları bildirimi geciktirebilir/engelleyebilir. Kapalı tarayıcıda özel uygulama sesi zorlanamaz; işletim sisteminin bildirim sesi kullanılır. Panel içi ses Web Audio ile çalınır; sayfa yeniden açılınca ilk kullanıcı etkileşimi gerekebilir.

iPhone/iPad'de desteklenen sürümlerde site ana ekrana eklenip oradan açılmalıdır. PWA manifesti eklendi; servis çalışanı CRM sayfalarını veya verilerini çevrimdışı önbelleğe almaz.

## Yerel çalışma

`npm run reminders:setup` yalnızca bir kez çalıştırılır. Git ve Docker bağlamı dışında kalan `.env.push.local` dosyasına VAPID anahtarları ve rastgele cron secret yazar; mevcut dosyayı yeniden yazmaz. Next.js bu dosyayı sunucu tarafında yükler. Anahtarlar değişirse cihazların yeniden abone olması gerekir.

CRM sunucusu açıkken başka bir terminalde:

```powershell
npm run reminders:worker
```

Servis, kimlik doğrulamalı `/api/reminders/dispatch` adresini 30 saniyede bir çağırır. Tarayıcı veya kullanıcı oturumu gönderim zamanlayıcısı olarak kullanılmaz. Yerel önizlemede yeni migration yalnızca izole test veritabanına uygulanmış, servis başlatılmıştır. Canlı veritabanına dokunulmamıştır.

## Canlıya geçiş

- Önce `20260923190000_push_reminders` migration'ını projenin mevcut migration sürecine göre uygulayın. Önceki CRM migration'ları da uygulanmış olmalı.
- Sunucu ortamına `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` ve en az 32 karakterli `REMINDER_CRON_SECRET` ekleyin. Yerel anahtarları örnek ortam dosyasına veya Git'e koymayın. Özel anahtarı kalıcı ve güvenli ortam yapılandırmasında saklayın.
- Gerçek site HTTPS üzerinden çalışmalı. Localhost geliştirme istisnasıdır.
- Görev dosyası `.analytics/tasks.json` / `CRM_TASK_STORE_DIR` kalıcı diskte olmalı. Mevcut üretim görevlerini yedekleyip taşımadan yeni bir disk bağlantısıyla üstünü kapatmayın.
- Docker için ek servis hazır:

```sh
docker compose -f docker-compose.yml -f docker-compose.reminders.yml up -d --build
```

Bu komut çalışma sırasında canlıda çalıştırılmadı. Worker uygulamanın iç HTTP adresini kullanır; dosya deposunu doğrudan okumaz. PM2/systemd gibi başka bir süreç yöneticisinde `node scripts/reminder-worker.mjs` sürekli çalıştırılabilir. Serverless ortamda bunun yerine harici zamanlayıcı aynı POST endpoint'ini Bearer secret ile yaklaşık dakikada bir çağırmalıdır. Birden çok uygulama sunucusunda görev deposu ortak ve tutarlı olmalıdır.

## Gönderim davranışı ve kontroller

- Yalnızca aktif üye ve ona atanmış görevler seçilir. Atanmamış, tarihsiz, sadece gün içeren, tamamlanmış ve arşivlenmiş görevler gönderilmez.
- Görev zamanı geçmişse en fazla 15 dakika içinde gecikmiş hatırlatma gönderilir; saatler önce geçmiş işler için toplu bildirim yağmuru oluşturulmaz.
- Kullanıcı, görev, tarih ve aşama anahtarıyla cihaz başına tekrarlar engellenir. İşçi süreçleri veritabanında süreli kilit alır. Başarısız gönderimler sınırlı olarak yeniden denenir; 404/410 dönen abonelikler temizlenir. Harici push sağlayıcısı ile veritabanı arasında tek atomik işlem olmadığından gönderim sonrası süreç çökmesinde tekrar teslim olasılığı tamamen sıfırlanamaz; aynı bildirim etiketi görünür tekrarları birleştirir.
- Ekran kilidinde müşteri/görev ayrıntıları gösterilmez; ayrıntılar CRM açılınca görünür. Çıkış akışı mevcut cihazın aboneliğini kapatır.
- Bildirim sağlayıcı adresleri HTTPS ve bilinen servis alan adlarıyla sınırlandırılır. Gönderim endpoint'i oturum çereziyle değil ayrı cron secret ile korunur.
- Son servis kontrolü üç dakikadan eskiyse ayar ekranında servis uyarısı görünür.

## Doğrulama durumu

TypeScript kontrolü ve 6 regresyon testi başarılı. Ayrı test veritabanında migration, yetkilendirme, tercihler, atanan kullanıcı filtresi, eşzamanlı gönderimde tekrar önleme, zamanı gelen görev, tamamlanmış görevi eleme, erteleme, başarısız gönderimi yeniden deneme, süresi dolan aboneliği silme ve servis sağlığı kontrolleri geçti. Entegrasyon testindeki gönderici sahtedir; dış push sağlayıcısına istek atmaz.

Önizlemede ayar ekranı ve çalışan zamanlayıcı doğrulandı. Uygulama içi tarayıcı bildirim izni isteğine yanıt vermediği için gerçek işletim sistemi bildiriminin kapalı tarayıcıya ulaştığı henüz doğrulanmadı; Chrome/Edge'de cihaz izniyle son kontrol gerekir. İzin yanıtı gelmezse form zaman aşımı mesajı gösterir.

Kaynaklar: [MDN Push API](https://developer.mozilla.org/en-US/docs/Web/API/Push_API), [WebKit iOS Web Push](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/), [web-push Node.js kitaplığı](https://github.com/web-push-libs/web-push).
