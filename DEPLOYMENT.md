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

## Local development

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
