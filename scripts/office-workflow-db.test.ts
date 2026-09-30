import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { PGlite } from '@electric-sql/pglite'
import { PGLiteSocketServer } from '@electric-sql/pglite-socket'
import { NextRequest } from 'next/server'
import { encode } from 'next-auth/jwt'

test('isolated database: commission counted once, approved payments bounded, invoice allocation replay and rollback', async () => {
  // Generate DDL only; never migrate or connect to the application's database.
  const sql = execFileSync(
    process.execPath,
    ['node_modules/prisma/build/index.js', 'migrate', 'diff', '--from-empty', '--to-schema', 'prisma/schema.prisma', '--script'],
    { encoding: 'utf8', maxBuffer: 10_000_000 },
  )
  const db = await PGlite.create()
  assert.ok(sql.includes('-- CreateSchema'))
  await db.exec(sql.slice(sql.indexOf('-- CreateSchema')))
  const socket = new PGLiteSocketServer({ db, host: '127.0.0.1', port: 55441, maxConnections: 1 })
  await socket.start()
  process.env.DATABASE_URL = 'postgresql://postgres:postgres@127.0.0.1:55441/postgres'
  process.env.DATABASE_POOL_SIZE = '1'
  const { prisma } = await import('../src/lib/db')
  try {
    process.env.NEXTAUTH_SECRET = 'isolated-test-secret-not-a-real-credential'
    const { proxy } = await import('../src/proxy')
    const loginRedirect = await proxy(new NextRequest('http://localhost/property/list?filter=sale'))
    assert.equal(loginRedirect.status, 307)
    assert.equal(new URL(loginRedirect.headers.get('location')!).searchParams.get('redirectTo'), '/property/list?filter=sale')
    assert.equal(loginRedirect.headers.get('cache-control'), 'private, no-store')
    const { GET: earningDetail } = await import('../src/app/api/finans/hakedis/detail/route')
    const { earningBalance } = await import('../src/lib/earning-balance')
    const { payEntitlement } = await import('../src/lib/entitlement-payment')
    const { POST: allocate } = await import('../src/app/api/finans/invoice-payments/route')
    const user = await prisma.user.create({ data: { email: 'test@example.invalid', passwordHash: 'not-a-login' } })
    const expert = await prisma.user.create({ data: { email: 'expert@example.invalid', passwordHash: 'not-a-login', role: 'Ekspertiz' } })
    const token = await encode({ secret: process.env.NEXTAUTH_SECRET, token: { id: expert.id, sub: expert.id } })
    const asExpert = (path: string) => new NextRequest(`http://localhost${path}`, { headers: { cookie: `next-auth.session-token=${token}` } })
    const { PUT: saveDashboard } = await import('../src/app/api/profile/dashboard/route')
    const { normalizeDashboardLayout } = await import('../src/lib/dashboard-layout')
    const saveRequest = new NextRequest('http://localhost/api/profile/dashboard', {
      method: 'PUT',
      headers: { cookie: `next-auth.session-token=${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ userId: user.id, order: ['sales', 'sales', 'unknown', 'today'], hidden: ['earnings', 'invalid'], wide: ['today'] }),
    })
    assert.equal((await proxy(new NextRequest(saveRequest.clone()))).status, 200)
    assert.equal((await saveDashboard(saveRequest)).status, 200)
    const preference = await prisma.crmAccessPolicy.findUniqueOrThrow({ where: { id: `dashboard:${expert.id}` } })
    const layout = normalizeDashboardLayout(preference.data)
    assert.deepEqual(layout.order.slice(0, 2), ['sales', 'today'])
    assert.deepEqual(layout.hidden, ['earnings'])
    assert.deepEqual(layout.wide, ['today'])
    assert.equal(await prisma.crmAccessPolicy.count({ where: { id: `dashboard:${user.id}` } }), 0)
    assert.equal((await saveDashboard(new NextRequest('http://localhost/api/profile/dashboard', { method: 'PUT', body: '{}' }))).status, 401)
    const assigned = await prisma.privateValuationRequest.create({ data: { requestDate: new Date(), assignedUserId: expert.id } })
    const foreign = await prisma.privateValuationRequest.create({ data: { requestDate: new Date(), assignedUserId: user.id } })
    assert.equal((await proxy(asExpert(`/api/ekspertiz/private-valuations/${assigned.id}`))).status, 200)
    assert.equal((await proxy(asExpert(`/api/ekspertiz/private-valuations/${foreign.id}`))).status, 403)
    assert.equal((await proxy(asExpert('/api/access-policy'))).status, 403)
    assert.equal((await earningDetail(asExpert(`/api/finans/hakedis/detail?userId=${user.id}&periodId=foreign`))).status, 403)
    const period = await prisma.closingPeriod.create({ data: { year: 2026, month: 9 } })
    const rule = await prisma.commissionRule.create({ data: { name: 'Test' } })
    const payroll = await prisma.payrollSummary.create({
      data: { userId: user.id, periodId: period.id, totalBrut: 1000, totalDeductions: 100, payableNet: 900 },
    })
    await prisma.commissionItem.create({
      data: { userId: user.id, periodId: period.id, payrollSummaryId: payroll.id, ruleId: rule.id, amount: 1000 },
    })
    const account = await prisma.account.create({ data: { name: 'Test cash', type: 'KASA' } })
    const payment = { userId: user.id, periodId: period.id, accountId: account.id, paymentMethod: 'NAKIT', amount: 600 }
    assert.equal((await earningBalance(prisma, user.id, period.id)).net, 900)
    await assert.rejects(payEntitlement(payment, user.id), /onayı/)
    await prisma.hakedisApproval.create({ data: { userId: user.id, periodId: period.id, status: 'APPROVED' } })
    const concurrent = await Promise.allSettled([payEntitlement(payment, user.id), payEntitlement(payment, user.id)])
    assert.equal(concurrent.filter((r) => r.status === 'fulfilled').length, 1)
    assert.equal((await earningBalance(prisma, user.id, period.id)).remaining, 300)
    assert.equal(await prisma.cashTransaction.count(), 1)

    const cari = await prisma.cashCari.create({ data: { name: 'Test customer' } })
    const invoice = await prisma.invoice.create({
      data: {
        type: 'SATIS',
        documentType: 'KAGIT_FATURA',
        invoiceDate: new Date(),
        dueDate: new Date(),
        cashCariId: cari.id,
        totalAmount: 1000,
        status: 'ISSUED',
      },
    })
    const receipt = await prisma.receipt.create({
      data: { type: 'TAHSILAT', cashCariId: cari.id, receiptDate: new Date(), accountId: account.id, paymentMethod: 'NAKIT', amount: 600 },
    })
    const request = (invoiceId: string, amount: number) =>
      new NextRequest('http://localhost/api/finans/invoice-payments', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ receiptId: receipt.id, allocations: [{ invoiceId, amount }] }),
      })
    assert.equal((await allocate(request(invoice.id, 600))).status, 200)
    assert.equal((await allocate(request(invoice.id, 600))).status, 200)
    assert.equal(Number((await prisma.invoice.findUniqueOrThrow({ where: { id: invoice.id } })).paidAmount), 600)
    assert.equal(await prisma.invoicePayment.count(), 1)
    assert.equal(await prisma.cariLedger.count(), 1)
    assert.equal((await allocate(request('missing-invoice', 600))).status, 400)
    assert.equal(Number((await prisma.invoice.findUniqueOrThrow({ where: { id: invoice.id } })).paidAmount), 600)
    assert.equal(await prisma.invoicePayment.count(), 1)
    assert.equal((await allocate(request(invoice.id, 601))).status, 400)
  } finally {
    await prisma.$disconnect()
    await socket.stop()
    await db.close()
  }
})
