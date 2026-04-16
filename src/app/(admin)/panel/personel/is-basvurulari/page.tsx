import PageTitle from '@/components/PageTitle'
import { prisma } from '@/lib/db'
import { Prisma } from '@prisma/client'
import IsBasvurulariView, { type CvSubmissionRow } from './components/IsBasvurulariView'

export const dynamic = 'force-dynamic'

const selectColumns = Prisma.sql`
  SELECT
    id,
    "fullName",
    phone,
    email,
    city,
    position,
    "experienceYears",
    "linkedinUrl",
    "portfolioUrl",
    "coverLetter",
    status,
    source,
    "careerHistory",
    "realEstateExperience",
    "networkStrength",
    "aboutSelf",
    "easierFinding",
    "cvOriginalFileName",
    "reviewedAt",
    "reviewNote",
    "createdAt"
`

async function fetchCvRows(): Promise<{ rows: CvSubmissionRow[]; tableMissing: boolean }> {
  try {
    const rows = await prisma.$queryRaw<CvSubmissionRow[]>`
      ${selectColumns}
      FROM "CvSubmission"
      ORDER BY "createdAt" DESC
      LIMIT 500
    `
    return { rows, tableMissing: false }
  } catch (error) {
    const err = error as { code?: string; meta?: { message?: string } } | null
    const code = String(err?.code || '')
    const message = String(err?.meta?.message || '')
    const wholeErrorText = `${String(error)} ${message}`.toLowerCase()
    const relationMissing =
      wholeErrorText.includes('42p01') ||
      wholeErrorText.includes('relation "cvsubmission" does not exist') ||
      wholeErrorText.includes("relation 'cvsubmission' does not exist")

    if (code === 'P2010' && relationMissing) {
      return { rows: [], tableMissing: true }
    }

    throw error
  }
}

export default async function IsBasvurulariPage() {
  const { rows, tableMissing } = await fetchCvRows()

  return (
    <>
      <PageTitle title="İş Başvuruları" subName="Müşteri & Personel" />
      <IsBasvurulariView initialRows={rows} tableMissing={tableMissing} />
    </>
  )
}
