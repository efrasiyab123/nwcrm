import PageTitle from '@/components/PageTitle'
export const dynamic = 'force-dynamic'
import { Metadata } from 'next'
import { Row } from 'react-bootstrap'
import { currency } from '@/context/constants'
import { prisma } from '@/lib/db'
import { getVisitAnalytics } from '@/lib/site-analytics'
import BalanceCard from './components/BalanceCard'
import SalesChart from './components/SalesChart'
import { SocialSourceWithData } from './components/SocialSource'
import Statistics from './components/Statistics'
import Transaction from './components/Transaction'
import type { StatisticType } from './data'

export const metadata: Metadata = { title: 'Kontrol Paneli' }

const AnalyticsPage = async () => {
  const now = new Date()
  const monthlyIncome = await Promise.all(
    Array.from({ length: 12 }).map((_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (11 - i), 1)
      const next = new Date(d.getFullYear(), d.getMonth() + 1, 1)
      return prisma.cashTransaction.aggregate({
        _sum: { netAmount: true },
        where: {
          transactionDate: { gte: d, lt: next },
          transactionType: 'GELIR',
          status: { in: ['APPROVED', 'POSTED'] },
        },
      })
    })
  )

  const monthlyExpense = await Promise.all(
    Array.from({ length: 12 }).map((_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (11 - i), 1)
      const next = new Date(d.getFullYear(), d.getMonth() + 1, 1)
      return prisma.cashTransaction.aggregate({
        _sum: { netAmount: true },
        where: {
          transactionDate: { gte: d, lt: next },
          transactionType: 'GIDER',
          status: { in: ['APPROVED', 'POSTED'] },
        },
      })
    })
  )

  const [totalProperties, totalUsers, totalCustomers, activeIncome, latestProperties, visitAnalytics] = await Promise.all([
    prisma.property.count({ where: { deletedAt: null } }),
    prisma.user.count({ where: { isActive: true } }),
    prisma.customer.count(),
    prisma.cashTransaction.aggregate({
      _sum: { netAmount: true },
      where: { transactionType: 'GELIR', status: { in: ['APPROVED', 'POSTED'] } },
    }),
    prisma.property.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 6,
      select: { id: true, title: true, city: true, district: true, createdAt: true },
    }),
    getVisitAnalytics(),
  ])

  const stats: StatisticType[] = [
    { icon: 'solar:buildings-2-broken', title: 'Emlak Sayısı', amount: totalProperties.toLocaleString('tr-TR'), change: 0 },
    { icon: 'solar:users-group-two-rounded-broken', title: 'Kayıtlı Danışmanlar', amount: totalUsers.toLocaleString('tr-TR'), change: 0 },
    { icon: 'solar:shield-user-broken', title: 'Müşteriler', amount: totalCustomers.toLocaleString('tr-TR'), change: 0, variant: 'danger' },
    {
      icon: 'solar:money-bag-broken',
      title: 'Gelir',
      amount: `${currency}${Number(activeIncome._sum.netAmount || 0).toLocaleString('tr-TR', { maximumFractionDigits: 0 })}`,
      change: 0,
    },
  ]

  const incomeSeries = monthlyIncome.map((x) => Number(x._sum.netAmount || 0))
  const expenseSeries = monthlyExpense.map((x) => Number(x._sum.netAmount || 0))
  const totalIncome = incomeSeries.reduce((a, b) => a + b, 0)
  const totalExpense = expenseSeries.reduce((a, b) => a + b, 0)
  const buyers = await prisma.customer.count({ where: { tip: { contains: 'Alıcı' } } })

  return (
    <>
      <PageTitle title="Kontrol Paneli" subName="Dashboard" />
      <Statistics items={stats} />
      <Row>
        <SalesChart incomeSeries={incomeSeries} expenseSeries={expenseSeries} totalIncome={totalIncome} totalExpense={totalExpense} />
        <BalanceCard />
      </Row>
      <SocialSourceWithData totalBuyers={buyers} latestProperties={latestProperties} visitAnalytics={visitAnalytics} />
      <Transaction />
    </>
  )
}

export default AnalyticsPage
