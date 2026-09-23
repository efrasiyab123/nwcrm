#!/bin/sh
set -eu

: "${DATABASE_URL:?DATABASE_URL must be provided in the runtime environment file}"
: "${NEXTAUTH_SECRET:?NEXTAUTH_SECRET must be provided in the runtime environment file}"
: "${NEXTAUTH_URL:?NEXTAUTH_URL must be provided in the runtime environment file}"

node scripts/check-db.cjs
exec "$@"
