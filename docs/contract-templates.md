# Sözleşme ve belge şablonları

29 Eylül 2026 tarihinde eski `sozlesmeler.php` ekranındaki 20 seçenek temel alındı. Satış/takas ve dokuz ek belgeyle katalog 30 seçeneğe çıktı. 29 seçenek sözleşme PDF akışını kullanır; ekspertiz mevcut modüle gider.

Metinler özgün örnek taslaklardır. Meslek odası PDF'leri birebir aktarılmadı. Sorular, taraflar, işlem bilgileri ve düzenlenebilir metin birlikte saklanır. TC/vergi numaraları taraflar ve imza alanında basılır. Önceki satış/takas kayıtları desteklenir.

## Araştırma kaynakları

- Ticaret Bakanlığı, Taşınmaz Ticareti Hakkında Yönetmelik ve sözleşmeler: https://antalya.ticaret.gov.tr/basvurular/tasinmaz-ticareti-yetki-belgesi-verilmesi
- İstanbul Emlak Komisyoncuları Odası örnek belge kataloğu: https://www.ieko.org.tr/tr/sozlesme-ornekleri
- TBK 6098, özellikle m.237, 342, 344, 352: https://www.mevzuat.net/DigerMevzuat/kanun6098.aspx
- TTK m.776 bono unsurları: https://www.turkhukuksitesi.com/mevzuat.php?mid=11927
- Milli Emlak başvuru kataloğu: https://kirikkale.csb.gov.tr/milli-emlak-basvuru-dilekceleri-i-106892
- Ankara Belediyesi imar dilekçe kataloğu: https://www.ankara.bel.tr/dokumanlar/dilekceler/imar-hizmet-basvuru-dilekceleri

Resmi şekil gerektiren işlemler için bağlama özel bilgi gösterilir. PDF üretmek noter/tapu işlemlerini, tebligatı veya imzayı tamamlamaz. Güncel kira artış oranı ve hizmet bedeli otomatik varsayılmaz. Kullanıcı kendi işleminin koşullarını doldurur ve metni inceleyebilir.

## Kontroller

`npx tsx --test scripts/document-catalog.test.ts scripts/sale-agreement.test.ts`

Katalog bütünlüğü, 27 yeni şablonun PDF üretimi, önceki satış/takas PDF'leri, taslak/tam belge doğrulaması ve sayfa taşması kontrol edilir. `scripts/sale-agreement-api.test.mjs` yalnızca 55432 test veritabanı ve 3005 yerel test sunucusuyla kullanılır; oturum, yetki, kayıt sahipliği, kayıt açma/güncelleme ve PDF indirme sınanır.
