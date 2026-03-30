import PageTitle from '@/components/PageTitle'
import NoterView from './components/NoterView'

export const dynamic = 'force-dynamic'

export default function NoterPage() {
  return (
    <>
      <PageTitle title="Noter İşlemleri Modülü" subName="Kira Takip" />
      <NoterView />
    </>
  )
}
