#!/bin/sh
set -eu

# Keep the production secret file outside the Jenkins checkout and Docker context.
: "${NWCRM_ENV_FILE:?Set NWCRM_ENV_FILE to the production environment file}"
test -r "$NWCRM_ENV_FILE"
docker compose config --quiet

# Leave the running container in place until the new image and DB check succeed.
docker compose build s_nwcrm
docker compose run --rm --no-deps s_nwcrm true
# Apply pending, reviewed migrations before routing requests to the new schema.
# A failed migration leaves the existing application container running.
docker compose run --rm --no-deps s_nwcrm npx prisma migrate deploy
docker compose up -d --no-deps s_nwcrm
docker compose exec -T s_nwcrm node scripts/check-db.cjs
docker compose ps s_nwcrm
