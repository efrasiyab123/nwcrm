# CRM yenilikleri — 23 Eylül 2026

## Müşterilerin bize sunduğu mülkler

- CRM menüsünde **Müşterinin sunduğu mülkler** sayfası (`/panel/crm/sunulan-mulkler`) ve müşteri detayında aynı müşteriye ait ayrı bölüm eklendi.
- Satılık/kiralık, mülk türü, il/bölge, ilçe, mahalle/mevki, adres, ada/parsel, istenen fiyat/para birimi, brüt alan, oda, özellikler ve ekip notları kaydedilir. Fiyat bilinmiyorsa boş bırakılabilir; kiralık fiyatı aylıktır.
- Fotoğraf isteğe bağlıdır. En fazla 20 fotoğraf, dosya başına 10 MB; kapak seçme, büyütme ve kayıttan çıkarma desteklenir. Sunucu görsel içeriğini doğrulayıp JPEG'e dönüştürerek mevcut medya deposuna kaydeder.
- Yeni / iletişime geçildi / yerinde incelenecek / değerlendiriliyor / anlaşıldı / vazgeçildi / arşivlendi durumları, bölge/müşteri araması ve sayfalama vardır. Kaydın detayından görüşme planlanabilir.
- Düzenleme sırasında müşteri ve ilk kaydeden kişi korunur; eşzamanlı eski sürümle kaydetme reddedilir. Değişiklikler işlem geçmişine yazılır.
- Bu kayıtlar ayrı `CustomerPropertyOffer` tablosundadır; mevcut portföye veya yayındaki ilanlara otomatik eklenmez.
- Migration: `20260923180000_customer_property_offers`. İzole önizleme veritabanına uygulandı; canlı veritabanına uygulanmadı.
- Doğrulama: TypeScript ve 4 regresyon testi başarılı. Ayrı test veritabanında migration, giriş kontrolü, fotoğraf yükleme/geçersiz dosya, küsuratlı fiyat, oluşturma/düzenleme/sürüm çakışması, müşteri filtresi, durum/bölge araması, opsiyonel fiyat/fotoğraf ve işlem kayıtları kontrol edildi. Tarayıcıda fotoğraflı örnek kayıt eklenip kartta gösterildi.

## Üye seçimi ve görüşme düzenleme ek çalışması

- Müşteri detayına sorumlu danışman kartı eklendi. Kayıtlı aktif üyelerden seçim, danışman değiştirme ve atamayı kaldırma desteklenir.
- Takvimde ekip filtresi ve görev ataması, iş panosunda çoklu atama için ortak açılır üye paneli kullanılır. Ad/e-posta araması, seçili kişi sayısı ve kaydırılabilir liste bulunur; panel yeniden açıldığında üye listesi yenilenir. İlk üyenin kendiliğinden göreve atanması kaldırıldı.
- Müşteri ve mülk detayındaki mevcut görüşmeler düzenlenebilir: tarih, tür, genel not, mülk ekleme/çıkarma ve her mülkün yorum/sonucu değiştirilebilir. Görüşmenin müşterisi ve ilk kaydeden kişi korunur.
- Görüşmelerde mülk/not araması ve sonuç filtresi eklendi. Seçilmiş mülkler arama sonuçlarında işaretlenir; mülk detayına yeni sekmede geçilebilir.
- Danışman ataması ve görüşme güncellemesi eski kayıt sürümünün yeni veriyi ezmesini önler. Önceki/sonraki değerler personel işlem kayıtlarına yazılır; görüşmenin mülkleri tek veritabanı işlemiyle güncellenir.
- Yeni migration: `20260923160000_customer_advisor_meeting_edit`. Yalnızca izole yerel önizlemeye uygulandı; canlıya geçişte uygulanması gerekir.
- Kontroller: TypeScript, mevcut 3 regresyon testi ve ayrı 20 üyeli veritabanında API entegrasyon kontrolleri geçti. Yetkilendirme, danışman atama/kaldırma, pasif/geçersiz üyeler, sürüm çakışması, görüşme düzenleme, mülk çıkarma/ekleme, geçmişler ve işlem kayıtları doğrulandı. Tarayıcıda danışman kaydetme ve mevcut mülk yorumunu düzenleme doğrulandı.
- Yerel önizleme yeniden çalışır durumda: `http://localhost:3000`. Buradaki Demo Danışman izole test veritabanının hesabıdır; canlı kullanıcı adları sabit yazılmadı ve canlı üyeler test ortamına kopyalanmadı. Gerçek ortamda seçimler o ortamın kayıtlı üyelerinden gelir.

## Kullanım

- Müşteri veya mülk detayındaki **Görüşmeler** alanından görüşme eklenir. Tek görüşmede birden fazla mülk seçilir; her mülke ayrı değerlendirme ve not girilir. Aynı görüşme müşteri ve ilgili mülklerin geçmişinde görünür.
- Görüşmeden **Takip planla**, mülk sahibinin kartından **Yer gösterimi planla** ile takvime geçilir.
- Takvim gerçek görev kayıtlarını kullanır. Sorumlular, tarih, açıklama ve durum kaydedilir. Görev tamamlanabilir, yeniden açılabilir veya başka tarihe taşınabilir. Tarih/durum değişiklikleri geçmişte görünür; iş dağılımı ekranı aynı kayıtları kullanır.
- Mülk eklerken başlık, adres, fiyat, para birimi ve yüklenen fotoğraflar soldaki önizlemeye yansır.
- Müşteri talebinde seçilen konum ve kilometre yarıçapı haritada gösterilir. Yakındaki aktif mülkler gerçek koordinat mesafesiyle bulunur. Konumu olmayan mülkler yarıçap eşleşmesine alınmaz. Otomatik eşleştirme müşterinin tüm aktif taleplerini değerlendirir.
- Üst çubuktan açık/koyu tema değiştirilebilir. Kart, form, tablo ve takvim görünümleri iki temada düzenlendi.

## Doğrulama

- Son TypeScript kontrolü başarılı. Önceki iki üretim derlemesi geçti; bağlantı havuzu kapanışı ve kadastro dosya numarası düzeltmelerinden sonraki son derleme tekrarı Windows'un `.next/static/chunks` üzerinde verdiği `EPERM` dosya erişim hatasıyla durdu. Bu son iki değişiklik TypeScript kontrolünden geçti; son durumun üretim derlemesi yeniden doğrulanmalı.
- `npx tsx --test scripts/crm-regression.test.ts`: 3 test geçti. Mesafe/bütçe, çoklu mülk değerlendirmesi, görev alanlarının korunması, tamamlama/yeniden açma, erteleme, eşzamanlı kayıtlar ve bozuk dosyanın korunması kontrol edildi.
- İzole test veritabanında gerçek API üzerinden giriş, beş mülklü görüşme kaydı, müşteri ve beş mülkün geçmişi, hatalı istekler ve 17 sayfa/API kontrolü geçti.
- Gerçek yakın-mülk API işleyicisi ve eşleştirme motoru izole veritabanında test edildi: yetkilendirme, 5 km sonucu, hatalı yarıçap, iki aktif talep ve mevcut atamanın korunması geçti.
- Görüşme migration'ı boşaltılmış test tablolarına uygulanarak tablo ve indeksler doğrulandı. Gerçek veritabanında migration çalıştırılmadı.
- Tarayıcıda açık/koyu takvim, görev oluşturma ve erteleme, beş mülklü görüşme geçmişi, fotoğraflı canlı önizleme ve mülk kaydetme kontrol edildi.
- Menü taramasında 66 bağlantının 65'i HTTP 200 döndü. `/panel/tapu/kadastro`, geliştirme sunucusu ile derlemenin çakıştığı sırada 404 verdi; sayfa üretim çıktısında mevcut, fakat yeniden HTTP kontrolü yapılamadı. HTTP 200, her sayfanın tüm işlemlerinin test edildiği anlamına gelmez.
- Dış harita servisinde adres arama → yarıçap seçme → talebi kaydetme akışının tarayıcıdaki baştan sona son kontrolü tamamlanmadı. Mesafe hesabı ve API sonucu test edildi.

## Yerelde çalıştırma ve yayın öncesi

Commit/push yapılmadı. Gerçek veritabanı ve mevcut ortam dosyaları değiştirilmedi. Testlerde ayrı veritabanı ve `CRM_TASK_STORE_DIR` kullanıldı.

Projeyi PowerShell'de açın:

```powershell
Set-Location 'D:\New World Emlak\İnternet Siteleri\nwcrm'
```

Yerel/test PostgreSQL bağlantısını `DATABASE_URL` ile, görev klasörünü `CRM_TASK_STORE_DIR` ile tanımlayın. `NEXTAUTH_URL` yerelde `http://localhost:3000` olmalı; `NEXTAUTH_SECRET` yerel ortama ait olmalı. Ortam dosyasındaki gerçek veritabanına yanlışlıkla bağlanmamak için bağlantıyı kontrol edin.

Yeni görüşme tabloları için migration dosyası: `prisma/migrations/20260923120000_crm_meetings/migration.sql`. Yeni yerel veritabanını projenin mevcut şemasına hazırlayıp Prisma istemcisini üretin. Mevcut veritabanına geçişte migration geçmişini ve yedeği kontrol ederek proje migration sürecini kullanın; bu çalışma sırasında canlıya uygulanmadı.

```powershell
npx prisma generate
npm run dev -- --hostname 127.0.0.1
```

Üretim derlemesini yerelde incelemek için `npm run build`, ardından `npm run start -- --hostname 127.0.0.1` kullanılır. Geliştirme sunucusu ile derlemeyi aynı `.next` klasöründe eşzamanlı çalıştırmayın.

Son önizleme sunucusunu yeniden başlatma isteği otomatik onay denetimince `blocked by policy` gerekçesiyle reddedildi. Bu nedenle teslim sırasında açık bir localhost önizlemesi yok.

## Sınırlar

- Görevler mevcut dosya tabanlı depoda kalıyor; atomik yazma ve süreç kilidi eklendi. Birden fazla sunucuya dağıtım için ortak veritabanına taşınması gerekir.
- Harita adres arama ve harita görselleri dış servislerin erişilebilirliğine bağlıdır.
- Önceki düşük puanlı eşleşmelerin otomatik temizlenmesi bu değişikliğe dahil değil.
- Önceden var olan kullanıcı değişiklikleri korunmuştur; commit öncesinde dosyalar seçilerek incelenmelidir. `.cache` altındaki yerel test altyapısı ve çıktıları ürün dosyaları değildir.
