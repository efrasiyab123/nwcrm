import { notFound } from 'next/navigation'
import { prisma } from '@/lib/db'
import InspectionPublicReportView from './components/InspectionPublicReportView'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ slug: string }> }

export default async function PublicInspectionPage({ params }: Props) {
  const { slug } = await params
  const report = await prisma.inspectionPublicReport.findUnique({
    where: { publicSlug: slug },
    select: { jsonPayload: true, generatedAt: true },
  })
  if (!report) notFound()

  return (
    <div className="min-vh-100 bg-light py-4">
      <div className="container">
        <InspectionPublicReportView
          payload={report.jsonPayload as Record<string, unknown>}
          generatedAt={report.generatedAt}
        />
      </div>
    </div>
  )
}
