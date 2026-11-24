import PageTitle from '@/components/PageTitle'
import InsaatDetailView from '../components/InsaatDetailView'

export const dynamic = 'force-dynamic'

export default async function RuhsatInsaatDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <>
      <PageTitle title="İnşaat Dosyası" subName="İnşaat / Ruhsat" />
      <InsaatDetailView id={id} />
    </>
  )
}
