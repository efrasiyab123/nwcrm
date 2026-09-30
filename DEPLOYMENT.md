# NWCRM deployment

The database is PostgreSQL at `10.10.10.44:5432/nw`. Its dedicated login is
`nwcrm_user`. Access is allowed from the CRM host `10.10.10.10` and the designated
WireGuard client. Passwords belong in an environment file, never in this repository.

## Jenkins (existing freestyle job)

The `nwcrm` job checks out `main` and runs this shell step:

```sh
set -eu
export NWCRM_ENV_FILE=/etc/nwcrm/production.env
sh scripts/deploy.sh
```

The production file is outside the checkout, owned by `root:jenkins` with mode
`640`, inside a directory with mode `750`. Populate it using `.env.example` as a
template. Required values are `DATABASE_URL`, `NEXTAUTH_SECRET`, and `NEXTAUTH_URL`.
Do not print this file or expanded Compose configuration in build logs.

The deployment builds first, checks the new image against the database, and only
then recreates the application container. The existing Compose project name and
upload volume must stay unchanged. Do not use `docker compose down -v`.

The container also checks DB connectivity and the `User` table before starting.
This is a startup check, not continuous monitoring or an automatic rollback.

## Local CRM assistant

Set `CRM_AI_URL=http://10.10.10.238:11434` and `CRM_AI_MODEL=nwcrm:fast`
in `/etc/nwcrm/production.env`, then deploy. The URL is server-only; do not use
`NEXT_PUBLIC_` variables. On the AI host, allow port 11434 only from 10.10.10.10.
The application and reverse proxy need at least a 180-second response timeout
for assistant POST requests. Leave the existing upload limits unchanged.

The top-bar **Asistan** opens customer-demand search, the current member's
upcoming tasks, and meeting/reminder drafts. Dates use Europe/Istanbul.
Calendar writes require a signed, 15-minute draft and an explicit **Takvime kaydet**
click; permission and customer scope are checked again on confirmation.
Retries use the same task ID. Persistent conversations require the
`20260928130000_assistant_conversations` migration before starting the new app. Planned meetings
are calendar tasks, not records claiming that a customer meeting already occurred.
The assistant does not send WhatsApp/email messages or make financial changes.

Validation: `node --import tsx --test scripts/crm-assistant.test.ts scripts/customer-search.test.ts`.
For HTTP tests, start `scripts/crm-test-database.mjs`, run a separate Next dev server
on localhost:3002 with that fixture DB, a test NEXTAUTH_SECRET, and
`CRM_AI_URL=http://127.0.0.1:11435`; run `node scripts/crm-assistant-api.test.mjs`.
The HTTP suite uses synthetic model replies and a dedicated loopback DB only.

## Local development environment

Use `.env` for local configuration. If `.env.local` exists, it overrides `.env`
for Next.js and Prisma, so keep its DB and session settings consistent.

```sh
node --env-file=.env scripts/check-db.cjs
npx prisma migrate status
npm run dev
```

## Database schema and secrets

The fresh database was synchronized with the current Prisma schema and the 30
existing migrations were baselined. Historical migrations cannot currently replay
cleanly into an empty database because of duplicate table creation. Do not reset
the database or automatically seed it during deployment. Review future migrations
and back up the database before applying them.

The previously tracked `.env` was removed from the current Git tree. Older commits
still contain its old values; removing the file does not erase Git history. The
database uses a new password and the application uses a new `NEXTAUTH_SECRET`.
Any third-party keys previously committed should also be reviewed and rotated at
their provider when appropriate. A session-secret change signs existing users out.


### Genişletilmiş asistan

- Yerel CPU kullanımı için varsayılan model `nwcrm:fast` (Qwen3 4B Instruct). `nwcrm:30b` sunucuda alternatif olarak korunur.
- Basit selamlaşma, belirli müşteri kayıt kalıpları, talep aramaları ve ilan/görev listeleri modele gitmeden işlenir.
- Sohbet, müşteri detayları/kaydı, bilgi güncelleme, not ve talep ekleme, aktif ilan arama/eşleştirme, yeni ilan hazırlama, tapu alış/satış kayıt sorgusu ve toplantı planlama desteklenir.
- Yeni müşteri için ad ve telefon zorunludur. Mevcut müşteri değişiklikleri ve ilan oluşturma imzalı, 15 dakikalık önizlemeden onaylanır. İlanlar web sitesinde otomatik yayımlanmaz.
- Yetki ve kayıt sahipliği her istekte yeniden kontrol edilir. Onay tekrarları işlem günlüğü ile tekilleştirilir; önizlemeden sonra değişen müşteri kaydı üzerine yazılmaz.
- Tapu sorgusu CRM alış/satış takip kayıtlarını okur; güncel hukuki danışmanlık veya dış tapu sistemine erişim değildir. Silme, finansal işlem ve dışarıya mesaj gönderme desteklenmez.
- Modelin açılışta yüklenmesi ve komut önekinin ısıtılması `/opt/nwcrm-ai/warmup.py` ile yapılır. Sistem istemi değiştiğinde `warmup-payload.json` da yenilenmelidir; eski önek yalnız ilk isteğin gecikmesini etkiler.
- Genişletilmiş HTTP testi: test DB 55432, ayrı dev sunucu 3003, mock model 11436 üzerinde `node scripts/crm-assistant-extended-api.test.mjs`. Yalnız izole test veritabanında çalıştırın.

### Kalıcı sohbet, fotoğraf ve sesle yazma

- `prisma migrate deploy` ile yeni sohbet migration'ını mevcut veritabanına uygulayın; `prisma generate` ile istemciyi üretin. Migration yalnız iki yeni tablo ekler, mevcut kayıtları değiştirmez.
- Sohbet geçmişi veritabanında kullanıcıya bağlıdır; yönetici dahil başka bir kullanıcının sohbetine erişilemez. Yenilemede süren istek yeniden gönderilmez; sonuç ve başlangıç zamanı sunucudan okunur. Kesilen işlemler otomatik tekrarlanmaz.
- Geçmişteki konuşma açılıp devam ettirilebilir. Model bağlamına son 8 mesaj ve bağlantı/taslak özetleri aktarılır; sohbetler arası otomatik birleştirme yapılmaz. Sohbet başına 200 mesaj sınırı vardır.
- Fotoğraflar seçilebilir, sürüklenebilir veya panodan yapıştırılabilir. Fotoğraf başına 10 MB, sohbet başına 30 fotoğraf sınırı vardır. Gerçek görüntü çözülüp JPEG olarak yeniden kodlanır. Taslaktaki fotoğraflar onayla yeni ilana bağlanır; ilk fotoğraf kapak olur. Fotoğraflar görsel modele gönderilmez, içerikleri otomatik yorumlanmaz. Konum ve fiyat kullanıcıdan alınır.
- Fotoğraf değişikliği açık taslağı kapatır; güncel fotoğraflarla ilan isteği tekrar hazırlanmalıdır. Sohbet fotoğrafları, ilana bağlanana kadar yalnız yükleyen kişi tarafından okunabilir.
- Mikrofon Türkçe tarayıcı diktesidir; ses dosyası yükleme veya sesli yanıt değildir. Başlatmadan önce tarayıcı sağlayıcısına ses aktarılabileceği belirtilir. Destek/izin hataları kullanıcıya gösterilir; algılanan metin kendiliğinden gönderilmez. HTTPS veya localhost gerekir. Gerçek mikrofon testi tarayıcıda kullanıcı izniyle yapılmalıdır.
- `scripts/crm-assistant-history-api.test.mjs`: ayrı fixture DB 55433, dev 3003 ve mock model 11436 ile çalışır. Yenileme/istemci kopması, istek tekilleştirme, kullanıcı ayrımı, fotoğraf doğrulama ve ilan fotoğraf kayıtlarını sınar. Test DB şeması `prisma migrate diff --from-empty --to-schema prisma/schema.prisma` ile hazırlanabilir. Yerel PGlite bellek fixture'ı süreç kapanınca sıfırlanır; kalıcı kurulum PostgreSQL kullanır.
