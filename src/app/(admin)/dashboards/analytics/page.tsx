import PageTitle from '@/components/PageTitle'
export const dynamic = 'force-dynamic'
import { Metadata } from 'next'
import { Row, Col } from 'react-bootstrap'
import { currency } from '@/context/constants'
import { prisma } from '@/lib/db'
import { getVisitAnalytics } from '@/lib/site-analytics'
import {
  getAttentionItems,
  getFinanceSummary,
  getUpcomingItems,
} from '@/lib/dashboard-summaries'
import DashboardAttentionGrid from './components/DashboardAttentionGrid'
import DashboardFinanceSummary from './components/DashboardFinanceSummary'
import DashboardUpcoming from './components/DashboardUpcoming'
import SalesChart from './components/SalesChart'
import SalesLocation from './components/SalesLocation'
import Statistics from './components/Statistics'
import Transaction from './components/Transaction'
import WeeklySales from './components/WeeklySales'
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

  const [
    totalProperties,
    totalUsers,
    totalCustomers,
    activeIncome,
    latestProperties,
    visitAnalytics,
    financeSummary,
    attentionItems,
    upcomingItems,
  ] = await Promise.all([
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
    getFinanceSummary(),
    getAttentionItems(),
    getUpcomingItems(),
  ])

  const stats: StatisticType[] = [
    { icon: 'solar:buildings-2-broken', title: 'Emlak Sayısı', amount: totalProperties.toLocaleString('tr-TR') },
    { icon: 'solar:users-group-two-rounded-broken', title: 'Kayıtlı Danışmanlar', amount: totalUsers.toLocaleString('tr-TR') },
    { icon: 'solar:shield-user-broken', title: 'Müşteriler', amount: totalCustomers.toLocaleString('tr-TR'), variant: 'primary' },
    {
      icon: 'solar:money-bag-broken',
      title: 'Toplam Gelir',
      amount: `${currency}${Number(activeIncome._sum.netAmount || 0).toLocaleString('tr-TR', { maximumFractionDigits: 0 })}`,
    },
  ]

  const incomeSeries = monthlyIncome.map((x) => Number(x._sum.netAmount || 0))
  const expenseSeries = monthlyExpense.map((x) => Number(x._sum.netAmount || 0))
  const totalIncome = incomeSeries.reduce((a, b) => a + b, 0)
  const totalExpense = expenseSeries.reduce((a, b) => a + b, 0)

  return (
    <>
      <PageTitle title="Kontrol Paneli" subName="Dashboard" />
      <Statistics items={stats} />
      <Row className="mb-3">
        <Col xl={12}>
          <DashboardFinanceSummary data={financeSummary} />
        </Col>
      </Row>
      <Row className="mb-3 g-3">
        <Col xl={5} lg={6}>
          <DashboardAttentionGrid items={attentionItems} />
        </Col>
        <Col xl={7} lg={6}>
          <DashboardUpcoming items={upcomingItems} />
        </Col>
      </Row>
      <Row>
        <SalesChart
          incomeSeries={incomeSeries}
          expenseSeries={expenseSeries}
          totalIncome={totalIncome}
          totalExpense={totalExpense}
        />
      </Row>
      <Row>
        <SalesLocation
          totalVisits={visitAnalytics.totalVisits}
          uniqueSessions={visitAnalytics.uniqueSessions}
          repeatVisits={visitAnalytics.repeatVisits}
          topReferrers={visitAnalytics.topReferrers}
          topPaths={visitAnalytics.topPaths}
        />
        <WeeklySales items={latestProperties} />
      </Row>
      <Transaction />
    </>
  )
}

export default AnalyticsPage
