# NWCRM ürün incelemesi ve tamamlama planı

Tarih: 23 Eylül 2026. Bu belge inceleme ve öneridir; ürün kodunda bu inceleme kapsamında değişiklik yapılmadı.

## Kapsam ve sınırlar

Menü envanteri, 116 Prisma modelinin yapısı, 238 API route dosyasının envanteri ve kritik müşteri/personel/görev/eşleştirme/iletişim akışlarının kaynak kodu incelendi. Bu sayılar her dosyanın satır satır denetlendiği veya her iş akışının uçtan uca test edildiği anlamına gelmez. Yerel örnek veritabanında oturumsuz müşteri okuma denemesi yapıldı; kayıt değiştirilmedi. Menü adreslerinin HTTP yanıt testi ayrıca `.cache/crm-menu-smoke.json` içinde tutulur; HTTP 200, form işlemlerinin başarılı olduğunu kanıtlamaz.

Menü taraması tamamlandı: çıkış bağlantısı hariç 67 farklı adresin tamamı HTTP 200 döndürdü. Sonuç dosyası `.cache/crm-menu-smoke.json`.

Rakip araştırması halka açık resmî ürün sayfalarına dayanır; ücretli panellerine girilmedi. Türkiye'ye özgü entegrasyonların kullanılabilirliği ayrıca sağlayıcıyla doğrulanmalıdır.

## Mevcut güçlü temel

- Portföy, fotoğraf, konum ve müşteri talepleri; yarıçap ve puan tabanlı eşleştirme.
- Müşteri ve malik kayıtları, danışman atama, bir görüşmede birden fazla mülk ve mülk başına geri bildirim.
- Müşterinin satış/kiralama için sunduğu mülklerin ayrı kaydı.
- Takvim, görevler, ekip ataması, kontrol listeleri, durum ve tarih değişiklikleri.
- Bildirim tercihleri, açık uygulamada ses, Web Push altyapısı.
- Müşteri portalı üyelik/erişim altyapısı, WhatsApp kampanya/gönderim kayıtları, satış sonrası destek.
- Satış kaydı, tahsilat, komisyon, cari hesap, kira, sözleşme ve saha/operasyon modelleri.

Bu modüllerin varlığı, tüm entegrasyonların canlıda tamamlandığı anlamına gelmez. Öneriler mevcut altyapıyı birbirine bağlamayı esas alır.

## Canlı öncesi öncelikli bulgular

1. **Sunucu tarafı yetkilendirme:** `src/app/api/customers/route.ts` GET isteği yerel ortamda oturum olmadan HTTP 200 ve bir örnek müşteri döndürdü. Karşılaştırma için `/api/crm/meetings?customerId=demo-customer` HTTP 401 döndürdü. Koruma tutarlı değil. `src/proxy.ts` matcher yalnızca `/`. Müşteri detay/güncelleme/silme ve akıllı eşleştirme API'lerinde de kaynak kod incelemesinde oturum denetimi görülmedi.
2. **Personel yönetimi:** `src/app/api/users/[id]/route.ts` rol, aktiflik, parola güncelleme ve silme işlemlerinde oturum/yönetici denetimi görülmedi. Bu işlemler denenmedi. Öncelikli düzeltme ve negatif yetki testleri gerekli.
3. **İzin ekranı:** `src/app/(admin)/panel/personel/kullanicilar/components/PersonelYetkiView.tsx` ayrıntılı izinleri `personel-yetki-v1` anahtarıyla localStorage'a yazıyor. Bu ayarlar merkezi, sunucuda uygulanan yetkilendirme değildir. Admin/ofis yöneticisi/danışman/muhasebe rolleri; kendi kaydı/ekip kaydı/tüm kayıt kapsamı veritabanı ve API seviyesinde uygulanmalı.
4. **Görevlerin kalıcılığı:** `src/lib/task-store.ts` varsayılan olarak `.analytics/tasks.json` kullanıyor. `docker-compose.yml` yalnızca yüklenen dosyalar için volume tanımlıyor; `.analytics` kalıcı volume içinde değil ve Docker bağlamından dışlanıyor. Mevcut yapılandırmada container yenilenmesi görev kaybına yol açabilir. Görevleri ilişkileriyle PostgreSQL'e taşımak, yedek alma ve geri yükleme denemesi yapmak gerekli.
5. **Kısmi müşteri güncellemesi:** `src/app/api/customers/[id]/route.ts` PATCH içinde gönderilmeyen bazı alanlar null oluyor. Kısmi düzenlemelerde önceki verinin korunması sağlanmalı; gerçek kayıt üzerinde veri kaybı denemesi yapılmadı.
6. **Eşleştirme güncelliği:** `src/lib/smart-match/engine.ts` yeni sonuçları upsert ediyor; artık uygun olmayan eski sonuçları geçersizleştiren adım görünmüyor. Liste API'sinde eski eşleşmeler için aktif portföy filtresi de yok. Satılan mülk, değişen bütçe/bölge ve kapanan talepler için yenileme gerekli. Çalıştırma çağrısı manuel API üzerinden; sürekli otomatik yenileme görülmedi.
7. **WhatsApp:** Webhook mevcut haliyle teslim/okundu durumlarını işliyor; gelen müşteri mesajlarını ortak gelen kutusuna dönüştüren akış yok. POST webhook içinde imza doğrulaması görülmedi. Entegrasyon tamamlama ve doğrulama kapsamına alınmalı.
8. **Yayına hazırlık:** Güncel tüm değişiklikler için temiz üretim derlemesi, migration provası, geri dönüş planı ve gerçek tarayıcıda bildirim teslim testi tamamlanmalı. Push altyapısının bulunması gerçek cihaz tesliminin doğrulandığı anlamına gelmiyor.

## Ürün tamamlama sırası

| Öncelik | İş | Mevcut durum ve önerilen sonuç |
|---|---|---|
| 1 | Tek müşteri/mülk geçmişi | Görüşmeler ve görevler var. Göreve customerId/propertyId/meetingId ilişkileri eklenerek görüşme, gösterim, görev, teklif, iletişim ve tahsilat aynı kayıttan izlenmeli. |
| 2 | Satış fırsatı panosu | Finans tarafında satış durumları var. Ön satış için yeni talep → iletişim → gösterim → teklif/pazarlık → kapora → tapu → kazanıldı/kaybedildi akışı, sorumlu, sonraki adım ve kayıp nedeni eklenmeli. Bir müşterinin birden fazla fırsatı olabilmeli. |
| 3 | Sunulan mülkten portföy taslağı | Ayrı sunulan mülk kaydı var. Onaylanan kayıt fotoğraf, fiyat, konum ve malik ilişkisiyle portföy taslağına aktarılmalı; tekrar aktarma engellenmeli. Eksik belge kontrolünden sonra yayınlanmalı. |
| 4 | Otomatik takip kuralları | Hatırlatma var. Görüşme sonucuna göre ertesi gün arama, yeni talebe geri dönüş hedefi, gecikeni yöneticiye yükseltme ve personel izinliyken devretme eklenmeli. Mükerrer görev üretimi önlenmeli. |
| 5 | Teklif ve pazarlık geçmişi | Mülk başına görüşme sonucu var. Teklif tutarı/para birimi, karşı teklif, geçerlilik, ödeme şekli, alıcı/malik kararı ve geçmiş değişiklikler yapılandırılmalı; kabul sonrası mevcut satış/finans kayıtlarına bağlanmalı. |
| 6 | Mal sahibine faaliyet raporu | Görüşme verisini kullanarak kaç kişiye sunuldu, gösterim sayısı, geri bildirim özeti, teklif durumu, sonraki adım üretilmeli. Danışman onaylı PDF veya süreli portal bağlantısı; iç notlar ve alıcıların özel bilgileri paylaşılmamalı. |
| 7 | Başvuru toplama ve dağıtım | Başvuru ve kaynak alanları var. Web/WhatsApp gibi kanallar müşteri kaydına bağlanmalı, telefon normalleştirme ve olası mükerrer uyarısı olmalı. Danışman dağıtımı bölge/iş yükü veya sırayla yapılabilmeli. |
| 8 | Müşteri kısa listesi | Mevcut portal ve erişim yapısı üzerine 4–5 mülkün karşılaştırması, beğenme/reddetme nedeni ve randevu talebi eklenmeli; sonuç danışman geçmişine dönmeli. |
| 9 | Yönetici raporları | Mevcut finans ve adet kartlarına ilk geri dönüş süresi, takip bekleyen müşteri, gösterimden teklife/satışa dönüşüm, kaynak verimliliği, portföy yaşı ve tahsil edilecek komisyon eklenmeli. |
| 10 | Belge ve iletişim tercihleri | Mevcut sözleşme/belge/WhatsApp opt-out alanları üzerine belge sürümü ve bitişi, eksik belge, kanal bazlı tercih/izin kaynağı ve tarihi eklenmeli. Hukuki uygunluk ayrıca değerlendirilmelidir. |
| 11 | Günlük kullanım | Rol bazlı sade menü, Bugün ekranı, genel arama, kayıtlı filtreler, telefonda hızlı görüşme notu, takvim çakışması uyarısı. Aynı kişi hem alıcı hem malik olabilmeli. |
| 12 | Sonraki aşama | Google/Outlook takvim bağlantısı, izinli ilan kanalı entegrasyonları, kontrollü danışmanlar arası portföy paylaşımı, insan onaylı görüşme özeti ve ilan metni önerileri. Sağlayıcı erişimi/maliyetleri netleşince yapılmalı. |

## Rakiplerden alınacak fikirler

- **Follow Up Boss:** bölge/fiyat kriteri ve sırayla dağıtım gibi yeni müşteri atama seçenekleri. Bizdeki danışman seçimini otomatik iş dağıtımına genişletme fikrini destekliyor. https://www.followupboss.com/features/lead-routing
- **Rex:** mal sahibi raporları, takip adımları, günlük ajanda ve müşteri iletişim geçmişi. Bizdeki görüşme verisini takip ve rapora dönüştürme için örnek. https://www.rexsoftware.com/products/real-estate-crm
- **Reapit:** tek ekranda müşteri, teklif, ihtiyaç, durum ve aktivite geçmişi; satış sürecini ilerleten iş akışları. https://www.reapit.com/platform/sales-crm
- **RE-OS:** portföy/talep havuzu, CRM, aktivite, sözleşme, belge ve raporlama. Bizde aynı modül başlıklarının çoğu var; ileride kontrollü ofisler arası paylaşım değerlendirilebilir. https://re-os.com/ozellikler

## Bitmiş ilk sürüm için kabul ölçütleri

1. Yetkisiz kullanıcı özel veriyi okuyamıyor/değiştiremiyor; danışman sadece izin verilen kayıtlarla işlem yapabiliyor; muhasebe yetkisi ayrı.
2. Görev ve dosyalar uygulama yeniden kurulduğunda korunuyor; yedekten geri yükleme gerçekten denenmiş.
3. Bir kişi mülk sunuyor → mülk onaylanıp portföye giriyor → alıcıyla eşleşiyor → gösterim ve geri bildirim kaydediliyor → takip görevi oluşuyor → teklif kabul ediliyor → satış, komisyon ve tahsilat bağlanıyor. Akışta aynı veri tekrar yazılmıyor.
4. Çoklu danışmanla eşzamanlı düzenleme, iptal/erteleme, yetki değişikliği, pasif personel, mükerrer başvuru ve başarısız bildirim senaryoları test edilmiş.
5. Üretim derlemesi, migration ve gerçek Chrome/Edge/telefon bildirim testleri sonuçlarıyla kaydedilmiş; kapalı tarayıcı davranışı cihaz/tarayıcı koşullarıyla doğrulanmış.

Önerilen teslim paketleri: önce yetki/veri güvenilirliği; ardından ürün tablosundaki ilk sekiz işten oluşan günlük satış akışı; son olarak raporlama, mobil kullanım ve canlıya geçiş testleri. Yeni entegrasyonlar ve yapay zekâ bu ilk sürümün tamamlanmasını geciktirmemeli.
