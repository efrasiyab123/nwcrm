const { Client } = require('pg')

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is missing')
  }
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 10000,
    query_timeout: 10000,
  })
  try {
    await client.connect()
    // Check a CRM table as well as connectivity; an empty DB must not pass.
    await client.query('SELECT "id" FROM "User" LIMIT 0')
    await client.query('SELECT "id" FROM "CrmTask" LIMIT 0')
    await client.query('SELECT "id" FROM "CrmDeal" LIMIT 0')
    await client.query('SELECT "portfolioAdvisorId", "uploadedById" FROM "Property" LIMIT 0')
    console.log('CRM database connection and required workflow schema verified.')
  } finally {
    await client.end()
  }
}

main().catch((error) => {
  // Do not print the connection URL or a driver error containing credentials.
  const code = typeof error.code === 'string' && /^[A-Z0-9_]+$/.test(error.code)
    ? error.code
    : 'CONFIG_OR_CONNECTION_ERROR'
  console.error(`CRM database check failed (${code}). Check runtime settings and database access.`)
  process.exitCode = 1
})
