import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import PageTitle from '@/components/PageTitle'
import { prisma } from '@/lib/db'
import { allRecords } from '@/lib/access-control'
import { serverAccess } from '@/lib/server-record-scope'
import { PERIODS, buildActivityReport, formatYmd, resolvePeriod } from '@/lib/personal-activity'
import ActivityReportView from './components/ActivityReportView'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Özetim' }

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }
const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined)

export default async function MyActivityPage({ searchParams }: Props) {
  const params = await searchParams
  const member = await serverAccess()
  if (!member) redirect('/auth/sign-in?redirectTo=/panel/crm/ozetim')
  // Managers may review any staff member; everyone else sees only their own work.
  const canPickStaff = allRecords(member.role)
  const requested = one(params.kisi)
  const userId = canPickStaff && requested ? requested : member.id
  const range = resolvePeriod(one(params.donem), one(params.baslangic), one(params.bitis))
  const lastDay = new Date(range.to.getTime() - 1)
  const label = range.period === 'ozel' ? `${formatYmd(range.from)} – ${formatYmd(lastDay)}` : PERIODS[range.period]
  const [report, staff] = await Promise.all([
    buildActivityReport(userId, range, label).catch(() => null),
    canPickStaff
      ? prisma.user.findMany({ where: { isActive: true }, select: { id: true, firstName: true, lastName: true, email: true }, orderBy: { firstName: 'asc' } })
      : Promise.resolve([]),
  ])
  if (!report) redirect('/panel/crm/ozetim')
  return (
    <>
      <PageTitle subName="Günlük işler" title="Özetim" />
      <ActivityReportView
        report={report}
        period={range.period}
        fromYmd={formatYmd(range.from)}
        toYmd={formatYmd(lastDay)}
        staff={staff.map((u) => ({ id: u.id, name: [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email }))}
        selectedUserId={userId}
        initialTag={one(params.etiket)}
      />
    </>
  )
}
