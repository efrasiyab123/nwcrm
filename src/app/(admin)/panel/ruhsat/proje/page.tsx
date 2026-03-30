import PageTitle from '@/components/PageTitle'
import RuhsatProjeView from './components/RuhsatProjeView'

export const dynamic = 'force-dynamic'

export default function RuhsatProjePage() {
  return (
    <>
      <PageTitle title="Müteahhit İşlemleri" subName="Ruhsat İşlemleri" />
      <RuhsatProjeView />
    </>
  )
}
