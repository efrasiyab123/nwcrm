-- Cari migration klasörü 20260211120001 olarak yeniden adlandırıldı. DB kaydını güncelle.
UPDATE "_prisma_migrations"
SET migration_name = '20260211120001_cari_hesaplar_ledger'
WHERE migration_name = '20260211084331_cari_hesaplar_ledger';
