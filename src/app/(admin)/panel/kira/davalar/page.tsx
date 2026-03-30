import PageTitle from '@/components/PageTitle'
import KiraDavalarView from './components/KiraDavalarView'

export const dynamic = 'force-dynamic'

export default function KiraDavalarPage() {
  return (
    <>
      <PageTitle title="Kira Dava İşlemleri" subName="Kira Davalar" />
      <KiraDavalarView />
    </>
  )
}
