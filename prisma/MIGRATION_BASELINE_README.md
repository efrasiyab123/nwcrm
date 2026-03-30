# Migration baseline (veri kaybetmeden)

Veritabanı şu an `schema.prisma` ile uyumlu; geçmiş migration'lar gölge DB'de hata verdiği ve "modified/drift" uyarıları oluştuğu için tek bir **baseline** migration'a geçildi. Eski migration'lar `prisma/migrations_backup` içinde.

## Yapman gerekenler (bir kez)

1. **Veritabanında migration kayıtlarını temizle**  
   Bu komut **PowerShell/Terminal'de değil**, PostgreSQL istemcisinde (pgAdmin, DBeaver, psql vb.) çalıştırılmalıdır. Şu SQL'i çalıştır:

   ```sql
   DELETE FROM "_prisma_migrations";
   ```

2. **Baseline'ı "uygulanmış" olarak işaretle** (SQL çalıştırılmaz; DB zaten güncel):

   ```bash
   npx prisma migrate resolve --applied 20260211120000_baseline_full_schema
   ```

Bundan sonra `npx prisma migrate dev` ve yeni migration'lar normal şekilde çalışır.

## Not

- `migrate reset` kullanma; tüm veriyi siler.
- Yeni şema değişiklikleri için: `npx prisma migrate dev --name aciklama` ile yeni migration üretilir.
