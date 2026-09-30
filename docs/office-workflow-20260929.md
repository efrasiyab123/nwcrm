# Ofis iş akışı — 29 Eylül 2026

## Uygulananlar

- Broker / Yönetici, Emlak Danışmanı, Ofis Asistanı ve Ekspertiz Personeli varsayılan rol şablonları eklendi. Kaydedilmiş özel izinler ve mevcut personel atamaları korundu.
- Personel kazançları kişiyle, özel ekspertizler atanan personelle, saha kontrolleri atanan veya talebi açan personelle sınırlandırıldı. Ödeme ve onay broker yetkisi gerektirir.
- Eski ofis mali sözleşmeleri çalışanlara açılmıyor. Çalışanlar kendilerine ait belge/satış sözleşmesi kayıtlarını kullanabilir.
- İlan detayından sözleşmeye ilan/malik bilgileri aktarılır. Dövizli ilanın TL bedeli tahmin edilmez. İlan kopyası yayına kapalı ve malik/fotoğraf/özel notları temizlenmiş olarak açılır.
- İlan formuna bölüm bağlantıları, yayın eksik kontrolü ve aynı tarayıcı sekmesinde kullanıcıya bağlı taslak saklama/geri yükleme eklendi.
- Görüşme kaydı ve isteğe bağlı takip görevi tek veritabanı işlemiyle oluşturulur. Takip ajandada görünür; aynı görüşme otomasyonu tekrar görev üretmez.
- Ana sayfa bugünkü/geciken görevleri, son güncellenen 200 ilandaki eksikleri ve ilk 20 bekleyen ekspertizi gösterir.
- Ekspertiz iş aşamaları ayrı değerler olarak korunur. Asistan açık müşteri/ilan/ekspertiz kaydından yetkili bağlam alır.
- Senette toplam veya taksit tutarı girilerek karşı alan hesaplanır. Taksit sayısı değişince son düzenlenen tutar temel alınır. Kuruş farkı son takside eklenir; yazıyla tutar ve belge önizlemesi aynı toplamı kullanır. Çıktı toplam bedel için tek senettir.
- Prim hesaplama tamamlanan TL satışları ve ekspertiz işlerini bir kez içeri alır. Satış için kararlaştırılmış danışman payı; ekspertiz için mevcut prim kuralları kullanılır. Prim oranı icat edilmez.
- Aynı primin bordro ve prim olarak iki kez sayılması düzeltildi. Kesinti ve mevcut ödemeler tek bakiye hesabında değerlendirilir. Ödemede broker onayı, açık dönem, uygun hesap ve kalan bakiye kontrol edilir; eşzamanlı işlemler kilitlenir.
- Fatura dağıtımı tekrar kaydedildiğinde eski dağıtım aynı işlem içinde ters çevrilir. Cari/para birimi/yön/tutar kontrolleri ve hatada geri alma eklendi.
- İlgisiz işlem türü veya farklı bütçe para birimiyle yanlış ilan eşleştirmesi engellendi.

## Doğrulama

23 test: ofis iş akışı, bağımsız PGlite veritabanında yetki/ödeme/fatura işlemleri, mevcut CRM regresyonları, sözleşme tutarları, satış sözleşmeleri ve 30 belge türünün PDF üretimi. Gerçek veritabanına test kaydı eklenmedi.

Yerel tarayıcıda günlük işler ana sayfası ve senedin çift yönlü tutar hesabı kontrol edildi. TypeScript kontrolü çalıştırıldı. Tüm uygulamanın tüm ekranlarında uçtan uca test yapıldığı iddia edilmez.

## Kullanım notları

Personel bazında rol ataması Personel ve Yetkiler ekranından yapılır. Daha önce kaydedilmiş kişi/rol özel izinleri varsayılan şablonlardan önceliklidir. Yeni rollerin canlı personele atanması ve ekspertiz prim oranlarının seçilmesi yapılmadı.

İlan taslağı sunucu kaydı değildir; aynı tarayıcı sekmesinde saklanır. Prim hesaplama, ilgili dönemde “Tamamlanan İşleri Getir ve Prim Hesapla” eylemiyle çalışır. Önceden bozulmuş mali kayıtlar geriye dönük otomatik değiştirilmez. Canlı siteye dağıtım yapılmadı.
