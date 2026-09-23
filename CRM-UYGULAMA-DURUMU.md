# CRM geliştirme durumu — 23 Eylül 2026

Bu belge `CRM-DEGERLENDIRME-2026-09-23.md` içindeki incelemenin ardından yapılan uygulamayı ve kalan işleri ayırır. Tüm modüller için eksiksiz güvenlik denetimi veya canlıya hazır onayı değildir. Çalışma yereldir; üretim veritabanına migration uygulanmadı, commit/push yapılmadı.

## Kullanılabilir akışlar

- **Satış merkezi:** Bugün, satış panosu, portföy/komisyon, raporlar, müşteri geçmişi, bağlantılar, takip kuralları. Müşteri ve mülk detaylarından da erişilebilir.
- **Portföy sorumluluğu:** yükleyen kullanıcı sunucudaki oturumdan alınır; portföy danışmanı ayrı tutulur ve yönetici değişiklikleri geçmişe kaydedilir. Eski kayıtlarda bilinmeyen kişi tahmin edilmez.
- **Satış/komisyon:** satışı yapan, satış bedeli, toplam komisyon, danışman ve şirket payı, danışmana yapılan ödeme ve kalan alacak. Örnek: 100.000 TL komisyon / 40.000 TL danışman / 60.000 TL şirket; 10.000 TL ödeme sonrası danışmana 30.000 TL kalır. Bu bir ödeme kayıt defteridir; banka transferi değildir. Kasa/cari/ClosingRecord ile otomatik muhasebeleştirme henüz yoktur.
- Fırsat aşamaları, sonraki adım/tarih, kayıp nedeni, alıcı teklifi/malik karşı teklifi ve işlem geçmişi. Eski sürümle değişiklik ve mükerrer açık fırsat reddedilir. Kapanan mülk diğer açık fırsatları gerekçesiyle kapatır.
- Müşterinin sunduğu ve anlaşılan mülk fotoğraf/konum/fiyat/malik ilişkisiyle pasif portföy taslağına tek kez aktarılır.
- Süreli müşteri seçkisi: en fazla 10 mülk, beğen/reddet/randevu iste, danışmana geri bildirim, erişimi iptal et. İç not/telefon gibi alanlar public yanıta eklenmez.
- Malik faaliyet raporu ve tarayıcıdan PDF yazdırma; müşteri isimleri/iç görüşme notları paylaşılmaz.
- Müşteri birden fazla rolde olabilir: alıcı, malik, kiracı, yatırımcı. Kanal tercihleri ve kaynakları, belge sürümü ve son geçerlilik kaydedilir.
- Açılması halinde otomatik ilk iletişim, görüşme sonrası takip, geciken işin yöneticiye bildirimi, 7 gün içinde bitecek belge için yenileme görevi; olay anahtarları mükerrer görevi önler. Sırayla yeni müşteri dağıtımı vardır. İzinli personel için otomatik devir henüz yoktur.
- Web başvurusu için sunucudan sunucuya kimlik doğrulanan intake endpoint; WhatsApp gelen mesajları için imza kontrolü ve müşteri geçmişi. Telefon normalleştirme/mükerrer kontrolü.
- Genel müşteri/mülk arama, rol izinlerine göre menü süzme, satış filtresini tarayıcıda kullanıcıya özel kaydetme, takip görevinde yaklaşık ±1 saat çakışma uyarısı. Süre/mesai tabanlı tam takvim planlaması değildir.

## Güvenilirlik düzeltmeleri

- API ve yönetim sayfalarında aktif oturum; merkezi veritabanı izinleri; müşteri/portföy/görev kapsamı; personel rol/aktiflik değişikliklerinde yönetici denetimi. Salt menü gizlemeye güvenilmez.
- Görevler JSON dosyasından PostgreSQL CrmTask tablosuna taşındı; eşzamanlı yazma kilidi ve benzersiz otomasyon anahtarı. Eski görev aktarım komutu aşağıdadır.
- Kısmi müşteri düzenlemesi gönderilmeyen alanları silmez.
- Akıllı eşleştirme çalıştırıldığında eski skorlar geçersizleştirilir; satılmış/pasif mülkler öneriden çıkar. Otomasyon açıkken saatlik yenilenir.
- WhatsApp POST imzası ve tarayıcıdan gelen yazma isteklerinde kaynak kontrolü.
- Next, NextAuth, Prisma, Sharp, SheetJS ve bağımlılık güncellemeleri. Güvenlik düzeltmesi olmayan, yalnız şablon demo ekranında kullanılan Quill kaldırılarak güvenli düz metin önizlemesine çevrildi. Docker Node 24 + npm ci kullanır; tip hatasını görmezden gelme kaldırıldı. Paket yönetiminde package-lock.json esas alınır; eski yarn.lock bu çalışma öncesi değişikliklerini korumak için silinmedi.

## Google Takvim

Uygulanan yön **Google → CRM**. Kullanıcı OAuth bağlantısı verir; birincil takvimin son 7 gün/gelecek 90 gün etkinliklerini düğmeyle alır. Aynı dış etkinlik yeniden yaratılmaz, zaman/not değişiklikleri güncellenir, gelen iptaller arşivlenir. Yenileme tokenları AES-256-GCM ile veritabanında şifrelenir; state, kullanıcı bağı ve PKCE denetlenir. CRM → Google için ICS indirme vardır; çift yönlü canlı senkronizasyon değildir.

Sunucunun ortamında `GOOGLE_CALENDAR_CLIENT_ID`, `GOOGLE_CALENDAR_CLIENT_SECRET`, `CRM_INTEGRATION_KEY` (32 rastgele baytın base64 hali) ve doğru `NEXTAUTH_URL` gereklidir. Calendar API açılmalı; OAuth izin ekranı/test kullanıcıları yapılandırılmalı. Yetkili dönüş adresi: `NEXTAUTH_URL/api/crm/integrations/google/callback`. Sırları repoya veya sohbet mesajına yazmayın. Anahtarın güvenli yedeği, şifrelenmiş tokenların geri yüklenebilmesi için gereklidir.

Resmî kaynak: https://developers.google.com/identity/protocols/oauth2/web-server

## Hepsiemlak

Yetkili API üzerinden giriş → aktif/pasif ilanları sayfalı önizleme → seçilenleri danışmana atayarak **taslak** portföye alma eklendi. Daha önce alınan dış ilan kimliği tekrar alınmaz. Yalnız liste yanıtındaki alanlar ve varsa kapak fotoğrafı taşınır; tüm fotoğraf galerisi veya iki yönlü ilan yayınlama uygulanmadı. Dış kayıt mevcut yerel düzenlemelerin üstüne yazılmaz.

Hepsiemlak'tan şirket API erişimi, API anahtarı, doğru ortamın API adresi ve sunucu statik IP onayı alınmalı. `HEPSIEMLAK_API_BASE_URL`, `HEPSIEMLAK_API_KEY`, `HEPSIEMLAK_EMAIL`; sağlayıcının istediği durumlarda `HEPSIEMLAK_PASSWORD` sunucu ortamına girilir. Resmî dokümanda liste servisi API üzerinden oluşturulan ilanlar için tanımlanıyor; panelden daha önce girilmiş bütün ilanlara erişim hesabınız özelinde sağlayıcıdan doğrulanmalıdır. Bu sebeple “hesaptaki her ilan kesin çekilir” garantisi verilmez.

Resmî kaynaklar:
- https://developers.hemlak.com/docs/authentication/
- https://developers.hemlak.com/docs/ilan-filtreleme/
- https://developers.hemlak.com/docs/sikca-sorulan-sorular/

İki sağlayıcının da gerçek hesabıyla bağlantı/aktarımı henüz test edilmedi; hesap ayarları verilmedi. Önizleme bu durumu açıkça gösterir.

## Doğrulama

- `npm run test:crm`: 8 test geçti; bildirim hedefleri/SSRF, mülk girdi doğrulama, 5 km, 5 mülk görüşmesi, görev durum/tarih geçmişi, 12 eşzamanlı görev, tekil otomasyon, komisyon kuruş hesabı, entegrasyon şifreleme/tahrifat.
- `npm run test:crm:api`: iki yerel API paketi geçti. Oturumsuz ve farklı danışman erişimi, rol yükseltme, finans/portal sınırı, pasif oturum, CSRF, satış/teklif/komisyon/ödeme, fazla ödeme, stale edit, kısmi müşteri güncelleme, kalıcı ilişkili görev, public veri kapsamı, iptal edilen seçki, mülk dönüşümü ve idempotent otomasyon.
- `prisma validate` ve Prisma 7.10 generate başarılı. Yeni migration yalnız izole yerel örnek veritabanına uygulandı.
- Üretim derlemesi başarılı; son değişiklikler sonrası tekrar derleme sonucu `.cache/crm-final-build.log` içinde.
- `npm audit`: bilinen açık sayısı 0 (bu tarihteki npm veritabanı). Bu, uygulamanın her akışının güvenlik denetiminden geçtiği anlamına gelmez.
- Odaklı ESLint: hata yok; mevcut fetch effectleri ve görüntü kullanımına ilişkin 11 uyarı var.
- Satış/komisyon ve bağlantı ekranları tarayıcıda açık/koyu görünümde; bağlantı ekranı 390×844 mobil görünümde kontrol edildi.

## Yerel test ve canlıya geçiş

Örnek önizleme: http://localhost:3002/panel/crm/satis-merkezi — sadece test kayıtları.

Tekrarlanabilir test için `npm run test:crm:db` ayrı terminalde geçici PGlite veritabanını 127.0.0.1:55432 üzerinde oluşturur. Zaten çalışan test DB varsa ikinci kez başlatılmaz. Önizleme sürecine DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:55432/postgres, DATABASE_POOL_SIZE=1, NEXTAUTH_URL=http://localhost:3002 ve yalnız yerel test için bir NEXTAUTH_SECRET verilir. CRM_BUILD_DIR=.next-crm-preview ile `npm run dev -- --port 3002`. Demo oturum bilgileri test kurulum betiğindedir; üretime taşınmaz. API testleri bu sabit localhost örneğinde test verisi oluşturur ve üretim DATABASE_URL değerini okumaz.

Migration sırası, repodaki 20260923 tarihli görüşme/danışman/sunulan mülk/bildirim/workflow migrationlarıdır. Yayından önce gerçek verinin yedeği ve migration provası gerekir. Eski görev dosyası varsa önce `npx tsx scripts/migrate-task-store.ts --file=...` ile kuru çalışma; incelendikten sonra `--apply`. Mevcut DB kayıtlarının üstüne yazılmaz, kaynak dosya silinmez.

`node scripts/crm-backup.mjs` PostgreSQL pg_dump aracı ve sunucu DATABASE_URL ortamı gerektirir. Bu makinede pg_dump/pg_restore bulunmadığı için gerçek PostgreSQL yedek/geri yükleme provası yapılmadı. Upload klasörleri, ilgili container volume'ları ve entegrasyon anahtarları ayrıca yedeklenmelidir.

Kalan işler açıkça ayrı tutulur: gerçek sağlayıcı hesap testleri; gerçek Chrome/Edge/telefon Web Push teslimi (tarayıcı/işletim sistemi koşulları dahil); yedekten dönüş ve canlı migration provası; kasa/cari ile çift kayıt yaratmayan muhasebe bağlantısı ve satış iptal/ters kayıt akışı; gelişmiş kaynak/ilk geri dönüş/portföy yaşı raporları; izin döneminde otomatik devir; kontrollü danışmanlar arası paylaşım; insan onaylı yapay zekâ önerileri. Bunlar bu teslimde tamamlanmış sayılmaz. Mevcut yüzlerce operasyon ekranının her formu uçtan uca test edilmedi.
