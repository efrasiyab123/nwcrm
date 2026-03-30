-- Sadece baseline dışındaki (eski) migration kayıtlarını siler. Veri silinmez.
DELETE FROM "_prisma_migrations"
WHERE migration_name != '20260211120000_baseline_full_schema';
