# Profil ve müşteri takibi

- Profil fotoğrafı yüklendikten veya kaldırıldıktan sonra **Kaydet** seçilir. Üst menü ve oturum görseli yenilenir. Veritabanındaki `db_…` görseller `/api/media/…` üzerinden, eski dosyalar `/uploads/…` üzerinden okunur.
- Profil sayfasındaki tema, üst menü, yan menü rengi ve menü genişliği tercihleri bu tarayıcıda saklanır.
- **Satış merkezi → Bugün** ekranı, yeni müşteri kaydından, son görüşmeden veya mülk seçkisi paylaşımından 48 saat sonra sonuç ister. Gecikmiş takipler sonuçlandırılana kadar görünür; bildirim menüsü bu ekrana bağlantı verir.
- **Sonuç yaz / tarih belirle** ile not ve yeni tarih kaydedilir. **Takibi kapat** sonuç notu gerektirir; müşteriyi silmez ve müşteri durumunu değiştirmez. **Yeniden aç** takibi hemen sonuç bekleyenler listesine alır. Kapatmadan sonraki yeni görüşme veya seçki, yeni 48 saatlik takip başlatır.
- Danışman yalnızca kendisine atanmış müşterileri, Admin/SuperAdmin/Manager tüm müşterileri görür. Görüntüleme/düzenleme izinleri ayrıca denetlenir.
- Takip durumu `CrmAccessPolicy` içinde `customer-followup:<customerId>` anahtarında saklanır. İşlemler `PersonnelActionLog` kaydına eklenir; eşzamanlı eski sürümle yazma 409 döndürür. Yeni migration veya ek servis gerekmez. Hatırlatma CRM içindedir; e-posta/SMS göndermez.

## Doğrulama

`npm run test:crm` saf kuralları ve mevcut CRM regresyonlarını çalıştırır.

API senaryoları yalnızca izole yerel test ortamında çalıştırılır: `npm run test:crm:db` ile bellekteki PostgreSQL uyumlu test veritabanı 55432 portunda açılır. Ayrı terminalde `DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:55432/postgres`, `NEXTAUTH_URL=http://localhost:3002`, test amaçlı `NEXTAUTH_SECRET` ve ayrı `CRM_BUILD_DIR` ile Next dev 3002 portunda başlatılır. Ardından `node scripts/customer-followups-api.test.mjs` çalıştırılır. Bu test yalnızca bu sabit yerel adreslere bağlanır ve test kayıtları oluşturur.
